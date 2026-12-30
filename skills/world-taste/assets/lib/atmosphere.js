// One atmosphere for everything: the sky dome, the aerial-perspective fog, the environment light and the
// water's sky reflection all call the same functions with the same uniforms, so distant land dissolves into
// exactly the colour of the sky behind it.
//
//   sky dome      gradient keyed to the sun's bearing, wide low-sun glare, cumulus, cirrus, low cloud bars
//                 lit from below, a soft sun core (no hard disc) and stars after dusk
//   fog           aerial perspective: distance haze tinted toward the sun, plus valley mist that pools
//                 below `valleyBase` and thins with height (integrated analytically along each ray)
//   environment   the same sky, PMREM-filtered, as scene.environment; refreshed as the hour moves
//
// Feed it a time-of-day `params` object each frame with apply(). MIT. From The Golden Line (sonnet-next).
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, float, exp, abs, select, max, min, dot, mix, pow, smoothstep, length, normalize,
  positionWorld, positionLocal, cameraPosition, positionWorldDirection, output, texture, time, fract, floor, sin, step,
  cameraProjectionMatrix, modelViewMatrix,
} from 'three/tsl';
import { g } from './globals.js';
import { deg } from './core.js';

/**
 * @param sunAzimuth  bearing of the sun in radians, measured from +Z toward +X (0 = sun at +Z)
 * @param textures    from createNoiseTextures()
 * @param haze        metres of clear air before haze starts (near subjects keep full contrast)
 */
export function createAtmosphere({ renderer, scene, textures, sunAzimuth = 0, haze = 35 }) {
  const SUN_AZIMUTH = sunAzimuth;
  const u = {
    sunDir: g(new THREE.Vector3(0, 0.15, 1)),     // true direction toward the sun (may dip below the horizon)
    lightDir: g(new THREE.Vector3(0, 0.15, 1)),   // direction of the key light (never below 1.8°)
    // The sun line: in a valley the far ridge shades everything below a height, and only the tops keep the last
    // sun (the warm band on the peaks at dusk). Sunlight reaches only above `sunline` metres, rising toward the
    // sun by `sunlineTilt` m per m, over a ragged edge `sunlineSoft` m deep. Off by default (-1e5).
    sunline: g(-1e5), sunlineSoft: g(30), sunlineTilt: g(0),
    sunTan: g(0.15),                              // tan(true elevation), compared with baked horizon tangents
    sunColor: g(new THREE.Color()),
    sunIntensity: g(5),
    sunVisible: g(1),
    zenith: g(new THREE.Color()), mid: g(new THREE.Color()),
    horizonSun: g(new THREE.Color()), horizonAway: g(new THREE.Color()),
    glow: g(new THREE.Color()), glowStrength: g(1),
    fogSun: g(new THREE.Color()), fogAway: g(new THREE.Color()),
    fogDensity: g(0.0002), valleyDensity: g(0.0018),
    valleyBase: g(-30), valleyFalloff: g(1 / 19),
    cloudLit: g(new THREE.Color()), cloudShade: g(new THREE.Color()), cloudAmount: g(0.45),
    cloudShift: g(new THREE.Vector2()),
    stars: g(0),
    groundBounce: g(new THREE.Color()),
    bounce: g(new THREE.Color()),                 // warm light thrown back by the sunlit country (shadow fill)
    groundFill: g(1),                             // share of the sky light that reaches ground and crop
    lamps: g(0),                                  // 0 in daylight → 1 when lamps and windows are lit
    hazeScale: g(1),                              // interiors dim the haze
  };

  const sunFlat = vec2(Math.sin(SUN_AZIMUTH), Math.cos(SUN_AZIMUTH));

  /** Colour of the air looking along rd: what distant things fade into. */
  const hazeColor = Fn(([rd]) => {
    const flat = normalize(rd.xz.add(vec2(1e-5, 0)));
    const toward = max(dot(flat, sunFlat), 0).toVar();
    const side = pow(toward, 3);
    const base = mix(u.fogAway, u.fogSun, side).toVar();
    const mu = max(dot(rd, u.sunDir), 0).toVar();
    // Forward scattering stays near the sun: a wide lobe washed every slope on the sun side orange.
    base.addAssign(u.glow.mul(pow(mu, 14).mul(0.14).add(pow(mu, 48).mul(0.45))).mul(u.glowStrength));
    return base;
  });

  /** Optical depth of the valley mist integrated analytically along the view ray. */
  const valleyDepth = Fn(([ro, rd, dist]) => {
    const k = u.valleyFalloff;
    const x = max(k.mul(rd.y).mul(dist), -40.0).toVar();
    const flat = abs(x).lessThan(1e-3);
    const safeX = select(flat, float(1.0), x);
    const factor = select(flat, float(1.0).sub(x.mul(0.5)), float(1.0).sub(exp(safeX.negate())).div(safeX));
    const atEye = exp(min(k.negate().mul(ro.y.sub(u.valleyBase)), 2.2));
    return u.valleyDensity.mul(atEye).mul(dist).mul(factor);
  });

  /** Transmittance (rgb) and in-scattered colour between the camera and a world point. */
  const aerialAt = Fn(([world]) => {
    const v = world.sub(cameraPosition).toVar();
    const dist = length(v).toVar();
    const rd = v.div(max(dist, 1e-4)).toVar();
    // Nothing happens in the first stretch, so near subjects keep their full contrast.
    const air = max(dist.sub(haze), 0);
    const depth = u.fogDensity.mul(air).add(valleyDepth(cameraPosition, rd, dist).mul(smoothstep(20, 220, dist)));
    const T = exp(vec3(0.9, 1.0, 1.16).mul(depth.mul(u.hazeScale)).negate()).toVar();
    return vec4(hazeColor(rd), dot(T, vec3(1 / 3)));
  });

  const fogNode = Fn(() => {
    const v = positionWorld.sub(cameraPosition).toVar();
    const dist = length(v).toVar();
    const rd = v.div(max(dist, 1e-4)).toVar();
    const air = max(dist.sub(haze), 0);
    const depth = u.fogDensity.mul(air).add(valleyDepth(cameraPosition, rd, dist).mul(smoothstep(20, 220, dist)));
    const T = exp(vec3(0.9, 1.0, 1.16).mul(depth.mul(u.hazeScale)).negate()).toVar();
    return vec4(output.rgb.mul(T).add(hazeColor(rd).mul(T.oneMinus())), output.a);
  })();

  const noiseTex = texture(textures.noise);
  const cloudDensity = Fn(([p]) => {
    const a = noiseTex.sample(p).r;
    const b = noiseTex.sample(p.mul(3.17).add(vec2(0.31, 0.77))).g;
    const c = noiseTex.sample(p.mul(9.3)).b;
    return a.mul(0.68).add(b.mul(0.24)).add(c.mul(0.08));
  });

  /**
   * Sky radiance toward rd (linear HDR).
   * disc: draw the sun. clouds: draw clouds. ground: paint the lower hemisphere as lit land (env map).
   * bars: the long low cloud bars.
   */
  const makeSky = ({ disc, clouds, ground, bars = clouds }) => Fn(([dirIn]) => {
    const rd = normalize(dirIn).toVar();
    const el = rd.y.toVar();
    const up = max(el, 0).toVar();
    const flat = normalize(rd.xz.add(vec2(1e-5, 0)));
    // Rounding can push the base a hair below zero opposite the sun, and pow() of a negative is NaN.
    const side = pow(max(dot(flat, sunFlat).mul(0.5).add(0.5), 0.0), 3.2).toVar();
    const horizon = mix(u.horizonAway, u.horizonSun, side);
    const col = mix(horizon, u.mid, smoothstep(0.0, 0.24, up)).toVar();
    col.assign(mix(col, u.zenith, smoothstep(0.08, 0.78, up)));

    const mu = max(dot(rd, u.sunDir), 0).toVar();
    // The wide soft glare around a low sun, widening into a warm band along the horizon.
    const glare = pow(mu, 5).mul(0.2).add(pow(mu, 28).mul(0.42)).add(pow(mu, 240).mul(1.1));
    col.addAssign(u.glow.mul(glare).mul(u.glowStrength));
    col.addAssign(u.glow.mul(exp(up.mul(-13)).mul(side).mul(0.22)).mul(u.glowStrength));

    if (clouds) {
      // Fair-weather cumulus: shape from broad noise, lit by comparing density a step toward the sun.
      const proj = rd.xz.div(up.add(0.11)).toVar();
      const p = proj.mul(0.115).add(u.cloudShift).toVar();
      const d0 = cloudDensity(p).toVar();
      const d1 = cloudDensity(p.add(sunFlat.mul(0.012)));
      const cover = u.cloudAmount;
      const body = smoothstep(float(0.74).sub(cover.mul(0.34)), float(0.9).sub(cover.mul(0.26)), d0).toVar();
      const lit = d0.sub(d1).mul(7).add(0.45).clamp(0, 1);
      const thin = body.mul(body.oneMinus()).mul(4);
      const cumulus = mix(u.cloudShade, u.cloudLit, lit).toVar();
      cumulus.addAssign(u.glow.mul(pow(mu, 10).mul(thin).mul(1.5).add(pow(mu, 3).mul(0.1))));
      const fade = smoothstep(0.012, 0.2, up);
      col.assign(mix(col, cumulus, body.mul(fade).mul(0.92)));

      // High streaks of cirrus catch the last light.
      const q = proj.mul(vec2(0.032, 0.115)).add(u.cloudShift.mul(0.4)).add(vec2(0.37, 0.13));
      const streak = noiseTex.sample(q).g.mul(0.7).add(noiseTex.sample(q.mul(4.1)).b.mul(0.3));
      const veil = smoothstep(0.56, 0.86, streak).mul(smoothstep(0.05, 0.3, up)).mul(0.5).mul(body.oneMinus());
      col.assign(mix(col, u.cloudLit.mul(1.08).add(u.glow.mul(pow(mu, 4).mul(0.35))), veil));
    }

    if (bars) {
      // Long thin bars of cloud low in the sky, lying across the sun's bearing and lit along their
      // undersides: bright gold toward the sun, pale and dim away from it.
      const reach = up.add(0.085);
      const along = dot(rd.xz, sunFlat).div(reach).toVar();
      const across = rd.x.mul(sunFlat.y).sub(rd.z.mul(sunFlat.x)).div(reach).toVar();
      const drift = u.cloudShift.mul(0.55);
      const field = noiseTex.sample(vec2(across.mul(0.042), along.mul(0.21)).add(drift)).g.mul(0.68)
        .add(noiseTex.sample(vec2(across.mul(0.15), along.mul(0.62)).add(drift.mul(1.6)).add(vec2(0.43, 0.29))).b.mul(0.32)).toVar();
      const body = smoothstep(0.545, 0.72, field);
      const band = smoothstep(0.03, 0.085, up).mul(smoothstep(0.46, 0.17, up));
      const burning = u.cloudLit.mul(1.1).add(u.glow.mul(pow(mu, 3).mul(0.42).add(pow(mu, 16).mul(0.75))).mul(u.glowStrength));
      const dull = mix(col, u.cloudShade, 0.42);
      const bar = mix(dull, burning, smoothstep(0.6, 0.76, field));
      col.assign(mix(col, bar, body.mul(band).mul(0.78)));
    }

    // Meet the haze exactly at the horizon so there is never a seam between land and sky.
    col.assign(mix(hazeColor(rd), col, smoothstep(0.0, 0.075, up)));

    if (ground) {
      col.assign(mix(col, u.groundBounce, smoothstep(0.0, 0.22, el.negate())));
    } else {
      col.assign(mix(col, hazeColor(rd), step(el, 0)));
    }

    if (disc) {
      // No hard-edged disc: a white-hot core that melts into a wide halo, the way a lens sees a low sun.
      // The bloom picks up the core and the inner halo.
      const ang = length(rd.sub(u.sunDir)).toVar();
      const core = exp(ang.mul(ang).mul(-1 / (0.0082 * 0.0082))).mul(24);
      const halo = exp(ang.mul(-1 / 0.019)).mul(2.6).add(exp(ang.mul(-1 / 0.075)).mul(0.42));
      const tint = mix(u.sunColor, vec3(1.0, 0.93, 0.82), exp(ang.mul(-70)).mul(0.55));
      col.addAssign(tint.mul(core.add(halo)).mul(u.sunVisible).mul(smoothstep(-0.004, 0.006, el)));
      // Stars once the sky is deep enough.
      const cell = rd.mul(380).toVar();
      const h = fract(sin(dot(floor(cell), vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
      const dotShape = smoothstep(0.38, 0.0, length(fract(cell).sub(0.5)));
      const twinkle = sin(time.mul(2.3).add(h.mul(400))).mul(0.25).add(0.75);
      col.addAssign(vec3(0.75, 0.82, 1.0).mul(smoothstep(0.9965, 1.0, h).mul(dotShape).mul(twinkle).mul(u.stars).mul(smoothstep(0.06, 0.35, up)).mul(1.6)));
    }

    if (disc) {
      // Veiling glare washes back over whatever stands under the sun.
      col.addAssign(u.glow.mul(pow(mu, 60).mul(0.16).add(pow(mu, 12).mul(0.035))).mul(u.glowStrength).mul(u.sunVisible));
    }
    return col;
  });

  const skyVisible = makeSky({ disc: true, clouds: true, ground: false });
  // Water and glossy paint evaluate this per pixel, so it skips the cloud bars. A planar mirror renders the
  // dome itself.
  const skyReflect = makeSky({ disc: false, clouds: true, ground: false, bars: false });
  const skyEnvironment = makeSky({ disc: false, clouds: true, ground: true });

  // The dome is drawn after the opaque world, so the expensive sky only shades visible pixels.
  const domeMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  domeMaterial.colorNode = skyVisible(positionLocal);
  domeMaterial.vertexNode = Fn(() => {
    const clip = cameraProjectionMatrix.mul(vec4(modelViewMatrix.mul(vec4(positionLocal, 0)).xyz, 1));
    return vec4(clip.xy, clip.w, clip.w);
  })();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), domeMaterial);
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  dome.name = 'sky';
  scene.add(dome);

  scene.fogNode = fogNode;
  scene.background = new THREE.Color(0x000000);

  // Environment light from the same sky, refreshed as the hour changes.
  const envScene = new THREE.Scene();
  envScene.backgroundNode = skyEnvironment(positionWorldDirection);
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTarget = null;
  let lastEnvT = -1;
  let envCooldown = 0;
  function refreshEnvironment() {
    if (!envTarget) {
      envTarget = pmrem.fromScene(envScene, 0, 0.1, 10, { size: 256 });
      scene.environment = envTarget.texture;
    } else {
      pmrem.fromScene(envScene, 0, 0.1, 10, { size: 256, renderTarget: envTarget });
    }
  }

  const dir = new THREE.Vector3();
  function directionFrom(elevationDeg, out) {
    const el = deg(elevationDeg);
    return out.set(Math.sin(SUN_AZIMUTH) * Math.cos(el), Math.sin(el), Math.cos(SUN_AZIMUTH) * Math.cos(el));
  }

  function apply(p) {
    directionFrom(p.sunElevation, dir);
    u.sunDir.value.copy(dir);
    directionFrom(Math.max(p.sunElevation, 1.8), u.lightDir.value);
    u.sunTan.value = Math.tan(deg(p.sunElevation));
    u.sunColor.value.copy(p.sunColor);
    u.sunIntensity.value = p.sunIntensity;
    u.sunVisible.value = Math.max(0, Math.min(1, (p.sunElevation + 1) / 2));
    u.zenith.value.copy(p.skyZenith);
    u.mid.value.copy(p.skyMid);
    u.horizonSun.value.copy(p.skyHorizonSun).multiplyScalar(1.12);
    u.horizonAway.value.copy(p.skyHorizonAway);
    u.glow.value.copy(p.skyGlow);
    u.glowStrength.value = p.glow;
    u.fogSun.value.copy(p.fogSun);
    u.fogAway.value.copy(p.fogAway);
    u.fogDensity.value = p.fogDensity;
    u.valleyDensity.value = p.valleyDensity;
    u.cloudLit.value.copy(p.cloudLit);
    u.cloudShade.value.copy(p.cloudShade);
    u.cloudAmount.value = p.cloudAmount;
    u.stars.value = p.stars;
    u.lamps.value = p.lamps;
    u.groundBounce.value.copy(p.hemiGround).multiplyScalar(0.8);
    u.bounce.value.copy(p.sunColor).multiplyScalar(p.sunIntensity * 0.036 * u.sunVisible.value);
    u.groundFill.value = p.groundFill;
  }

  // The sun line as a 0..1 node: 1 where the sun still reaches (above `sunline`), 0 in the far ridge's shade. A
  // ragged edge, so it reads as a ridge's shadow and not a ruler. The sun's shadow and the warm bounce both use it.
  const sunlineAt = Fn(() => {
    const p = positionWorld;
    const toward = dot(p.xz, normalize(u.lightDir.xz.add(vec2(1e-5, 0))));
    const ragged = sin(p.x.mul(0.011).add(sin(p.z.mul(0.017)).mul(2))).mul(sin(p.z.mul(0.009).sub(p.x.mul(0.004)))).mul(1.6);
    const edge = u.sunline.add(toward.mul(u.sunlineTilt)).add(ragged.mul(u.sunlineSoft));
    return smoothstep(u.sunlineSoft.negate(), u.sunlineSoft, p.y.sub(edge));
  })();

  return {
    uniforms: u,
    sunlineAt,
    hazeColor,
    aerialAt,
    skyReflect,
    skyColor: skyVisible,
    fogNode,
    dome,
    apply,
    directionFrom,
    refreshEnvironment,
    /** Re-filters the environment only when the hour has visibly moved. */
    update(dt, p, force = false) {
      envCooldown -= dt;
      u.cloudShift.value.x += dt * 0.00042;
      u.cloudShift.value.y += dt * 0.00017;
      if (force || (envCooldown <= 0 && Math.abs(p.t - lastEnvT) > 0.012)) {
        refreshEnvironment();
        lastEnvT = p.t;
        envCooldown = 3.5;
      }
    },
  };
}

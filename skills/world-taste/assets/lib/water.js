// Still water: a lake or a slow river at one level. A planar mirror (half resolution) shows the real shore,
// broken into vertical streaks by small ripples; where nothing is mirrored the analytic sky is. Body colour
// deepens with depth, the shallows show the bed, the edge fades out against the bank with a thin wet line,
// and the sun lays a glitter path. Fog applies as everywhere else.
// MIT. Approach from The Golden Line (sonnet-next), reduced to one body and one plane.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, float, texture, positionWorld, cameraPosition, normalize, dot, mix, smoothstep, pow, max,
  reflect, reflector, screenUV, attribute, exp, time,
} from 'three/tsl';
import { LAYER } from './globals.js';
import { lin } from './core.js';

/**
 * @param level     water height in metres
 * @param heightAt  terrain height, used to compute depth per vertex
 * @param bounds    [x0, z0, x1, z1] of the water plane
 * @param color     deep body colour (sRGB hex); shallow is the bed showing through
 * @param mirror    true for a planar reflection of the shore (costs one extra half-res render)
 */
export function createWater({
  level, heightAt, bounds, atmosphere, textures, scene, camera, color = 0x1b2a2a, shallow = 0x5a5440,
  mirror = true, segments = 256, ripple = 1,
}) {
  const u = atmosphere.uniforms;
  const [x0, z0, x1, z1] = bounds;
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((x0 + x1) / 2, level, (z0 + z1) / 2);
  const pos = geometry.attributes.position;
  const depth = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) depth[i] = level - heightAt(pos.getX(i), pos.getZ(i));
  geometry.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));

  let mirrorNode = null;
  if (mirror) {
    mirrorNode = reflector({ resolutionScale: 0.5 });
    mirrorNode.target.rotateX(-Math.PI / 2);
    mirrorNode.target.position.y = level;
    scene.add(mirrorNode.target);
    mirrorNode.reflector.getVirtualCamera(camera).layers.disable(LAYER.NO_REFLECT);
  }

  const noise = texture(textures.normal);
  const deep = vec3(...lin(color)), bed = vec3(...lin(shallow));
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true });
  const d = attribute('aDepth', 'float');

  // Small slopes from two scrolling noise layers: the water's own texture, no tiling visible at grazing angles.
  const slope = Fn(() => {
    const xz = positionWorld.xz;
    const a = noise.sample(xz.div(9).add(vec2(time.mul(0.011), time.mul(0.007)))).xy.sub(0.5);
    const b = noise.sample(xz.div(23).sub(vec2(time.mul(0.006), time.mul(-0.009)))).xy.sub(0.5);
    return a.mul(0.6).add(b).mul(0.09 * ripple);
  });

  material.colorNode = Fn(() => {
    const s = slope().toVar();
    const N = normalize(vec3(s.x, 1, s.y)).toVar();
    const V = normalize(cameraPosition.sub(positionWorld)).toVar();
    const cosI = max(dot(N, V), 0.0);
    const fresnel = float(0.02).add(float(0.98).mul(pow(float(1).sub(cosI), 5))).toVar();
    const R = reflect(V.negate(), N).toVar();
    R.y.assign(max(R.y, 0.002));
    const sky = atmosphere.skyReflect(R).toVar();
    const mirrored = sky.toVar();
    if (mirrorNode) {
      // Tilting the surface turns a reflection far more up and down than sideways: long vertical streaks.
      // The reflector's render is mirrored left to right (three samples it at screenUV.flipX()), so x is flipped
      // here too. Sampled at plain screenUV, every reflection sat on the wrong side of the frame.
      const uvR = vec2(float(1).sub(screenUV.x).add(s.x.mul(0.05)), screenUV.y.add(s.y.mul(0.35))).clamp(0.002, 0.998);
      const sampled = mirrorNode.sample(uvR).toVar();
      mirrored.assign(mix(sky, sampled.rgb, sampled.a));
    }
    // Body: shallows show the bed, deep water its own dark colour lit by the sky.
    const shallowness = exp(d.mul(-0.9));
    const body = mix(deep.mul(u.mid.add(u.zenith).mul(0.6)), bed.mul(u.sunColor.mul(u.sunIntensity).mul(0.06).add(u.mid.mul(0.5))), shallowness);
    const col = mix(body, mirrored, fresnel).toVar();
    // Sun glitter: a narrow highlight broken by the ripples.
    const H = normalize(V.add(u.sunDir));
    const spec = pow(max(dot(N, H), 0), 900).mul(60).add(pow(max(dot(N, H), 0), 120).mul(1.2));
    col.addAssign(u.sunColor.mul(spec).mul(u.sunVisible));
    return col;
  })();
  // Fade out at the very edge so the bank meets the water without a seam; a darker wet line just inside.
  material.opacityNode = smoothstep(0.0, 0.35, d);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'water';
  mesh.layers.set(LAYER.NO_REFLECT);
  mesh.receiveShadow = false;
  return { mesh, mirror: mirrorNode, material };
}



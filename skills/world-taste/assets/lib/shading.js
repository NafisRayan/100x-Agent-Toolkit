// Shading for thin things: leaves (ThinMaterial) and grass blades (BladeMaterial) let sunlight through when you
// look toward the sun, which is most of what makes a backlit golden-hour field glow. Plus a shared wind field.
// MIT. From The Golden Line (sonnet-next).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, positionViewDirection, normalView, diffuseColor, dot, sin, texture,
} from 'three/tsl';

/**
 * Standard PBR plus light that passes through a leaf or blade. The extra term uses the same
 * `lightColor` as the surface, so cascaded and hill shadows kill it where they should.
 */
class ThinLightingModel extends THREE.PhysicalLightingModel {
  constructor(params) {
    super();
    this.params = params;
  }
  direct(input, builder) {
    super.direct(input, builder);
    const { lightDirection, lightColor, reflectedLight } = input;
    const { transmit, wrap = 0.18, specular = 0.12 } = this.params;
    reflectedLight.directSpecular.mulAssign(specular);
    // Looking toward the sun through the leaf, plus a soft wrap onto the side facing away from it.
    const through = positionViewDirection.dot(lightDirection.negate()).saturate().pow(3.0);
    const back = normalView.dot(lightDirection).mul(-0.7).add(0.3).saturate();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(transmit).mul(through.add(back.mul(wrap))));
  }
  indirect(builder) {
    super.indirect(builder);
    // Rough leaves have no mirror-like sky sheen at grazing angles.
    builder.context.reflectedLight.indirectSpecular.mulAssign(this.params.skySheen ?? 0.18);
  }
}

export class ThinMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(parameters) {
    super(parameters);
    this.thin = { transmit: vec3(0), wrap: 0.18 };
  }
  setupLightingModel() {
    return new ThinLightingModel(this.thin);
  }
}

/**
 * Grass and crops overlap many deep, so they skip the specular lobes and the environment lookups:
 * Lambert, the shadowed transmission term, and an analytic stand-in for the sky's ambient light.
 */
class BladeLightingModel extends THREE.LightingModel {
  constructor(params) {
    super();
    this.params = params;
  }
  direct({ lightDirection, lightColor: arriving, reflectedLight, lightNode }) {
    const { transmit, wrap = 0.2, rim = null, depth = null } = this.params;
    // A low sun barely reaches down into a standing crop: the stems and the soil lie in the shade of the
    // ears in front of them. `depth` is the share that gets through at this height.
    const lightColor = depth ? arriving.mul(depth) : arriving;
    // Rim light along the sunward edges of the crop. It is sunlight, so it belongs here, where every shadow
    // falling across the field takes it away (as an emissive term it glowed on inside the train's shadow).
    if (rim && lightNode?.light?.isDirectionalLight === true) reflectedLight.directDiffuse.addAssign(lightColor.mul(rim));
    const facing = normalView.dot(lightDirection).saturate();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(facing).mul(diffuseColor.rgb).mul(1 / Math.PI));
    const through = positionViewDirection.dot(lightDirection.negate()).saturate().pow(3.0);
    const back = normalView.dot(lightDirection).mul(-0.7).add(0.3).saturate();
    reflectedLight.directDiffuse.addAssign(lightColor.mul(transmit).mul(through.add(back.mul(wrap))));
  }
  indirect(builder) {
    const { irradiance, reflectedLight, ambientOcclusion } = builder.context;
    const sky = this.params.sky;
    const { fill = null } = this.params;           // the crop shades itself from the open sky too
    const ambient = fill ? irradiance.mul(1 / Math.PI).mul(fill) : irradiance.mul(1 / Math.PI);
    reflectedLight.indirectDiffuse.addAssign(ambient.add(sky).mul(diffuseColor.rgb).mul(ambientOcclusion));
  }
}

export class BladeMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(parameters) {
    super(parameters);
    this.thin = { transmit: vec3(0), wrap: 0.2, sky: vec3(0) };
  }
  setupEnvironment() {
    return null;
  }
  setupLightingModel() {
    return new BladeLightingModel(this.thin);
  }
}

/** Rolling gusts. `g` makes global uniforms (globals.js); `textures` from createNoiseTextures(). */
export function createWind({ g, textures }) {
  const dir = new THREE.Vector2(0.86, 0.51).normalize();
  const uniforms = {
    dir: g(dir),
    time: g(0),
    strength: g(1),
  };
  const noise = texture(textures.noise);

  /** Rolling gusts in 0..1 at a world position (xz). Advance uniforms.time each frame. */
  const gustAt = (xz) => {
    const drift = uniforms.dir.mul(uniforms.time);
    const a = noise.sample(xz.sub(drift.mul(5.2)).div(128)).level(0).g;
    const b = noise.sample(xz.sub(drift.mul(7.4)).div(32).add(vec2(0.37, 0.61))).level(0).g;
    return a.mul(0.72).add(b.mul(0.28)).sub(0.34).mul(2.6).saturate();
  };
  const swell = (xz, phase) => sin(dot(xz, uniforms.dir).mul(0.42).sub(uniforms.time.mul(2.5)).add(phase));
  return { uniforms, gustAt, swell, noise, one: float(1) };
}

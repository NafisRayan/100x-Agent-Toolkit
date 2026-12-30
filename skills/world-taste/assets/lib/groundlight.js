// MIT. From The Golden Line (sonnet-next).
// Low sun on rough ground. A flat Lambert surface under a sun eight degrees up gets almost no light, and a
// bank facing away from it gets none, so sunlit and shaded ground came out nearly alike and nothing cast
// no shadow anyone could see. Real ground is not flat: grass blades, stubble and broken stone stand up and
// catch the sun on their sides whatever way the earth under them tilts.
//
// This model adds that light on top of the standard one, and only for the sun, so it carries the cascaded
// and hill shadows with it: where the sun is hidden it all goes at once.
//   lift      the least sun-facing cosine the surface can have (0 = a smooth surface, no change)
//   glow      extra light per unit of sun colour (backlit crop, a glint on a rail), a vec3 node
//   specular  share of the mirror-like response kept. Soil, turf and loose stone are not smooth sheets:
//             seen toward a low sun the standard grazing highlight laid a pale tan veil over everything,
//             which hid the dark soil and washed the shadows out.
import * as THREE from 'three/webgpu';
import { float, normalView, diffuseColor, vec3, max } from 'three/tsl';

class SunlitGroundModel extends THREE.PhysicalLightingModel {
  constructor(params) {
    super();
    this.params = params;
  }
  direct(input, builder) {
    super.direct(input, builder);
    const { specular = null } = this.params;
    if (specular) input.reflectedLight.directSpecular.mulAssign(specular);
    // Lamps and other point lights keep plain physical shading.
    if (input.lightNode?.light?.isDirectionalLight !== true) return;
    const { lightDirection, lightColor, reflectedLight } = input;
    const { lift = null, glow = null } = this.params;
    if (lift) {
      const facing = normalView.dot(lightDirection).saturate();
      reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseColor.rgb).mul(max(float(lift).sub(facing), 0).mul(1 / Math.PI)));
    }
    if (glow) reflectedLight.directDiffuse.addAssign(lightColor.mul(vec3(glow)));
  }
  indirect(builder) {
    super.indirect(builder);
    if (this.params.specular) builder.context.reflectedLight.indirectSpecular.mulAssign(this.params.specular);
  }
}

export class SunlitGroundMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(parameters) {
    super(parameters);
    /** { lift, glow, specular } nodes; set before the first compile. */
    this.sunlit = {};
  }
  setupLightingModel() {
    return new SunlitGroundModel(this.sunlit);
  }
}

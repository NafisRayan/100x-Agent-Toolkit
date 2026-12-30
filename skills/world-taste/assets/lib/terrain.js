// Terrain: one heightfield mesh, dense near the centre of interest and coarse toward the horizon, with a ground
// material that never reads as one flat colour. Per vertex it carries an albedo and four weights
// (grass, soil, rock, wet); per pixel the material breaks those up with tiling noise at five scales, darkens
// the soil between blades near the camera, lets standing grass catch a low sun on its sides, glows along its
// edges when you look into the sun, and fills its shadows with warm light thrown back by the sunlit land.
// MIT. Material techniques from The Golden Line (sonnet-next), generalised for any heightfield.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, float, attribute, positionWorld, positionView, cameraPosition, normalGeometry, texture,
  mix, smoothstep, max, min, dot, pow, normalize, transformNormalToView, vertexColor, diffuseColor,
} from 'three/tsl';
import { SunlitGroundMaterial } from './groundlight.js';
import { lin, smoothstep as ss, clamp } from './core.js';

/** Default ground palette (sRGB hex). Swap for your direction: dry gold, wet green, snow, sand... */
export const GROUND_PALETTE = {
  grass: 0x6b7a35,      // sunlit turf, slightly yellow
  grassDry: 0x9a8a4a,   // straw-coloured patches
  grassLush: 0x47612a,  // damp hollows
  soil: 0x6a5238,
  shore: 0x5a4a38,      // wet earth at the waterline
  rock: 0x7a7468,
  forest: 0x27321f,     // canopy seen from afar, where forestAt says the slope is wooded
};

/**
 * @param heightAt   (x, z) => metres. The only required input.
 * @param size       metres across the whole mesh
 * @param segments   quads along one side (640 is ~820k triangles: fine for a mid-range GPU)
 * @param center     [x, z] where detail is densest (the place most shots look at)
 * @param waterLevel height of a lake or sea, or null. Ground near it turns to wet shore.
 * @param palette    see GROUND_PALETTE
 * @param noise      a createNoise() instance for vertex colour variation (optional)
 * @param detail     share of vertices kept evenly spaced; the rest crowd toward the centre (0.04..0.3)
 * @param forestAt   (x, z, slope) => 0..1 canopy cover, or null. Paints far slopes as forest, so mountains read as
 *                   wooded beyond the distance where real trees are worth drawing (trees as thin as a pixel streak).
 * @param castShadow false skips the terrain in the shadow cascades (fine at dusk, when a sun line shades the valley).
 */
export function createTerrain({
  heightAt, size = 3000, segments = 640, center = [0, 0], waterLevel = null,
  palette = {}, noise = null, textures, atmosphere, sunAzimuth = 0, detail = 0.08, forestAt = null, castShadow = true,
}) {
  const pal = Object.fromEntries(Object.entries({ ...GROUND_PALETTE, ...palette }).map(([k, v]) => [k, lin(v)]));
  const n = segments + 1;
  const half = size / 2;
  // Warped grid: fine spacing at the centre, coarse toward the edge (size 9000, 768 segments, detail 0.08:
  // about 0.9 m at the centre and 33 m at the edge).
  const A = detail;
  const warp = (u) => half * (A * u + (1 - A) * u * u * u);

  const pos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    const z = center[1] + warp((j / segments) * 2 - 1);
    for (let i = 0; i < n; i++) {
      const x = center[0] + warp((i / segments) * 2 - 1);
      const o = (j * n + i) * 3;
      pos[o] = x; pos[o + 1] = heightAt(x, z); pos[o + 2] = z;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const index = new Uint32Array(segments * segments * 6);
  let k = 0;
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      index[k++] = a; index[k++] = c; index[k++] = b;
      index[k++] = b; index[k++] = c; index[k++] = d;
    }
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeVertexNormals();

  // Vertex albedo and weights from height, slope and distance to the water.
  const nor = geometry.attributes.normal.array;
  const col = new Float32Array(n * n * 3);
  const wts = new Float32Array(n * n * 4);
  const tmp = [0, 0, 0];
  for (let v = 0; v < n * n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const slope = 1 - nor[v * 3 + 1];
    const broad = noise ? noise.fbm(x / 180, z / 180, 3) : 0;
    const fine = noise ? noise.fbm(x / 23, z / 23, 2) : 0;
    const rock = ss(0.18, 0.34, slope + fine * 0.06);
    const above = waterLevel === null ? 99 : y - waterLevel;
    const wet = waterLevel === null ? 0 : ss(1.4, 0.15, above);
    const shore = waterLevel === null ? 0 : ss(3.2, 0.6, above + fine * 0.8);
    const soil = clamp(ss(0.1, 0.2, slope) * (1 - rock) * 0.6 + shore * 0.8, 0, 1);
    const grass = clamp(1 - rock - soil, 0, 1);
    // grass: dry on the broad highs, lush in the hollows and near water
    const dry = ss(0.05, 0.35, broad), lush = Math.max(ss(-0.1, -0.35, broad), ss(6, 1.5, above) * 0.7);
    for (let c = 0; c < 3; c++) {
      let g = pal.grass[c] + (pal.grassDry[c] - pal.grass[c]) * dry;
      g += (pal.grassLush[c] - g) * lush;
      tmp[c] = g * grass + (shore > 0.5 ? pal.shore[c] : pal.soil[c]) * soil + pal.rock[c] * rock;
      tmp[c] *= 1 + fine * 0.25;
    }
    let f = 0;
    if (forestAt) {
      // Canopy from afar: clumps of darker and lighter crowns, never one flat green.
      f = clamp(forestAt(x, z, slope), 0, 1) * (1 - rock * 0.6);
      const clump = noise ? 0.7 + 0.6 * ss(-0.4, 0.4, noise.fbm(x / 41, z / 41, 3)) : 1;
      for (let c = 0; c < 3; c++) tmp[c] += (pal.forest[c] * clump - tmp[c]) * f;
    }
    col.set(tmp, v * 3);
    // Under the forest the turf and soil marks go (the shader's bracken, scrub and outcrops would paint over it).
    wts.set([grass * (1 - f), soil * (1 - f), rock, wet], v * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geometry.setAttribute('aWeights', new THREE.BufferAttribute(wts, 4));
  geometry.computeBoundingSphere();

  const material = createGroundMaterial({ textures, atmosphere, sunAzimuth });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  // With a sun line set (dusk), the ridges' shade comes from it, and the terrain's own shadow pass (the largest mesh,
  // drawn once per cascade) is skipped.
  mesh.castShadow = castShadow;
  mesh.name = 'terrain';

  const eps = 0.5;
  return {
    mesh,
    material,
    heightAt,
    /** Unit normal of the analytic surface. */
    normalAt(x, z, out = new THREE.Vector3()) {
      return out.set(heightAt(x - eps, z) - heightAt(x + eps, z), 2 * eps, heightAt(x, z - eps) - heightAt(x, z + eps)).normalize();
    },
    /** 0 on flat ground, about 0.3 at 45 degrees. */
    slopeAt(x, z) { return 1 - this.normalAt(x, z).y; },
  };
}

/** The ground material on its own, for any mesh that carries `color` and `aWeights` (grass, soil, rock, wet). */
export function createGroundMaterial({ textures, atmosphere, sunAzimuth = 0 }) {
  const u = atmosphere.uniforms;
  // No vertexColors flag: the albedo below reads the vertex colour itself, and the flag would multiply it in a
  // second time (albedo squared: ground near black, worst after sunset).
  const material = new SunlitGroundMaterial({ roughness: 1, metalness: 0 });
  const weights = attribute('aWeights', 'vec4');
  const noise = texture(textures.noise);
  const slopes = texture(textures.normal);
  const xz = positionWorld.xz;
  const sunFlat = vec3(Math.sin(sunAzimuth), 0, Math.cos(sunAzimuth));

  const albedo = Fn(() => {
    const grass = weights.x, soil = weights.y, rock = weights.z, wet = weights.w;
    const c = vertexColor().rgb.toVar();
    const n2 = noise.sample(xz.div(2));
    const n8 = noise.sample(xz.div(8));
    const n32 = noise.sample(xz.div(32));
    const n256 = noise.sample(xz.div(256));
    // Two lattices turned off the world axes break up the repeat of any one tile.
    const turnedA = noise.sample(vec2(xz.x.add(xz.y.mul(2)), xz.x.mul(2).sub(xz.y)).div(512));
    const turnedB = noise.sample(vec2(xz.x.mul(3).sub(xz.y), xz.x.add(xz.y.mul(3))).div(256));

    // Broad drifts of tone so no field reads as one flat colour.
    c.mulAssign(n256.r.sub(0.5).mul(0.42).add(1));
    c.mulAssign(n32.g.sub(0.5).mul(0.22).add(1));
    c.mulAssign(turnedB.g.sub(0.5).mul(0.3).add(1));

    // Grass: tufts and shadowed gaps, straw showing through in irregular patches, green in damp hollows.
    const tuft = n8.g.sub(0.5).mul(0.75).add(n2.b.sub(0.5).mul(0.8));
    c.mulAssign(float(1).add(tuft.mul(grass)));
    const strawed = turnedB.r.mul(0.62).add(turnedA.g.mul(0.38));
    c.assign(mix(c, c.mul(vec3(1.34, 1.16, 0.68)), smoothstep(0.5, 0.72, strawed).mul(grass).mul(0.6)));
    const green = smoothstep(0.53, 0.72, turnedA.r).mul(grass).mul(0.5);
    c.assign(mix(c, c.mul(vec3(0.74, 0.9, 0.62)), green));

    // Tussocks and thin places a few metres across, which still read at half a kilometre.
    const tussock = noise.sample(vec2(xz.x.add(xz.y), xz.y.sub(xz.x)).div(64)).b;
    const thin = noise.sample(vec2(xz.x.mul(2).add(xz.y), xz.y.mul(2).sub(xz.x)).div(128)).g;
    c.mulAssign(float(1).add(tussock.sub(0.5).mul(grass).mul(0.55)));
    c.assign(mix(c, c.mul(vec3(0.68, 0.66, 0.55)), smoothstep(0.58, 0.74, thin).mul(grass).mul(0.6)));

    // Rough hillsides are a patchwork: rust bracken, dark olive scrub, and rock showing through the turf.
    const steep = smoothstep(0.03, 0.16, float(1).sub(normalGeometry.y)).mul(min(grass.add(soil), 1)).toVar();
    const bracken = smoothstep(0.52, 0.66, turnedB.r.mul(0.55).add(tussock.mul(0.45)));
    c.assign(mix(c, vec3(0.17, 0.082, 0.021).mul(n8.g.add(0.5)), bracken.mul(steep).mul(0.7)));
    const scrub = smoothstep(0.55, 0.68, thin.mul(0.5).add(n32.g.mul(0.5)));
    c.assign(mix(c, vec3(0.036, 0.047, 0.013).mul(n8.b.mul(1.4).add(0.35)), scrub.mul(steep).mul(0.8)));
    const outcrop = smoothstep(0.62, 0.76, turnedA.g.mul(0.6).add(turnedB.r.mul(0.4)));
    c.assign(mix(c, vec3(0.2, 0.18, 0.15).mul(n8.a.mul(1.1).add(0.35)), outcrop.mul(steep).mul(0.8)));

    // Soil: clods and pebbles in two sizes.
    const pebble = noise.sample(xz.div(4)).a;
    c.mulAssign(mix(float(1), pebble.mul(0.6).add(0.75), soil));
    c.mulAssign(float(1).add(n2.a.sub(0.5).mul(soil).mul(0.4)));

    // Rock: bedding planes stretched along the slope, with lichen-pale faces.
    const bed = noise.sample(vec2(xz.x.add(xz.y).div(64), positionWorld.y.div(8))).g;
    c.assign(mix(c, c.mul(bed.mul(1.5).add(0.25)), rock));
    c.assign(mix(c, vec3(0.21, 0.2, 0.17), smoothstep(0.62, 0.86, n8.r).mul(rock).mul(0.45)));

    // Seen close, the soil between the blades lies in their shade: darker and greener than turf seen from
    // afar, so the gaps read as depth rather than as bare sand.
    const under = grass.mul(smoothstep(75, 24, positionView.z.negate()));
    c.mulAssign(mix(vec3(1), vec3(0.6, 0.62, 0.5), under));

    c.mulAssign(float(1).sub(wet.mul(0.45)));
    return c;
  })();
  material.colorNode = albedo;
  material.roughnessNode = float(1).sub(weights.w.mul(0.5));

  material.normalNode = Fn(() => {
    const near = smoothstep(320, 30, positionView.z.negate());
    const a = slopes.sample(xz.div(8)).xy.sub(0.5);
    const b = slopes.sample(xz.div(64)).xy.sub(0.5);
    const rough = float(0.55).add(weights.z.mul(1.4));
    const n = normalGeometry.toVar();
    n.addAssign(vec3(a.x, 0, a.y).mul(near).mul(rough).add(vec3(b.x, 0, b.y).mul(rough).mul(0.55)));
    // Standing grass catches a low sun on its sides, so lean the shading toward it.
    n.addAssign(sunFlat.mul(weights.x.mul(0.33)));
    return transformNormalToView(normalize(n));
  })();

  // The low sun catches whatever stands up from the ground: blades over turf, the faces of loose stones.
  material.sunlit.lift = mix(float(0.13), float(0.4), weights.x).mul(float(1).sub(weights.z)).mul(float(1).sub(weights.w.mul(0.6)));
  // Only wet ground keeps a real sheen; dry turf seen toward a low sun must not go milky.
  material.sunlit.specular = mix(float(0.07), float(1), weights.w);
  // Looking into the sun, grass glows along its edges. It is the sun's own light, so shadows take it away.
  const toEye = normalize(cameraPosition.sub(positionWorld));
  const into = pow(max(dot(toEye.negate(), u.sunDir), 0), 5);
  material.sunlit.glow = diffuseColor.rgb.mul(into.mul(weights.x.mul(0.6)).mul(0.11)).mul(u.sunVisible);

  // Warm light thrown back by the sunlit land all round, so ground in shadow keeps its own colour. Below the sun
  // line nothing near is sunlit, so the bounce goes too and the shade stays blue.
  material.emissiveNode = albedo.mul(u.bounce).mul(0.75).mul(atmosphere.sunlineAt);
  material.aoNode = u.groundFill;
  return material;
}

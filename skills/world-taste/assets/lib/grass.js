// Grass: real blades around the place the cameras look at, on top of the terrain's own tuft texture.
// Tiles of instanced blades, dense near the centre and thinning (with taller, wider blades) toward a ragged
// edge where the terrain material takes over, so there is never a hard circle. Blades bend in rolling gusts,
// each with its own phase; the sun shines through them when you look toward it; their roots sit in their own
// shade and their tips catch a low sun.
// MIT. Lighting from The Golden Line (sonnet-next); placement simplified to static tiles.
import * as THREE from 'three/webgpu';
import {
  Fn, vec3, float, attribute, positionWorld, cameraPosition, normalize, dot, mix, smoothstep, pow, sin, cos,
  transformNormalToView,
} from 'three/tsl';
import { BladeMaterial } from './shading.js';
import { Rng, lin, smoothstep as ss } from './core.js';
import { LAYER } from './globals.js';

/** Blade colours (sRGB hex): root in shade, sunlit middle, pale tip, and a dry variant mixed in by noise. */
export const GRASS_PALETTE = { root: 0x2c3814, mid: 0x6f7d34, tip: 0xc2b46a, dry: 0xa48f52 };

const SEGMENTS = 4;

function bladeGeometry() {
  // One blade, y = height fraction 0..1, x = side -1..1. Shaped in the vertex shader.
  const pos = [], h = [], idx = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const f = i / SEGMENTS;
    pos.push(-1, f, 0, 1, f, 0);
    h.push(f, -1, f, 1);
  }
  pos.push(0, 1, 0); h.push(1, 0);
  for (let i = 0; i < SEGMENTS - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const t = (SEGMENTS - 1) * 2;
  idx.push(t, t + 1, t + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(h, 2));
  g.setIndex(idx);
  return g;
}

/**
 * @param heightAt   (x, z) => metres
 * @param densityAt  (x, z) => 0..1, where grass grows (0 under water, on rock, on paths). Default everywhere.
 * @param center     [x, z] of the grass patch
 * @param radius     metres; past this the terrain material carries the grass alone
 * @param density    blades per square metre at the centre
 * @param height     blade height in metres at the centre [min, max]
 */
export function createGrass({
  heightAt, densityAt = () => 1, center = [0, 0], radius = 70, density = 36, height = [0.35, 0.75],
  palette = {}, atmosphere, wind, noise = null, seed = 7, tile = 8,
}) {
  const pal = Object.fromEntries(Object.entries({ ...GRASS_PALETTE, ...palette }).map(([k, v]) => [k, new THREE.Vector3(...lin(v))]));
  const u = atmosphere.uniforms;
  const group = new THREE.Group();
  group.name = 'grass';
  const rng = new Rng(seed);
  const geometry = bladeGeometry();
  const material = createBladeMaterial({ pal, u, wind, lit: atmosphere.sunlineAt });

  const tiles = Math.ceil((radius * 2) / tile);
  let total = 0;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = center[0] - radius + tx * tile, z0 = center[1] - radius + ty * tile;
      const cx = x0 + tile / 2, cz = z0 + tile / 2;
      const d = Math.hypot(cx - center[0], cz - center[1]);
      if (d > radius + tile) continue;
      // Fewer blades with distance, each a little bigger so the cover holds.
      const falloff = 1 / (1 + (d / 18) ** 2);
      const count = Math.round(density * tile * tile * Math.max(falloff, 0.05));
      const roots = [], shapes = [];
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < count; i++) {
        const x = x0 + rng.next() * tile, z = z0 + rng.next() * tile;
        const r = Math.hypot(x - center[0], z - center[1]);
        // Ragged edge: the radius wanders by a quarter with noise, and blades shrink before they stop.
        const wobble = noise ? noise.fbm(x / 30, z / 30, 2) * 0.5 : 0;
        const edge = 1 - ss(radius * (0.55 + wobble * 0.5), radius * (0.95 + wobble * 0.3), r);
        const grow = densityAt(x, z) * edge;
        if (grow <= 0.02 || rng.next() > grow * 1.15) continue;
        const clump = noise ? noise.fbm(x / 6, z / 6, 2) * 0.5 + 0.5 : rng.next();
        const scale = 1 + Math.min(d / 60, 1) * 0.5;
        const hgt = (height[0] + (height[1] - height[0]) * clump * rng.next() ** 0.5) * scale * (0.35 + 0.65 * grow);
        const y = heightAt(x, z) - 0.04;
        roots.push(x, y, z, rng.next() * Math.PI * 2);
        shapes.push(hgt, (0.022 + rng.next() * 0.018) * scale, 0.15 + rng.next() * 0.45, clump * 0.6 + rng.next() * 0.4);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y + hgt);
      }
      const n = roots.length / 4;
      if (!n) continue;
      const g = geometry.clone();
      g.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(roots), 4));
      g.setAttribute('aShape', new THREE.InstancedBufferAttribute(new Float32Array(shapes), 4));
      g.instanceCount = n;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (minY + maxY) / 2, cz), Math.hypot(tile, tile, maxY - minY) / 2 + 1);
      g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, minY, z0), new THREE.Vector3(x0 + tile, maxY, z0 + tile));
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.layers.set(LAYER.NO_REFLECT);
      group.add(mesh);
      total += n;
    }
  }
  console.log(`[grass] ${total} blades in ${group.children.length} tiles`);
  return { group, material, count: total };
}

function createBladeMaterial({ pal, u, wind, lit }) {
  const m = new BladeMaterial({ side: THREE.DoubleSide });
  const blade = attribute('aBlade', 'vec2');
  const root = attribute('aRoot', 'vec4');
  const shape = attribute('aShape', 'vec4');
  const h = blade.x, side = blade.y;

  // Shape: taper, lean, and bend in the wind, more at the tip than the root.
  m.positionNode = Fn(() => {
    const yaw = root.w;
    const across = vec3(cos(yaw), 0, sin(yaw));
    const facing = vec3(sin(yaw).negate(), 0, cos(yaw));
    const gust = wind.gustAt(root.xz);
    const sway = wind.swell(root.xz, shape.w.mul(6.28)).mul(0.12);
    const flutter = sin(wind.uniforms.time.mul(float(3.1).add(shape.w.mul(2))).add(shape.w.mul(40))).mul(0.05);
    const bend = shape.z.add(gust.mul(0.75).mul(wind.uniforms.strength)).add(sway).add(flutter).toVar();
    const curve = h.mul(h);
    const w = shape.y.mul(pow(float(1).sub(h), 0.7)).mul(side);
    const leanDir = normalize(mix(facing, vec3(wind.uniforms.dir.x, 0, wind.uniforms.dir.y), gust.mul(0.8).add(0.2)));
    const along = leanDir.mul(bend.mul(curve).mul(shape.x));
    const up = h.mul(shape.x).mul(float(1).sub(bend.mul(bend).mul(curve).mul(0.35)));
    return root.xyz.add(across.mul(w)).add(along).add(vec3(0, up, 0));
  })();

  // Mostly up-facing normals: a lawn shades like a surface, not like a heap of paper strips.
  m.normalNode = Fn(() => {
    const yaw = root.w;
    const facing = vec3(sin(yaw).negate(), 0, cos(yaw));
    return transformNormalToView(normalize(facing.mul(0.35).add(vec3(0, 1, 0))));
  })();

  const color = Fn(() => {
    const dryness = smoothstep(0.55, 0.95, shape.w);
    const base = mix(vec3(pal.mid), vec3(pal.dry), dryness.mul(0.7)).toVar();
    const c = mix(vec3(pal.root), base, smoothstep(0.0, 0.55, h)).toVar();
    c.assign(mix(c, vec3(pal.tip), smoothstep(0.6, 1.0, h).mul(0.55)));
    return c.mul(shape.w.sub(0.5).mul(0.3).add(1));
  })();
  m.colorNode = color;
  // The blades shade their own feet.
  m.aoNode = mix(float(0.42), float(1), smoothstep(0.0, 0.7, h));

  // Below the sun line (dusk) the meadow is in shade: none of the sun's warm terms reach it.
  const into = pow(dot(normalize(positionWorld.sub(cameraPosition)), u.sunDir).saturate(), 4);
  const lowSun = smoothstep(0.2, 0.03, u.sunDir.y).mul(1.5).add(1);
  const sky = mix(u.mid, u.zenith, 0.2).mul(0.5).add(u.horizonSun.mul(u.sunVisible.mul(0.1).add(0.1)).add(u.bounce.mul(1.4)).mul(lit)).mul(u.groundFill);
  const rim = color.mul(vec3(1.7, 1.28, 0.46)).mul(u.sunVisible.mul(0.2)).mul(into).mul(pow(h, 2.6)).mul(0.4).mul(lowSun).mul(lit);
  const glow = pow(h, 2.0).mul(0.5);
  m.thin = {
    transmit: color.mul(vec3(1.35, 1.12, 0.5)).mul(glow).mul(u.lamps.mul(0.78).oneMinus()).mul(lit),
    wrap: 0.24,
    sky,
    rim,
    depth: mix(float(0.45), float(1), smoothstep(0.1, 0.8, h)),
    fill: u.groundFill.mul(0.5).add(0.5),
  };
  m.emissiveNode = color.mul(mix(u.mid, u.horizonSun, u.sunVisible.mul(0.45).mul(lit))).mul(0.2).mul(h.mul(0.8).add(0.2)).mul(u.groundFill);
  m.receivedShadowPositionNode = positionWorld.add(vec3(0, 0.07, 0));
  return m;
}

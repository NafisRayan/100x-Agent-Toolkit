// Trees: procedural conifers and broadleaves, grown once as a few prototypes and drawn instanced. Trunks are
// swept tubes; crowns are leaf cards painted on a canvas at load (no image files). Crowns shade as one volume
// (each card's normal points out from the crown's centre, the trick that makes card trees read as solid),
// let the sun through when you look toward it, and sway a little in the wind, each tree on its own phase.
// MIT. Shading ideas from The Golden Line (sonnet-next); geometry rewritten small for reuse.
import * as THREE from 'three/webgpu';
import {
  Fn, vec3, vec4, float, attribute, texture, uv, positionLocal, normalize, mix, smoothstep, sin, instanceIndex, hash,
  transformNormalToView, max, fwidth, positionWorld, cameraPosition, dot, pow, normalGeometry, positionGeometry,
  dFdx, dFdy, length, log2,
} from 'three/tsl';
import { ThinMaterial } from './shading.js';
import { Rng, lin } from './core.js';

/** Species presets. Colours are sRGB hex; sizes in metres before per-tree scale. */
export const SPECIES = {
  pine: { kind: 'conifer', height: [14, 22], crown: 0.72, radius: 0.2, leaf: 0x3a4a26, leafDry: 0x5d5a2c, bark: 0x5a4636 },
  spruce: { kind: 'conifer', height: [10, 18], crown: 0.86, radius: 0.24, leaf: 0x26361f, leafDry: 0x3a4628, bark: 0x4a3a2e },
  birch: { kind: 'broadleaf', height: [9, 14], crown: 0.6, radius: 0.13, leaf: 0x7f8a3a, leafDry: 0xb59a48, bark: 0xcfc8b8 },
  oak: { kind: 'broadleaf', height: [10, 15], crown: 0.65, radius: 0.32, leaf: 0x4e5e2a, leafDry: 0x7a7334, bark: 0x5b4d3f },
};

// ------------------------------------------------------------------ leaf textures (canvas, once)
function leafTexture(kind, seed) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const rng = new Rng(seed);
  x.clearRect(0, 0, size, size);
  // Grey-scale shade in RGB (tinted per species in the shader), coverage in alpha.
  if (kind === 'conifer') {
    // A drooping spray: a twig with needles both sides, several twigs fanned.
    for (let t = 0; t < 9; t++) {
      const ox = size * (0.15 + rng.next() * 0.7), oy = size * (0.08 + rng.next() * 0.25);
      const ang = Math.PI / 2 + (rng.next() - 0.5) * 0.9, len = size * (0.45 + rng.next() * 0.35);
      for (let i = 0; i < 70; i++) {
        const f = i / 70, px = ox + Math.cos(ang) * len * f, py = oy + Math.sin(ang) * len * f;
        for (const s of [-1, 1]) {
          const a = ang + s * (0.9 + rng.next() * 0.4), l = size * 0.06 * (1 - f * 0.5);
          const v = 90 + rng.next() * 120;
          x.strokeStyle = `rgba(${v},${v},${v},1)`;
          x.lineWidth = 2.2;
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
        }
      }
    }
  } else {
    // A cluster of leaves, darker toward the middle where they shade each other.
    for (let i = 0; i < 260; i++) {
      const r = Math.sqrt(rng.next()) * size * 0.42;
      const a = rng.next() * Math.PI * 2;
      const px = size / 2 + Math.cos(a) * r, py = size / 2 + Math.sin(a) * r;
      const v = Math.round(110 + (r / (size * 0.42)) * 100 + rng.next() * 40);
      x.fillStyle = `rgba(${v},${v},${v},1)`;
      x.save(); x.translate(px, py); x.rotate(rng.next() * Math.PI * 2);
      x.beginPath(); x.ellipse(0, 0, size * 0.035, size * 0.018, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  return tex;
}

// ------------------------------------------------------------------ geometry
class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.crown = []; this.idx = []; this.n = 0; }
  vert(p, n, u, v, crown) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.crown.push(crown.x, crown.y, crown.z, crown.w ?? 1);
    return this.n++;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCrown', new THREE.Float32BufferAttribute(this.crown, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Tube along points with radii; 7 sides is plenty at a distance. */
function tube(geo, pts, radii, sides = 7) {
  const base = geo.n;
  const crown = { x: 0, y: 0, z: 0, w: 0 };
  for (let i = 0; i < pts.length; i++) {
    const t = (i < pts.length - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
    const a = Math.abs(t.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
    const b1 = a.clone().cross(t).normalize(), b2 = t.clone().cross(b1);
    for (let s = 0; s <= sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      const n = b1.clone().multiplyScalar(Math.cos(ang)).add(b2.clone().multiplyScalar(Math.sin(ang)));
      geo.vert(pts[i].clone().addScaledVector(n, radii[i]), n, s / sides, i / (pts.length - 1), crown);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = base + i * (sides + 1) + s, b = a + sides + 1;
      geo.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

/** A leaf card centred at p, facing roughly `out`, tilted and spun; `crown` is the volume centre for shading. */
function card(geo, p, out, size, rng, crown, droop = 0) {
  const n = out.clone().add(V((rng.next() - 0.5) * 0.8, (rng.next() - 0.2) * 0.8, (rng.next() - 0.5) * 0.8)).normalize();
  const a = Math.abs(n.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0);
  const right = a.clone().cross(n).normalize();
  const up = n.clone().cross(right).normalize();
  const spin = rng.next() * Math.PI * 2;
  const r = right.clone().multiplyScalar(Math.cos(spin)).addScaledVector(up, Math.sin(spin)).multiplyScalar(size / 2);
  const u2 = up.clone().multiplyScalar(Math.cos(spin)).addScaledVector(right, -Math.sin(spin)).multiplyScalar(size / 2);
  u2.y -= droop * size * 0.3;
  const i = geo.vert(p.clone().sub(r).sub(u2), n, 0, 0, crown);
  geo.vert(p.clone().add(r).sub(u2), n, 1, 0, crown);
  geo.vert(p.clone().add(r).add(u2), n, 1, 1, crown);
  geo.vert(p.clone().sub(r).add(u2), n, 0, 1, crown);
  geo.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
}

/** Grows one prototype of height 1 (scaled per instance). Returns { trunk, leaves } geometries. */
/** sparse = 1 for the near model; below 1 for a far model with fewer, bigger cards and a plainer trunk. */
function grow(spec, seed, sparse = 1) {
  const rng = new Rng(seed);
  const sides = sparse < 1 ? 4 : 7;
  const enlarge = 1 / Math.sqrt(sparse);
  const bark = new Geo(), leaves = new Geo();
  const H = 1;
  const lean = V((rng.next() - 0.5) * 0.04, 0, (rng.next() - 0.5) * 0.04);
  const spine = [], radii = [];
  for (let i = 0; i <= 6; i++) {
    const f = i / 6;
    spine.push(V(lean.x * f * f + (rng.next() - 0.5) * 0.006, f * H, lean.z * f * f + (rng.next() - 0.5) * 0.006));
    radii.push(spec.radius * 0.06 * (1 - f * 0.85) + 0.002);
  }
  tube(bark, spine, radii, sides);
  const crownBase = H * (1 - spec.crown);
  if (spec.kind === 'conifer') {
    // Whorls of drooping sprays, wide at the bottom, narrowing to a spire. Normals point out from the axis.
    const tiers = 14;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const y = crownBase + f * (H - crownBase) * 0.96;
      const reach = (1 - f) ** 0.9 * 0.2 + 0.02;
      const cards = Math.max(2, Math.round((5 + (1 - f) * 7) * sparse));
      for (let k = 0; k < cards; k++) {
        const a = (k / cards) * Math.PI * 2 + rng.next() * 0.6 + t;
        const out = V(Math.cos(a), -0.15, Math.sin(a));
        const r = reach * (0.45 + rng.next() * 0.6);
        const p = V(Math.cos(a) * r, y - r * 0.25, Math.sin(a) * r);
        card(leaves, p, out, (reach * 1.25 + 0.05) * enlarge, rng, { x: 0, y: y + 0.04, z: 0, w: f }, 0.6);
      }
    }
  } else {
    // A few limbs from the upper trunk, each carrying a ball of leaf clusters; plus a ball at the top.
    const balls = [];
    const limbs = 4 + Math.floor(rng.next() * 3);
    for (let l = 0; l < limbs; l++) {
      const f = 0.25 + (l / limbs) * 0.6;
      const y0 = crownBase + f * (H - crownBase) * 0.7;
      const a = rng.next() * Math.PI * 2;
      const len = 0.12 + rng.next() * 0.12;
      const tip = V(Math.cos(a) * len, y0 + len * 0.9, Math.sin(a) * len);
      if (sparse === 1) tube(bark, [V(0, y0, 0), V(tip.x * 0.5, (y0 + tip.y) / 2 + 0.02, tip.z * 0.5), tip], [radii[3] * 0.55, radii[3] * 0.35, 0.002], 5);
      balls.push([tip, 0.1 + rng.next() * 0.06]);
    }
    balls.push([V(0, H * 0.9, 0), 0.14]);
    const crownC = V(0, crownBase + (H - crownBase) * 0.55, 0);
    for (const [c, r] of balls) {
      const count = Math.max(3, Math.round(r * 260 * sparse));
      for (let k = 0; k < count; k++) {
        const d = V(rng.next() * 2 - 1, rng.next() * 2 - 1, rng.next() * 2 - 1).normalize();
        const p = c.clone().addScaledVector(d, r * Math.cbrt(rng.next()));
        const out = p.clone().sub(crownC).normalize();
        card(leaves, p, out, (0.13 + rng.next() * 0.06) * enlarge, rng, { x: crownC.x, y: crownC.y, z: crownC.z, w: (p.y - crownBase) / (H - crownBase) });
      }
    }
  }
  return { trunk: bark.build(), leaves: leaves.build() };
}

/**
 * The far model: a closed, jagged crown with no cards (40-100 triangles against several hundred). From a few
 * hundred metres a forest of these reads as continuous woods, casts cheap shadows and reflects without alpha noise.
 */
function solid(spec, seed) {
  const rng = new Rng(seed);
  const bark = new Geo(), leaves = new Geo();
  const H = 1, crownBase = H * (1 - spec.crown);
  tube(bark, [V(0, 0, 0), V(0, crownBase + 0.1, 0)], [spec.radius * 0.06, spec.radius * 0.04], 3);
  const sides = 9;
  if (spec.kind === 'conifer') {
    // Three overlapping skirts, each a cone with a ragged drooping hem, narrowing to the spire.
    for (let t = 0; t < 3; t++) {
      const y0 = crownBase + t * (H - crownBase) * 0.27, y1 = y0 + (H - crownBase) * (0.52 - t * 0.04);
      const r = 0.21 * (1 - t * 0.27);
      const f = (y0 - crownBase) / (H - crownBase);
      const crown = { x: 0, y: (y0 + y1) / 2, z: 0, w: f };
      const apex = leaves.vert(V(0, t === 2 ? H : y1, 0), V(0, 1, 0), 0.5, 1 + t, crown);
      const ring = [];
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2 + t * 0.7;
        const rr = r * (k % 2 ? 0.72 : 1) * (0.9 + rng.next() * 0.2);
        const droop = k % 2 ? 0 : r * 0.35;
        ring.push(leaves.vert(V(Math.cos(a) * rr, y0 - droop, Math.sin(a) * rr), V(Math.cos(a), 0.55, Math.sin(a)).normalize(), k / sides * 3, t, crown));
      }
      for (let k = 0; k < sides; k++) leaves.idx.push(ring[k], apex, ring[k + 1]);
    }
  } else {
    // A lumpy ellipsoid: latitude rings with per-vertex bulges, so the outline is never a smooth ball.
    const cy = crownBase + (H - crownBase) * 0.55, ry = (H - crownBase) * 0.55, rx = 0.26;
    const crown = { x: 0, y: cy, z: 0, w: 0.5 };
    const rows = 5, grid = [];
    for (let i = 0; i <= rows; i++) {
      const phi = (i / rows) * Math.PI;
      const row = [];
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const bulge = k === sides ? grid[i]?.[0]?.bulge ?? 1 : 0.82 + rng.next() * 0.3;
        const d = V(Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a));
        const pnt = V(d.x * rx * bulge, cy + d.y * ry * bulge, d.z * rx * bulge);
        row.push({ i: leaves.vert(pnt, d, k / sides * 3, i / rows * 2, { ...crown, w: (pnt.y - crownBase) / (H - crownBase) }), bulge });
      }
      row[sides].bulge = row[0].bulge;
      grid.push(row);
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
      const a = grid[i][k].i, b = grid[i + 1][k].i, c = grid[i][k + 1].i, d = grid[i + 1][k + 1].i;
      leaves.idx.push(a, c, b, c, d, b);
    }
  }
  return { trunk: bark.build(), leaves: leaves.build() };
}

// ------------------------------------------------------------------ materials
function barkMaterial(spec) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 });
  const base = new THREE.Color(spec.bark);
  // Darker toward the root, with vertical streaks.
  m.colorNode = vec3(base.r, base.g, base.b).mul(mix(float(0.55), float(1), smoothstep(0, 0.4, uv().y)))
    .mul(sin(uv().x.mul(43).add(sin(uv().y.mul(17)).mul(2))).mul(0.12).add(0.94));
  return m;
}

function leafMaterial(spec, map, atmosphere, wind, solidCrown = false) {
  const u = atmosphere.uniforms;
  const m = new ThinMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  const crown = attribute('aCrown', 'vec4');
  const tex = texture(map, uv());
  const leaf = new THREE.Vector3(...lin(spec.leaf)), dry = new THREE.Vector3(...lin(spec.leafDry));
  const own = hash(instanceIndex.add(7));
  // Sunlit top of the crown a little yellower; each tree its own shade.
  const tint = mix(vec3(leaf), vec3(dry), crown.w.mul(0.35).add(own.mul(0.35)));
  const shade = tex.r.mul(1.1).add(0.25);
  // Mipmaps average the leaf alpha down with distance, so an alpha-tested crown thins to nothing and leaves its
  // trunk standing alone (a forest of pixel streaks). Scale alpha up by the mip level to keep the crown's coverage,
  // then sharpen the edge to one pixel.
  const texel = uv().mul(map.image.width);
  const mip = max(log2(max(length(dFdx(texel)), length(dFdy(texel)))), 0);
  const a = tex.a.mul(mip.mul(0.25).add(1));
  const alpha = a.sub(0.45).div(max(fwidth(a), 0.03)).add(0.5).saturate();
  m.colorNode = vec4(tint.mul(shade).mul(mix(float(0.55), float(1), smoothstep(0, 0.6, crown.w))), solidCrown ? float(1) : alpha);
  m.alphaTest = solidCrown ? 0 : 0.5;
  // No alphaToCoverage: the water's mirror renders without MSAA, and there it turned every crown into bright
  // speckles across the reflection. The sharpened alpha above keeps edges clean enough under MSAA anyway.
  m.alphaToCoverage = false;
  if (solidCrown) m.side = THREE.FrontSide;
  // Out from the crown's centre, a little of the card's own facing kept for texture. positionGeometry is the
  // prototype's own space (trees are not rotated, so it is world-aligned); positionLocal inside an instanced
  // mesh is already moved and scaled by the instance.
  m.normalNode = transformNormalToView(normalize(positionGeometry.sub(crown.xyz).normalize().mul(0.8).add(normalGeometry.mul(0.2))));
  // Sway in metres: the crown moves more than the trunk, each tree on its own phase.
  m.positionNode = Fn(() => {
    const t = wind.uniforms.time;
    const phase = own.mul(6.28);
    const y = positionGeometry.y;
    const amp = y.mul(y).mul(0.16).mul(wind.uniforms.strength);
    const dx = sin(t.mul(0.9).add(phase)).mul(amp).add(sin(t.mul(2.3).add(phase.mul(3)).add(positionGeometry.x.mul(9))).mul(amp.mul(0.25)));
    return positionLocal.add(vec3(dx.mul(wind.uniforms.dir.x), 0, dx.mul(wind.uniforms.dir.y)));
  })();
  const into = pow(dot(normalize(positionWorld.sub(cameraPosition)), u.sunDir).saturate(), 3);
  m.thin = { transmit: vec3(tint).mul(vec3(1.4, 1.25, 0.6)).mul(0.55).mul(into.mul(0.6).add(0.4)), wrap: 0.22 };
  m.aoNode = mix(float(0.5), float(1), smoothstep(0, 0.8, crown.w));
  return m;
}

// ------------------------------------------------------------------ public
/**
 * @param trees   [{ x, z, species: 'pine'|'spruce'|'birch'|'oak'|custom, scale? }]
 * @param heightAt (x, z) => metres
 * @param species  extra or overriding species presets
 * @param variants prototypes per species (each grown from its own seed)
 * @param lod      { center: [x, z], distance, solid, centers: [[x, z, distance?, solid?], ...] }: past `distance`
 *                 from the centre trees use a mid model with about a third of the cards; past `solid` (default
 *                 2 x distance) a closed low-poly crown. A tree takes the finest tier any centre gives it. Add each
 *                 camera position to `centers` with small rings (say 80 and 250 m): a tier picked from one world
 *                 centre alone puts low-poly crowns right in front of a camera that stands far from it.
 */
export function createTrees({ trees, heightAt, atmosphere, wind, species = {}, variants = 3, seed = 3, lod = null, farShadows = true }) {
  const all = { ...SPECIES, ...species };
  const group = new THREE.Group();
  group.name = 'trees';
  const rng = new Rng(seed);
  const maps = { conifer: leafTexture('conifer', seed + 1), broadleaf: leafTexture('broadleaf', seed + 2) };
  const buckets = new Map();
  for (const t of trees) {
    const tier = ([cx, cz, near = lod.distance, solid = lod.solid ?? lod.distance * 2]) => {
      const d = Math.hypot(t.x - cx, t.z - cz);
      return d > solid ? 2 : d > near ? 1 : 0;
    };
    const far = !lod ? 0 : Math.min(...[lod.center, ...(lod.centers ?? [])].filter(Boolean).map(tier));
    const key = `${t.species}:${Math.floor(rng.next() * variants)}:${far}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(t);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const color = new THREE.Color();
  const materials = new Map();
  for (const [key, list] of buckets) {
    const [name, variant, far] = key.split(':');
    const spec = all[name];
    if (!spec) throw new Error(`unknown tree species ${name}`);
    const protoSeed = seed * 101 + Number(variant) * 17 + name.length;
    const { trunk, leaves } = far === '2' ? solid(spec, protoSeed) : grow(spec, protoSeed, far === '1' ? 0.45 : 1);
    const mats = materials.get(name) ?? materials.set(name, [barkMaterial(spec), leafMaterial(spec, maps[spec.kind], atmosphere, wind),
      leafMaterial(spec, maps[spec.kind], atmosphere, wind, true)]).get(name);
    const [barkMat, cardMat, solidMat] = mats;
    const leafMat = far === '2' ? solidMat : cardMat;
    const trunkMesh = new THREE.InstancedMesh(trunk, barkMat, list.length);
    const leafMesh = new THREE.InstancedMesh(leaves, leafMat, list.length);
    list.forEach((t, i) => {
      const h = (spec.height[0] + (spec.height[1] - spec.height[0]) * rng.next()) * (t.scale ?? 1);
      const w = h * (0.85 + rng.next() * 0.3);   // crowns vary in width as well as height
      p.set(t.x, heightAt(t.x, t.z) - 0.15, t.z);
      s.set(w, h, w);
      q.identity();   // not rotated: crown normals are in local space, and variants give the variety
      m4.compose(p, q, s);
      trunkMesh.setMatrixAt(i, m4);
      leafMesh.setMatrixAt(i, m4);
      color.setScalar(0.85 + rng.next() * 0.3);
      leafMesh.setColorAt(i, color);
    });
    for (const mesh of [trunkMesh, leafMesh]) {
      // Trunks past the near ring are hidden by their crowns; the cards of mid trees are the costliest thing
      // to draw into four shadow cascades and add nothing at that distance, so only near trees and solid crowns cast.
      // farShadows false drops the solid crowns too (at dusk, under a sun line, they stand in shade anyway).
      mesh.castShadow = far === '0' || (farShadows && far === '2' && mesh === leafMesh);
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  console.log(`[trees] ${trees.length} trees, ${group.children.length / 2} prototypes`);
  return { group };
}

/**
 * Scatter tree positions over an area in clumps and clearings, never in a grid.
 * @param accept (x, z) => probability 0..1 of a tree here (0 on water, roads, rock...)
 * @param pick   (x, z, rng) => species name
 */
// clumping 1 groups trees into stands with clearings between (open country); toward 0 the woods close into
// continuous forest, every accepted spot about equally likely to hold a tree.
export function scatterTrees({ bounds: [x0, z0, x1, z1], spacing = 9, accept, pick, noise, seed = 5, clumping = 1 }) {
  const rng = new Rng(seed);
  const out = [];
  for (let z = z0; z < z1; z += spacing) {
    for (let x = x0; x < x1; x += spacing) {
      const px = x + (rng.next() - 0.5) * spacing * 1.6, pz = z + (rng.next() - 0.5) * spacing * 1.6;
      const clump = noise ? noise.fbm(px / 140, pz / 140, 3) * 0.9 + 0.5 : 0.5;
      if (rng.next() > accept(px, pz) * (1 + (clump * 1.6 - 1) * clumping)) continue;
      out.push({ x: px, z: pz, species: pick(px, pz, rng), scale: 0.75 + rng.next() * 0.5 });
    }
  }
  return out;
}

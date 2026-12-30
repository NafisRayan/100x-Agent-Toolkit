// MIT. From The Golden Line (sonnet-next).
// Tileable noise baked once at start-up. Sampling a mipmapped texture is far cheaper and cleaner
// than evaluating fractal noise per pixel. About 0.2 s on the CPU, done once.
//
// World-space users MUST pick tile sizes that divide 1024 m, so the floating origin never shifts a pattern.
import * as THREE from 'three/webgpu';
import { mulberry32 } from './core.js';

const SIZE = 512;

function lattice(period, seed) {
  const rand = mulberry32(seed);
  const v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = rand();
  return v;
}

function periodicValue(table, period, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = ((xi % period) + period) % period, y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = table[y0 * period + x0], b = table[y0 * period + x1];
  const c = table[y1 * period + x0], d = table[y1 * period + x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal sum over one tile; `base` is the number of cells across the tile at the first octave. */
function fbmField(base, octaves, gain, seed) {
  const tables = [];
  for (let o = 0; o < octaves; o++) tables.push(lattice(base << o, seed + o * 101));
  const out = new Float32Array(SIZE * SIZE);
  let min = 1e9, max = -1e9;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let sum = 0, amp = 1, norm = 0;
      for (let o = 0; o < octaves; o++) {
        const period = base << o;
        sum += amp * periodicValue(tables[o], period, (x / SIZE) * period, (y / SIZE) * period);
        norm += amp; amp *= gain;
      }
      const v = sum / norm;
      out[y * SIZE + x] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - min) / (max - min);
  return out;
}

/** Tileable cellular noise: distance to the nearest jittered point, 0 at the point. */
function cellField(cells, seed) {
  const rand = mulberry32(seed);
  const pts = new Float32Array(cells * cells * 2);
  for (let i = 0; i < pts.length; i++) pts[i] = rand();
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const px = (x / SIZE) * cells, py = (y / SIZE) * cells;
      const ix = Math.floor(px), iy = Math.floor(py);
      let best = 9;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = (ix + dx + cells) % cells, cy = (iy + dy + cells) % cells;
          const k = (cy * cells + cx) * 2;
          const ex = ix + dx + pts[k] - px, ey = iy + dy + pts[k + 1] - py;
          const dist = ex * ex + ey * ey;
          if (dist < best) best = dist;
        }
      }
      out[y * SIZE + x] = Math.min(1, Math.sqrt(best));
    }
  }
  return out;
}

function makeTexture(channels) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let c = 0; c < 4; c++) for (let i = 0; i < SIZE * SIZE; i++) data[i * 4 + c] = Math.round(channels[c][i] * 255);
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * noise:  R broad fbm (5 octaves from 4 cells), G medium fbm (from 16 cells),
 *         B fine grain (from 64 cells),         A cellular distance (24 cells)
 * normal: RG = slope of the medium field, B = slope-friendly height of the fine field, A = fine fbm
 */
export function createNoiseTextures() {
  const broad = fbmField(4, 6, 0.55, 11);
  const medium = fbmField(16, 5, 0.55, 23);
  const fine = fbmField(64, 3, 0.62, 37);
  const cells = cellField(24, 51);

  const sx = new Float32Array(SIZE * SIZE), sy = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const dx = medium[y * SIZE + ((x + 2) % SIZE)] - medium[y * SIZE + ((x + SIZE - 2) % SIZE)];
      const dy = medium[((y + 2) % SIZE) * SIZE + x] - medium[((y + SIZE - 2) % SIZE) * SIZE + x];
      sx[i] = Math.max(0, Math.min(1, 0.5 + dx * 2.6));
      sy[i] = Math.max(0, Math.min(1, 0.5 + dy * 2.6));
    }
  }
  const fine2 = fbmField(128, 2, 0.6, 71);
  return {
    noise: makeTexture([broad, medium, fine, cells]),
    normal: makeTexture([sx, sy, fine, fine2]),
  };
}

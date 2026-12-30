// Small math helpers, deterministic random streams and seeded simplex noise. From The Golden Line. MIT.
export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const saturate = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => saturate((v - a) / (b - a));
/** GLSL-style smoothstep. Also works with edge0 > edge1 (falling edge). */
export const smoothstep = (e0, e1, v) => {
  const t = saturate((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const smootherstep = (e0, e1, v) => {
  const t = saturate((v - e0) / (e1 - e0));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** 1 inside [a, b], easing to 0 over `fade` metres outside. */
export const bandEnvelope = (v, a, b, fade) => smoothstep(a - fade, a, v) * (1 - smoothstep(b, b + fade, v));
export const deg = (d) => (d * Math.PI) / 180;
/** sRGB byte hex to linear RGB triple (vertex colours are interpreted as linear). */
export const lin = (hex) => {
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => v / 255);
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
};
export const mix3 = (out, a, b, t) => {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
};

export function hash32(a, b = 0, c = 0) {
  let h = 0x9e3779b9 ^ Math.imul(a | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= Math.imul(b | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x297a2d39);
  h ^= Math.imul(c | 0, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 16), 0x165667b1);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Uniform [0,1) from integer coordinates. */
export const hashFloat = (a, b = 0, c = 0) => hash32(a, b, c) / 4294967296;

export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) { this.next = mulberry32(seed); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
}


const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const GRAD = [1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 0, 1, 0, -1];

export function createNoise(seed) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = p[i]; p[i] = p[j]; p[j] = t;
  }
  const perm = new Uint8Array(512);
  const permMod8 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; permMod8[i] = (perm[i] & 7) * 2; }

  function noise2(xin, yin) {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - i + t;
    const y0 = yin - j + t;
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let a = 0.5 - x0 * x0 - y0 * y0;
    if (a > 0) { const g = permMod8[ii + perm[jj]]; a *= a; n += a * a * (GRAD[g] * x0 + GRAD[g + 1] * y0); }
    let b = 0.5 - x1 * x1 - y1 * y1;
    if (b > 0) { const g = permMod8[ii + i1 + perm[jj + j1]]; b *= b; n += b * b * (GRAD[g] * x1 + GRAD[g + 1] * y1); }
    let c = 0.5 - x2 * x2 - y2 * y2;
    if (c > 0) { const g = permMod8[ii + 1 + perm[jj + 1]]; c *= c; n += c * c * (GRAD[g] * x2 + GRAD[g + 1] * y2); }
    return 70 * n;
  }

  function fbm(x, y, octaves = 4, gain = 0.5, lacunarity = 2.03) {
    let sum = 0, amp = 0.5, f = 1;
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise2(x * f + o * 17.13, y * f - o * 9.71);
      f *= lacunarity; amp *= gain;
    }
    return sum;
  }

  /** Ridged fractal in [0, 1]: sharp crests for mountain lines. */
  function ridged(x, y, octaves = 4) {
    let sum = 0, amp = 0.5, f = 1, prev = 1;
    for (let o = 0; o < octaves; o++) {
      let n = 1 - Math.abs(noise2(x * f + o * 31.7, y * f + o * 3.3));
      n *= n;
      sum += n * amp * prev;
      prev = n;
      f *= 2.07; amp *= 0.5;
    }
    return Math.min(1, sum);
  }

  const noise1 = (x, lane = 0) => noise2(x, lane * 57.31 + 0.5);

  return { noise2, noise1, fbm, ridged };
}

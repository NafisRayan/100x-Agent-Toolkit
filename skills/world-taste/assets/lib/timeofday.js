// Time of day as one continuous track of keys. Every value that depends on the hour lives in the keys, so the
// sun, sky, haze, fill light, exposure and lamps always agree. t runs 0..1 across the keys.
// The default track, GOLDEN_TO_NIGHT, goes golden hour (0) -> sunset (0.46) -> dusk (0.6) -> blue hour
// (0.78) -> night (1). Pass your own keys with the same fields for another direction.
// MIT. From The Golden Line (sonnet-next).
import * as THREE from 'three/webgpu';
import { clamp, lerp, smoothstep } from './core.js';

export const COLOR_KEYS = [
  'sunColor', 'skyZenith', 'skyMid', 'skyHorizonSun', 'skyHorizonAway', 'skyGlow',
  'fogSun', 'fogAway', 'hemiSky', 'hemiGround', 'cloudLit', 'cloudShade',
];

// t, then numbers, then sRGB colours. `groundFill` scales how much sky light reaches the ground and the
// crop (they shade themselves): low while the sun is up, so that sunlit and shaded ground stand well apart.
// From sunset on, the sky is the main light. Lambert divides the hemisphere's irradiance by pi, so at an intensity
// near 1 sky-lit ground sat 4-5 stops under the sky and shadows went black; dusk photos keep it 2-3 stops under,
// lit blue. Hence hemiIntensity 2-3 after sunset, and a ground colour that is not near black.
export const GOLDEN_TO_NIGHT = [
  {
    t: 0.0, sunElevation: 11.0, sunIntensity: 5.4, hemiIntensity: 1.0, groundFill: 0.64, fogDensity: 0.00019, valleyDensity: 0.0017,
    exposure: 0.98, lamps: 0.0, cloudAmount: 0.46, glow: 1.0, stars: 0,
    sunColor: 0xffc683, skyZenith: 0x537aa9, skyMid: 0xa8b2bb, skyHorizonSun: 0xf6cd98, skyHorizonAway: 0xe3cbac, skyGlow: 0xffbd72,
    fogSun: 0xe9bd8c, fogAway: 0xc3b1a6, hemiSky: 0xb3bbd2, hemiGround: 0x97744a, cloudLit: 0xffe0b6, cloudShade: 0x93929f,
  },
  {
    t: 0.24, sunElevation: 6.2, sunIntensity: 5.0, hemiIntensity: 0.92, groundFill: 0.68, fogDensity: 0.00021, valleyDensity: 0.0021,
    exposure: 1.02, lamps: 0.0, cloudAmount: 0.48, glow: 1.15, stars: 0,
    sunColor: 0xffac5e, skyZenith: 0x48699c, skyMid: 0x949db2, skyHorizonSun: 0xffbd78, skyHorizonAway: 0xc4aca8, skyGlow: 0xffa653,
    fogSun: 0xea9f68, fogAway: 0xa19dac, hemiSky: 0x93a8d2, hemiGround: 0x7f5b3c, cloudLit: 0xffc08a, cloudShade: 0x7f7890,
  },
  {
    t: 0.46, sunElevation: 1.8, sunIntensity: 2.9, hemiIntensity: 1.9, groundFill: 0.84, fogDensity: 0.00022, valleyDensity: 0.0022,
    exposure: 1.12, lamps: 0.3, cloudAmount: 0.5, glow: 1.25, stars: 0,
    sunColor: 0xff7a34, skyZenith: 0x3d5880, skyMid: 0x8a8b92, skyHorizonSun: 0xff8c44, skyHorizonAway: 0x93809e, skyGlow: 0xff7a30,
    fogSun: 0xc48a72, fogAway: 0x7a7494, hemiSky: 0x8e92c2, hemiGround: 0x6a4f3e, cloudLit: 0xff8d58, cloudShade: 0x584f73,
  },
  {
    t: 0.6, sunElevation: -1.2, sunIntensity: 0.62, hemiIntensity: 2.7, groundFill: 1.0, fogDensity: 0.00022, valleyDensity: 0.002,
    exposure: 1.24, lamps: 0.78, cloudAmount: 0.5, glow: 0.9, stars: 0.08,
    sunColor: 0xff6a46, skyZenith: 0x233763, skyMid: 0x51598a, skyHorizonSun: 0xe8784e, skyHorizonAway: 0x5d628c, skyGlow: 0xf2663a,
    fogSun: 0x8c6c7c, fogAway: 0x51587c, hemiSky: 0x6a7ab4, hemiGround: 0x3c3944, cloudLit: 0xe97a6a, cloudShade: 0x353a5c,
  },
  {
    t: 0.78, sunElevation: -4.2, sunIntensity: 0.3, hemiIntensity: 2.5, groundFill: 1.0, fogDensity: 0.0002, valleyDensity: 0.0017,
    exposure: 1.38, lamps: 1.0, cloudAmount: 0.46, glow: 0.55, stars: 0.4,
    sunColor: 0x8a8fd0, skyZenith: 0x142348, skyMid: 0x2e3d6c, skyHorizonSun: 0x9c6270, skyHorizonAway: 0x34426c, skyGlow: 0xb05a58,
    fogSun: 0x584a66, fogAway: 0x2f3b61, hemiSky: 0x4d609c, hemiGround: 0x2a2a38, cloudLit: 0x84607a, cloudShade: 0x222b4a,
  },
  {
    t: 1.0, sunElevation: -7.5, sunIntensity: 0.26, hemiIntensity: 1.9, groundFill: 1.0, fogDensity: 0.00018, valleyDensity: 0.0014,
    exposure: 1.5, lamps: 1.0, cloudAmount: 0.42, glow: 0.28, stars: 0.85,
    sunColor: 0x7c8cc8, skyZenith: 0x0b1634, skyMid: 0x1c2a54, skyHorizonSun: 0x574a6c, skyHorizonAway: 0x212e55, skyGlow: 0x5c4668,
    fogSun: 0x35344f, fogAway: 0x1f2a4a, hemiSky: 0x394c86, hemiGround: 0x141520, cloudLit: 0x453e60, cloudShade: 0x161d38,
  },
];

/**
 * @param keys      the track (default GOLDEN_TO_NIGHT)
 * @param start     t at load
 * @param duration  seconds to run from t=0 to t=1; 0 holds the hour still (the default: a world for stills)
 * @param loop      wrap back to 0 at the end instead of holding night
 */
export function createTimeOfDay({ keys = GOLDEN_TO_NIGHT, start = 0.1, duration = 0, loop = false } = {}) {
  const numberKeys = Object.keys(keys[0]).filter((k) => k !== 't' && !COLOR_KEYS.includes(k));
  const linear = keys.map((k) => {
    const out = { ...k };
    for (const name of COLOR_KEYS) out[name] = new THREE.Color(k[name]); // THREE.Color stores linear RGB
    return out;
  });
  const state = { t: start, params: {} };
  for (const name of COLOR_KEYS) state.params[name] = new THREE.Color();

  function evaluate(t) {
    const v = clamp(t, 0, 1);
    let i = 0;
    while (i < linear.length - 2 && v > linear[i + 1].t) i++;
    const a = linear[i], b = linear[i + 1];
    const f = clamp((v - a.t) / (b.t - a.t), 0, 1);
    const eased = lerp(f, smoothstep(0, 1, f), 0.35);   // mostly linear, softened at the keys
    for (const name of numberKeys) state.params[name] = lerp(a[name], b[name], eased);
    for (const name of COLOR_KEYS) state.params[name].copy(a[name]).lerp(b[name], eased);
    state.params.t = v;
  }
  evaluate(start);

  return {
    /** The live values: sunElevation, sunIntensity, exposure, lamps, sunColor, skyZenith, fogSun, ... */
    params: state.params,
    get t() { return state.t; },
    set(t) { state.t = clamp(t, 0, 1); evaluate(state.t); },
    duration,
    update(dt) {
      if (!this.duration) return;
      state.t += dt / this.duration;
      if (state.t > 1) state.t = loop ? state.t % 1 : 1;
      evaluate(state.t);
    },
  };
}

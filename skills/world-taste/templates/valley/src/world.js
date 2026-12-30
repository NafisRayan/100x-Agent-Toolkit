// The world: everything that makes this place this place. main.js wires the kit; this file decides the land,
// where things grow, the hour, the grade and the five cameras. Change this file, not main.js, for a new world.
//
//   WORLD:      a green valley with a small lake, pines on the slopes, birches by the water
//   TIME:       golden hour, clear, a little haze in the valley
//   HERO SHOT:  ground level by the lake, looking up the valley into the low sun through backlit grass
//   DIRECTION:  golden hour countryside (art-directions.md)
//   CAMERA:     ground level
//   DIALS:      REALISM 6 · DENSITY 6 · LIFE 4
import { createNoise, smoothstep } from './lib/core.js';

export const TITLE = 'The Valley';
export const SEED = 1;
// Sun bearing in radians from +Z toward +X. Here the sun sits up the valley (+Z), so the hero looks into it.
export const SUN_AZIMUTH = 0.25;
// Time of day 0..1 on the kit's GOLDEN_TO_NIGHT track: 0.1 golden hour, 0.46 sunset, 0.6 dusk, 0.78 blue hour.
export const TIME = 0.12;
// For a dusk world (TIME 0.45 and later) set a sun line: only ground above `height` metres keeps the last sun, the
// valley below goes to blue shade, and the terrain and far trees skip the shadow pass. `soft` is the depth of the
// ragged edge, `tilt` how fast the line climbs toward the sun (m per m). Golden hour needs none.
// export const SUNLINE = { height: 250, soft: 35, tilt: 0.05 };

const n = createNoise(SEED);
export const noise = n;
export const LAKE = { center: [30, 120], radius: 120, level: -1.2 };

/** Valley floor along Z that wanders, walls rising to ridges, a bowl for the lake, mountains closing the ends. */
export function heightAt(x, z) {
  const mid = n.fbm(z / 1100, 3.1, 2) * 220;
  const across = Math.abs(x - mid);
  const walls = Math.pow(Math.max(0, across - 90) / 420, 1.55) * 240;
  const ridges = n.ridged(x / 800, z / 800, 4) * 320 * smoothstep(200, 900, across);
  const rolling = n.fbm(x / 170, z / 170, 4) * 7 * (0.5 + smoothstep(0, 250, across));
  const ends = Math.pow(Math.max(0, Math.abs(z) - 2200) / 600, 1.5) * 300;
  const d = Math.hypot(x - LAKE.center[0], z - LAKE.center[1]);
  const bowl = -smoothstep(LAKE.radius * 1.25, LAKE.radius * 0.3, d + n.fbm(x / 60, z / 60, 2) * 30) * 12;
  // The floor stands a few metres above the lake, so only the bowl holds water (no stray puddles up the valley).
  return 3 + walls + ridges + Math.abs(rolling) * 0.6 + rolling * 0.4 + ends + bowl;
}

export const WATER = { level: LAKE.level, bounds: [LAKE.center[0] - 220, LAKE.center[1] - 220, LAKE.center[0] + 220, LAKE.center[1] + 220] };

/** Where grass grows: not under water, thinning on steep ground. */
export function grassAt(x, z, slope) {
  const above = heightAt(x, z) - LAKE.level;
  return smoothstep(0.3, 1.2, above) * smoothstep(0.32, 0.12, slope);
}

/** Probability of a tree: slopes and the valley sides, not the open floor, not in the lake. */
export function treeAt(x, z, slope) {
  const h = heightAt(x, z);
  if (h < LAKE.level + 0.8) return 0;
  const mid = n.fbm(z / 1100, 3.1, 2) * 220;
  const across = Math.abs(x - mid);
  const shore = smoothstep(LAKE.radius * 1.6, LAKE.radius * 1.05, Math.hypot(x - LAKE.center[0], z - LAKE.center[1])) * 0.5;
  return Math.max(smoothstep(110, 260, across) * smoothstep(0.42, 0.25, slope), shore) * smoothstep(520, 300, h);
}

/** Canopy painted on the ground: far slopes read as forest where single trees would be thinner than a pixel. */
export function forestAt(x, z, slope) {
  return treeAt(x, z, slope) * smoothstep(250, 600, Math.hypot(x - GRASS.center[0], z - GRASS.center[1]));
}

// Tree scatter: a candidate every `spacing` m; clumping 1 groups them in stands with clearings (open country),
// toward 0 closes them into continuous forest. Past `near` m from CENTER trees become sparse cards, past `solid`
// closed low-poly crowns.
export const TREES = { spacing: 11, clumping: 1, near: 250, solid: 550 };

export function treeSpecies(x, z, rng) {
  const nearWater = Math.hypot(x - LAKE.center[0], z - LAKE.center[1]) < LAKE.radius * 1.7;
  if (nearWater) return rng.chance(0.65) ? 'birch' : 'pine';
  return rng.chance(0.7) ? 'pine' : 'spruce';
}

// Ground and blade colours (sRGB hex), merged over the kit's defaults (terrain.js GROUND_PALETTE,
// grass.js GRASS_PALETTE). Sample them from your references.
export const PALETTE = {};
export const GRASS_PALETTE = {};

// One grass patch around the place the cameras look at (or an array of patches). Past the radius the terrain
// material carries the grass alone.
export const GRASS = { center: [10, 0], radius: 85, density: 34, height: [0.3, 0.7] };
// Height (m) where the valley mist is at full strength; it thins by e every 19 m above. -30 is a light haze for
// cameras near the ground; raising it toward the camera height turns the haze into a wall, so move it in small steps.
export const MIST_LEVEL = -30;

// A gentle finish: a touch of blue in the shadows, a touch of warmth in the highlights.
export const GRADE = { saturation: 0.98, contrast: 1.04, lift: [0.004, 0.007, 0.016], gain: [1.02, 1.0, 0.97] };

// Five cameras, keys 1-5. Every y is metres above the ground (or the water) under that point.
export const PRESETS = {
  hero: { label: 'By the lake', position: [-28, 1.4, -40], target: [40, 6, 400], fov: 42, to: { position: [-22, 1.5, -34] } },
  wide: { label: 'Over the valley', position: [-260, 70, -520], target: [40, 10, 300], fov: 38, to: { position: [-200, 75, -480] } },
  meadow: { label: 'In the grass', position: [6, 0.55, -18], target: [30, 1.5, 60], fov: 40, to: { position: [10, 0.6, -14] } },
  away: { label: 'Looking back', position: [40, 2.2, 60], target: [-60, 25, -500], fov: 44, to: { position: [36, 2.2, 52] } },
  lake: { label: 'The water', position: [-30, 3.5, 20], target: [80, 2, 200], fov: 40, to: { position: [-30, 3.5, 30] } },
};

// Loading stages: [words, expected ms]. Measure once (window.__worldTaste.loadTimes) and adjust.
export const STAGES = {
  light: ['Finding the sun', 500],
  land: ['Shaping the valley', 900],
  grass: ['Growing the meadow', 500],
  trees: ['Planting the slopes', 800],
  shaders: ['Waiting for the light', 2200],
};

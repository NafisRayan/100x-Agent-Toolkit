# The kit

Small, documented modules for a three.js WebGPU world, pulled out of The Golden Line (`references/gallery.md`) and
freed from the train. Each one is a starting point that has already been through the browser check, not a finished
look: your direction and your references still decide the numbers. MIT, see `LICENSE`.

Written for three.js r187 (`three/webgpu`, `three/tsl`). Every module is plain ES, no other dependencies.

| Module | What it gives you |
|---|---|
| `renderer.js` | WebGPU renderer that refuses a silent WebGL2 fallback and logs the adapter; DPR capped at 2, never below 1; post chain of 4x MSAA, bloom on real light only (with a per-pixel cap), ACES tone mapping, then a gentle colour grade (saturation, contrast, shadow lift, highlight gain) |
| `timeofday.js` | One track of keys (golden hour → sunset → dusk → blue hour → night) holding every value that depends on the hour: sun angle, colour and strength, sky, haze, fill, exposure, lamps, clouds, stars. Bring your own keys for another direction |
| `atmosphere.js` | Sky dome (sun-bearing gradient, low-sun glare, cumulus, cirrus, cloud bars lit from below, soft sun core, stars), aerial perspective fog with valley mist that pools low, and the same sky as the environment light, so far land always fades into the sky behind it. For dusk, a sun line (`uniforms.sunline`, `sunlineSoft`, `sunlineTilt`; node `sunlineAt`) keeps the last sun on the tops only and puts the valley below in blue shade |
| `lighting.js` | One sun with cascaded shadows sized for long low-sun shadows, plus a hemisphere fill, both driven by the atmosphere so they always agree with the sky. The sun's shadow also follows the sun line |
| `terrain.js` | A heightfield mesh dense near the centre of interest, with a ground material broken up at five scales: tufts, straw patches, damp hollows, bracken, scrub and rock on slopes, darker soil between blades near the camera, grass that catches a low sun on its sides and glows when backlit, warm bounce in the shadows (not below the sun line). `forestAt` paints canopy on wooded slopes; `castShadow: false` skips the terrain's shadow pass |
| `grass.js` | Instanced blades in tiles around one place, thinning to a ragged edge, bending in rolling gusts, lit through when you look toward the sun |
| `trees.js` | Procedural pine, spruce, birch and oak (or your own species), instanced, with three tiers (near cards, sparse mid cards, closed low-poly crowns) chosen from the world centre and a small ring round each camera (`lod.centers`); crowns shaded as volumes, light through the leaves, wind sway per tree; `scatterTrees` places them in clumps and clearings, or closed forest with `clumping` near 0 |
| `water.js` | A lake or slow river at one level: planar mirror broken into vertical streaks, depth colour, soft bank edge, sun glitter |
| `director.js` | Camera presets (start and end framing, fov, optional time of day), number keys, mouse look, director mode (C) cutting every 6–10 s with slow eased moves, frozen stills for captures |
| `loader.js` + `loader.html` | A loading screen that paints before any script, draws a gold line a stage at a time and fades over the first live frame |
| `shading.js`, `groundlight.js` | Lighting models for thin things (leaves, blades) and for rough sunlit ground, and the shared wind field |
| `noise-textures.js`, `core.js`, `globals.js` | Tileable noise baked once, math, seeded random, simplex noise, global uniforms |

The fastest way in is the template: `node scripts/new-world.mjs my-world` copies `templates/valley/` with this kit in
`src/lib/`. To use a module on its own, copy it with `core.js`, `globals.js` and whatever it imports.

Rules the modules assume:

- Put the camera on `LAYER.NO_REFLECT` too (`camera.layers.enable(LAYER.NO_REFLECT)`): grass and water live there so
  the water's mirror can skip them.
- Every frame: `tod.update(dt)`, `atmosphere.apply(tod.params)`, `lighting.apply(tod.params)`,
  `renderer.toneMappingExposure = tod.params.exposure`, `atmosphere.update(dt, tod.params)`,
  `lighting.beforeRender()`, then `post.render()`.
- Call `lighting.cameraChanged()` after a cut or a resize.
- Inside an instanced mesh, `positionLocal` in a `positionNode` is already moved by the instance (r187); use
  `positionGeometry` for anything in the model's own space.

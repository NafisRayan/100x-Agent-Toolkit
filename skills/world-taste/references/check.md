# The browser check

`scripts/world-check.mjs` opens your world in a real browser, takes the same shots every run, measures them, and lays them next to your references in one image. You (the agent) then look at that image and fix what looks fake.

## Setup (once per project)

1. Install Playwright in the project:
   ```
   pnpm add -D playwright
   pnpm exec playwright install chromium
   ```
   (npm and yarn work too. If Google Chrome is installed, the script falls back to it.)

2. Copy `scripts/world-taste-hook.js` into the project and register fixed cameras once the scene is built:
   ```js
   import { installWorldTaste } from './world-taste-hook.js';

   installWorldTaste({
     camera,
     controls,                       // optional, e.g. OrbitControls
     cameras: {
       hero:   { position: [0, 2, 12],   target: [0, 1.5, 0] },
       wide:   { position: [40, 8, 40],  target: [0, 2, 0] },
       ground: { position: [2, 1.6, 4],  target: [0, 1.2, -6] },
       away:   { position: [-8, 2, -14], target: [0, 1.5, 0] },
       motion: { position: [5, 2, 6],    target: [0, 1, 0] },
     },
     setTimeScale: (s) => { world.timeScale = s; },
     beforeShot: () => { player.enabled = false; },
   });
   ```
   - Put camera heights relative to the terrain: `heightAt(x, z) + 1.7`. Fixed absolute heights end up under hills.
   - `hero` is the frame people will remember. `ground` must have detail within a few meters. `away` looks away from the sun (the side most builds forget to light). `motion` frames whatever moves.
   - Pass `setTimeScale` only if your loop multiplies delta time by it. That enables the slow-motion strip.
   - The hook also makes `?cam=hero` start the page on that camera.
   - The script appends `?hud=0`. Hide all UI when that's set.

   **PlayCanvas, or any engine other than three.js:** pass `setView` instead of `camera` and place the camera yourself. Don't pass a PlayCanvas entity as `camera`: its `position.set()` moves nothing, so every shot would come from the same spot. The hook refuses it. In PlayCanvas:
   ```js
   import { installWorldTaste } from './world-taste-hook.js';

   // once the scene's assets have loaded
   installWorldTaste({
     cameras: { /* hero, wide, ground, away, motion, as above */ },
     setView: ({ position, target, fov }) => {
       cameraEntity.setPosition(...position);
       cameraEntity.lookAt(...target);
       if (fov) cameraEntity.camera.fov = fov;
     },
     setTimeScale: (s) => { app.timeScale = s; },  // scales the dt that scripts, animation and app 'update' get
   });
   ```
   - If the camera runs the engine's `CameraControls` script, the script puts the camera back on the next frame. Move it through the script instead: `cameraControls.reset(new Vec3(...target), new Vec3(...position))`.

   **Babylon.js:** same idea with a `FreeCamera` or `UniversalCamera`. Babylon's `fov` is in radians, the shots use degrees like three.js:
   ```js
   import { Vector3, Tools } from '@babylonjs/core';
   import { installWorldTaste } from './world-taste-hook.js';

   // once the scene is ready, e.g. in scene.executeWhenReady()
   installWorldTaste({
     cameras: { /* hero, wide, ground, away, motion, as above */ },
     setView: ({ position, target, fov }) => {
       camera.position.set(...position);
       camera.setTarget(new Vector3(...target));
       if (fov) camera.fov = Tools.ToRadians(fov);
     },
     setTimeScale: (s) => { world.timeScale = s; scene.animationTimeScale = s; },  // your loop's dt and Babylon's own animations
   });
   ```
   - With an `ArcRotateCamera`, call `camera.setTarget(...)` first, then `camera.setPosition(new Vector3(...position))`. It turns the position into `alpha`, `beta` and `radius` around the target, and its limits (`lowerRadiusLimit`, `upperBetaLimit`...) can still pull it back.

3. Put the reference images in `refs/`, one folder per camera (`refs/hero/`, `refs/wide/`...), 2 to 3 per camera, usually 10 to 25 in total, with credits in `refs/CREDITS.md`. `scripts/refs.mjs` writes exactly this layout. The check reads `refs/` and one folder down, so loose images in `refs/` count too.

## Run

Start the dev server, then:

```
node <skill-dir>/scripts/world-check.mjs --url http://localhost:5173
```

Options:

| Flag | Default | What it does |
|---|---|---|
| `--url` | required | Page to check |
| `--refs` | `refs` | Folder of reference images |
| `--out` | `.world-check` | Parent output folder; each run creates a fresh `run-*` subfolder without deleting existing files |
| `--size` | `1280x720` | Viewport |
| `--wait` | `4000` | How long in ms to wait for the hook to appear. With no hook, the default shots are taken after this |
| `--headed` | off | Open a visible browser. Use on a machine with a GPU to get real FPS |
| `--strict` | off | Exit 1 on warnings too, not only on must-fix items |

Add `.world-check/` to `.gitignore`.

## What you get

The checker prints the exact report and contact-sheet paths. Under the default output folder:

- `.world-check/run-*/contact-sheet.png`: flags at the top, your shots, the references, and the 0.25x slow-motion strip.
- `.world-check/run-*/report.md`: must-fix items, things to look at, and next steps.
- `.world-check/run-*/report.json`: every metric, for tracking changes between runs.
- `.world-check/run-*/shots/`: the raw screenshots.

Earlier runs are retained. Remove unneeded run folders manually when you no longer need them.

Exit code 1 means there are must-fix items. Exit code 2 means the script couldn't run (no URL, no Playwright).

## Regression tests

With Playwright and Chromium (or Google Chrome) available, run from the repository root:

```
node --test tests/*.test.mjs
```

These tests exercise output preservation, contact-sheet rendering with hostile diagnostic text and labels, and the hook's handling of three.js cameras and `setView`. They do not launch a world or measure its rendering performance.

## What it catches automatically

**Must fix**
- Page didn't load, no canvas, uncaught errors
- A camera the hook couldn't switch to (`setCamera` threw), so its shot shows the previous view
- Blank or near-solid frames (broken render)
- A flat bottom third of the frame: camera under the terrain, no ground, or untextured ground near the camera

**Look at these**
- Console errors and failed requests (missing textures and models)
- Canvas rendering below display resolution
- Low FPS on a real GPU (software renderers are detected and ignored)
- Low contrast (flat lighting), blown-out whites, crushed blacks
- One uniform green across foliage
- Oversaturation
- Brightness, contrast and saturation far from your references
- Slow-motion frames that don't change (time scale not wired, or nothing moves)

## What it can't catch

Slop. The numbers only find broken renders. Wrong shadow color, fake water, plastic materials, bad scale, stiff animation: you find those by looking at the contact sheet next to the references and going through the slop list in SKILL.md. Write down every difference you can name, fix the biggest, run again. Two rounds per system, then move on or change approach.

## Headless notes

In CI or a cloud container with no GPU, Chromium falls back to a software renderer (SwiftShader). Images are still accurate, but frame rates are meaningless, and heavy scenes can take a minute per run. The report says when this happens.

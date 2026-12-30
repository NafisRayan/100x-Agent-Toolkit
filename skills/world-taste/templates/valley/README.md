# Valley template

A green valley with a small lake at golden hour, built on the world-taste kit (three.js WebGPU + TSL). Start a project
from it with `node <skill-dir>/scripts/new-world.mjs <folder>`, which also copies the kit into `src/lib/` and the refs
and capture scripts into `tools/`.

```bash
pnpm install && pnpm exec playwright install chromium
node tools/refs.mjs --plan refs-plan.json     # 2-3 reference photos per camera into refs/, with CREDITS.md
pnpm dev                                      # http://localhost:5173
pnpm build                                    # one self-contained dist/index.html
pnpm capture                                  # a still per camera, and stills/compare/<camera>.png next to refs/
```

## Files

| File | What it decides |
|---|---|
| `src/world.js` | The place: declare block, land (`heightAt`), lake, where grass and trees grow, the hour, the grade and the five cameras. Change this first. |
| `src/props.js` | What stands in it: houses, fences, boats, lamps. Starts empty. Return `{ update(dt, time) }` for anything that moves. |
| `src/main.js` | Wires the kit in the right order. Leave it alone unless the world needs a new system. |
| `src/lib/` | The kit. See its `README.md`. |
| `refs-plan.json` | Search phrases per camera for `tools/refs.mjs`. Keep the names the same as the cameras in `world.js`. |

## Controls and URL

Keys 1-5 pick a camera, C toggles the director (cuts between cameras on its own), drag to look.
`?cam=hero` starts on a camera, `?director=1` starts the director, `?hud=0` hides the text, `?time=0.6` fixes the
hour (0 golden, 0.46 sunset, 0.6 dusk, 0.78 blue hour, 1 night), `?dayspeed=1` lets time run.

`window.__worldTaste` is what `tools/capture.mjs` drives: `ready`, `cameras`, `setCamera(name)`, `setTime(t)`,
`stats()`.

// world-taste hook: lets world-check take the same shots every run.
// Copy this file into your project and call installWorldTaste() once the scene is ready.
//
// three.js (and react-three-fiber): pass your camera and the hook moves it.
//
//   import { installWorldTaste } from './world-taste-hook.js';
//   installWorldTaste({
//     camera,                          // your THREE.PerspectiveCamera
//     controls,                        // optional: OrbitControls or anything with .target and .update()
//     cameras: {
//       hero:   { position: [0, 2, 12],  target: [0, 1.5, 0] },   // the shot people will remember
//       wide:   { position: [30, 6, 30], target: [0, 2, 0] },
//       ground: { position: [2, 1.6, 4], target: [0, 1.2, -6] },  // eye level, detail near camera
//       away:   { position: [-8, 2, -14], target: [0, 1.5, 0] },  // looking away from the sun
//       motion: { position: [5, 2, 6],   target: [0, 1, 0] },     // frames whatever moves
//     },
//     setTimeScale: (s) => { world.timeScale = s; },  // optional: enables the slow motion strip
//     beforeShot: () => { player.enabled = false; },  // optional: freeze input, hide HUD
//   });
//
// Any other engine (PlayCanvas, ...): pass setView instead of camera and place the camera yourself.
// setView gets the shot ({ position, target, fov? }) and its name, and may return a promise.
// references/check.md has PlayCanvas and Babylon.js examples.
//
//   installWorldTaste({
//     cameras: { ... },
//     setView: ({ position, target, fov }, name) => { /* move your camera there */ },
//   });
//
// Your game loop must read the time scale, e.g. `const dt = clock.getDelta() * world.timeScale`.

export function installWorldTaste({ camera, controls, cameras, setView, setTimeScale, beforeShot, ready } = {}) {
  if (!cameras || (!camera && !setView)) {
    throw new Error('installWorldTaste needs { cameras } and either { camera } (three.js) or { setView } (any engine)');
  }
  // Other engines' cameras can look close enough to fail quietly: a PlayCanvas entity has a `position` whose
  // set() moves nothing. Refuse anything that isn't a three.js object instead of taking wrong shots.
  if (!setView && !camera.isObject3D) {
    throw new Error('installWorldTaste: { camera } must be a three.js camera. For PlayCanvas or another engine, pass { setView } (see references/check.md).');
  }
  const place = setView ?? ((c) => {
    camera.position.set(...c.position);
    if (controls && controls.target) {
      controls.target.set(...c.target);
      controls.update();
    } else {
      camera.lookAt(...c.target);
    }
    if (c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
  });
  const names = Object.keys(cameras);
  window.__worldTaste = {
    ready: ready ?? new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    cameras: names,
    setCamera(name) {
      const c = cameras[name];
      if (!c) return;
      if (beforeShot) beforeShot(name);
      return place(c, name);
    },
    setTimeScale: setTimeScale || undefined,
  };
  // ?cam=hero starts the page on a named camera (handy for recordings and screenshots)
  const start = new URLSearchParams(location.search).get('cam');
  if (start && cameras[start]) window.__worldTaste.setCamera(start);
}

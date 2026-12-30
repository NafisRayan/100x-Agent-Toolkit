// Wires the kit together: renderer and post, sky and sun, terrain, water, grass, trees, cameras, loading
// screen, and the capture hook. The place itself lives in world.js; add props and life in props.js.
import * as THREE from 'three/webgpu';
import { createRenderer, createPost, fitToWindow } from './lib/renderer.js';
import { createNoiseTextures } from './lib/noise-textures.js';
import { createAtmosphere } from './lib/atmosphere.js';
import { createLighting } from './lib/lighting.js';
import { createTimeOfDay } from './lib/timeofday.js';
import { createTerrain } from './lib/terrain.js';
import { createWater } from './lib/water.js';
import { createGrass } from './lib/grass.js';
import { createTrees, scatterTrees } from './lib/trees.js';
import { createWind } from './lib/shading.js';
import { createDirector } from './lib/director.js';
import { createLoader } from './lib/loader.js';
import { g, LAYER } from './lib/globals.js';
import * as world from './world.js';
import { createProps } from './props.js';

const params = new URLSearchParams(location.search);
const HUD = params.get('hud') !== '0';
const loader = createLoader({ stages: world.STAGES, done: world.TITLE });
let readyResolve, readyReject;
const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
// Present from the first moment, so capture tools know to wait for it.
window.__worldTaste = { ready, cameras: [] };

async function boot() {
  const started = performance.now();
  await loader.stage('light');
  const renderer = await createRenderer();
  const canvas = renderer.domElement;
  document.body.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 12000);
  camera.layers.enable(LAYER.NO_REFLECT);

  const textures = createNoiseTextures();
  const atmosphere = createAtmosphere({ renderer, scene, textures, sunAzimuth: world.SUN_AZIMUTH });
  const lighting = createLighting({ scene, camera, renderer, atmosphere });
  const post = createPost({ renderer, scene, camera, grade: world.GRADE });
  fitToWindow(renderer, camera, () => lighting.cameraChanged());
  const tod = createTimeOfDay({
    start: params.has('time') ? Number(params.get('time')) : world.TIME,
    duration: Number(params.get('dayspeed') || 0),       // ?dayspeed=600 runs the whole day track in 10 minutes
  });
  atmosphere.apply(tod.params);
  lighting.apply(tod.params);
  const wind = createWind({ g, textures });

  await loader.stage('land');
  const patches = [].concat(world.GRASS);              // one grass patch, or several
  if (world.MIST_LEVEL !== undefined) atmosphere.uniforms.valleyBase.value = world.MIST_LEVEL;   // where valley mist pools
  if (world.SUNLINE) {                                // the last sun only on the tops (see atmosphere.js)
    atmosphere.uniforms.sunline.value = world.SUNLINE.height;
    atmosphere.uniforms.sunlineSoft.value = world.SUNLINE.soft ?? 30;
    atmosphere.uniforms.sunlineTilt.value = world.SUNLINE.tilt ?? 0;
  }
  const terrain = createTerrain({
    heightAt: world.heightAt, size: 9000, segments: 768, center: world.CENTER ?? patches[0].center, waterLevel: world.WATER?.level ?? null,
    noise: world.noise, textures, atmosphere, sunAzimuth: world.SUN_AZIMUTH, palette: world.PALETTE, forestAt: world.forestAt,
    castShadow: !world.SUNLINE,
  });
  scene.add(terrain.mesh);
  if (world.WATER) {
    const water = createWater({ ...world.WATER, heightAt: world.heightAt, atmosphere, textures, scene, camera });
    scene.add(water.mesh);
  }

  await loader.stage('grass');
  patches.forEach((patch, i) => {
    const grass = createGrass({
      ...patch, heightAt: world.heightAt, noise: world.noise, atmosphere, wind, seed: 7 + i,
      densityAt: (x, z) => world.grassAt(x, z, terrain.slopeAt(x, z)), palette: world.GRASS_PALETTE,
    });
    scene.add(grass.group);
  });

  await loader.stage('trees');
  const trees = createTrees({
    trees: scatterTrees({
      bounds: [-1500, -1500, 1500, 1500], spacing: world.TREES?.spacing ?? 11, clumping: world.TREES?.clumping ?? 1, noise: world.noise,
      accept: (x, z) => world.treeAt(x, z, terrain.slopeAt(x, z)), pick: world.treeSpecies,
    }),
    heightAt: world.heightAt, atmosphere, wind, farShadows: !world.SUNLINE,
    // Full tiers round the centre, and small rings round each camera, so none has low-poly crowns in front of it.
    lod: {
      center: world.CENTER ?? patches[0].center, distance: world.TREES?.near ?? 250, solid: world.TREES?.solid ?? 550,
      centers: Object.values(world.PRESETS).map((p) => [p.position[0], p.position[2], 80, 250]),
    },
  });
  scene.add(trees.group);
  const props = createProps({ THREE, scene, world, atmosphere, tod, terrain }) || {};

  let envDirty = true;
  // Declared before the director: its first select() fires onCut -> showLabel, which reads hud.
  const hud = document.getElementById('hud');
  // Camera heights are above the ground, or above the water where there is water.
  const surfaceAt = (x, z) => Math.max(world.heightAt(x, z), world.WATER?.level ?? -Infinity);
  const director = createDirector({
    camera, presets: world.PRESETS, heightAt: surfaceAt, element: canvas,
    onCut: (name, preset) => {
      if (preset.time !== undefined && !params.has('time')) { tod.set(preset.time); envDirty = true; }
      lighting.cameraChanged();
      showLabel(preset.label);
    },
  });
  director.select(params.get('cam') in world.PRESETS ? params.get('cam') : 'hero');

  const state = { timeScale: 1, time: 0 };
  function step(dt) {
    state.time += dt;
    wind.uniforms.time.value = state.time;
    tod.update(dt);
    atmosphere.apply(tod.params);
    lighting.apply(tod.params);
    renderer.toneMappingExposure = tod.params.exposure;
    director.update(dt);
    props.update?.(dt, state.time);
    atmosphere.update(dt, tod.params, envDirty);
    envDirty = false;
  }
  const render = () => { lighting.beforeRender(); post.render(); };

  // Compile everything behind the loading screen so nothing hitches on the first cut.
  await loader.stage('shaders');
  step(0);
  await post.scenePass.compileAsync?.(renderer);
  await renderer.compileAsync(scene, camera);
  atmosphere.refreshEnvironment();

  let last = performance.now();
  function loop() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    step(dt * state.timeScale);
    render();
  }

  // ------------------------------------------------------------ HUD: one quiet line, never in recordings
  function showLabel(text) {
    if (!HUD || !hud || director.director) return;
    hud.querySelector('.label').textContent = text ?? '';
    hud.classList.add('show');
    clearTimeout(showLabel.t);
    showLabel.t = setTimeout(() => hud.classList.remove('show'), 2600);
  }
  director.onChange(() => { if (director.director) hud?.classList.remove('show'); });

  // ------------------------------------------------------------ capture hook (scripts/capture.mjs, world-check)
  Object.assign(window.__worldTaste, {
    cameras: director.names,
    async setCamera(name) {
      director.select(name, { freeze: true });
      envDirty = true;
      step(0);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    },
    setTimeScale: (s) => { state.timeScale = s; },
    setTime: (t) => { tod.set(t); envDirty = true; },
    stats: () => ({ drawCalls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles }),
    loadTimes: loader.times,
    scene, camera, renderer, post, atmosphere, lighting, tod, director,
  });

  await loader.arrive();
  renderer.setAnimationLoop(loop);
  await new Promise((r) => requestAnimationFrame(r));
  canvas.classList.add('shown');
  loader.reveal();
  if (params.get('director') === '1') director.setDirector(true);
  console.log(`[world] ready in ${Math.round(performance.now() - started)} ms`);
  readyResolve({ ms: Math.round(performance.now() - started) });
}

function showFailure(error) {
  console.error(error);
  const box = document.createElement('div');
  box.id = 'failure';
  const gpu = !navigator.gpu || /webgpu|adapter|device/i.test(String(error?.message));
  box.innerHTML = gpu ? '<h1>This world needs WebGPU</h1><p></p>' : '<h1>The world could not start</h1><p></p>';
  box.querySelector('p').textContent = gpu ? `${error.message} Use a current Chrome or Edge with hardware acceleration on.` : String(error?.message ?? error);
  document.body.appendChild(box);
}

boot().catch((error) => { loader.remove(); readyReject(error); showFailure(error); });

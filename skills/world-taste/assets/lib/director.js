// The camera director. Manual mode holds one preset (number keys pick it, the mouse looks around a little);
// director mode (C) cuts between presets every 6 to 10 seconds like a film editor, each shot a slow, eased
// move from its start to its end framing, with no UI. Captures freeze the move at a fixed point, so the same
// preset always gives the same still.
// MIT. From The Golden Line's cameraman (sonnet-next), freed from the train and the track.
import * as THREE from 'three/webgpu';
import { Rng, clamp, smootherstep } from './core.js';

/**
 * A preset:
 *   { label, position: [x, y, z], target: [x, y, z], fov = 40,
 *     to: { position, target, fov },   // optional end framing for the slow move
 *     time,                            // optional time of day (0..1) this shot is meant for
 *     still = 0.35 }                   // where along the move a capture freezes
 * With `heightAt`, every y is metres above the ground under that point (so cameras never end up inside a hill).
 *
 * @param presets   { name: preset } in key order: the first is key 1
 * @param onCut     (name, preset) => void, after every change of shot (set the hour, reset exposure, ...)
 */
export function createDirector({ camera, presets, heightAt = null, element = window, onCut = null, minShot = 6, maxShot = 10, seed = 11, look = true }) {
  const names = Object.keys(presets);
  const rng = new Rng(seed);
  const state = { name: names[0], elapsed: 0, duration: 12, director: false, frozen: null, yaw: 0, pitch: 0, yawT: 0, pitchT: 0 };
  const from = { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 40 };
  const to = { p: new THREE.Vector3(), t: new THREE.Vector3(), fov: 40 };
  const p = new THREE.Vector3(), t = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3();

  const ground = (xyz, out) => {
    out.set(xyz[0], xyz[1], xyz[2]);
    if (heightAt) out.y += heightAt(xyz[0], xyz[2]);
    return out;
  };

  function cut(name, { freeze = false } = {}) {
    const preset = presets[name];
    if (!preset) return false;
    state.name = name;
    state.elapsed = 0;
    state.duration = state.director ? rng.range(minShot, maxShot) : (preset.drift ?? 16);
    state.frozen = freeze ? (preset.still ?? 0.35) : null;
    state.yaw = state.pitch = state.yawT = state.pitchT = 0;
    ground(preset.position, from.p); ground(preset.target, from.t); from.fov = preset.fov ?? 40;
    const end = preset.to ?? {};
    ground(end.position ?? preset.position, to.p); ground(end.target ?? preset.target, to.t); to.fov = end.fov ?? from.fov;
    apply();
    onCut?.(name, preset);
    return true;
  }

  function apply() {
    const f = state.frozen ?? smootherstep(0, 1, clamp(state.elapsed / state.duration, 0, 1));
    p.lerpVectors(from.p, to.p, f);
    t.lerpVectors(from.t, to.t, f);
    // Mouse look turns the camera about its own position, never more than a few degrees.
    if (state.yaw || state.pitch) {
      dir.subVectors(t, p);
      const len = dir.length();
      dir.normalize();
      side.crossVectors(dir, camera.up).normalize();
      dir.applyAxisAngle(camera.up, -state.yaw).applyAxisAngle(side, -state.pitch);
      t.copy(p).addScaledVector(dir, len);
    }
    camera.position.copy(p);
    camera.lookAt(t);
    const fov = from.fov + (to.fov - from.fov) * f;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }

  function nextShot() {
    const pool = names.filter((n) => n !== state.name && presets[n].director !== false);
    return pool.length ? rng.pick(pool) : state.name;
  }

  // ---------------------------------------------------------------- input
  const onKey = (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const n = Number(e.key);
    if (n >= 1 && n <= names.length) { state.director = false; cut(names[n - 1]); listeners.forEach((fn) => fn()); }
    else if (e.key === 'c' || e.key === 'C') { api.setDirector(!state.director); }
  };
  let dragging = false, lastX = 0, lastY = 0;
  const onDown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; };
  const onUp = () => { dragging = false; };
  const onMove = (e) => {
    if (!dragging || state.director || !look) return;
    state.yawT = clamp(state.yawT + (e.clientX - lastX) * 0.0025, -0.5, 0.5);
    state.pitchT = clamp(state.pitchT + (e.clientY - lastY) * 0.0025, -0.25, 0.25);
    lastX = e.clientX; lastY = e.clientY;
  };
  addEventListener('keydown', onKey);
  element.addEventListener('pointerdown', onDown);
  addEventListener('pointerup', onUp);
  addEventListener('pointermove', onMove);
  const listeners = [];

  const api = {
    names,
    get name() { return state.name; },
    get director() { return state.director; },
    /** Jump to a preset. `freeze` holds the move at the preset's `still` point (for captures). */
    select(name, options) { return cut(name, options); },
    setDirector(on) {
      state.director = !!on;
      document.body.classList.toggle('director', state.director);
      cut(state.director ? nextShot() : state.name);
      listeners.forEach((fn) => fn());
    },
    /** (fn) called when the shot or mode changes by key. */
    onChange(fn) { listeners.push(fn); },
    update(dt) {
      state.elapsed += dt;
      const k = 1 - Math.exp(-dt * 6);
      state.yaw += (state.yawT - state.yaw) * k;
      state.pitch += (state.pitchT - state.pitch) * k;
      if (state.director && state.elapsed >= state.duration) cut(nextShot());
      else apply();
    },
    dispose() {
      removeEventListener('keydown', onKey);
      element.removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointermove', onMove);
    },
  };
  return api;
}

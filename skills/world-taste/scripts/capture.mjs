#!/usr/bin/env node
// capture: takes a still from every camera preset of a built world on the real GPU, and lays each one next to
// its reference photos, so a critic can compare them side by side.
//
// Usage (from the project folder):
//   node capture.mjs --html dist/index.html [--refs refs] [--out stills] [--cams hero,wide] [--size 1920x1080]
//   node capture.mjs --url http://localhost:5173 ...
//   [--time 0.6]          force one time of day for every still
//   [--allow-software]    let it run on a machine with no GPU (never the default)
//   [--verbose]           print every console message from the page
//
// Writes  <out>/<camera>.png             the still
//         <out>/compare/<camera>.png     still on the left, up to two references (refs/<camera>/*) on the right
//         <out>/capture.json             adapter, timings, draw calls, every console error
// Exits 1 on a page error, a WebGPU validation or shader error, or a CPU rasteriser.
//
// The world must expose the world-taste hook:
//   window.__worldTaste = { ready, cameras: [...], setCamera(name) (may return a promise), setTime?(t) }
// Needs Playwright in the project: pnpm add -D playwright && pnpm exec playwright install chromium
// Based on The Golden Line's tools/shot.mjs and tools/gpu.mjs.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const OUT = path.resolve(String(opt('out', 'stills')));
const REFS = path.resolve(String(opt('refs', 'refs')));
const [W, H] = String(opt('size', '1920x1080')).split('x').map(Number);
const CAMS = opt('cams', null);
const TIME = opt('time', null);
const ALLOW_SOFTWARE = opt('allow-software', false) === true;
const TIMEOUT = Number(opt('timeout', 120000));
const VERBOSE = opt('verbose', false) === true;
let target;
if (opt('url', null)) target = new URL(String(opt('url')));
else target = new URL(pathToFileURL(path.resolve(String(opt('html', 'dist/index.html')))).href);
if (!target.searchParams.has('hud')) target.searchParams.set('hud', '0');

// ---------- Playwright, resolved from the project (this script may live in the skill folder) ----------
async function loadChromium() {
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  for (const name of ['playwright', 'playwright-core']) {
    try { const mod = await import(pathToFileURL(req.resolve(name)).href); const c = mod.chromium ?? mod.default?.chromium; if (c) return c; } catch {}
  }
  console.error('capture: Playwright not found. In the project run: pnpm add -D playwright && pnpm exec playwright install chromium');
  process.exit(2);
}

// ---------- GPU: insist on hardware, prove it from inside the page ----------
const ANGLE = process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=vulkan', '--enable-features=Vulkan'];
const GPU_ARGS = [...ANGLE, '--use-gl=angle', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
  '--force_high_performance_gpu', '--enable-unsafe-webgpu'];
const SOFTWARE = /swiftshader|llvmpipe|software|basic render|warp/i;

let browser;
const bye = async (code, why) => {
  if (why) console.error('[teardown]', why);
  try { await browser?.close(); } catch {}
  process.exit(code);
};
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));
const watchdog = setTimeout(() => bye(1, `timed out after ${TIMEOUT} ms`), TIMEOUT);

const chromium = await loadChromium();
// channel 'chromium' is the full build with new headless mode (the old headless shell has no WebGPU).
// Playwright adds --enable-unsafe-swiftshader by default; strip it so a software fallback can't be silent.
browser = await chromium.launch({
  headless: opt('headed', false) !== true,
  channel: 'chromium',
  args: GPU_ARGS,
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
if (process.platform !== 'win32') {
  // Headless Chromium on Linux sometimes returns no adapter on the first request.
  await page.addInitScript(`(() => { const g = navigator.gpu; if (!g) return; const orig = g.requestAdapter.bind(g);
    g.requestAdapter = async (o) => { for (let i = 0; i < 6; i++) { const a = await orig(o); if (a) return a; await new Promise((r) => setTimeout(r, 60)); } return null; }; })();`);
}
const problems = [];
page.on('console', (m) => {
  const text = m.text();
  if (text.includes('powerPreference option is currently ignored')) return;
  if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|createShaderModule|THREE\.TSL|THREE\.Node/i.test(text)) problems.push(text);
  if (VERBOSE || /^\[(gpu|world|grass|trees|perf)\]/.test(text)) console.log(VERBOSE ? `[page:${m.type()}] ${text.slice(0, 600)}` : text);
});
page.on('pageerror', (e) => problems.push(String(e.stack || e.message || e)));

await page.goto(target.href, { waitUntil: 'load', timeout: 60000 });

const adapter = await page.evaluate(async () => {
  const out = {};
  try {
    const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    const i = a?.info;
    out.webgpu = a ? `${i?.vendor ?? ''} ${i?.architecture ?? ''} ${i?.device ?? ''} ${i?.description ?? ''}`.trim() : null;
    out.fallback = !!(i?.isFallbackAdapter ?? a?.isFallbackAdapter);
  } catch (e) { out.error = String(e); }
  const gl = document.createElement('canvas').getContext('webgl2');
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  out.webgl = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  return out;
});
console.log(`[gpu] webgpu: ${adapter.webgpu ?? 'none'}${adapter.fallback ? ' (FALLBACK)' : ''} | webgl: ${adapter.webgl}`);
if (!ALLOW_SOFTWARE && (!adapter.webgpu || adapter.fallback || SOFTWARE.test(`${adapter.webgpu} ${adapter.webgl}`))) {
  await bye(1, `no hardware WebGPU adapter (${adapter.webgpu ?? adapter.error ?? 'none'} | ${adapter.webgl}). Pass --allow-software only on a machine with no GPU.`);
}

const t0 = Date.now();
try {
  await page.waitForFunction(() => window.__worldTaste, null, { timeout: 15000 });
  await page.evaluate(() => window.__worldTaste.ready);
} catch (e) {
  console.error('[capture] world never became ready:', String(e.message).split('\n')[0]);
  for (const p of problems.slice(0, 8)) console.error('  !', p.slice(0, 1500));
  await bye(1);
}
console.log(`[capture] ready in ${Date.now() - t0} ms`);
// Let a loading screen finish fading (wt-loader from the kit, or any element marked data-loader).
await page.waitForFunction(() => !document.querySelector('#wt-loader, #gl-loader, [data-loader]'), null, { timeout: 5000 }).catch(() => {});

let cameras = await page.evaluate(() => window.__worldTaste.cameras || []);
if (CAMS) cameras = cameras.filter((c) => String(CAMS).split(',').includes(c));
if (!cameras.length) await bye(1, 'the world exposes no cameras (window.__worldTaste.cameras)');
fs.mkdirSync(path.join(OUT, 'compare'), { recursive: true });

const stills = [];
for (const cam of cameras) {
  await page.evaluate(async ({ cam, time }) => {
    const wt = window.__worldTaste;
    await wt.setCamera(cam);
    if (time !== null && wt.setTime) wt.setTime(Number(time));
    // a few frames for shadows, the environment map and exposure to settle
    for (let i = 0; i < 8; i++) await new Promise((r) => requestAnimationFrame(r));
  }, { cam, time: TIME });
  const file = path.join(OUT, `${cam.replace(/[^a-z0-9_-]/gi, '_')}.png`);
  await page.screenshot({ path: file });
  const stats = await page.evaluate(() => window.__worldTaste.stats?.() ?? null);
  stills.push({ camera: cam, file, stats });
  console.log(`[capture] ${path.relative(process.cwd(), file)}${stats ? `  (${stats.drawCalls} draws, ${(stats.triangles / 1e6).toFixed(2)}M tris)` : ''}`);
}

// ---------- frame rate over three seconds of the live loop ----------
const fps = await page.evaluate(() => new Promise((resolve) => {
  window.__worldTaste.setTimeScale?.(1);
  const times = [];
  let last = performance.now();
  const start = last;
  const tick = (t) => {
    times.push(t - last); last = t;
    if (t - start < 3000) requestAnimationFrame(tick);
    else { const s = times.slice(2).sort((a, b) => a - b); resolve({ fps: Math.round(1000 / (s.reduce((a, b) => a + b, 0) / s.length)), p95ms: Math.round(s[Math.floor(s.length * 0.95)]) }); }
  };
  requestAnimationFrame(tick);
}));
console.log(`[capture] ${fps.fps} fps, p95 ${fps.p95ms} ms (headless; run --headed for real-window numbers)`);

// ---------- side-by-side sheets against refs/<camera>/ ----------
const IMG = /\.(png|jpe?g|webp)$/i;
const mime = (f) => (/\.png$/i.test(f) ? 'image/png' : /\.webp$/i.test(f) ? 'image/webp' : 'image/jpeg');
const dataUrl = (f) => `data:${mime(f)};base64,${fs.readFileSync(f).toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sheet = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
let sheets = 0;
for (const s of stills) {
  const dir = path.join(REFS, s.camera);
  const refs = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => IMG.test(f)).sort().slice(0, 2).map((f) => path.join(dir, f)) : [];
  if (!refs.length) continue;
  const h = refs.length > 1 ? 1080 : 540;
  const cell = (src, label) => `<div style="position:relative;min-height:0;overflow:hidden"><img src="${src}" style="width:100%;height:100%;object-fit:cover;display:block"><span style="position:absolute;left:8px;top:8px;background:#000c;color:#fff;font:600 15px system-ui;padding:3px 9px;border-radius:4px">${esc(label)}</span></div>`;
  await sheet.setViewportSize({ width: 1920, height: h });
  await sheet.setContent(`<!doctype html><body style="margin:0;background:#000;width:1920px;height:${h}px;display:grid;gap:4px;grid-template-columns:1fr 1fr;grid-template-rows:${refs.length > 1 ? '1fr 1fr' : '1fr'}">
    <div style="grid-row:1 / span ${refs.length};display:flex;align-items:center"><div style="width:100%;aspect-ratio:16/9">${cell(dataUrl(s.file), `RENDER: ${s.camera}`)}</div></div>
    ${refs.map((f) => cell(dataUrl(f), `REFERENCE: ${path.basename(f)}`)).join('')}</body>`, { waitUntil: 'load' });
  await sheet.screenshot({ path: path.join(OUT, 'compare', `${s.camera}.png`) });
  sheets++;
}
if (!sheets) console.log(`[capture] no reference folders found under ${path.relative(process.cwd(), REFS) || '.'}/<camera>/ (run scripts/refs.mjs)`);

fs.writeFileSync(path.join(OUT, 'capture.json'), JSON.stringify({
  url: target.href, size: `${W}x${H}`, adapter, fps, readyMs: Date.now() - t0, stills: stills.map((s) => ({ ...s, file: path.basename(s.file) })), problems,
}, null, 2));
if (problems.length) {
  console.error(`[capture] ${problems.length} console/page error(s):`);
  for (const p of problems.slice(0, 10)) console.error('  !', p.slice(0, 1200));
}
console.log(`[capture] ${stills.length} stills, ${sheets} compare sheets in ${path.relative(process.cwd(), OUT) || '.'}`);
clearTimeout(watchdog);
await bye(problems.length ? 1 : 0);

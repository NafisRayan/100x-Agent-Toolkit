import fs from 'node:fs';
import path from 'node:path';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function createOutputDirectory(outputRoot) {
  fs.mkdirSync(outputRoot, { recursive: true });
  // Each run owns a fresh directory; never clear a user-supplied path.
  const output = fs.mkdtempSync(path.join(outputRoot, 'run-'));
  fs.mkdirSync(path.join(output, 'shots'));
  return output;
}

const IMAGE = /\.(png|jpe?g|webp)$/i;
const isDirectory = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };

// Reference photos can sit loose in refs/ or, as refs.mjs saves them and SKILL.md asks, in one folder per
// camera (refs/hero/, refs/wide/...). Read both: the top level and one folder down.
export function listReferenceImages(refDir) {
  if (!isDirectory(refDir)) return [];
  const images = (dir) => fs.readdirSync(dir)
    .filter((f) => !f.startsWith('.') && IMAGE.test(f))
    .map((f) => path.join(dir, f))
    .filter(isFile);
  const found = images(refDir);
  for (const name of fs.readdirSync(refDir)) {
    const dir = path.join(refDir, name);
    if (!name.startsWith('.') && isDirectory(dir)) found.push(...images(dir));
  }
  return found.sort();
}

export function contactSheetHtml({ target, W, H, softwareGL, perf, hard, warn, shots, refMetrics, motion, toDataUrl }) {
  const card = (src, label, sub = '') => `<figure><img src="${escapeHtml(src)}"><figcaption><b>${escapeHtml(label)}</b>${sub ? ` · ${escapeHtml(sub)}` : ''}</figcaption></figure>`;
  const metricLine = (m) => `bright ${m.brightness} · contrast ${m.contrast} · sat ${m.saturation}`;
  // Reports only need inline styles and embedded images, never scripts or network access.
  return `<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
  body{margin:0;padding:28px;background:#0e0f11;color:#e8e6e1;font:14px/1.4 ui-sans-serif,system-ui,sans-serif}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#9a968e;margin:26px 0 10px}
  .meta{color:#9a968e;margin-bottom:6px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:14px}
  .strip{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}
  figure{margin:0;background:#17181b;border-radius:8px;overflow:hidden}
  img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
  figcaption{padding:8px 10px;color:#b8b4ac;font-size:12px}
  .flags{background:#17181b;border-radius:8px;padding:12px 16px;margin:0} .flags li{margin:3px 0}
  .bad{color:#ff8a7a}.warn{color:#f2c46d}.ok{color:#8fd19e}
</style></head><body>
<h1>world-check</h1>
<div class="meta">${escapeHtml(target)} · ${escapeHtml(W)}x${escapeHtml(H)} · ${softwareGL ? 'software GL' : `${escapeHtml(perf.fps)} fps`} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')}</div>
<ul class="flags">${hard.map((f) => `<li class="bad">✕ ${escapeHtml(f)}</li>`).join('')}${warn.map((f) => `<li class="warn">! ${escapeHtml(f)}</li>`).join('')}${!hard.length && !warn.length ? '<li class="ok">No automatic flags. Now judge it by eye against the references.</li>' : ''}</ul>
<h2>Your world</h2>
<div class="grid">${shots.map((s) => card(toDataUrl(s.file), s.name, metricLine(s.m))).join('')}</div>
${refMetrics.length ? `<h2>References</h2><div class="grid">${refMetrics.map((r) => card(toDataUrl(r.file), r.name ?? path.basename(r.file), metricLine(r.m))).join('')}</div>` : ''}
${motion.length ? `<h2>Slow motion · 0.25x</h2><div class="strip">${motion.map((f, i) => `<figure><img src="${escapeHtml(toDataUrl(f))}"><figcaption>${i + 1}</figcaption></figure>`).join('')}</div>` : ''}
</body></html>`;
}

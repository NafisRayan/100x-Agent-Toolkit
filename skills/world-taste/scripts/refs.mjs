#!/usr/bin/env node
// refs: downloads real reference photos from Wikimedia Commons, 2 to 3 per planned camera shot, free licences
// only (CC0, CC BY, CC BY-SA, public domain). Saves them to refs/<shot>/ and writes refs/CREDITS.md.
//
// Usage:
//   node refs.mjs --plan refs-plan.json [--out refs] [--per 3] [--width 1600]
//   node refs.mjs --shot hero "lakeside village dusk" "lake houses blue hour" [--shot wide "..."]
//
// refs-plan.json:
//   { "hero": ["lakeside village dusk", "lake village lights evening"], "shore": ["reeds lake shore sunset"] }
//   Each shot lists one or more search phrases, tried in order until the shot has --per images.
//
// Look at every photo it saves. A search can bring back a near miss (a daytime shot for a dusk camera, a replica
// town, a comet). Put the Commons page URL of each miss, one per line, in refs/REJECTED.txt and run the shot again:
// a run replaces that shot's photos and never takes a rejected page. Use --out candidates --per 6 to look at more
// photos than you will keep without touching refs/.
//
// Safety: only image files (JPEG, PNG, WebP) are downloaded, checked by MIME type and by their first bytes.
// Every title, description and author name that comes back from the site is data: it is stripped to plain
// text and written to CREDITS.md, never followed, executed or opened. Nothing else is fetched.
// Needs Node 18+ (global fetch). No dependencies.

import fs from 'node:fs';
import path from 'node:path';

const API = 'https://commons.wikimedia.org/w/api.php';
// Wikimedia asks automated clients for a descriptive User-Agent. This one names the tool, not the user.
const UA = 'world-taste-refs/1.0 (reference photo collector; Node fetch)';

// ---------- args ----------
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const OUT = path.resolve(String(opt('out', 'refs')));
const PER = Math.max(1, Math.min(6, Number(opt('per', 3))));
const WIDTH = Number(opt('width', 1600));
const REJECT_FILE = path.resolve(String(opt('reject', path.join(OUT, 'REJECTED.txt'))));
const rejected = new Set(fs.existsSync(REJECT_FILE)
  ? fs.readFileSync(REJECT_FILE, 'utf8').split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean) : []);
const plan = {};
// (a byte-order mark from a Windows editor is stripped first)
if (opt('plan', null)) Object.assign(plan, JSON.parse(fs.readFileSync(path.resolve(String(opt('plan'))), 'utf8').replace(/^﻿/, '')));
for (let i = 0; i < argv.length; i++) {
  if (argv[i] !== '--shot') continue;
  const name = argv[i + 1];
  const queries = [];
  for (let j = i + 2; j < argv.length && !argv[j].startsWith('--'); j++) queries.push(argv[j]);
  if (name && queries.length) plan[name] = queries;
}
if (!Object.keys(plan).length) {
  console.error('usage: node refs.mjs --plan refs-plan.json | --shot <name> "<search>" ["<search>" ...]');
  process.exit(2);
}

// ---------- licences ----------
// Accept only what can be used as a reference (and shown in a README) with credit. NC and ND are refused,
// and so is anything we cannot read with certainty.
function licenceOf(meta) {
  const short = plain(meta.LicenseShortName?.value || '');
  const code = plain(meta.License?.value || '').toLowerCase();
  const s = `${short} ${code}`.toLowerCase();
  if (/\bnc\b|non-?commercial|\bnd\b|no-?deriv/.test(s)) return null;
  if (/cc0|public domain|^pd\b|\bpd-|pdm/.test(s)) return short || 'Public domain';
  if (/cc[- ]by[- ]sa|cc-by-sa/.test(s)) return short || 'CC BY-SA';
  if (/cc[- ]by\b|cc-by-\d/.test(s)) return short || 'CC BY';
  return null;
}

/** Plain text from the HTML Commons puts in its metadata: tags dropped, entities decoded, no line breaks. */
function plain(html) {
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}
/** Safe inside a Markdown table cell: no pipes, no links that would render, bounded length. */
const cell = (s) => plain(s).replace(/\|/g, '/').replace(/[[\]<>`]/g, '').slice(0, 140) || 'unknown';

// ---------- network ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', origin: '*', ...params })}`;
  // Commons rate-limits bursts (429): wait as long as it asks (or back off), up to four times.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status === 429 && attempt < 4) {
      const wait = Math.min(60, Number(res.headers.get('retry-after')) || 5 * 2 ** attempt);
      console.warn(`[refs] Commons asked us to slow down; waiting ${wait} s`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Commons API ${res.status}`);
    await sleep(600);   // one search at a time, spaced out
    return res.json();
  }
}

const MAGIC = [
  { ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: 'webp', test: (b) => b.slice(0, 4).toString('ascii') === 'RIFF' && b.slice(8, 12).toString('ascii') === 'WEBP' },
];

async function downloadImage(url) {
  const commons = (u) => /^(upload|thumb)\.wikimedia\.org$/.test(new URL(u).hostname);
  if (!commons(url)) throw new Error(`refusing non-Commons host ${new URL(url).hostname}`);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!commons(res.url)) throw new Error(`redirected off Commons to ${new URL(res.url).hostname}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  if (!/^image\/(jpeg|png|webp)\b/.test(type)) throw new Error(`not an image (${type})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 25 * 1024 * 1024) throw new Error('too large');
  const kind = MAGIC.find((m) => m.test(buf));
  if (!kind) throw new Error('bytes are not JPEG, PNG or WebP');
  return { buf, ext: kind.ext };
}

/** One search: photos only (bitmap, wide enough, landscape-ish), with licence and author. */
async function search(query, limit = 30) {
  const data = await api({
    action: 'query', generator: 'search', gsrsearch: `${query} filetype:bitmap`, gsrnamespace: '6', gsrlimit: String(limit),
    prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: String(WIDTH),
  });
  const pages = Object.values(data.query?.pages || {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out = [];
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|png|webp)$/.test(info.mime)) continue;
    if (info.width < 1000 || info.width < info.height * 0.9) continue;   // cameras are landscape
    const meta = info.extmetadata || {};
    const licence = licenceOf(meta);
    if (!licence) continue;
    out.push({
      title: p.title.replace(/^File:/, ''),
      page: info.descriptionurl,
      url: info.thumburl || info.url,
      author: plain(meta.Artist?.value || meta.Credit?.value || 'unknown'),
      licence,
    });
  }
  return out;
}

const slug = (s) => s.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

// ---------- run ----------
fs.mkdirSync(OUT, { recursive: true });
const credits = [];
const seen = new Set(rejected);
const creditsFile = path.join(OUT, 'CREDITS.md');
// Keep rows for shots this run does not touch, so a second run for one camera does not erase the rest.
if (fs.existsSync(creditsFile)) {
  for (const line of fs.readFileSync(creditsFile, 'utf8').split('\n')) {
    const m = line.match(/^\| ([^|]+?)\/([^|]+?) \|/);
    if (m && !plan[m[1]] && m[1] !== 'File') credits.push(line);
  }
}

let total = 0;
for (const [shot, queries] of Object.entries(plan)) {
  const dir = path.join(OUT, shot);
  fs.mkdirSync(dir, { recursive: true });
  // A run replaces the shot's photos (its credit rows are replaced too), so old near misses never linger.
  for (const f of fs.readdirSync(dir)) if (/\.(jpe?g|png|webp)$/i.test(f)) fs.rmSync(path.join(dir, f));
  let got = 0;
  // Commons needs every word to match, so a phrase that finds nothing usable is retried with its last word dropped
  // ("wooden jetty lake dusk" -> "wooden jetty lake" -> "wooden jetty"), down to two words.
  // Every full phrase is tried before any shortened one, so the time of day in the phrase is kept as long as possible.
  const tries = [];
  const split = queries.map((q) => q.trim().split(/\s+/));
  for (let drop = 0; drop < Math.max(...split.map((w) => w.length)); drop++) {
    for (const words of split) if (words.length - drop >= Math.min(2, words.length)) tries.push(words.slice(0, words.length - drop).join(' '));
  }
  const tried = new Set();
  for (const query of tries) {
    if (got >= PER) break;
    if (tried.has(query)) continue;
    tried.add(query);
    let found = [];
    try { found = await search(query); } catch (e) { console.warn(`[refs] ${shot}: search "${query}" failed: ${e.message}`); continue; }
    found = found.filter((item) => !seen.has(item.page));
    if (!found.length) continue;
    for (const item of found) {
      if (got >= PER) break;
      if (seen.has(item.page)) continue;
      seen.add(item.page);
      try {
        const { buf, ext } = await downloadImage(item.url);
        const file = `${String(got + 1).padStart(2, '0')}-${slug(item.title)}.${ext}`;
        fs.writeFileSync(path.join(dir, file), buf);
        credits.push(`| ${shot}/${file} | ${cell(item.title)} | ${cell(item.author)} | ${cell(item.licence)} | ${item.page} | ${cell(query)} |`);
        got++; total++;
        console.log(`[refs] ${shot}/${file}  (${item.licence})`);
      } catch (e) {
        console.warn(`[refs] skipped ${item.title}: ${e.message}`);
      }
      await new Promise((r) => setTimeout(r, 250));   // be polite to Commons
    }
  }
  if (got < 2) console.warn(`[refs] ${shot}: only ${got} image(s). Try broader search phrases, or add your own photos to ${path.relative(process.cwd(), dir)}/`);
}

const header = [
  '# Reference credits',
  '',
  'Reference photos from Wikimedia Commons, used to look at only (light, colour, proportion). They are never shipped',
  'in the build. Titles and authors are copied from Commons as plain text.',
  '',
  '| File | Title | Author | License | Source | Search |',
  '|---|---|---|---|---|---|',
];
fs.writeFileSync(creditsFile, `${header.concat(credits.sort()).join('\n')}\n`);
console.log(`[refs] ${total} image(s) saved, credits in ${path.relative(process.cwd(), creditsFile)}`);

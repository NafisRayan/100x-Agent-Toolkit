#!/usr/bin/env node
// new-world: starts a project from a template, with the kit and the capture script copied in.
//
//   node <skill-dir>/scripts/new-world.mjs <folder> [--template valley]
//
// Copies templates/<template>/ to <folder>, assets/lib/ to <folder>/src/lib/, scripts/capture.mjs and
// scripts/refs.mjs to <folder>/tools/. Refuses to overwrite a project that is already there.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skill = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ti = args.indexOf('--template');
const template = ti === -1 ? 'valley' : args[ti + 1];
const dest = args.find((a, i) => !a.startsWith('--') && (ti === -1 || i !== ti + 1));
if (!dest) { console.error('usage: node new-world.mjs <folder> [--template valley]'); process.exit(2); }

const from = path.join(skill, 'templates', template);
if (!fs.existsSync(from)) { console.error(`no template "${template}" in ${path.join(skill, 'templates')}`); process.exit(2); }
const to = path.resolve(dest);
// Never overwrite: an existing folder is fine (a skills install, a .git), a file the template would replace is not.
const clashes = ['package.json', 'vite.config.js', 'src', 'tools', 'refs-plan.json'].filter((f) => fs.existsSync(path.join(to, f)));
if (clashes.length) {
  console.error(`${to} already has ${clashes.join(', ')}; pick a new folder`);
  process.exit(1);
}
// A plain recursive copy: fs.cpSync crashed Node 22 outright (0xC0000409) copying between folders on one drive.
const SKIP = new Set(['node_modules', 'dist', 'stills', '.world-check']);
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const a = path.join(src, entry.name), b = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(a, b);
    else if (entry.isFile()) fs.copyFileSync(a, b);
  }
}
copyDir(from, to);
copyDir(path.join(skill, 'assets', 'lib'), path.join(to, 'src', 'lib'));
fs.mkdirSync(path.join(to, 'tools'), { recursive: true });
for (const f of ['capture.mjs', 'refs.mjs']) fs.copyFileSync(path.join(skill, 'scripts', f), path.join(to, 'tools', f));
console.log(`new world in ${to}
next:
  cd ${dest}
  pnpm install && pnpm exec playwright install chromium
  node tools/refs.mjs --plan refs-plan.json      (2-3 reference photos per camera)
  pnpm dev                                       (keys 1-5 cameras, C director)
  pnpm build && pnpm capture                     (stills + side-by-side sheets in stills/)`);

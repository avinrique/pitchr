#!/usr/bin/env node
// Builds the character review page at dist/review/ (served by the game server at /review/).
//   node tools/chargen/review.mjs
// Shows only fictional names. Re-run after each candidates run; `npm run build` clears dist/, so re-run after it too.
import { readFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..', '..');
const out = join(root, 'dist', 'review');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'img'), { recursive: true });

const records = readdirSync(join(root, 'data', 'startups')).map(f => JSON.parse(readFileSync(join(root, 'data', 'startups', f), 'utf8')));
const byStartup = Object.fromEntries(records.map(r => [r.id, r]));
const specs = readdirSync(join(here, 'characters')).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(here, 'characters', f), 'utf8')));

const existing = ['ola', 'urban-company', 'biteclub', 'tagz-foods', 'dazo', 'get-a-whey'];
for (const n of existing) copyFileSync(join(root, 'public', 'assets', 'founding', 'founders', `${n}.webp`), join(out, 'img', `existing-${n}.webp`));

const sections = specs.map(s => {
  const dir = join(here, 'work', s.id);
  const cands = existsSync(dir) && !existsSync(join(root, 'public', 'assets', 'founding', 'generated', s.id, 'body.webp')) ? readdirSync(dir).filter(f => /^cut_\d+\.png$/.test(f)) : [];
  for (const f of cands) copyFileSync(join(dir, f), join(out, 'img', `${s.id}-${f}`));
  const live = join(root, 'public', 'assets', 'founding', 'generated', s.id, 'body.webp');
  const approved = existsSync(live); if (approved) copyFileSync(live, join(out, 'img', `${s.id}-approved.webp`));
  const earlier = !approved && existsSync(join(dir, 'test2', 'cut_1101.png')) ? [['test2', 'cut_1101.png']] : [];
  for (const [d, f] of earlier) copyFileSync(join(dir, d, f), join(out, 'img', `${s.id}-${d}-${f}`));
  const r = byStartup[s.startupId];
  const company = r?.game.fictionalName ?? s.fictionalCompany;
  return `<section><h2>${esc(company)} <span>· ${esc(s.name)}</span></h2>
  <p class="spec">${esc(s.subject)} · ${esc(s.outfit)} · ${esc(s.shoes)} · ${esc(s.hair)}</p>
  <div class="row">${approved ? `<figure><img src="img/${esc(s.id)}-approved.webp"><figcaption><b style="color:#7fd48a">Approved · in the game</b></figcaption></figure>` : cands.length ? cands.map(f => { const seed = f.match(/\d+/)[0];
    return `<figure><img src="img/${esc(s.id)}-${f}"><figcaption>Candidate <b>${seed}</b><br><code>approve ${esc(company)} ${seed}</code></figcaption></figure>`; }).join('')
    : `<p class="wait">${existsSync(dir) ? 'New candidates are generating (about 8 minutes each); refresh this page.' : 'Queued: generated after you approve the style.'}</p>`}
  ${earlier.map(([d, f]) => `<figure><img src="img/${esc(s.id)}-${d}-${f}" style="opacity:.75"><figcaption>Earlier ${d === 'test2' ? 'test 2' : d}<br>(before fixes)</figcaption></figure>`).join('')}
  <div class="divider"></div>
  ${existing.slice(0, 3).map(n => `<figure class="ref"><img src="img/existing-${n}.webp"><figcaption>Existing founder (style reference)</figcaption></figure>`).join('')}</div></section>`;
}).join('');

writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Founder character review</title><style>
body{margin:0;background:#16181f;color:#e9e9ee;font:15px/1.45 -apple-system,system-ui,Helvetica,Arial,sans-serif}
header{padding:22px 28px;border-bottom:1px solid #2c2f3a} h1{margin:0;font-size:22px;color:#f2c35b}
header p{margin:6px 0 0;color:#a9adbb;max-width:900px}
section{padding:22px 28px;border-bottom:1px solid #2c2f3a} h2{margin:0 0 4px;font-size:19px} h2 span{color:#a9adbb;font-weight:400}
.spec{color:#8d92a3;margin:0 0 14px;font-size:13px}
.row{display:flex;gap:22px;align-items:flex-end;overflow-x:auto;padding-bottom:6px}
figure{margin:0;text-align:center} figure img{height:460px;display:block;margin:0 auto 8px}
figure.ref img{height:460px;opacity:.9} figure.ref figcaption{color:#7d8293}
figcaption{font-size:13px;color:#cfd2dc} code{background:#262a35;padding:2px 6px;border-radius:4px;color:#f2c35b;font-size:12px}
.divider{width:2px;align-self:stretch;background:#d9a441;margin:0 6px} .wait{color:#7d8293}
</style></head><body>
<header><h1>Founder character review</h1>
<p>New founders generated locally on the Mac from text prompts only. Each is shown at the same height as existing founders (right of the gold line) for style comparison.
Nothing here is in the game yet. To approve one, reply in the chat with the line under it, for example <code>approve Fetchwise 1101</code>, or say what to change.</p></header>
${sections}</body></html>`);
console.log(`review page: dist/review/ (${specs.length} characters)`);

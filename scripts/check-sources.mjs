#!/usr/bin/env node
// Spot-checks every source cited in data/startups/*.json and data/excluded/*.json.
//
//   node scripts/check-sources.mjs            check sources not yet in data/source-check.json
//   node scripts/check-sources.mjs --all      re-check everything
//
// For each URL it records the HTTP status, the page title, and whether each quoted excerpt appears in the page text.
// Results go to data/source-check.json, which the PDF dossier reads for its source register.
// Plain GET requests with a generic User-Agent, no cookies, no personal data. Paywalled or blocked pages are recorded
// as "not checked automatically"; this script never tries to get around a paywall or a block.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const outFile = join(root, 'data', 'source-check.json');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 FoundingSharksSourceCheck/1.0';

function records() {
  const read = dir => existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(dir, f), 'utf8'))) : [];
  return [...read(join(root, 'data', 'startups')), ...read(join(root, 'data', 'excluded'))];
}

/** Every URL with the quotes cited from it, across all records. */
function citations() {
  const byUrl = new Map();
  const add = (url, quote, id) => {
    if (!url) return;
    const e = byUrl.get(url) ?? { url, quotes: [], ids: new Set() };
    if (quote) e.quotes.push(quote);
    e.ids.add(id); byUrl.set(url, e);
  };
  for (const r of records()) {
    for (const s of r.real?.sources ?? []) add(s.url, s.quote, r.id);
    for (const m of r.real?.milestones ?? []) add(m.sourceUrl, null, r.id);
    for (const u of r.exclusion?.evidence ?? []) add(u, null, r.id);
  }
  return [...byUrl.values()];
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', rupee: '₹' };
const decode = s => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m);
/** Comparable text: lower case, straight quotes, dashes and whitespace collapsed, most punctuation dropped. */
const norm = s => decode(s).toLowerCase().replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  .replace(/[^\p{L}\p{N}%$₹.'-]+/gu, ' ').replace(/\s+/g, ' ').trim();
const text = html => html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');

async function check(c) {
  const res = { url: c.url, checkedOn: new Date().toISOString().slice(0, 10), status: null, title: null, quotes: [] };
  try {
    const r = await fetch(c.url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
    res.status = r.status; res.finalUrl = r.url !== c.url ? r.url : undefined;
    const type = r.headers.get('content-type') ?? '';
    if (!r.ok || !/html|xml|text/.test(type)) { res.note = r.ok ? `not HTML (${type})` : 'not checked automatically (blocked, paywalled or moved)'; }
    else {
      const html = await r.text();
      const t = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
      res.title = t ? decode(t).replace(/\s+/g, ' ').trim().slice(0, 200) : null;
      const page = norm(text(html));
      for (const q of c.quotes) {
        const nq = norm(q.replace(/\.\.\.|…/g, ' '));
        // Whole quote, or every fragment between ellipses, must appear.
        const parts = norm(q).split(/\s*\.\.\.\s*|…/).map(p => p.trim()).filter(p => p.length > 8);
        const found = page.includes(nq) || (parts.length > 0 && parts.every(p => page.includes(p)));
        res.quotes.push({ quote: q, found });
      }
    }
  } catch (e) {
    res.note = `not checked automatically (${e.name === 'TimeoutError' ? 'timed out' : e.message})`;
  }
  return res;
}

const all = process.argv.includes('--all');
const prev = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : { results: [] };
const done = new Map(prev.results.map(r => [r.url, r]));
const todo = citations().filter(c => all || !done.has(c.url) || done.get(c.url).quotes.length !== c.quotes.length);
console.log(`${todo.length} URLs to check`);
for (let i = 0; i < todo.length; i += 6) {
  const batch = await Promise.all(todo.slice(i, i + 6).map(check));
  for (const r of batch) { done.set(r.url, r); console.log(`${r.status ?? '---'} ${r.quotes.map(q => q.found ? 'Q✓' : 'Q✗').join(' ')} ${r.url}`); }
}
const keep = new Set(citations().map(c => c.url));
const results = [...done.values()].filter(r => keep.has(r.url)).sort((a, b) => a.url.localeCompare(b.url));
writeFileSync(outFile, JSON.stringify({ about: 'Automatic source spot-check. found=false means the excerpt was not found in the fetched HTML (it may load by script, sit behind a block, or be paraphrased): such quotes need a manual check.', results }, null, 2) + '\n');
const q = results.flatMap(r => r.quotes);
console.log(`pages reached: ${results.filter(r => r.status === 200 && !r.note).length}/${results.length}; quotes found: ${q.filter(x => x.found).length}/${q.length}`);

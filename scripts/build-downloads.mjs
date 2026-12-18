#!/usr/bin/env node
// Writes the research downloads into dist/downloads/ (served by the game server at /downloads/):
//   founding-sharks-dossier.pdf  (run build-dossier.mjs first), startups.csv, sources.csv, index.html
// dist/ is rebuilt by `npm run build`, so re-run this afterwards. Contains real company names.
import { readFileSync, readdirSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRecords } from './build-startups.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'dist', 'downloads');
mkdirSync(out, { recursive: true });
const csv = rows => '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n';
const records = loadRecords();
const check = existsSync(join(root, 'data', 'source-check.json'))
  ? new Map(JSON.parse(readFileSync(join(root, 'data', 'source-check.json'), 'utf8')).results.map(r => [r.url, r])) : new Map();

writeFileSync(join(out, 'startups.csv'), csv([
  ['#', 'Real company', 'In-game name', 'Country', 'City', 'Sector', 'Founded', 'Real founders', 'Fictional founders',
    'Pitched round', 'Round date', 'Amount', 'Investors', 'Outcome rating', 'Multiplier', 'Rating reason', 'Current status',
    'Status as of', 'In game', 'Shark Tank check', 'Number of sources'],
  ...records.map((r, i) => [i + 1, r.real.name, r.game.fictionalName, r.real.country, r.real.city, r.real.sector, r.real.foundedYear ?? 'Not publicly disclosed',
    r.real.founders.join('; '), r.game.fictionalFounders.map(f => f.name).join('; '), r.real.roundTitle ?? r.real.roundType, r.real.roundDate,
    r.real.roundAmountText, (r.real.investors ?? []).join('; '), r.real.goldStandard.rating, `${r.real.goldStandard.multiplier}x`,
    r.real.goldStandard.reason, r.real.currentStatus, r.real.currentStatusAsOf, r.game.inPlay ? 'Yes' : 'Awaiting founder art',
    `No appearance found (checked ${r.real.sharkTankCheck.checkedOn})`, r.real.sources.length]),
]));

const srcRows = [];
for (const r of records) {
  for (const s of r.real.sources) {
    const c = check.get(s.url);
    srcRows.push([r.real.name, r.game.fictionalName, c?.title ?? '', s.publisher, s.url, s.publishedDate ?? '', s.retrievedOn ?? r.real.verifiedOn,
      s.claim, s.quote ?? '', !c ? '' : (c.status !== 200 || c.note) ? 'Could not fetch automatically' : !(c.quotes ?? []).length ? 'Page reached'
        : c.quotes.every(q => q.found) ? 'Page reached, excerpt found' : 'Page reached, excerpt needs manual check']);
  }
  for (const m of r.real.milestones) srcRows.push([r.real.name, r.game.fictionalName, check.get(m.sourceUrl)?.title ?? '', '', m.sourceUrl, '', r.real.verifiedOn, `Milestone ${m.date}: ${m.event}`, '', '']);
}
writeFileSync(join(out, 'sources.csv'), csv([['Company', 'In-game name', 'Page title', 'Publisher', 'URL', 'Published', 'Retrieved', 'Claim supported', 'Excerpt', 'Automatic check'], ...srcRows]));

const pdf = join(root, 'docs', 'dossier', 'founding-sharks-dossier.pdf');
const chars = join(root, 'docs', 'dossier', 'founder-characters.pdf');
if (existsSync(pdf)) copyFileSync(pdf, join(out, 'founding-sharks-dossier.pdf'));
if (existsSync(chars)) copyFileSync(chars, join(out, 'founder-characters.pdf'));
const excluded = existsSync(join(root, 'data', 'excluded')) ? readdirSync(join(root, 'data', 'excluded')).length : 0;

writeFileSync(join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Founding Sharks research downloads</title><style>
body{margin:0;background:#16181f;color:#e9e9ee;font:16px/1.5 -apple-system,system-ui,Helvetica,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:36px 24px} h1{color:#f2c35b;margin:0 0 6px} p{color:#a9adbb}
a.dl{display:block;background:#222632;border:1px solid #333848;border-radius:10px;padding:16px 18px;margin:12px 0;color:#e9e9ee;text-decoration:none}
a.dl:hover{border-color:#d9a441} a.dl b{color:#f2c35b} a.dl span{display:block;color:#a9adbb;font-size:14px;margin-top:3px}
</style></head><body><main>
<h1>Research downloads</h1>
<p>${records.length} startups (${records.filter(r => r.game.inPlay).length} in the game), ${excluded} excluded for Shark Tank appearances, ${srcRows.length} source citations. Updated ${new Date().toISOString().slice(0, 10)}.</p>
<a class="dl" href="/downloads/founding-sharks-dossier.pdf" download><b>Research dossier (PDF)</b><span>Catalogue, company profiles, due diligence, real ↔ fictional mapping, exclusion log, asset and licence registers, clickable source register.</span></a>
<a class="dl" href="/downloads/startups.csv" download><b>Startup list (CSV, opens in Excel / Sheets)</b><span>One row per startup: real and in-game names, round, outcome rating, status, founders.</span></a>
<a class="dl" href="/downloads/sources.csv" download><b>Sources (CSV)</b><span>Every citation: page title, publisher, URL, dates, the claim it supports, excerpt and automatic check result.</span></a>
${existsSync(chars) ? '<a class="dl" href="/downloads/founder-characters.pdf" download><b>Founder characters (PDF)</b><span>Which founder image each startup uses, and the new generated founders.</span></a>' : ''}
<p>Contains real company and founder names. Not investment advice.</p>
</main></body></html>`);
console.log(`downloads: ${out} (${records.length} startups, ${srcRows.length} citations)`);

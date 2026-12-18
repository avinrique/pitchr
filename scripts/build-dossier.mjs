#!/usr/bin/env node
// Builds the research dossier PDF from the same database the game uses.
//
//   node scripts/build-dossier.mjs          writes docs/dossier/founding-sharks-dossier.{html,pdf}
//   node scripts/build-dossier.mjs --html   HTML only
//
// Inputs: data/startups/*.json, data/excluded/*.json, data/source-check.json (from check-sources.mjs),
// data/asset-register.json, tools/chargen/models.json, package.json (+ installed packages' licence fields).
// The PDF is printed by the locally installed Google Chrome in headless mode (no extra install). Links stay clickable.
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { loadRecords, validate } from './build-startups.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = join(root, 'docs', 'dossier');
const json = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const maybe = (p, d) => existsSync(join(root, p)) ? json(p) : d;
const today = new Date().toISOString().slice(0, 10);

const records = loadRecords();
const errors = validate(records);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const excluded = existsSync(join(root, 'data', 'excluded'))
  ? readdirSync(join(root, 'data', 'excluded')).filter(f => f.endsWith('.json')).sort().map(f => json(`data/excluded/${f}`)) : [];
const check = new Map(maybe('data/source-check.json', { results: [] }).results.map(r => [r.url, r]));
const assets = maybe('data/asset-register.json', { groups: [] });
const models = maybe('tools/chargen/models.json', {});
const pkg = json('package.json');

// ------------------------------------------------------------------ helpers
const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nd = v => (v === null || v === undefined || v === '') ? '<span class="nd">Not publicly disclosed</span>' : esc(v);
const link = (url, text) => `<a href="${esc(url)}">${esc(text ?? url)}</a>`;
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const RATING_CLASS = { 'Strong Success': 'r3', Success: 'r2', Uncertain: 'r1', Failure: 'r0' };
const rating = g => `<span class="rating ${RATING_CLASS[g.rating]}">${esc(g.rating)} · ${g.multiplier}×</span>`;
const label = s => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
/** Marks "Estimate:" / "Analysis:" / "Verified:" prefixes so facts, estimates and analysis read differently. */
const tagged = s => {
  const m = String(s).match(/^(Verified|Estimate|Analysis)(?: that)?:?\s*(.*)$/i);
  if (!m) return esc(s);
  return `<span class="tag ${m[1].toLowerCase()}">${m[1]}</span> ${esc(m[2])}`;
};

// Source numbering: one global register, cited per company as [n].
const register = [];
const regIndex = new Map();
function cite(url, company, extra = {}) {
  if (!regIndex.has(url)) { regIndex.set(url, register.length + 1); register.push({ url, companies: new Set(), claims: [], ...extra }); }
  const e = register[regIndex.get(url) - 1];
  e.companies.add(company);
  for (const k of ['publisher', 'publishedDate', 'retrievedOn']) if (!e[k] && extra[k]) e[k] = extra[k];
  if (extra.claim) e.claims.push(extra.claim);
  return regIndex.get(url);
}
for (const r of records) {
  for (const s of r.real.sources) cite(s.url, r.real.name, { publisher: s.publisher, publishedDate: s.publishedDate, retrievedOn: s.retrievedOn ?? r.real.verifiedOn, claim: s.claim });
  for (const m of r.real.milestones) cite(m.sourceUrl, r.real.name, { retrievedOn: r.real.verifiedOn, claim: `${m.date}: ${m.event}` });
}
for (const x of excluded) for (const u of x.exclusion?.evidence ?? []) cite(u, x.name, { retrievedOn: x.exclusion.checkedOn, claim: 'Shark Tank appearance (exclusion evidence)' });
const ref = url => `<a class="ref" href="#src-${regIndex.get(url)}">[${regIndex.get(url)}]</a>`;

// ------------------------------------------------------------------ sections
const inPlay = records.filter(r => r.game.inPlay);
const legacyCount = existsSync(join(root, 'public/assets/founding/founders')) ? readdirSync(join(root, 'public/assets/founding/founders')).filter(f => f.endsWith('.webp')).length : 0;
const tempCount = records.filter(r => r.game.inPlay && /^temporary/.test(r.game.character.artStatus ?? '')).length;
const genCount = records.filter(r => /^generated/.test(r.game.character.artStatus ?? '')).length;
const counts = Object.fromEntries(Object.keys(RATING_CLASS).map(k => [k, records.filter(r => r.real.goldStandard.rating === k).length]));
// "Nigeria / USA" counts as two countries; one spelling per country.
const COUNTRY = { USA: 'United States', US: 'United States', UK: 'United Kingdom' };
const countryNames = c => c.split('/').map(x => COUNTRY[x.trim()] ?? x.trim());
const countries = [...new Set(records.flatMap(r => countryNames(r.real.country)))];
const sectors = [...new Set(records.map(r => r.real.sector))];
const quotes = [...check.values()].flatMap(c => c.quotes ?? []);
// Source-check figures over exactly the sources listed in the register (not every page ever fetched).
const stats = (() => {
  const reachedUrls = register.filter(s => { const c = check.get(s.url); return c && c.status === 200 && !c.note; });
  const qs = reachedUrls.flatMap(s => check.get(s.url).quotes ?? []);
  return { reached: reachedUrls.length, testable: qs.length, found: qs.filter(q => q.found).length };
})();

const cover = `
<section class="cover">
  <div class="kicker">Founding Sharks · Phase 2</div>
  <h1>Startup Research Dossier</h1>
  <p class="sub">The verified database behind the game: real companies, their fictional in-game identities, sources,
  due diligence, outcomes, and the register of every asset, tool and licence used.</p>
  <table class="facts">
    <tr><th>Companies catalogued</th><td>${records.length} (${inPlay.length} in play, ${records.length - inPlay.length} awaiting founder art)</td></tr>
    <tr><th>Excluded (Shark Tank)</th><td>${excluded.length}</td></tr>
    <tr><th>Countries</th><td>${esc(countries.join(', '))}</td></tr>
    <tr><th>Sectors</th><td>${sectors.length}</td></tr>
    <tr><th>Outcomes</th><td>${Object.entries(counts).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr>
    <tr><th>Sources in register</th><td>${register.length}</td></tr>
    <tr><th>Generated</th><td>${today}</td></tr>
  </table>
  <p class="warn">Contains real company and founder names. The game itself shows only the fictional names
  listed in the mapping section. Information is as of the dates stated and is not investment advice.</p>
</section>`;

const toc = `
<section class="toc"><h2>Contents</h2><ol>
  <li><a href="#method">Methodology</a></li>
  <li><a href="#catalogue">Catalogue</a></li>
  <li><a href="#profiles">Company profiles</a>
    <ol>${records.map(r => `<li><a href="#co-${r.id}">${esc(r.real.name)}</a> → ${esc(r.game.fictionalName)}</li>`).join('')}</ol></li>
  <li><a href="#mapping">Real ↔ fictional mapping</a></li>
  <li><a href="#exclusions">Exclusion log</a></li>
  <li><a href="#assets">Character and asset register</a></li>
  <li><a href="#tools">Resources, tools and licences</a></li>
  <li><a href="#sources">Source register</a></li>
</ol></section>`;

const method = `
<section id="method"><h2>1. Methodology</h2>
<h3>Selection</h3>
<p>Companies are found independently (company announcements, reputable press, accelerator directories) to cover
India and other markets, many sectors and every outcome. Each company is shown to the player at one real,
publicly reported funding round: the "pitch". Everything the founder says before the decision reflects what was
known at that time.</p>
<h3>Shark Tank exclusion</h3>
<p>Any company that pitched on any Shark Tank edition worldwide, or the same format (Dragons' Den, Lions' Den,
Die Höhle der Löwen, Money Tigers and others), is excluded. If an appearance cannot be ruled out, the company is
excluded. Each record lists the searches run and the date. Indirect links, such as a Shark investing off-show or a
sponsorship, are recorded but do not exclude a company. Excluded companies are listed in the exclusion log.</p>
<h3>Sources and verification</h3>
<ul>
  <li>Primary sources first (company blogs and filings, regulator and court documents, investor announcements),
  then reputable press. Wikipedia and data aggregators are used for discovery only.</li>
  <li>Paywalls and access controls are respected: paywalled pages are not used as sources.</li>
  <li>Each source records the claim it supports, the publisher, the publication date, the retrieval date and a short
  verbatim excerpt. An automatic check re-fetched every source in the register: ${stats.reached} of ${register.length}
  were reachable (${register.length - stats.reached} blocked, paywalled or script-rendered), and ${stats.found} of
  ${stats.testable} testable excerpts were found word-for-word. Pages that block automated requests or load text by script cannot be checked this way;
  those are marked in the source register for a manual check.</li>
  <li>Numbers are never invented. Where a figure was not published it is shown as "Not publicly disclosed".
  Disagreements between sources are listed per company, as are claims seen in only one weak source.</li>
</ul>
<h3>Facts, estimates and analysis</h3>
<p>Plain text is sourced fact. <span class="tag estimate">Estimate</span> marks a figure derived from sourced
numbers. <span class="tag analysis">Analysis</span> marks the researcher's judgement. <span class="tag verified">Verified</span>
marks a risk or exit route confirmed by a source.</p>
<h3>Gold Standard rating</h3>
<table class="grid">
  <tr><th>Rating</th><th>Multiplier</th><th>Meaning, for an investor in the pitched round</th></tr>
  <tr><td>${rating({ rating: 'Strong Success', multiplier: 3 })}</td><td>3×</td><td>Became a category leader; value grew roughly 10× or more (IPO, large valuation or acquisition) and the company is in good shape.</td></tr>
  <tr><td>${rating({ rating: 'Success', multiplier: 2 })}</td><td>2×</td><td>Clearly grew and created value, but not a breakout.</td></tr>
  <tr><td>${rating({ rating: 'Uncertain', multiplier: 1 })}</td><td>1×</td><td>Mixed or flat: roughly money back, unclear direction, or a rise followed by a fall to near the entry level.</td></tr>
  <tr><td>${rating({ rating: 'Failure', multiplier: 0 })}</td><td>0×</td><td>Shut down, insolvent, or sold well below the money raised.</td></tr>
</table>
<p>In the game, the multiplier is reduced for later-round dilution (35%) before a player's return is calculated.</p>
<h3>Fictional identities</h3>
<p>The game never shows a real company or founder name. Each company has a fictional name and fictional founders.
A build-time check fails if any real name, brand alias or founder name (full, first or last) appears in any text the
game can display. Founder characters are fictional. ${legacyCount} legacy founder images have unverified origin and
licence and must be replaced before public release. ${tempCount} ${tempCount === 1 ? 'company temporarily shares' : 'companies temporarily share'}
another founder's image. ${genCount} ${genCount === 1 ? 'founder was' : 'founders were'} newly generated on the project Mac and approved.</p>
</section>`;

const catalogue = `
<section id="catalogue"><h2>2. Catalogue</h2>
<table class="grid small">
  <tr><th>#</th><th>Company (real)</th><th>In game</th><th>Country</th><th>Sector</th><th>Pitched round</th><th>Outcome</th><th>Status as of</th><th>Play</th></tr>
  ${records.map((r, i) => `<tr>
    <td>${i + 1}</td><td><a href="#co-${r.id}">${esc(r.real.name)}</a></td><td>${esc(r.game.fictionalName)}</td>
    <td>${esc(countryNames(r.real.country).join(' and '))}</td><td>${esc(r.real.sector)}</td>
    <td>${esc(r.game.roundLabel)}<br><span class="muted">${esc(r.game.askLabel)}</span></td>
    <td>${rating(r.real.goldStandard)}</td><td>${esc(r.real.currentStatusAsOf)}</td>
    <td>${r.game.inPlay ? 'Yes' : '<span class="muted">Awaiting art</span>'}</td></tr>`).join('')}
</table></section>`;

function profile(r, i) {
  const x = r.real, g = r.game, dd = x.dueDiligence ?? {};
  const ddRows = Object.entries(dd).filter(([k]) => !['risks', 'exitOptions'].includes(k))
    .map(([k, v]) => `<tr><th>${esc(label(k))}</th><td>${/^Not publicly disclosed/i.test(v) ? nd(null) : tagged(v)}</td></tr>`).join('');
  const sourceList = x.sources.map(s => `<li>${ref(s.url)} <b>${esc(s.publisher)}</b>${s.publishedDate ? `, ${esc(s.publishedDate)}` : ''}: ${esc(s.claim)}${s.quote ? `<div class="quote">“${esc(s.quote)}”</div>` : ''}</li>`).join('');
  return `
<section class="profile" id="co-${r.id}">
  <div class="kicker">Profile ${i + 1} of ${records.length}</div>
  <h2>${esc(x.name)} <span class="arrow">→</span> <span class="fict">${esc(g.fictionalName)}</span></h2>
  <div class="row">${rating(x.goldStandard)} <span class="pill">${esc(x.sector)}</span> <span class="pill">${esc(x.city)}, ${esc(countryNames(x.country).join(' and '))}</span> <span class="pill">${g.inPlay ? 'In play' : 'Catalogued, awaiting founder art'}</span></div>
  <table class="facts">
    ${x.legalName ? `<tr><th>Legal name</th><td>${esc(x.legalName)}</td></tr>` : ''}
    <tr><th>Founded</th><td>${nd(x.foundedYear)}</td></tr>
    <tr><th>Founders</th><td>${esc(x.founders.join(', '))}</td></tr>
    <tr><th>Pitched round</th><td>${esc(x.roundTitle ?? x.roundType)}, ${esc(x.roundDate)}: ${esc(x.roundAmountText)}</td></tr>
    <tr><th>Investors</th><td>${esc((x.investors ?? []).join(', ')) || nd(null)}</td></tr>
  </table>
  <h3>At the time of the pitch</h3>
  <table class="facts">
    <tr><th>Problem</th><td>${esc(x.problem)}</td></tr>
    <tr><th>Product</th><td>${esc(x.product)}</td></tr>
    <tr><th>Business model</th><td>${tagged(x.businessModel)}</td></tr>
    <tr><th>Traction</th><td>${esc(x.tractionAtPitch)}</td></tr>
    <tr><th>Competition</th><td>${esc(x.competitionAtPitch)}</td></tr>
  </table>
  <h3>What happened</h3>
  <table class="grid small"><tr><th>Date</th><th>Event</th><th>Source</th></tr>
    ${x.milestones.map(m => `<tr><td>${esc(m.date)}</td><td>${esc(m.event)}</td><td>${ref(m.sourceUrl)}</td></tr>`).join('')}
  </table>
  <p><b>Status (as of ${esc(x.currentStatusAsOf)}):</b> ${esc(x.currentStatus)}</p>
  <p><b>Why it ${x.outcome === 'grew' ? 'grew' : 'turned out this way'}:</b> ${esc(x.whyGrewOrFailed)}</p>
  <p><b>Rating reason:</b> ${esc(x.goldStandard.reason)}</p>
  ${ddRows ? `<h3>Due diligence</h3><table class="facts">${ddRows}</table>` : `<h3>Due diligence</h3><p class="muted">No structured due-diligence fields recorded for this company yet; see the sections above.</p>`}
  ${dd.risks?.length ? `<p><b>Risks</b></p><ul>${dd.risks.map(v => `<li>${tagged(v)}</li>`).join('')}</ul>` : ''}
  ${dd.exitOptions?.length ? `<p><b>Exit routes</b></p><ul>${dd.exitOptions.map(v => `<li>${tagged(v)}</li>`).join('')}</ul>` : ''}
  ${x.conflicts?.length ? `<h3>Where sources disagree</h3><table class="grid small"><tr><th>Field</th><th>Reported values</th></tr>${x.conflicts.map(c => `<tr><td>${esc(c.field)}</td><td>${c.values.map(esc).join('<br>')}</td></tr>`).join('')}</table>` : ''}
  ${x.unverified?.length ? `<h3>Not fully verified</h3><ul>${x.unverified.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
  <h3>Shark Tank check</h3>
  <p>Result: <b>no appearance found</b> (checked ${esc(x.sharkTankCheck.checkedOn)}). Searches: ${x.sharkTankCheck.queries.map(q => `<code>${esc(q)}</code>`).join('; ')}.
  ${x.sharkTankCheck.notes ? `<br>${esc(x.sharkTankCheck.notes)}` : ''}</p>
  <h3>Sources</h3><ol class="sources">${sourceList}</ol>
  <p class="muted">Record verified ${esc(x.verifiedOn)}.</p>
</section>`;
}

const mapping = `
<section id="mapping"><h2>4. Real ↔ fictional mapping</h2>
<p>The only place where the real and fictional identities appear together.</p>
<table class="grid small"><tr><th>Real company</th><th>Fictional company</th><th>Real founders</th><th>Fictional founders (role)</th><th>Hidden aliases</th></tr>
${records.map(r => `<tr><td>${esc(r.real.name)}</td><td>${esc(r.game.fictionalName)}</td><td>${esc(r.real.founders.join(', '))}</td>
  <td>${r.game.fictionalFounders.map(f => `${esc(f.name)} <span class="muted">(${esc(f.role)})</span>`).join('<br>')}</td>
  <td class="muted">${esc(r.game.aliases.join(', '))}</td></tr>`).join('')}
</table></section>`;

const exclusions = `
<section id="exclusions"><h2>5. Exclusion log</h2>
<p>Companies removed from the database because they appeared on a Shark Tank-format show.</p>
<table class="grid small"><tr><th>Company</th><th>Reason</th><th>Checked</th><th>Evidence</th></tr>
${excluded.map(x => `<tr><td>${esc(x.name ?? x.real?.name ?? x.id)}</td><td>${esc(x.exclusion?.reason)}</td><td>${esc(x.exclusion?.checkedOn)}</td>
  <td>${(x.exclusion?.evidence ?? []).map(ref).join(' ') || '<span class="muted">Web searches recorded in the Phase 2 log</span>'}</td></tr>`).join('')}
</table></section>`;

// Characters per company + asset groups.
const generatedRig = id => { const p = `public/assets/founding/generated/${id}/rig.json`; return existsSync(join(root, p)) ? json(p) : null; };
const assetsSection = `
<section id="assets"><h2>6. Character and asset register</h2>
<h3>Founder characters</h3>
<table class="grid small"><tr><th>Fictional company</th><th>Character</th><th>Image in use</th><th>Status</th></tr>
${records.map(r => { const c = r.game.character, rig = generatedRig(c.id);
  return `<tr><td>${esc(r.game.fictionalName)}</td><td>${esc(c.id)}${c.brief ? `<br><span class="muted">${esc(`${c.brief.gender}, ${c.brief.age}: ${c.brief.appearance}`)}</span>` : ''}</td>
  <td>${c.image ? `<code>${esc(c.image)}</code>` : '<span class="muted">none yet</span>'}</td>
  <td>${rig ? `Generated (seed ${rig.provenance.seed}, ${esc(rig.provenance.date)})` : esc(c.artStatus ?? 'Existing image; provenance unverified (see below)')}</td></tr>`; }).join('')}
</table>
<h3>Asset groups</h3>
<table class="grid small"><tr><th>Path</th><th>What</th><th>Source</th><th>Licence</th><th>Status</th></tr>
${assets.groups.map(a => `<tr><td><code>${esc(a.path)}</code></td><td>${esc(a.what)}</td><td>${esc(a.source)}</td><td><b>${esc(a.licence)}</b></td><td>${esc(a.status)}</td></tr>`).join('')}
</table></section>`;

function npmLicence(name) {
  try { const p = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')); return [p.version, typeof p.license === 'string' ? p.license : p.license?.type ?? 'see package']; }
  catch { return ['not installed', 'see package']; }
}
const modelRows = Object.entries(models).filter(([k]) => k !== 'software').map(([k, m]) => `<tr><td>${esc(m.repo ?? k)}</td>
  <td>${esc(m.revision ? m.revision.slice(0, 12) : m.retrieved ?? '')}</td><td>${esc(m.license)}</td><td>${esc(m.use)}</td>
  <td>${m.licenseUrl || m.source ? link(m.licenseUrl ?? m.source, host(m.licenseUrl ?? m.source)) : ''}</td></tr>`).join('');
const sw = models.software ?? {};
const tools = `
<section id="tools"><h2>7. Resources, tools and licences</h2>
<h3>Image-generation models (run locally on the project Mac)</h3>
<table class="grid small"><tr><th>Model</th><th>Revision</th><th>Licence</th><th>Used for</th><th>Licence page</th></tr>${modelRows}</table>
<p class="muted">Generation software: ${esc(Object.entries(sw).map(([k, v]) => `${k} ${v}`).join(', '))}. Installed in a project-only
Python environment (<code>tools/chargen/.venv</code>); models are pinned by revision and cached in <code>tools/chargen/.cache</code>.</p>
<h3>Game software (npm)</h3>
<table class="grid small"><tr><th>Package</th><th>Version</th><th>Licence</th><th>Use</th></tr>
${[...Object.keys(pkg.dependencies ?? {}).map(n => [n, 'runtime']), ...Object.keys(pkg.devDependencies ?? {}).map(n => [n, 'build'])]
  .map(([n, use]) => { const [v, l] = npmLicence(n); return `<tr><td>${esc(n)}</td><td>${esc(v)}</td><td>${esc(l)}</td><td>${use}</td></tr>`; }).join('')}
</table>
<h3>Services and data sources</h3>
<table class="grid small"><tr><th>Resource</th><th>Use</th><th>Terms</th></tr>
  <tr><td>Gradium text-to-speech</td><td>Founder voices</td><td>Paid API under the provider's terms; key held server-side.</td></tr>
  <tr><td>Browser speech synthesis</td><td>Voice fallback</td><td>Built into the player's browser.</td></tr>
  <tr><td>Company websites, press, regulator and court pages</td><td>Facts in this dossier</td><td>Cited with short excerpts only; paywalled pages not used.</td></tr>
  <tr><td>SEC EDGAR</td><td>US company filings</td><td>Public; fair-access policy respected.</td></tr>
  <tr><td>Wikipedia, Crunchbase, Tracxn</td><td>Discovery and cross-checks only</td><td>Not cited as the only source of a fact; no scraping.</td></tr>
  <tr><td>Google Chrome (headless)</td><td>Prints this PDF</td><td>Already installed; no data leaves the Mac.</td></tr>
</table></section>`;

const sources = `
<section id="sources"><h2>8. Source register</h2>
<p>Every source cited in this dossier. "Check" is the automatic re-fetch: ✓ page reached and quoted excerpt found;
○ page reached, no excerpt to test; ✗ excerpt not found word-for-word (needs a manual check); — page could not be
fetched automatically (blocked, paywalled or script-rendered).</p>
<table class="grid tiny"><tr><th>#</th><th>Title / claim</th><th>Publisher</th><th>Published</th><th>Retrieved</th><th>Used for</th><th>Check</th></tr>
${register.map((s, i) => { const c = check.get(s.url); const q = c?.quotes ?? [];
  const mark = !c ? '' : (c.status !== 200 || c.note) ? '—' : !q.length ? '○' : q.every(x => x.found) ? '✓' : '✗';
  return `<tr id="src-${i + 1}"><td>${i + 1}</td>
  <td>${c?.title ? `<b>${esc(c.title)}</b><br>` : ''}${link(s.url, s.url.length > 90 ? s.url.slice(0, 87) + '…' : s.url)}<div class="muted">${esc([...new Set(s.claims)].slice(0, 3).join(' · '))}</div></td>
  <td>${esc(s.publisher ?? host(s.url))}</td><td>${esc(s.publishedDate ?? '')}</td><td>${esc(s.retrievedOn ?? '')}</td>
  <td>${esc([...s.companies].join(', '))}</td><td class="mark">${mark}</td></tr>`; }).join('')}
</table></section>`;

const css = `
@page { size: A4; margin: 16mm 14mm 18mm; @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt Helvetica, Arial, sans-serif; color: #777; } @bottom-left { content: "Founding Sharks · Startup Research Dossier · ${today}"; font: 8pt Helvetica, Arial, sans-serif; color: #777; } }
@page :first { @bottom-right { content: none; } @bottom-left { content: none; } }
* { box-sizing: border-box; }
body { font: 9.6pt/1.45 Georgia, 'Times New Roman', serif; color: #1d2230; margin: 0; }
h1, h2, h3, .kicker, th, .pill, .rating, .tag, table.grid, .toc { font-family: Helvetica, Arial, sans-serif; }
h1 { font-size: 30pt; margin: 4mm 0 3mm; color: #0f2a5c; } h2 { font-size: 15pt; color: #0f2a5c; margin: 0 0 3mm; border-bottom: 2px solid #d9a441; padding-bottom: 1.5mm; }
h3 { font-size: 10.5pt; margin: 5mm 0 1.5mm; color: #23314f; }
section { page-break-before: always; } section.cover { page-break-before: auto; padding-top: 40mm; }
.kicker { text-transform: uppercase; letter-spacing: .12em; font-size: 8pt; color: #b07d1c; }
.sub { font-size: 12pt; max-width: 150mm; color: #3a4256; } .warn { margin-top: 12mm; padding: 3mm 4mm; background: #fff6e3; border-left: 3px solid #d9a441; font-size: 9pt; }
a { color: #1f4fb8; text-decoration: none; } a.ref { font-family: Helvetica, Arial, sans-serif; font-size: 7.5pt; }
table { border-collapse: collapse; width: 100%; margin: 1.5mm 0 2mm; }
table.facts th { text-align: left; width: 34mm; vertical-align: top; font-size: 8.2pt; color: #4a5470; padding: 1mm 2mm 1mm 0; font-weight: 600; }
table.facts td { padding: 1mm 0; vertical-align: top; } table.facts tr { border-bottom: 1px solid #eceef3; }
table.grid th { background: #0f2a5c; color: #fff; font-size: 8pt; text-align: left; padding: 1.4mm 1.6mm; }
table.grid td { border-bottom: 1px solid #e3e6ee; padding: 1.2mm 1.6mm; vertical-align: top; font-size: 8.4pt; }
table.small td { font-size: 8pt; } table.tiny td { font-size: 7pt; line-height: 1.3; word-break: break-word; } table.tiny th { font-size: 7pt; }
tr { page-break-inside: avoid; } td.mark { text-align: center; font-size: 9pt; }
.rating { display: inline-block; padding: .4mm 2mm; border-radius: 2mm; font-size: 7.8pt; font-weight: 700; white-space: nowrap; }
.r3 { background: #d8f2df; color: #146c2e; } .r2 { background: #e3efd2; color: #3c6a12; } .r1 { background: #fff0c9; color: #7a5a00; } .r0 { background: #fbdcdc; color: #9b1c1c; }
.pill { display: inline-block; background: #eef1f7; border-radius: 2mm; padding: .4mm 2mm; font-size: 7.8pt; margin-left: 1mm; }
.row { margin: 0 0 2mm; } .arrow { color: #b07d1c; } .fict { color: #b07d1c; }
.nd { color: #8a90a2; font-style: italic; } .muted { color: #7a8194; font-size: 8pt; }
.tag { font-size: 6.8pt; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; padding: .2mm 1.2mm; border-radius: 1mm; }
.tag.estimate { background: #e6eefc; color: #1f4fb8; } .tag.analysis { background: #f3e8fb; color: #6b2a8f; } .tag.verified { background: #def3e4; color: #146c2e; }
.quote { color: #4a5470; font-style: italic; font-size: 8.2pt; margin: .5mm 0 0 3mm; }
ol.sources li { margin-bottom: 1.2mm; font-size: 8.4pt; } code { font-size: 7.6pt; background: #f3f4f8; padding: 0 1mm; border-radius: 1mm; }
.toc ol { line-height: 1.8; } .toc ol ol { line-height: 1.5; font-size: 9pt; }
`;

const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Founding Sharks · Startup Research Dossier</title><style>${css}</style></head><body>
${cover}${toc}${method}${catalogue}<div id="profiles"></div>${records.map(profile).join('')}${mapping}${exclusions}${assetsSection}${tools}${sources}
</body></html>`;

mkdirSync(outDir, { recursive: true });
const htmlPath = join(outDir, 'founding-sharks-dossier.html');
writeFileSync(htmlPath, html);
console.log(`HTML: ${htmlPath} (${records.length} companies, ${register.length} sources)`);
if (!process.argv.includes('--html')) {
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const pdf = join(outDir, 'founding-sharks-dossier.pdf');
  const profileDir = mkdtempSync(join(tmpdir(), 'dossier-chrome-'));   // separate profile: never touches the user's Chrome
  try {
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profileDir}`, '--no-pdf-header-footer',
      `--print-to-pdf=${pdf}`, pathToFileURL(htmlPath).href], { stdio: 'pipe', timeout: 120000 });
  } finally { rmSync(profileDir, { recursive: true, force: true }); }
  console.log(`PDF: ${pdf}`);
}

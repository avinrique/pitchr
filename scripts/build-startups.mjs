#!/usr/bin/env node
// Builds the game's startup deck from data/startups/*.json, the single source of truth.
//
//   node scripts/build-startups.mjs          validate, then write the generated files
//   node scripts/build-startups.mjs --check  validate only; exit 1 if the generated files are stale
//   node scripts/build-startups.mjs --validate  validate the records only (used while researching new ones)
//
// A record with game.inPlay === false is catalogued (validated, and in the PDF dossier) but kept out of the game until
// its founder character has been generated and approved.
//
// Generated (do not edit by hand):
//   src/founding/research.json   real, sourced facts (read by the server and the PDF; same shape as before)
//   src/founding/gameDeck.json   the fictional layer the game shows
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = join(root, 'data', 'startups');
const out = { research: join(root, 'src', 'founding', 'research.json'), game: join(root, 'src', 'founding', 'gameDeck.json') };

const RATINGS = { 'Strong Success': 3, Success: 2, Uncertain: 1, Failure: 0 };
const CARD_ORDER = ['name', 'problem', 'solution', 'audience', 'model', 'market', 'usp', 'ask'];
const SPOILERS = /\b(fail\w*|shut\w*|ipo|acquir\w*|unicorn|success\w*|closed|bankrupt\w*|listed|insolven\w*)\b/i;

export function loadRecords(dir = dataDir) {
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort()
    .map(f => ({ file: f, ...JSON.parse(readFileSync(join(dir, f), 'utf8')) }))
    .sort((a, b) => a.game.order - b.game.order);
}

/** Every string the game can show a player, in one list, for leak checks. */
export function gameStrings(g) {
  const strings = [g.fictionalName, g.teaser, g.roundLabel, g.askLabel, g.equityLabel, g.city, g.sector,
    g.pitch.hook, g.pitch.close, ...g.pitch.cards.flatMap(c => [c.value, c.say, c.note ?? '']),
    ...Object.values(g.table).flat().filter(v => typeof v === 'string'),
    ...g.fictionalFounders.flatMap(f => [f.name, f.role, f.background]),
    ...Object.values(g.answers ?? {}).flatMap(a => [a.say, a.note ?? '']),
    ...(g.dealChecks ?? []).flatMap(q => [q.prompt, q.explanation, ...q.options]),
    ...Object.values(g.keyNumbers ?? {}).flatMap(n => [n.value, n.source])];
  return strings.filter(Boolean);
}

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Matches a real name as a whole word, case-insensitively. */
export const aliasPattern = alias => new RegExp(`(^|[^\\p{L}\\p{N}])${escape(alias)}(?=$|[^\\p{L}\\p{N}])`, 'iu');

export function validate(records) {
  const errors = [];
  const err = (r, msg) => errors.push(`${r.file}: ${msg}`);
  const ids = new Set(), names = new Set(), orders = new Set(), founderNames = new Map();
  for (const r of records) {
    const { real, game } = r;
    if (!r.id || r.file !== `${r.id}.json`) err(r, 'id must match the file name');
    if (ids.has(r.id)) err(r, 'duplicate id'); ids.add(r.id);
    if (!real || !game) { err(r, 'needs real and game sections'); continue; }
    if (real.id !== r.id) err(r, 'real.id must match id');

    // Real layer: sourced, dated, honest about gaps.
    if (!real.name || !real.country || !real.city) err(r, 'real name, country and city are required');
    if (!Array.isArray(real.founders) || !real.founders.length) err(r, 'real founders are required');
    if (!Array.isArray(real.sources) || real.sources.length < 3) err(r, 'at least three sources');
    for (const s of real.sources ?? []) {
      if (!/^https:\/\//.test(s.url)) err(r, `source URL must be https: ${s.url}`);
      if (!s.claim || !s.publisher) err(r, `source needs a claim and publisher: ${s.url}`);
    }
    for (const m of real.milestones ?? []) if (!/^https:\/\//.test(m.sourceUrl)) err(r, `milestone source: ${m.event}`);
    if (!real.currentStatus || !real.currentStatusAsOf) err(r, 'dated current status required');
    if (!real.whyGrewOrFailed || real.whyGrewOrFailed.length < 40) err(r, 'explain the outcome');
    if (RATINGS[real.goldStandard?.rating] !== real.goldStandard?.multiplier) err(r, 'goldStandard multiplier must match its rating');
    if (!Array.isArray(real.unverified)) err(r, 'unverified must be a list (may be empty)');
    if (!['angel', 'seed', 'venture', 'shark-tank'].includes(real.roundType)) err(r, 'roundType must be angel, seed, venture or shark-tank');
    if ((real.roundTitle ?? '').length > 40) err(r, 'roundTitle is shown as a heading: keep it under 40 characters (put caveats in unverified/conflicts)');
    const st = real.sharkTankCheck;
    if (!st || st.appeared !== 'no' || !st.checkedOn || !Array.isArray(st.queries) || !st.queries.length)
      err(r, 'sharkTankCheck must show appeared: "no", the date and the queries (uncertain companies are excluded)');

    // Game layer: fictional, complete, spoiler-free.
    if (!game.fictionalName) err(r, 'fictionalName required');
    if (names.has(game.fictionalName)) err(r, 'fictionalName must be unique'); names.add(game.fictionalName);
    if (orders.has(game.order)) err(r, 'game.order must be unique'); orders.add(game.order);
    if (!Array.isArray(game.fictionalFounders) || !game.fictionalFounders.length) err(r, 'fictionalFounders required');
    if (!Array.isArray(game.aliases) || !game.aliases.length) err(r, 'aliases (real names to hide) required');
    if (typeof game.inPlay !== 'boolean') err(r, 'game.inPlay must be true or false');
    if (!game.character?.id) err(r, 'character id required');
    if (game.inPlay && !game.character?.image) err(r, 'a company in play needs a character image');
    if (!Array.isArray(game.ask) || game.ask.length !== 2) err(r, 'ask must be [ask, preMoney] in rupees (0 when not reported)');
    const keys = game.pitch?.cards?.map(c => c.key) ?? [];
    if (keys.join() !== CARD_ORDER.join()) err(r, `pitch cards must be ${CARD_ORDER.join(', ')}`);
    for (const c of game.pitch?.cards ?? []) {
      if (c.value.length > 48) err(r, `card too long (${c.key}): ${c.value}`);
      if (c.say.split(/\s+/).length > 16) err(r, `line too long (${c.key}): ${c.say}`);
    }
    if ((game.pitch?.hook ?? '').split(/\s+/).length > 14) err(r, 'hook too long');
    if (!/team behind/.test(game.pitch?.cards?.[0]?.say ?? '')) err(r, 'the first card introduces "the team behind ..."');
    const t = game.table ?? {};
    if (!t.problem || !t.traction || !t.risk || !t.evidence || !t.feedback || !t.business) err(r, 'table text incomplete');
    if (t.terms?.length !== 3 || t.reasons?.length !== 3 || ![0, 1, 2].includes(t.supported)) err(r, 'table needs 3 terms, 3 reasons and a supported index');

    const QUESTIONS = ['market', 'revenue', 'customers', 'moat', 'team', 'runway', 'valuation', 'exit'];
    if (QUESTIONS.some(q => !game.answers?.[q]?.say)) err(r, `answers needed for: ${QUESTIONS.join(', ')}`);
    if (game.dealChecks?.length !== 3 || game.dealChecks.some(q => q.options?.length !== 3 || ![0, 1, 2].includes(q.answer) || !/\?$/.test(q.prompt) || (/^Suppose/.test(q.prompt) && !/made up/.test(q.explanation))))
      err(r, 'three deal checks, each a question with three options, an answer, and "made up" flagged for Suppose prompts');
    if ((game.fictionalFounders?.length ?? 0) < (real.founders?.length ?? 0)) err(r, 'one fictional founder per real founder');
    // The investor numbers shown during the pitch: sourced, pitch-time, and honest about gaps.
    const KEYS = ['valuation', 'marketSize', 'revenue', 'burnRate', 'runway', 'traction', 'unitEconomics'];
    if (game.inPlay || game.keyNumbers) for (const k of KEYS) {
      const n = game.keyNumbers?.[k];
      if (!n || !n.value || !['reported', 'estimate', 'not-disclosed'].includes(n.status) || !n.source) err(r, `keyNumbers.${k} needs value, status (reported/estimate/not-disclosed) and source`);
      else if (n.status === 'not-disclosed' && n.value !== 'Not publicly disclosed') err(r, `keyNumbers.${k}: not-disclosed values must read "Not publicly disclosed"`);
    }
    for (const f of game.fictionalFounders ?? []) {
      if (founderNames.has(f.name)) err(r, `fictional founder "${f.name}" is already used by ${founderNames.get(f.name)}`);
      founderNames.set(f.name, r.id);
    }

    const spoken = [game.teaser, game.pitch?.hook, ...(game.pitch?.cards ?? []).flatMap(c => [c.value, c.say]), game.pitch?.close].join(' ');
    if (SPOILERS.test(spoken)) err(r, `pre-decision text hints at the outcome: ${spoken.match(SPOILERS)[0]}`);

    // Nothing the game shows may name the real company or its real founders.
    const hidden = [...(game.aliases ?? []), ...(real.founders ?? []).flatMap(f => [f, f.split(/[ (]/)[0]])];
    for (const s of gameStrings(game)) for (const a of hidden) {
      if (a.length > 2 && aliasPattern(a).test(s)) err(r, `game text reveals "${a}": ${s}`);
    }
  }
  return errors;
}

export function build(all) {
  const records = all.filter(r => r.game.inPlay);
  const verifiedOn = records.map(r => r.real.verifiedOn ?? '').sort().at(-1) || null;
  const research = { verifiedOn, companies: records.map(r => r.real) };
  const game = records.map(r => ({ id: r.id, ...r.game }));
  return { research: JSON.stringify(research, null, 2) + '\n', game: JSON.stringify(game, null, 2) + '\n' };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const records = loadRecords();
  const errors = validate(records);
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  const inPlay = records.filter(r => r.game.inPlay).length;
  if (process.argv.includes('--validate')) { console.log(`${records.length} records valid (${inPlay} in play).`); process.exit(0); }
  const built = build(records);
  if (process.argv.includes('--check')) {
    const stale = Object.entries(out).filter(([k, p]) => !existsSync(p) || readFileSync(p, 'utf8') !== built[k]);
    if (stale.length) { console.error('Stale generated files; run npm run build:data'); process.exit(1); }
    console.log(`${records.length} records valid, ${inPlay} in play; generated files up to date.`);
  } else {
    writeFileSync(out.research, built.research);
    writeFileSync(out.game, built.game);
    console.log(`${records.length} records valid, ${inPlay} in play; wrote research.json and gameDeck.json.`);
  }
}

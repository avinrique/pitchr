// Founding Sharks multiplayer server. No dependencies: Node's http module, JSON over POST,
// and Server-Sent Events for live room updates. Run with `npm run server` (port 8787).
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as game from './game.mjs';
import { cleanScore, rankBoard } from '../shared/leaderboard.mjs';

const PORT = Number(process.env.PORT ?? 8787);
const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(root, 'dist');
const dataFile = process.env.RESULTS_FILE ?? join(root, 'server', 'data', 'results.json');

const rooms = new Map();           // code -> room
const streams = new Map();         // code -> Set<{ res, playerId }>
let results = [];                  // finished games, newest last
try { results = JSON.parse(await readFile(dataFile, 'utf8')); } catch { results = []; }
// Leaderboard scores by run id: solo campaigns posted by players and finished rooms recorded here.
const scoresFile = process.env.SCORES_FILE ?? join(root, 'server', 'data', 'scores.json');
const scores = new Map();
try { for (const s of JSON.parse(await readFile(scoresFile, 'utf8'))) { const c = cleanScore(s); if (c) scores.set(c.runId, c); } } catch { /* first run */ }
for (const r of results) for (const st of r.standings ?? []) {
  const s = cleanScore({ runId: `room-${r.code}-${st.id}`, playerId: st.pid ?? `name-${String(st.name).toLowerCase()}`, name: st.name, avatar: st.avatar,
    coins: st.coins, correct: st.correct, decisions: st.rounds, hands: st.rounds, mode: 'room', finished: true, updatedAt: r.finishedAt });
  if (s && !scores.has(s.runId)) scores.set(s.runId, s);
}
let saving = Promise.resolve();
function saveScores() {
  saving = saving.then(async () => {
    const list = [...scores.values()].sort((a, b) => a.updatedAt - b.updatedAt).slice(-20_000);
    await mkdir(join(scoresFile, '..'), { recursive: true });
    await writeFile(scoresFile, JSON.stringify(list));
  }).catch(e => console.error('scores save failed', e));
  return saving;
}

async function saveResult(room) {
  results.push({ code: room.code, finishedAt: Date.now(), isPublic: room.isPublic, standings: game.standings(room) });
  results = results.slice(-5000);
  for (const s of game.roomScores(room, Date.now())) { const c = cleanScore(s); if (c) scores.set(c.runId, c); }
  saveScores();
  await mkdir(join(dataFile, '..'), { recursive: true });
  await writeFile(dataFile, JSON.stringify(results));
}

function broadcast(room) {
  const now = Date.now();
  for (const s of streams.get(room.code) ?? []) {
    const viewer = room.players.find(p => p.id === s.playerId);
    s.res.write(`event: room\ndata: ${JSON.stringify(game.publicView(room, viewer, now))}\n\n`);
  }
}

const finished = new WeakSet();
function changed(room) {
  if (room.phase === 'final' && !finished.has(room)) { finished.add(room); saveResult(room).catch(e => console.error('save failed', e)); }
  broadcast(room);
}

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (game.tick(room, now)) changed(room);
    // Drop rooms nobody has touched for two hours.
    if (now - room.updatedAt > 2 * 60 * 60_000 && !(streams.get(code)?.size)) { rooms.delete(code); streams.delete(code); }
  }
}, 500);

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
async function body(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 10_000) throw new game.GameError('size', 'Request too large.'); }
  return raw ? JSON.parse(raw) : {};
}
function roomFor(code) {
  const room = rooms.get(String(code).toUpperCase());
  if (!room) throw new game.GameError('missing', 'No room with that code.');
  return room;
}
function player(room, token) {
  const p = game.playerByToken(room, token);
  if (!p) throw new game.GameError('token', 'You are not in this room.');
  return p;
}
function newRoom(input, isPublic) {
  let room;
  do room = game.createRoom({ name: input.name, avatar: input.avatar, pid: input.pid, isPublic, now: Date.now() }); while (rooms.has(room.code));
  rooms.set(room.code, room);
  return room;
}
const seat = (room, p) => ({ code: room.code, token: p.token, playerId: p.id });

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const now = Date.now();
  if (req.method === 'POST' && parts[1] === 'rooms' && parts.length === 2) {
    const input = await body(req);
    const room = newRoom(input, !!input.isPublic);
    return json(res, 200, seat(room, room.players[0]));
  }
  if (req.method === 'POST' && parts[1] === 'quick') {
    // Public matchmaking: the open public lobby with the most players, or a new one.
    const input = await body(req);
    const open = [...rooms.values()].filter(r => r.isPublic && r.phase === 'lobby' && r.players.length < game.MAX_PLAYERS)
      .sort((a, b) => b.players.length - a.players.length)[0];
    if (open) { const p = game.joinRoom(open, { name: input.name, avatar: input.avatar, pid: input.pid, now }); changed(open); return json(res, 200, seat(open, p)); }
    const room = newRoom(input, true);
    return json(res, 200, seat(room, room.players[0]));
  }
  if (parts[1] === 'rooms' && parts[2]) {
    const room = roomFor(parts[2]);
    const action = parts[3];
    if (req.method === 'GET' && action === 'events') {
      const p = player(room, url.searchParams.get('token'));
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: 1500\n\n`);
      const entry = { res, playerId: p.id };
      if (!streams.has(room.code)) streams.set(room.code, new Set());
      streams.get(room.code).add(entry);
      game.setConnected(room, p, true, Date.now());
      changed(room);
      const ping = setInterval(() => res.write(': ping\n\n'), 20_000);
      req.on('close', () => {
        clearInterval(ping);
        streams.get(room.code)?.delete(entry);
        // A player counts as gone only if they have no other open tab on this room.
        const still = [...(streams.get(room.code) ?? [])].some(s => s.playerId === p.id);
        if (!still) setTimeout(() => {
          const back = [...(streams.get(room.code) ?? [])].some(s => s.playerId === p.id);
          if (!back && room.players.includes(p)) { game.setConnected(room, p, false, Date.now()); changed(room); }
        }, 8000);
      });
      return;
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'Use POST.' });
    const input = await body(req);
    if (action === 'join') { const p = game.joinRoom(room, { name: input.name, avatar: input.avatar, pid: input.pid, now }); changed(room); return json(res, 200, seat(room, p)); }
    const p = player(room, input.token);
    if (action === 'start') game.start(room, p, now);
    else if (action === 'watched') game.watched(room, p, now);
    else if (action === 'decide') game.decide(room, p, input, now);
    else if (action === 'next') game.next(room, p, now);
    else if (action === 'leave') { game.setConnected(room, p, false, now); }
    else return json(res, 404, { error: 'Unknown action.' });
    changed(room);
    return json(res, 200, game.publicView(room, p, now));
  }
  if (req.method === 'GET' && parts[1] === 'leaderboard') {
    const period = url.searchParams.get('period') === 'week' ? 'week' : 'all';
    return json(res, 200, rankBoard([...scores.values()], period, Date.now()));
  }
  if (req.method === 'POST' && parts[1] === 'scores') {
    // A solo run's latest standing. Multiplayer scores come only from the server's own rooms.
    const s = cleanScore({ ...(await body(req)), mode: 'solo', updatedAt: Date.now() });
    if (!s || s.runId.startsWith('room-')) return json(res, 400, { error: 'That score is not valid.' });
    const prev = scores.get(s.runId);
    if (prev && prev.playerId !== s.playerId) return json(res, 409, { error: 'That run belongs to someone else.' });
    scores.set(s.runId, s); await saveScores();
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: 'Not found.' });
}

const types = { '.webmanifest': 'application/manifest+json', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream', '.json': 'application/json', '.txt': 'text/plain', '.csv': 'text/csv; charset=utf-8', '.pdf': 'application/pdf' };
async function staticFile(res, pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(distDir, safe);
  // A folder (such as /how-to-play/) serves its own index.html. Checking with stat rather than a trailing
  // '/' also works on Windows, where join() ends a folder path with '\'.
  if (file.startsWith(distDir) && existsSync(file) && statSync(file).isDirectory()) {
    // /downloads → /downloads/ so the folder page's relative links resolve inside the folder.
    if (!pathname.endsWith('/')) { res.writeHead(301, { location: pathname + '/' }); res.end(); return; }
    file = join(file, 'index.html');
  }
  if (!file.startsWith(distDir) || !existsSync(file) || !statSync(file).isFile()) file = join(distDir, 'index.html');
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}

/** Forwards the game's text-to-speech requests to Gradium, so the browser doesn't need Gradium to allow CORS. */
async function gradiumProxy(req, res) {
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  const chunks = [];
  for await (const c of req) { chunks.push(c); if (chunks.reduce((n, x) => n + x.length, 0) > 20_000) { res.writeHead(413); res.end(); return; } }
  const upstream = await fetch('https://api.gradium.ai/api/speech/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': String(req.headers['x-api-key'] ?? process.env.GRADIUM_API_KEY ?? '') },
    body: Buffer.concat(chunks),
  });
  res.writeHead(upstream.status, { 'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream' });
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://local');
  // Allow a client hosted elsewhere (VITE_MP_SERVER) to reach the API.
  res.setHeader('access-control-allow-origin', process.env.ALLOW_ORIGIN ?? '*');
  res.setHeader('access-control-allow-headers', 'content-type, x-api-key');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  try {
    if (url.pathname === '/gradium/api/speech/tts') await gradiumProxy(req, res);
    else if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else await staticFile(res, url.pathname);
  } catch (e) {
    if (e instanceof game.GameError) json(res, 400, { error: e.message, code: e.code });
    else if (e instanceof SyntaxError) json(res, 400, { error: 'Bad JSON.' });
    else { console.error(e); json(res, 500, { error: 'Server error.' }); }
  }
});

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  server.listen(PORT, () => console.log(`Founding Sharks server on http://localhost:${PORT}`));
}
export { server };

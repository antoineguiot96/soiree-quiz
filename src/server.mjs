import { createServer } from './shim.mjs';
import { randomUUID, randomInt, timingSafeEqual, createHash } from './shim.mjs';
import { WebSocketServer } from './shim.mjs';
import { onShutdown } from './shim.mjs';
import { kv as store } from './env.mjs';
import * as seed from './questions.mjs';


/* ---------- Constantes ---------- */
const ROUNDS = ['duel', 'libre', 'nombre', 'choix', 'qcm', 'photo', 'souvenir', 'qui', 'defi'];
const BARE = ['qui', 'nombre', 'defi', 'choix']; // questions sans choix écrits d'avance
const MEMORIES = 5;
const SECONDS = { duel: 25, qcm: 40, libre: 45, photo: 40, qui: 45, nombre: 45, souvenir: 50, defi: 30, choix: 30 };
const POINTS = { duel: 60, qcm: 100, libre: 100, photo: 100, qui: 100, souvenir: 100 };
const MAX_PLAYERS = 40;

const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const TAGS = ['jeunesse', 'etudes', 'travail', 'famille', 'privee'];
const norm = (s) => s.normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
const tidy = (s) => { s = str(s, 45).replace(/[.\s]+$/, ''); return s.charAt(0).toUpperCase() + s.slice(1); };
const shuffle = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = randomInt(i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const withId = (q) => ({ id: randomUUID(), ...q });

const defaultConfig = () => ({
  v: 5,
  main: seed.main.map(withId),
  reserve: seed.reserve.map(withId),
  photos: [],
  wifi: { ssid: '', pass: '' },
  vetPhotos: false,
});
const newGame = () => ({
  code: process.env.ROOM, phase: 'lobby', players: {}, margot: null,
  queue: [], reserve: [], qi: 0, cur: null, words: [], memories: {}, spare: [], drawn: [],
});

let cfg = (await store.get('config', { type: 'json' })) ?? defaultConfig();
if (!cfg.v) {
  const mine = (l) => l.filter((q) => !seed.old.includes(q.text));
  cfg = { ...cfg, v: 5, main: [...seed.main.map(withId), ...mine(cfg.main)], reserve: [...seed.reserve.map(withId), ...mine(cfg.reserve)] };
  await store.setJSON('config', cfg);
} else if (cfg.v < 5) {
  const types = cfg.v < 4 ? ['nombre', 'defi', 'choix'] : ['choix'];
  const extra = (l) => l.filter((q) => types.includes(q.type)).map(withId);
  cfg = { ...cfg, v: 5, main: [...cfg.main, ...extra(seed.main)], reserve: [...cfg.reserve, ...extra(seed.reserve)] };
  await store.setJSON('config', cfg);
}
let game = { ...newGame(), ...(await store.get('game', { type: 'json' })) };

/* ---------- Sauvegarde ---------- */
let dirty = false, saving = null, saveT = null;
async function flush() {
  if (saving) await saving;
  if (!dirty) return;
  dirty = false;
  saving = store.setJSON('game', game).catch((e) => { dirty = true; console.error('sauvegarde', e); });
  await saving;
  saving = null;
}
function save() {
  dirty = true;
  saveT ??= setTimeout(() => { saveT = null; flush(); }, 20);
}

/* ---------- Clients ---------- */
const clients = new Set();
const online = (id) => [...clients].some((c) => c.pid === id);
const margotOnline = () => [...clients].some((c) => c.margot);
const hash = (s) => createHash('sha256').update(String(s ?? '').trim().toLowerCase()).digest();
const isHostCode = (c) => {
  const real = process.env.HOST_CODE;
  return !!real && timingSafeEqual(hash(c), hash(real));
};

/* ---------- Déroulé ---------- */
let timer = null;
function clearTimer() { clearTimeout(timer); timer = null; }

function start() {
  const photos = cfg.photos.filter((p) => p.options.length >= 2)
    .map((p) => ({ id: p.id, type: 'photo', text: p.text, options: p.options, truth: p.truth, photo: p.id }));
  // La manche des souvenirs garde une place ; elle se remplit juste avant de commencer.
  const all = [...cfg.main, ...photos, { id: randomUUID(), type: 'souvenir', slot: true }];
  game.queue = ROUNDS.flatMap((r) => all.filter((q) => q.type === r));
  game.reserve = [...cfg.reserve];
  game.qi = 0;
  game.cur = null;
  game.drawn = [];
  expand();
  if (game.queue.length) game.phase = 'round';
}
const memories = () => (Object.keys(game.players).length < 3 ? [] : Object.entries(game.memories).filter(([pid]) => game.players[pid]));
const memOpen = () => game.phase === 'lobby' || game.queue.slice(game.qi).some((q) => q.slot);
function expand() {
  if (!game.queue[game.qi]?.slot) return;
  const l = shuffle(memories()).map(([pid, text]) => ({ id: randomUUID(), type: 'souvenir', text, author: pid, options: [] }));
  game.queue.splice(game.qi, 1, ...l.slice(0, MEMORIES));
  game.spare = l.slice(MEMORIES);
}
// Les personnes que Margot peut désigner : celles qui sont connectées.
function pickList() {
  const on = Object.values(game.players).filter((p) => online(p.id));
  game.cur.pool = on.map((p) => p.id); game.cur.options = on.map((p) => p.name); game.cur.cups = on.map((p) => p.cup);
  delete game.cur.duo;
  return on.length >= 3;
}
function drawDuo() {
  const cur = game.cur, on = shuffle(Object.values(game.players).filter((p) => online(p.id)));
  if (on.length < 3) return false;
  // D'abord ceux qui ne sont pas encore passés.
  on.sort((a, b) => game.drawn.filter((x) => x === a.id).length - game.drawn.filter((x) => x === b.id).length);
  const duo = on.slice(0, 2);
  cur.duo = duo.map((p) => p.id); cur.options = duo.map((p) => p.name); cur.cups = duo.map((p) => p.cup);
  game.drawn.push(...cur.duo);
  return true;
}

function ask() {
  clearTimer();
  const q = game.queue[game.qi];
  if (!q) { game.phase = 'podium'; game.cur = null; return; }
  const cur = { q, options: q.options, truth: null, answers: {}, gains: {}, deadline: 0 };
  if (q.type === 'qui') {
    const ps = Object.values(game.players);
    if (ps.length < 2) return advance();
    cur.options = ps.map((p) => p.name);
    cur.cups = ps.map((p) => p.cup);
  }
  if (q.type === 'libre') cur.options = [];
  if (q.type === 'souvenir') {
    const author = game.players[q.author];
    if (!author) return advance();
    const ps = shuffle([author, ...shuffle(Object.values(game.players).filter((p) => p !== author)).slice(0, 3)]);
    cur.options = ps.map((p) => p.name); cur.cups = ps.map((p) => p.cup);
    cur.truth = ps.indexOf(author);
  }
  game.cur = cur;
  if (q.type === 'defi' && !drawDuo()) return advance();
  if (q.type === 'choix' && !pickList()) return advance();
  if (q.type === 'photo') {
    cur.truth = q.truth;
    if (!cfg.vetPhotos) return open();
  }
  game.phase = 'margot';
}

function open() {
  game.phase = 'open';
  const ms = SECONDS[game.cur.q.type] * 1000;
  game.cur.total = ms;
  game.cur.deadline = Date.now() + ms;
  armTimer();
}
function armTimer() {
  clearTimer();
  if (game.phase === 'open') {
    timer = setTimeout(() => { reveal(); changed(); }, Math.max(0, game.cur.deadline - Date.now()) + 400);
  }
}
const eligible = (p) => !(p.host && game.cur?.q.type === 'photo') && !game.cur?.duo?.includes(p.id);
const give = (pid, n) => { const p = game.players[pid]; if (p && n > 0) { p.score += n; game.cur.gains[pid] = n; } };

function reveal() {
  if (game.phase !== 'open') return;
  clearTimer();
  const { cur } = game, base = POINTS[cur.q.type], votes = Object.entries(cur.answers);
  game.phase = 'reveal';
  if (cur.q.type === 'nombre') {
    const gap = ([, a]) => Math.abs(a.c - cur.truth), steps = [...new Set(votes.map(gap))].sort((a, b) => a - b);
    for (const v of votes) give(v[0], gap(v) === 0 ? 150 : [100, 60, 30][steps.indexOf(gap(v))] ?? 0);
    return;
  }
  if (cur.q.type === 'choix') {
    const yes = votes.filter(([, a]) => a.c === 0).length;
    cur.truth = yes * 2 >= votes.length ? 0 : 1;
    for (const pid of cur.duo) give(pid, cur.truth ? 50 : 150);
    return;
  }
  if (cur.q.type === 'defi') {
    const n = [0, 1].map((i) => votes.filter(([, a]) => a.c === i).length);
    cur.truth = n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1;
    cur.duo.forEach((pid, i) => give(pid, cur.truth < 0 ? 100 : i === cur.truth ? 150 : 50));
    return;
  }
  for (const [pid, a] of votes) {
    if (a.c !== cur.truth || pid === cur.q.author) continue;
    const gain = base + Math.round((Math.max(0, a.left) / cur.total) * base * 0.5);
    give(pid, gain);
  }
  if (cur.q.type === 'souvenir') {
    // L'auteur gagne d'autant plus qu'il a trompé de monde.
    const others = votes.filter(([pid]) => pid !== cur.q.author);
    if (others.length) give(cur.q.author, Math.round(100 * others.filter(([, a]) => a.c !== cur.truth).length / others.length));
  }
}

function advance() {
  clearTimer();
  const prev = game.queue[game.qi]?.type;
  game.qi++;
  if (game.queue[game.qi]?.slot && !memories().length) game.queue.splice(game.qi, 1);
  const nxt = game.queue[game.qi];
  if (!nxt) { game.cur = null; game.phase = 'podium'; }
  else if (nxt.type !== prev) { game.cur = null; game.phase = 'scores'; }
  else ask();
}

function next() {
  switch (game.phase) {
    case 'lobby': return start();
    case 'round': return ask();
    case 'open': return reveal();
    case 'scene': return open();
    case 'reveal': return advance();
    case 'scores': expand(); game.phase = game.queue[game.qi] ? 'round' : 'podium'; return;
    case 'podium': game.phase = 'mots'; return;
  }
}

function pass() {
  // Margot passe : une question de réserve prend la place, sans trace visible.
  const { type, tag } = game.cur.q;
  if (type === 'souvenir') {
    if (!game.spare.length) return advance();
    game.queue[game.qi] = game.spare.pop();
    return ask();
  }
  let i = game.reserve.findIndex((q) => q.type === type && q.tag === tag);
  if (i < 0) i = game.reserve.findIndex((q) => q.type === type);
  if (i < 0) return advance();
  game.queue[game.qi] = game.reserve.splice(i, 1)[0];
  ask();
}

/* ---------- Vues : chacun ne reçoit que ce qu'il a le droit de voir ---------- */
function viewFor(c) {
  const { cur, phase } = game;
  const roundType = game.queue[game.qi]?.type;
  const v = {
    t: 'state', phase, now: Date.now(),
    players: Object.values(game.players).map((p) => ({
      id: p.id, name: p.name, cup: p.cup, score: p.score, on: online(p.id), host: !!p.host,
      done: !!(phase === 'open' && cur.answers[p.id]),
    })),
    margot: { here: !!game.margot, on: margotOnline() },
    progress: game.queue.length ? Math.min(1, game.qi / game.queue.length) : 0,
  };
  if (roundType && phase !== 'lobby') {
    const same = game.queue.filter((q) => q.type === roundType);
    const first = game.queue.findIndex((q) => q.type === roundType);
    const present = ROUNDS.filter((r) => game.queue.some((q) => q.type === r));
    v.round = { type: roundType, n: present.indexOf(roundType) + 1, of: present.length, q: game.qi - first + 1, total: same.length };
  }
  if (cur && (phase === 'open' || phase === 'reveal' || phase === 'scene' || (phase === 'margot' && c.margot))) {
    v.q = { id: cur.q.id, type: cur.q.type, text: cur.q.text, options: cur.options, cups: cur.cups, photo: cur.q.photo, total: cur.total, tag: cur.q.tag };
    if (phase === 'margot' && cur.q.type === 'libre') v.q.decoys = cur.q.options;
    if (cur.q.type === 'souvenir') { if (phase === 'margot') v.q.options = []; else v.q.own = !!c.pid && cur.q.author === c.pid; }
    if (cur.duo) { v.q.duo = cur.duo; v.q.names = cur.duo.map((id) => game.players[id]?.name ?? 'Quelqu’un'); v.q.duoCups = cur.duo.map((id) => game.players[id]?.cup ?? [0, 0, 0]); }
    if (phase === 'open') v.q.left = Math.max(0, cur.deadline - Date.now());
    if (phase === 'reveal') {
      v.q.truth = cur.truth;
      v.q.votes = Object.fromEntries(Object.entries(cur.answers).map(([k, a]) => [k, a.c]));
      v.q.gains = cur.gains;
    }
    if (c.margot && phase === 'open' && ['duel', 'libre', 'qcm', 'qui', 'nombre'].includes(cur.q.type)) v.q.truth = cur.truth;
  }
  if (c.pid && game.players[c.pid]) {
    v.me = c.pid;
    if (cur && cur.answers[c.pid]) v.mine = cur.answers[c.pid].c;
    v.mem = game.memories[c.pid] ?? '';
    v.memOpen = memOpen();
    v.sent = game.words.filter((w) => w.pid === c.pid).length;
  }
  if (c.margot) v.isMargot = true;
  if (c.host) {
    v.isHost = true;
    v.code = game.code;
    v.pending = game.words.filter((w) => !w.ok);
  }
  if (phase === 'mots' && (c.tv || c.margot || c.host)) v.words = game.words.filter((w) => w.ok);
  if (c.tv) {
    v.isTv = true;
    v.code = game.code;
    v.wifi = cfg.wifi;
    v.memN = memOpen() ? Object.keys(game.memories).filter((id) => game.players[id]).length : null;
    v.preload = cfg.photos.map((p) => p.id);
  }
  return v;
}
const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
let bT = null;
function changed() {
  save();
  if (bT) return;
  bT = setTimeout(() => {
    bT = null;
    for (const c of clients) if (c.tv || c.pid || c.margot || c.host) send(c, viewFor(c));
  }, 80);
}
const sendConfig = (c) => send(c, { t: 'config', cfg });

/* ---------- Validation de la préparation ---------- */
function cleanConfig(x) {
  const q = (l) => (Array.isArray(l) ? l : []).slice(0, 100).map((e) => {
    const type = ['duel', 'libre', 'qcm', ...BARE].includes(e?.type) ? e.type : 'qcm';
    return {
      id: str(e?.id, 40) || randomUUID(), type, text: str(e?.text, 160), ...(type === 'libre' ? { tag: TAGS.includes(e?.tag) ? e.tag : 'jeunesse' } : {}),
      options: BARE.includes(type) ? [] : (e?.options ?? []).map((o) => str(o, 70)).filter(Boolean).slice(0, type === 'duel' ? 2 : type === 'libre' ? 6 : 4),
    };
  }).filter((e) => e.text && (BARE.includes(e.type) || e.options.length >= (e.type === 'libre' ? 3 : 2)));
  return {
    v: 5, main: q(x.main), reserve: q(x.reserve),
    photos: (Array.isArray(x.photos) ? x.photos : []).slice(0, 20).map((p) => {
      const raw = (p?.options ?? []).slice(0, 4).map((o) => str(o, 70));
      const good = raw[p?.truth] ?? '';
      const options = raw.filter(Boolean);
      return { id: str(p?.id, 40), text: str(p?.text, 160), options, truth: Math.max(0, options.indexOf(good)) };
    }).filter((p) => /^[0-9a-f-]{36}$/.test(p.id)),
    wifi: { ssid: String(x.wifi?.ssid ?? '').slice(0, 64), pass: String(x.wifi?.pass ?? '').slice(0, 64) },
    vetPhotos: !!x.vetPhotos,
  };
}
const cleanCup = (c) => [0, 1, 2].map((i) => Math.max(0, Math.min(7, Number(c?.[i]) | 0)));

/* ---------- Messages ---------- */
async function onMessage(c, m) {
  switch (m.t) {
    case 'hello': {
      if (m.host) {
        if (c.tries >= 6) return c.ws.close();
        if (!isHostCode(m.host)) {
          c.tries++;
          await new Promise((r) => setTimeout(r, 800));
          return send(c, { t: 'error', what: 'host' });
        }
        c.host = true;
        if (m.tv) c.tv = true;
        if (m.prepa) { c.prepa = true; sendConfig(c); }
      }
      if (m.token) {
        const p = Object.values(game.players).find((p) => p.tok === m.token);
        if (p) { c.pid = p.id; if (c.host) p.host = true; }
        else if (game.margot?.tok === m.token) c.margot = true;
        else send(c, { t: 'gone' });
      }
      if (!c.pid && !c.margot) send(c, { t: 'door', open: m.code ? String(m.code).toUpperCase() === game.code : c.host, margotFree: !game.margot });
      return changed();
    }
    case 'join': {
      if (!c.host && String(m.code ?? '').toUpperCase() !== game.code) return send(c, { t: 'error', what: 'code' });
      if (c.pid || c.margot) return;
      if (m.margot) {
        if (game.margot) return send(c, { t: 'error', what: 'margot' });
        game.margot = { tok: randomUUID() };
        c.margot = true;
        send(c, { t: 'token', token: game.margot.tok });
        return changed();
      }
      let name = str(m.name, 14);
      if (!name) return send(c, { t: 'error', what: 'name' });
      const taken = (n) => Object.values(game.players).some((p) => p.name.toLowerCase() === n.toLowerCase());
      if (taken(name)) return send(c, { t: 'error', what: 'taken' });
      if (Object.keys(game.players).length >= MAX_PLAYERS) return send(c, { t: 'error', what: 'full' });
      const p = { id: randomUUID().slice(0, 8), tok: randomUUID(), name, cup: cleanCup(m.cup), score: 0, host: !!c.host };
      game.players[p.id] = p;
      c.pid = p.id;
      send(c, { t: 'token', token: p.tok });
      return changed();
    }
    case 'answer': {
      const p = game.players[c.pid], { cur } = game;
      if (!p || game.phase !== 'open' || m.q !== cur.q.id || !eligible(p) || cur.answers[p.id]) return;
      const ch = Number(m.c);
      if (!Number.isInteger(ch) || ch < 0 || ch >= (cur.q.type === 'nombre' ? 1e7 : cur.options.length)) return;
      const left = cur.deadline - Date.now();
      if (left < -400) return;
      cur.answers[p.id] = { c: ch, left };
      const waiting = Object.values(game.players).filter((x) => eligible(x) && online(x.id) && !cur.answers[x.id]);
      if (waiting.length) armTimer(); else {
        clearTimer();
        timer = setTimeout(() => { reveal(); changed(); }, 900);
      }
      return changed();
    }
    case 'truth': {
      if (!c.margot || game.phase !== 'margot' || m.q !== game.cur.q.id) return;
      if (m.pass) { pass(); return changed(); }
      if (game.cur.q.type === 'libre') {
        const text = tidy(m.text), all = game.cur.q.options, same = (o) => norm(o) === norm(text);
        if (!norm(text)) return;
        const wanted = [...new Set(Array.isArray(m.d) ? m.d : [])].map((i) => all[i]).filter(Boolean);
        const fakes = [...new Set([...wanted, ...shuffle(all)])].filter((o) => !same(o)).slice(0, 3);
        game.cur.options = shuffle([text, ...fakes]);
        game.cur.truth = game.cur.options.indexOf(text);
      } else if (game.cur.q.type === 'nombre') {
        const n = Number(m.c);
        if (m.c == null || !Number.isInteger(n) || n < 0 || n >= 1e7) return;
        game.cur.truth = n;
      } else if (game.cur.q.type === 'choix') {
        const { cur } = game, duo = [...new Set(Array.isArray(m.duo) ? m.duo : [])].map((i) => cur.pool[i]).filter((id) => game.players[id]);
        if (duo.length !== 2) return;
        cur.duo = duo; cur.options = ['Défi réussi', 'Défi raté']; delete cur.cups;
        game.phase = 'scene';
        return changed();
      } else if (game.cur.q.type === 'defi') {
        game.phase = 'scene';
        return changed();
      } else if (!['photo', 'souvenir'].includes(game.cur.q.type)) {
        const ch = Number(m.c);
        if (!Number.isInteger(ch) || ch < 0 || ch >= game.cur.options.length) return;
        game.cur.truth = ch;
      }
      open();
      return changed();
    }
    case 'memory': {
      if (!game.players[c.pid] || !memOpen()) return;
      const text = str(m.text, 160);
      if (text) game.memories[c.pid] = text; else delete game.memories[c.pid];
      return changed();
    }
    case 'word': {
      const p = game.players[c.pid];
      const text = String(m.text ?? '').trim().slice(0, 280);
      if (!p || !text || !['podium', 'mots'].includes(game.phase)) return;
      if (game.words.filter((w) => w.pid === p.id).length >= 5) return;
      game.words.push({ id: randomUUID().slice(0, 8), pid: p.id, name: p.name, cup: p.cup, text, ok: false });
      return changed();
    }
  }
  if (!c.host) return;
  switch (m.t) {
    case 'next':
      // m.from évite qu'un double appui saute une étape.
      if (m.from !== game.phase || (m.qi ?? '') !== (game.cur?.q.id ?? '')) return;
      next(); return changed();
    case 'skip':
      if (['margot', 'scene', 'open'].includes(game.phase)) advance();
      return changed();
    case 'redraw':
      if (game.phase === 'scene') { if (game.cur.q.type === 'choix') { pickList(); game.phase = 'margot'; } else drawDuo(); }
      return changed();
    case 'more':
      if (game.phase === 'open') { game.cur.deadline += 15000; game.cur.total += 15000; armTimer(); }
      return changed();
    case 'score': {
      const p = game.players[m.id];
      if (p) p.score = Math.max(0, p.score + Math.max(-500, Math.min(500, Number(m.d) | 0)));
      return changed();
    }
    case 'kick':
      delete game.players[m.id];
      for (const k of clients) if (k.pid === m.id) { k.pid = null; send(k, { t: 'gone' }); }
      return changed();
    case 'freeMargot':
      game.margot = null;
      for (const k of clients) if (k.margot) { k.margot = false; send(k, { t: 'gone' }); }
      return changed();
    case 'okWord': {
      const w = game.words.find((w) => w.id === m.id);
      if (w) { if (m.ok) w.ok = true; else game.words = game.words.filter((x) => x !== w); }
      return changed();
    }
    case 'reset':
      clearTimer();
      game = newGame();
      for (const k of clients) if (k.pid || k.margot) { k.pid = null; k.margot = false; send(k, { t: 'gone' }); }
      return changed();
    case 'config': {
      const before = cfg.photos.map((p) => p.id);
      cfg = cleanConfig(m.cfg ?? {});
      await store.setJSON('config', cfg);
      for (const id of before) if (!cfg.photos.some((p) => p.id === id)) { await store.delete('photo/' + id); await store.delete('thumb/' + id); }
      send(c, { t: 'saved' });
      return changed();
    }
  }
}

/* ---------- Connexions ---------- */
const server = createServer();

const wss = new WebSocketServer({ noServer: true, maxPayload: 300_000 });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    const c = { ws, tries: 0, alive: true };
    clients.add(c);
    let chain = Promise.resolve();
    ws.on('message', (d) => {
      c.alive = true;
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'ping') return send(c, { t: 'pong' });
      chain = chain.then(() => onMessage(c, m)).catch((e) => console.error(e));
    });
    ws.on('close', () => { clients.delete(c); changed(); });
    ws.on('error', () => {});
  });
});
// Repère les GSM en veille : sans signe de vie, la place est marquée hors ligne.
setInterval(() => {
  for (const c of clients) { if (!c.alive) { c.ws.terminate(); continue; } c.alive = false; }
}, 25_000).unref();

onShutdown(async () => {
  for (const c of clients) c.ws.close(1012, 'restart');
  clearTimeout(saveT);
  await flush();
});
armTimer();

export default server;

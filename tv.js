import { $, esc, ROUND, TAG, cup, put, fmt, shots, shot } from './common.js?v=3';
import qrcode from './qrcode.mjs';
import { attach, listen, room, hostCode, secret, getPhoto } from './hub.js?v=3';
const tv = $('#tv'), gate = $('#gate');
let S = null, net = null, key = '', shown = false, wi = 0, wT = 0, lastTick = 0, seen = new Set(), t1;

/* ---------- Sons ---------- */
let ac;
const beep = (f, t = 0, d = .18, type = 'triangle', g = .16) => {
  if (!ac) return; if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), a = ac.createGain(), at = ac.currentTime + t;
  o.type = type; o.frequency.value = f; a.gain.setValueAtTime(g, at); a.gain.exponentialRampToValueAtTime(.001, at + d); o.connect(a).connect(ac.destination); o.start(at); o.stop(at + d);
};
const snd = {
  join: () => { beep(660); beep(990, .09); }, go: () => [392, 523, 659].forEach((f, i) => beep(f, i * .1)), tick: () => beep(880, 0, .07, 'square', .05),
  drum: () => { for (let i = 0; i < 22; i++) beep(110 + i * 3, i * .13, .1, 'sine', .22); }, ok: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, i * .11, .35)),
  round: () => [330, 415, 494, 659].forEach((f, i) => beep(f, i * .14, .4)), win: () => [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => beep(f, i * .16, .5)),
};

/* ---------- Démarrage ---------- */
const here = new URL('.', location.href).href;
const qr = (text) => { const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make(); return q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); };
gate.innerHTML = `<h1>Les 30 ans de Margot</h1><div class="gx"><div class="qr">${qr(`${here}antoine.html#c=${room}&k=${secret}&h=${hostCode}`)}</div><div><p><b>Antoine, scanne ce code avec ton GSM.</b><br>Il devient ta télécommande, et tu peux y préparer les questions, les photos et le wifi.</p><p>Ne montre pas cet écran aux invités.</p><p id="st" role="status">Mise en relation…</p><button>Afficher l’écran des invités</button></div></div>`;
$('button', gate).onclick = () => {
  ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume();
  document.documentElement.requestFullscreen?.().catch(() => {});
  gate.hidden = true;
};
const awake = () => navigator.wakeLock?.request('screen').catch(() => {});
awake(); document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
listen((st) => { $('#st').textContent = { ok: 'Prêt : les GSM peuvent se connecter.', off: 'Pas d’internet pour le moment, on réessaie…', double: 'Le jeu est déjà ouvert dans un autre onglet. Ferme-le.' }[st]; document.body.classList.toggle('offline', st !== 'ok'); });
net = attach((d) => setTimeout(() => on(JSON.parse(d)), 0));
net.recv(JSON.stringify({ t: 'hello', host: hostCode, tv: true }));
setInterval(() => net.recv('{"t":"ping"}'), 8000);

const busy = new Set();
async function load(id) { if (shots.has(id) || busy.has(id)) return; busy.add(id); const b = await getPhoto(id); if (b) { shots.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); if (S) draw(); } busy.delete(id); }
function on(m) {
  if (m.t !== 'state' || !m.isTv) return;
  if (m.q?.left != null) m.q.end = Date.now() + m.q.left;
  const k = m.phase + (m.q?.id ?? '') + (m.phase === 'margot' ? m.round?.q : ''), first = !S;
  if (m.phase === 'lobby') for (const p of m.players) if (!seen.has(p.id)) { seen.add(p.id); if (!first) snd.join(); }
  S = m;
  if (k !== key) {
    key = k; clearTimeout(t1); shown = true;
    if (m.phase === 'reveal') { if (!first) { shown = false; snd.drum(); t1 = setTimeout(() => { shown = true; if (Object.keys(S.q.gains).length) snd.ok(); else { beep(220, 0, .4); beep(165, .2, .6); } draw(); }, 3000); } }
    if (m.phase === 'open') snd.go();
    if (m.phase === 'round') snd.round();
    if (m.phase === 'podium') { snd.win(); confetti(); }
    if (m.phase === 'mots') wT = Date.now();
    m.preload.forEach((id) => { load(id); });
  }
  draw();
}

const max = () => Math.max(1, ...S.players.map((p) => p.score));
const fill = (p) => (p.score / max()) * Math.max(0.12, S.phase === 'podium' ? 1 : S.progress);
const size = () => (S.players.length > 22 ? 'n22' : S.players.length > 11 ? 'n14' : '');
const who = (p, cls = '', extra = '') => `<div class="who ${cls}">${cup(p.cup, S.phase === 'lobby' ? .45 : fill(p))}<span>${esc(p.name)}${extra}</span></div>`;

function draw() {
  document.body.className = [S.phase === 'lobby' || ['scores', 'podium', 'mots'].includes(S.phase) ? '' : S.round?.type, document.body.classList.contains('offline') ? 'offline' : ''].join(' ');
  put(tv, view());
}
const rowsOf = (l, n) => { const r = []; for (let i = 0; i < Math.max(1, l.length); i += n) r.push(l.slice(i, i + n)); return r; };
function view() {
  const q = S.q;
  const head = S.round ? `<div class="head"><span>${ROUND[S.round.type].name}${q?.tag ? ` : ${TAG[q.tag].toLowerCase()}` : ''}</span><span>Question ${S.round.q} sur ${S.round.total}</span></div>` : '';
  switch (S.phase) {
    case 'lobby': {
      const w = S.wifi.ssid, e = (s) => s.replace(/([\\;,:"])/g, '\\$1');
      const link = `${here}#c=${S.code}&k=${secret}`;
      return `<div class="lobby ${w ? 'two' : ''}"><div class="qrs">${w ? `<div class="qr">${qr(`WIFI:T:${S.wifi.pass ? 'WPA' : 'nopass'};S:${e(w)};P:${e(S.wifi.pass)};;`)}1. Rejoignez le wifi<small>${esc(w)}</small></div>` : ''}<div class="qr">${qr(link)}${w ? '2. ' : ''}Ouvrez le jeu<small>Code de la partie : ${esc(S.code)}</small></div></div>
        <div><h1>Les 30 ans de Margot</h1><p style="font-size:2.6rem;margin-top:1.6rem">${S.margot.here ? 'Margot est là.' : 'On attend Margot.'} ${S.players.length ? `${S.players.length} ${S.players.length > 1 ? 'tasses posées' : 'tasse posée'} sur l’étagère.` : 'Scannez, choisissez votre tasse et posez-la sur l’étagère.'}</p></div></div>
        <div class="rank lob">${rowsOf(S.players, S.players.length > 20 ? 14 : 10).map((r) => `<div class="shelf ${S.players.length > 20 ? 'n14' : 'r7'}">${r.map((p) => who(p, p.on ? '' : 'off')).join('')}</div>`).join('')}</div>`;
    }
    case 'round': return `<div class="head"><span>Manche ${S.round.n} sur ${S.round.of}</span></div><div class="center"><h1 class="big">${ROUND[S.round.type].name}</h1><p>${ROUND[S.round.type].rule}</p></div>`;
    case 'margot': return `${head}<div class="center"><svg class="steam" viewBox="0 0 120 90"><path d="M25 80q-14-18 0-36t0-34"/><path d="M60 80q-14-18 0-36t0-34"/><path d="M95 80q-14-18 0-36t0-34"/></svg>${cup([5, 6, 0], .3)}<h1>Margot réfléchit…</h1></div>`;
    case 'open': case 'reveal': {
      const rev = S.phase === 'reveal', win = S.players.filter((p) => q.gains?.[p.id]);
      const ops = q.options.map((o, i) => {
        const vs = rev ? S.players.filter((p) => q.votes[p.id] === i) : [];
        const c = rev && shown ? (i === q.truth ? 'ok' : 'no') : '';
        return q.type === 'qui' ? `<div class="op ${c}">${cup(q.cups[i])}<span>${esc(o)}</span>${vs.length ? `<em>${vs.length}</em>` : ''}</div>`
          : `<div class="op ${c}"><span>${esc(o)}</span>${rev ? `<div class="vs ${vs.length > 9 ? 'xs' : ''}">${vs.map((p, k) => cup(p.cup).replace('class="cup"', `class="cup" style="animation-delay:${k * .08}s"`)).join('')}</div>` : ''}</div>`;
      }).join('');
      const say = !rev ? '' : !shown ? (q.type === 'photo' ? 'Et la réponse est…' : 'Et Margot a répondu…') : !win.length ? 'Personne n’a trouvé !' : win.length > 6 ? `${win.length} bonnes réponses` : `Bien vu, ${win.map((p) => esc(p.name)).join(', ').replace(/, ([^,]*)$/, ' et $1')}`;
      return `${head}<p class="q ${q.type}">${esc(q.text)}</p><div class="body">${q.photo ? `<img src="${shot(q.photo, load)}" alt="">` : ''}<div class="ops ${q.type} ${q.options.length > 15 ? 'lots' : ''}">${ops}</div></div><p class="say">${say}</p>
        <div class="shelf ${size()} ${rev ? '' : 't'}">${rev ? '' : '<i class="plank"></i>'}${S.players.map((p) => who(p, rev ? (shown && q.gains[p.id] ? 'done' : shown ? 'wait' : '') : p.done ? 'done' : 'wait')).join('')}</div>`;
    }
    case 'scores': {
      const l = [...S.players].sort((a, b) => b.score - a.score), per = l.length > 12 ? 10 : 6, rows = [];
      for (let i = 0; i < Math.min(l.length, per * 2); i += per) rows.push(l.slice(i, i + per));
      return `<div class="rank grow"><h1>Les tasses se remplissent</h1>${rows.map((r) => `<div class="shelf ${per > 6 ? 'r7' : ''}">${r.map((p) => who(p, '', `<br><b>${fmt(p.score)}</b>`)).join('')}</div>`).join('')}</div>`;
    }
    case 'podium': {
      const l = [...S.players].sort((a, b) => b.score - a.score);
      return `<h1 style="font-size:5rem;text-align:center">${l[0] ? `${esc(l[0].name)} connaît Margot par cœur` : 'Bravo'}</h1><div class="pod grow">${[1, 0, 2].filter((i) => l[i]).map((i) => `<div class="p${i + 1}">${cup(l[i].cup, fill(l[i]))}${esc(l[i].name)}<br>${fmt(l[i].score)}<i>${i + 1}</i></div>`).join('')}</div>
        <p class="rest">${l.slice(3).map((p, i) => `<span style="white-space:nowrap">${i + 4}. ${esc(p.name)} ${fmt(p.score)}</span>`).join('&emsp; ')}</p>`;
    }
    case 'mots': {
      const w = S.words;
      if (!w.length) return `<div class="center"><h1 class="big">Pour Margot</h1><p>Écrivez-lui un mot sur votre GSM. Il s’affichera ici.</p></div>`;
      const x = w[wi % w.length];
      return `<h1 style="font-size:4.4rem">Pour Margot</h1><div class="word ${x.text.length > 120 ? 'l' : ''}" data-w="${x.id}">${cup(x.cup, .8)}<div><blockquote>${esc(x.text)}</blockquote><cite>${esc(x.name)}</cite></div></div>`;
    }
  }
}
let lastN = 0;
(function loop() {
  if (S?.phase === 'open') {
    const left = S.q.end - Date.now(), p = $('.plank');
    if (p) { p.style.transform = `scaleX(${Math.max(0, Math.min(1, left / S.q.total))})`; p.classList.toggle('hot', left < 5000); }
    const s = Math.ceil(left / 1000); if (s !== lastTick) { lastTick = s; if (s <= 5 && s > 0) snd.tick(); }
  }
  if (S?.phase === 'mots' && S.words.length) {
    // Un nouveau mot passe devant ; sinon ils tournent.
    if (S.words.length > lastN) { if (lastN) { wi = S.words.length - 1; snd.join(); } lastN = S.words.length; wT = Date.now(); draw(); }
    else if (Date.now() - wT > 10000 && S.words.length > 1) { wi = (wi + 1) % S.words.length; wT = Date.now(); draw(); }
  }
  requestAnimationFrame(loop);
})();
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = $('#conf'), x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  const cols = ['#2746C7', '#F2541B', '#FFC933', '#4FA36B', '#FFF6EC'], t0 = performance.now();
  const ps = Array.from({ length: 170 }, () => ({ x: Math.random() * c.width, y: -Math.random() * c.height, v: 140 + Math.random() * 220, s: 8 + Math.random() * 12, r: Math.random() * 6, c: cols[Math.floor(Math.random() * 5)] }));
  (function f(now) {
    const t = (now - t0) / 1000; x.clearRect(0, 0, c.width, c.height); if (t > 9) return;
    for (const p of ps) { x.save(); x.translate(p.x + Math.sin(t * 2 + p.r) * 30, p.y + p.v * t); x.rotate(p.r + t * 3); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    requestAnimationFrame(f);
  })(t0);
}

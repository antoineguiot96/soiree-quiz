import { $, esc, ROUND, TAG, cup, fmt, shots, shot } from './common.js?v=6';
import qrcode from './qrcode.mjs';
import { attach, listen, room, hostCode, secret, getPhoto } from './hub.js?v=6';
import { startScene } from './scene.js?v=6';
const tv = $('#tv'), gate = $('#gate');
// Le décor 3D ; sans carte graphique (ou avec ?3d=0), le jeu garde ses dessins à plat.
let stage = null;
if (new URLSearchParams(location.search).get('3d') !== '0') { try { stage = startScene(); } catch (e) { console.warn('3D indisponible', e.message); } }
let S = null, net = null, key = '', shown = false, wi = 0, wT = 0, lastTick = 0, board = false, t2, seen = new Set(), t1;

/* ---------- Sons ---------- */
let ac;
const beep = (f, t = 0, d = .18, type = 'triangle', g = .16) => {
  if (!ac) return; if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), a = ac.createGain(), at = ac.currentTime + t;
  o.type = type; o.frequency.value = f; a.gain.setValueAtTime(g, at); a.gain.exponentialRampToValueAtTime(.001, at + d); o.connect(a).connect(ac.destination); o.start(at); o.stop(at + d);
};
const snd = {
  join: () => { beep(660); beep(990, .09); }, go: () => [392, 523, 659].forEach((f, i) => beep(f, i * .1)), tick: () => beep(880, 0, .07, 'square', .05),
  drum: () => { for (let i = 0; i < 22; i++) beep(110 + i * 3, i * .13, .1, 'sine', .22); }, ok: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, i * .11, .35)),
  move: () => [440, 554, 659, 880].forEach((f, i) => beep(f, i * .09, .16)),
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
  const k = m.phase + (m.q?.id ?? '') + (m.phase === 'margot' ? 'q' + m.round?.q : m.phase === 'scene' ? m.q.duo.join() : ''), first = !S;
  if (m.phase === 'lobby') for (const p of m.players) if (!seen.has(p.id)) { seen.add(p.id); if (!first) snd.join(); }
  S = m;
  if (k !== key) {
    key = k; clearTimeout(t1); clearTimeout(t2); shown = true; board = false;
    if (m.phase === 'reveal') { if (!first) { shown = false; snd.drum(); t1 = setTimeout(() => { shown = true; if (Object.keys(S.q.gains).length) { snd.ok(); stage?.burst(S.q.type === 'choix' && S.q.truth ? 0 : 60); } else { beep(220, 0, .4); beep(165, .2, .6); } draw(); }, 3000); } }
    if (m.phase === 'reveal') t2 = setTimeout(() => { board = true; draw(); }, first ? 0 : 9000);
    if (m.phase === 'open') snd.go();
    if (m.phase === 'round' || m.phase === 'scene') snd.round();
    if (m.phase === 'podium') { snd.win(); if (!stage) confetti(); }
    if (m.phase === 'mots') wT = Date.now();
    m.preload.forEach((id) => { load(id); });
  }
  draw();
}

const max = () => Math.max(1, ...S.players.map((p) => p.score));
const fill = (p) => (p.score / max()) * Math.max(0.12, S.phase === 'podium' ? 1 : S.progress);
const size = () => (S.players.length > 22 ? 'n22' : S.players.length > 11 ? 'n14' : '');
const c3 = (k, c, f, o = {}) => `<div class="c3" data-k="${k}" data-c3="${c}" data-f="${f.toFixed(2)}" data-m="${o.m ?? ''}"${o.steam ? ' data-steam="1"' : ''}${o.drop ? ' data-in="drop"' : ''}>${cup(c, f)}</div>`;
const who = (p, cls = '', extra = '') => `<div class="who ${cls}">${c3(p.id, p.cup, S.phase === 'lobby' ? .45 : fill(p), { m: S.phase === 'reveal' ? (cls === 'done' ? 'win' : cls === 'wait' ? 'lose' : '') : cls, drop: S.phase === 'lobby' })}<span>${esc(p.name)}${extra}</span></div>`;

function draw() {
  document.body.className = [S.phase === 'lobby' || ['scores', 'podium', 'mots'].includes(S.phase) ? '' : S.round?.type, document.body.classList.contains('offline') ? 'offline' : '', stage ? 'gl' : ''].join(' ');
  const k = key + board, html = view().replace(/ ([?!:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), plain = html.replace(/\bc\d+\b/g, 'c');
  if (plain !== tv._p || k !== tv._k) {
    // Nouvel écran : on remplace tout et les entrées se jouent. Même écran : on ne touche qu'à ce qui change.
    if (k !== tv._k) { tv.innerHTML = html; tv.className = 'ph-' + S.phase; if ($('.board')) play(); }
    else { const t = document.createElement('template'); t.innerHTML = html; morph(tv, t.content); }
    tv._p = plain; tv._k = k;
  }
  if (stage) { const st = getComputedStyle(document.body); stage.mood(board ? 'scores' : S.phase, [st.getPropertyValue('--mur').trim(), st.getPropertyValue('--mur2').trim()]); stage.scan(); }
}
function morph(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) return a.append(n);
    if (o.nodeName !== n.nodeName || o.nodeName === 'svg') { if (o.nodeName !== n.nodeName || o.outerHTML.replace(/c\d+/g, '') !== n.outerHTML.replace(/c\d+/g, '')) o.replaceWith(n); return; }
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    for (const t of [...o.attributes]) if (!n.hasAttribute(t.name)) o.removeAttribute(t.name);
    for (const t of n.attributes) if (o.getAttribute(t.name) !== t.value) o.setAttribute(t.name, t.value);
    morph(o, n);
  });
  x.slice(y.length).forEach((o) => o.remove());
}
/* ---------- Classement : part des anciens scores, puis tout bouge tout seul ---------- */
const byScore = (f) => (a, b) => f(b) - f(a) || a.name.localeCompare(b.name);
function boardView() {
  const g = (p) => S.q.gains[p.id] ?? 0, was = (p) => Math.max(0, p.score - g(p)), n = S.players.length;
  const before = [...S.players].sort(byScore(was)), now = [...S.players].sort(byScore((p) => p.score));
  const cols = n > 10 ? 2 : 1, per = Math.max(5, Math.ceil(n / cols)), h = Math.min(6.4, 42 / per), top = Math.max(1, now[0]?.score);
  const at = (i) => `translate(${Math.floor(i / per) * 47.4}rem,${(i % per) * h}rem)`;
  const lead = now[0], title = !lead?.score ? 'Le classement' : before[0] !== lead || !was(lead) ? `${esc(lead.name)} prend la tête !` : `${esc(lead.name)} mène toujours`;
  return `<h1 class="bt">${title}</h1><div class="board c${cols}" style="--h:${h}rem">${S.players.map((p) => { const a = before.indexOf(p), b = now.indexOf(p); return `<div class="rk ${b === 0 ? 'first' : ''}" style="transform:${at(a)}" data-go="${at(b)}" data-a="${was(p)}" data-b="${p.score}" data-w="${p.score / top}" data-r="${b + 1}"><i style="transform:scaleX(${was(p) / top})"></i><em>${a + 1}</em>${c3(p.id, p.cup, fill(p))}<span>${esc(p.name)}</span><u>${a > b ? `▲ ${a - b}` : a < b ? `▼ ${b - a}` : ''}</u><s>${g(p) ? `+${g(p)}` : ''}</s><b>${fmt(was(p))}</b></div>`; }).join('')}</div>`;
}
function play() {
  const rows = [...document.querySelectorAll('.rk')];
  setTimeout(() => {
    if (!rows[0]?.isConnected) return;
    snd.move();
    for (const r of rows) { r.classList.add('on'); r.style.transform = r.dataset.go; $('i', r).style.transform = `scaleX(${r.dataset.w})`; $('em', r).textContent = r.dataset.r; }
    const t0 = performance.now();
    (function up(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 1300)), e = 1 - (1 - k) ** 3;
      for (const r of rows) $('b', r).textContent = fmt(Math.round(+r.dataset.a + (r.dataset.b - r.dataset.a) * e));
      if (k < 1) requestAnimationFrame(up);
    })(t0);
  }, 900);
}
const rowsOf = (l, n) => { const r = []; for (let i = 0; i < Math.max(1, l.length); i += n) r.push(l.slice(i, i + n)); return r; };
function view() {
  const q = S.q;
  const vote = ['defi', 'choix'].includes(q?.type) && S.phase !== 'scene', shelf = q?.duo ? S.players.filter((p) => !q.duo.includes(p.id)) : S.players;
  const head = S.round ? `<div class="head"><span>${ROUND[S.round.type].name}${q?.tag ? ` : ${TAG[q.tag].toLowerCase()}` : ''}</span><span>Question ${S.round.q} sur ${S.round.total}</span></div>` : '';
  switch (S.phase) {
    case 'lobby': {
      const w = S.wifi.ssid, e = (s) => s.replace(/([\\;,:"])/g, '\\$1');
      const link = `${here}#c=${S.code}&k=${secret}`;
      return `<div class="lobby ${w ? 'two' : ''}"><div class="qrs">${w ? `<div class="qr">${qr(`WIFI:T:${S.wifi.pass ? 'WPA' : 'nopass'};S:${e(w)};P:${e(S.wifi.pass)};;`)}1. Rejoignez le wifi<small>${esc(w)}</small></div>` : ''}<div class="qr">${qr(link)}${w ? '2. ' : ''}Ouvrez le jeu<small>Code de la partie : ${esc(S.code)}</small></div></div>
        <div><h1>Les 30 ans de Margot</h1><p style="font-size:2.6rem;margin-top:1.6rem">${S.margot.here ? 'Margot est là.' : 'On attend Margot.'} ${S.players.length ? `${S.players.length} ${S.players.length > 1 ? 'tasses posées' : 'tasse posée'} sur l’étagère.` : 'Scannez, choisissez votre tasse et posez-la sur l’étagère.'}</p>${S.memN != null && S.players.length ? `<p style="font-size:2rem;margin-top:1rem">${S.memN ? `${S.memN} ${S.memN > 1 ? 'souvenirs écrits' : 'souvenir écrit'} en secret. Écrivez le vôtre` : 'Écrivez un souvenir avec Margot'} sur votre GSM.</p>` : ''}</div></div>
        <div class="rank lob">${rowsOf(S.players, S.players.length > 20 ? 14 : 10).map((r) => `<div class="shelf ${S.players.length > 20 ? 'n14' : 'r7'}">${r.map((p) => who(p, p.on ? '' : 'off')).join('')}</div>`).join('')}</div>`;
    }
    case 'round': return `<div class="head"><span>Manche ${S.round.n} sur ${S.round.of}</span></div><div class="center"><h1 class="big">${ROUND[S.round.type].name}</h1><p>${ROUND[S.round.type].rule}</p></div>`;
    case 'margot': return `${head}<div class="center">${stage ? '' : '<svg class="steam" viewBox="0 0 120 90"><path d="M25 80q-14-18 0-36t0-34"/><path d="M60 80q-14-18 0-36t0-34"/><path d="M95 80q-14-18 0-36t0-34"/></svg>'}${c3('reine', [5, 6, 0], .8, { steam: 1 })}<h1>Margot réfléchit…</h1></div>`;
    case 'scene': return `${head}<p class="q">${esc(q.text)}</p><div class="versus">${q.names.map((o, i) => `<div>${c3('duo' + q.duo[i], q.duoCups[i], .7, { drop: 1 })}<b>${esc(o)}</b></div>`).join(`<i>${q.type === 'choix' ? 'et' : 'contre'}</i>`)}</div>`;
    case 'open': case 'reveal': {
      if (S.phase === 'reveal' && board) return boardView();
      const rev = S.phase === 'reveal', win = S.players.filter((p) => q.gains?.[p.id]);
      if (q.type === 'nombre') {
        const l = rev ? S.players.filter((p) => q.votes[p.id] != null).sort((a, b) => Math.abs(q.votes[a.id] - q.truth) - Math.abs(q.votes[b.id] - q.truth)) : [];
        return `${head}<p class="q">${esc(q.text)}</p>${rev && shown ? `<div class="nb"><strong>${fmt(q.truth)}</strong><div class="gs">${l.slice(0, 18).map((p) => `<div class="g1 ${q.gains[p.id] ? 'won' : ''}">${cup(p.cup)}<span>${esc(p.name)}<b>${fmt(q.votes[p.id])}</b></span></div>`).join('')}</div></div>` : `<div class="center"><p class="say">${rev ? 'Et Margot a répondu…' : 'Tapez votre nombre sur votre GSM.'}</p></div>`}
          ${rev ? '' : `<div class="shelf ${size()} t"><i class="plank"></i>${S.players.map((p) => who(p, p.done ? 'done' : 'wait')).join('')}</div>`}`;
      }
      const ops = q.options.map((o, i) => {
        const vs = rev ? S.players.filter((p) => q.votes[p.id] === i) : [];
        const c = rev && shown ? (i === q.truth || (vote && q.truth < 0) ? 'ok' : 'no') : '';
        return q.type === 'qui' ? `<div class="op ${c}">${cup(q.cups[i])}<span>${esc(o)}</span>${vs.length ? `<em>${vs.length}</em>` : ''}</div>`
          : `<div class="op ${c}">${q.cups ? `<div class="nm">${c3('op' + i, q.cups[i], .7, { m: c === 'ok' ? 'win' : c === 'no' ? 'lose' : '' })}<span>${esc(o)}</span></div>` : `<span>${esc(o)}</span>`}${rev ? `<div class="vs ${vs.length > 9 ? 'xs' : ''}">${vs.map((p, k) => cup(p.cup).replace('class="cup"', `class="cup" style="animation-delay:${k * .08}s"`)).join('')}</div>` : ''}</div>`;
      }).join('');
      const say = !rev ? '' : !shown ? (q.type === 'photo' ? 'Et la réponse est…' : vote ? 'Et la salle a choisi…' : q.type === 'souvenir' ? 'C’était…' : 'Et Margot a répondu…') : q.type === 'choix' ? (q.truth ? 'Raté, mais avec panache' : `${esc(q.names[0])} et ${esc(q.names[1])} ont réussi !`) : vote ? (q.truth < 0 ? 'Égalité parfaite !' : `${esc(q.options[q.truth])} gagne le duel`) : q.type === 'souvenir' && !win.some((p) => p.name !== q.options[q.truth]) ? `${esc(q.options[q.truth])} a trompé tout le monde` : !win.length ? 'Personne n’a trouvé !' : win.length > 6 ? `${win.length} bonnes réponses` : `Bien vu, ${win.filter((p) => q.type !== 'souvenir' || p.name !== q.options[q.truth]).map((p) => esc(p.name)).join(', ').replace(/, ([^,]*)$/, ' et $1')}`;
      return `${head}<p class="q ${q.type}">${q.type === 'choix' ? `${esc(q.names[0])} et ${esc(q.names[1])} ont-ils réussi le défi ?` : esc(q.text)}</p><div class="body">${q.photo ? `<img src="${shot(q.photo, load)}" alt="">` : ''}<div class="ops ${vote ? 'duel' : q.type} ${q.options.length > 15 ? 'lots' : ''}">${ops}</div></div><p class="say">${say}</p>
        <div class="shelf ${size()} ${rev ? '' : 't'}">${rev ? '' : '<i class="plank"></i>'}${shelf.map((p) => who(p, rev ? (shown && q.gains[p.id] ? 'done' : shown ? 'wait' : '') : p.done ? 'done' : 'wait')).join('')}</div>`;
    }
    case 'scores': {
      const l = [...S.players].sort((a, b) => b.score - a.score), per = l.length > 12 ? 10 : 6, rows = [];
      for (let i = 0; i < Math.min(l.length, per * 2); i += per) rows.push(l.slice(i, i + per));
      return `<div class="rank grow"><h1>Les tasses se remplissent</h1>${rows.map((r) => `<div class="shelf ${per > 6 ? 'r7' : ''}">${r.map((p) => who(p, '', `<br><b>${fmt(p.score)}</b>`)).join('')}</div>`).join('')}</div>`;
    }
    case 'podium': {
      const l = [...S.players].sort((a, b) => b.score - a.score);
      return `<h1 style="font-size:5rem;text-align:center">${l[0] ? `${esc(l[0].name)} connaît Margot par cœur` : 'Bravo'}</h1><div class="pod grow">${[1, 0, 2].filter((i) => l[i]).map((i) => `<div class="p${i + 1}">${c3(l[i].id, l[i].cup, fill(l[i]), { drop: 1, steam: !i })}${esc(l[i].name)}<br>${fmt(l[i].score)}<i>${i + 1}</i></div>`).join('')}</div>
        <p class="rest">${l.slice(3).map((p, i) => `<span style="white-space:nowrap">${i + 4}. ${esc(p.name)} ${fmt(p.score)}</span>`).join('&emsp; ')}</p>`;
    }
    case 'mots': {
      const w = S.words;
      if (!w.length) return `<div class="center"><h1 class="big">Pour Margot</h1><p>Écrivez-lui un mot sur votre GSM. Il s’affichera ici.</p></div>`;
      const x = w[wi % w.length];
      return `<h1 style="font-size:4.4rem">Pour Margot</h1><div class="word ${x.text.length > 120 ? 'l' : ''}" data-w="${x.id}">${c3('mot' + x.id, x.cup, .8, { steam: 1, drop: 1 })}<div><blockquote>${esc(x.text)}</blockquote><cite>${esc(x.name)}</cite></div></div>`;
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

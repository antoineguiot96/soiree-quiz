import { vault, mqtt, BROKERS } from './relay.mjs';
import { Peer } from './peer.mjs';
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
export const ROUND = {
  duel: { name: 'Ceci ou cela', rule: 'Deux choix. Devinez ce que Margot préfère.' },
  libre: { name: 'La vraie réponse', rule: 'Une seule réponse est de Margot. Les autres sont inventées.' },
  qcm: { name: 'Que va-t-elle répondre ?', rule: 'Margot a déjà répondu en secret. Mettez-vous à sa place.' },
  photo: { name: 'Photos souvenirs', rule: 'Regardez bien la photo, puis choisissez.' },
  nombre: { name: 'Le plus proche', rule: 'Tapez un nombre. Le plus proche de celui de Margot gagne.' },
  souvenir: { name: 'Qui a écrit ça ?', rule: 'L’un de vous a écrit ce souvenir. L’auteur gagne s’il vous trompe.' },
  choix: { name: 'Les défis de Margot', rule: 'Margot découvre le défi et désigne deux personnes. La salle dit si c’est réussi.' },
  defi: { name: 'Le duel', rule: 'La TV tire deux joueurs au sort. Ils relèvent le défi, la salle vote.' },
  qui: { name: 'Qui de nous ?', rule: 'La réponse est dans la pièce. Margot a choisi l’un de vous.' },
};

export const TAG = { jeunesse: 'Sa jeunesse', etudes: 'Ses études', travail: 'Son travail', famille: 'Sa famille', privee: 'Sa vie privée' };

/* ---------- Tasses ---------- */
export const COLORS = ['#2746C7', '#F2541B', '#FFC933', '#4FA36B', '#8E3B8C', '#FFF6EC', '#D92B4B', '#5CB8D6'];
const SHAPES = [
  { b: 'M18 26H70V78Q70 90 58 90H30Q18 90 18 78Z', h: 'M70 38H77Q91 38 91 54Q91 70 74 70H70', top: 26, bot: 90 },
  { b: 'M10 36H74Q74 86 42 86Q10 86 10 36Z', h: 'M73 44Q92 42 90 56Q88 68 67 67', top: 36, bot: 86, s: 1 },
  { b: 'M16 22H74L64 90H26Z', h: 'M72 34H80Q92 36 88 50Q84 64 68 64', top: 22, bot: 90 },
  { b: 'M6 38H92Q90 90 49 90Q8 90 6 38Z', h: '', top: 38, bot: 90 },
  { b: 'M26 8H68L64 90H30Z', h: 'M67 24Q86 24 84 42Q82 60 65 60', top: 8, bot: 90 },
  { b: 'M16 40L20 12L36 30H54L70 12L74 40V74Q74 90 58 90H32Q16 90 16 74Z', h: 'M74 48Q92 46 91 60Q90 74 74 72', top: 30, bot: 90, cat: 1 },
];
export const N = { shape: SHAPES.length, color: COLORS.length, motif: 5 };
let uid = 0;
export function cup([s = 0, c = 0, m = 0] = [], fill = 0) {
  const S = SHAPES[s % SHAPES.length], col = COLORS[c % COLORS.length], id = 'c' + ++uid;
  const ink = [2, 5, 7].includes(c) ? '#3A1712' : '#FFF6EC';
  const y = S.bot - 4 - (S.bot - S.top - 12) * Math.max(0, Math.min(1, fill));
  const mot = [
    '',
    [0, 1, 2, 3, 4].map((i) => `<rect x="0" y="${S.top + 9 + i * 15}" width="100" height="5" fill="${ink}"/>`).join(''),
    [0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4, 5].map((k) => `<circle cx="${k * 17 + (r % 2) * 8.5 + 4}" cy="${S.top + 9 + r * 15}" r="3.8" fill="${ink}"/>`)).join(''),
    `<path d="M45 78C20 60 28 44 37 46Q43 47 45 53Q47 47 53 46C62 44 70 60 45 78Z" fill="${ink}"/>`,
    [0, 1, 2].map((i) => `<path d="M-4 ${S.top + 20 + i * 18}l12-10 12 10 12-10 12 10 12-10 12 10 12-10 12 10 12-10" fill="none" stroke="${ink}" stroke-width="4"/>`).join(''),
  ][m % 5];
  return `<svg class="cup" viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><path d="${S.b}"/></clipPath></defs>
${S.s ? '<ellipse cx="42" cy="90" rx="40" ry="5" fill="' + col + '" stroke="#3A1712" stroke-width="3"/>' : ''}
${S.h ? `<path d="${S.h}" fill="none" stroke="#3A1712" stroke-width="13" stroke-linecap="round"/><path d="${S.h}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round"/>` : ''}
<g clip-path="url(#${id})"><rect width="100" height="100" fill="${col}"/><g opacity=".9">${mot}</g>
${fill > 0.01 ? `<g class="lvl"><rect y="${y}" width="100" height="100" fill="#4A2013"/><rect y="${y}" width="100" height="5" fill="#C98A4B"/></g>` : ''}</g>
<path d="${S.b}" fill="none" stroke="#3A1712" stroke-width="4" stroke-linejoin="round"/>
${S.cat ? `<g fill="${fill > 0.3 ? '#FFF6EC' : '#3A1712'}"><circle cx="35" cy="56" r="3.4"/><circle cx="55" cy="56" r="3.4"/><path d="M41 63h8l-4 5z"/></g>` : ''}</svg>`;
}
export const randomCup = () => [N.shape, N.color, N.motif].map((n) => Math.floor(Math.random() * n));

/* ---------- Connexion à la page de la TV ----------
   En direct d'abord ; si rien après quelques secondes, par le relais chiffré. Le premier prêt gagne. */
export function connect({ hello, on, room, secret, status = () => {} }) {
  let gen = 0, link = null, delay = 700, hb, limit, again, stops = [], last = 0, n = 0, turn = 0, fails = 0;
  const wait = new Map(), asked = new Set();
  const api = {
    raw: (d) => !!link && link(d) !== false,
    send: (m) => api.raw(JSON.stringify(m)), rehello: () => api.send({ t: 'hello', ...hello() }),
    restart: () => { delay = 700; fails = 0; go(); },
    photo: (id) => { if (!asked.has(id) && api.raw({ op: 'get', id, small: 1 })) asked.add(id); },
    upload: (host, full, small) => new Promise((ok, ko) => { const k = ++n; const t = setTimeout(() => { wait.delete(k); ko(); }, 60000); wait.set(k, (id) => { clearTimeout(t); id ? ok(id) : ko(); }); if (!api.raw({ op: 'put', n: k, host, full, small })) ko(); }),
  };
  const stop = () => { clearInterval(hb); clearTimeout(limit); clearTimeout(again); link = null; const l = stops; stops = []; l.forEach((f) => { try { f(); } catch {} }); };
  const drop = (g) => {
    if (g !== gen) return;
    stop(); gen++; fails++; document.body.classList.add('offline'); status(fails);
    again = setTimeout(go, delay); delay = Math.min(4000, delay * 1.5);
  };
  const ready = (g, how, send, others) => {
    if (g !== gen || link) return false;
    clearTimeout(limit); others(); link = send; last = Date.now(); delay = 700; fails = 0;
    try { sessionStorage.setItem('m30-voie', how); } catch {}
    document.body.classList.remove('offline'); document.body.dataset.voie = how; api.rehello();
    hb = setInterval(() => { api.send({ t: 'ping' }); if (Date.now() - last > 18000) drop(g); }, 6000);
    return true;
  };
  const take = (d) => {
    last = Date.now();
    if (typeof d === 'string') { const m = JSON.parse(d); if (m.t !== 'pong') on(m); }
    else if (d.op === 'photo') { shots.set(d.id, URL.createObjectURL(new Blob([d.b], { type: 'image/jpeg' }))); on({ t: 'photo' }); }
    else if (d.op === 'put') { wait.get(d.n)?.(d.id); wait.delete(d.n); }
  };
  function go() {
    stop(); const g = ++gen; asked.clear();
    if (!room()) return;
    let missing = 0, voie; try { voie = sessionStorage.getItem('m30-voie'); } catch {}
    const nope = () => { if (++missing === (secret() ? 2 : 1) && g === gen && !link) { on({ t: 'nopeer' }); drop(g); } };
    limit = setTimeout(() => { nope(); drop(g); }, 16000);
    let offP = () => {}, offR = () => {};
    stops.push(() => offP(), () => offR());
    try {
      const me = new Peer(window.PEER_OPTS); let told = false; offP = () => me.destroy();
      me.on('error', () => { if (g !== gen) return; if (link) { if (document.body.dataset.voie === 'direct') drop(g); } else if (!told) { told = true; nope(); } });
      me.on('open', () => {
        if (g !== gen || link) return;
        const k = me.connect('margot30-' + room(), { reliable: true });
        k.on('open', () => { if (!ready(g, 'direct', (d) => { if (!k.open) return false; k.send(d); }, () => offR())) me.destroy(); });
        k.on('data', (d) => { if (g === gen) take(d); });
        const end = () => { if (link && document.body.dataset.voie === 'direct') drop(g); };
        k.on('close', end); k.on('error', end);
      });
    } catch { nope(); }
    if (!secret() || !globalThis.crypto?.subtle) return;
    const late = setTimeout(async () => {
      const v = await vault(secret()); if (g !== gen || link) return;
      const cid = Math.random().toString(36).slice(2, 12), url = BROKERS[turn++ % BROKERS.length];
      let q = Promise.resolve(), inq = Promise.resolve(), knock;
      const post = (head, bins) => { q = q.then(async () => m.send(v.topic + '/h', await v.seal({ cid, ...head }, bins))).catch(() => {}); };
      const m = mqtt(url, `${v.topic}/c/${cid}`, {
        onopen: () => { post({ k: 'open' }); knock = setInterval(() => post({ k: 'open' }), 2500); },
        onclose: () => { clearInterval(knock); if (g === gen && (!link || document.body.dataset.voie === 'relais')) { if (link) drop(g); else nope(); } },
        onmsg: (b) => { inq = inq.then(async () => {
          const { head, bins } = await v.open(b); if (g !== gen) return;
          if (head.k === 'ok') { clearInterval(knock); ready(g, 'relais', (d) => { if (typeof d === 'string') post({ k: 's', d }); else { const { full, small, ...r } = d; full ? post({ k: 'o', d: r }, [full, small]) : post({ k: 'o', d }); } }, () => offP()); }
          else if (head.k === 'lost') drop(g);
          else if (head.k === 's') take(head.d); else if (head.k === 'o') take({ ...head.d, b: bins[0] });
        }).catch(() => {}); },
      });
      offR = () => { clearInterval(knock); if (link && document.body.dataset.voie === 'relais') post({ k: 'bye' }); setTimeout(() => m.close(), 150); };
    }, voie === 'relais' ? 0 : 2500);
    stops.push(() => clearTimeout(late));
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (link && Date.now() - last > 16000) { delay = 100; drop(gen); } else api.send({ t: 'ping' }); });
  setTimeout(go, 0);
  return api;
}
/* Photos déjà reçues ; un carré vide tient la place en attendant. */
export const shots = new Map();
export const shot = (id, ask) => { if (!shots.has(id)) ask(id); return shots.get(id) ?? 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; };
/* Ne touche au DOM que si le contenu change : les animations ne repartent pas pour rien. */
export function put(el, html) { html = html.replace(/ ([?!:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); const k = html.replace(/\bc\d+\b/g, 'c'); if (el._h === k) return false; el._h = k; el.innerHTML = html; return true; }
export const fmt = (n) => Number(n).toLocaleString('fr-BE');

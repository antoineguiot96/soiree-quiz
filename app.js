import { $, esc, store, shot, ROUND, TAG, cup, N, randomCup, connect, put, fmt } from './common.js?v=6';

const HOST = /antoine/.test(location.pathname);
const key = HOST ? 'm30-antoine' : 'm30-joueur';
const url = new URLSearchParams(location.search);
if (url.get('c')) store.set('m30-code', url.get('c'));
const h = new URLSearchParams(location.hash.slice(1));
const VISIT = h.get('c') ? { code: h.get('c'), key: h.get('k'), host: h.get('h') } : {};
if (VISIT.code) { store.set('m30-code', VISIT.code); store.set('m30-cle', VISIT.key); if (VISIT.host) { store.set('m30-host', VISIT.host); history.replaceState(null, '', location.pathname); } }
let code = (VISIT.code || url.get('c') || store.get('m30-code') || '').toUpperCase();
const cle = VISIT.key || store.get('m30-cle') || '';
let essais = 0;
let hostCode = VISIT.host || store.get('m30-host') || '', lost = !code;
let token = store.get(key), S = null, door = null, err = '', offset = 0;
let pick = null, sureMargot = false, myCup = randomCup(), revealAt = 0, lastKey = '', busy = false, armed = '';
const app = $('#app'), host = $('#host'), write = $('#write');

const ERR = {
  code: 'Ce code ne correspond pas à la partie. Scanne à nouveau le QR code de la TV.', host: 'Ce code animateur n’est pas le bon.',
  name: 'Écris ton prénom.', taken: 'Ce prénom est déjà pris. Ajoute une initiale.', margot: 'Margot est déjà connectée sur un autre GSM.', full: 'La partie est complète.',
};
const net = connect({
  room: () => code, secret: () => cle,
  status(n) { essais = n; if (!S && !door) draw(); },
  hello: () => ({ token, code, host: HOST ? hostCode : undefined }),
  on(m) {
    if (m.t === 'photo') return draw();
    if (m.t === 'nopeer') { if (S || door || (cle && essais < 1)) return; lost = !cle; err = 'Partie introuvable. Vérifie que la TV est allumée, ou retape le code.'; return draw(); }
    if (lost) { lost = false; err = ''; }
    if (m.t === 'state') {
      const k = m.phase + (m.q?.id ?? '');
      if (k !== lastKey) { if (m.phase === 'reveal') { revealAt = lastKey ? Date.now() + 3200 : 0; setTimeout(draw, 3250); } pick = null; busy = false; armed = ''; lastKey = k; navigator.vibrate?.(m.phase === 'open' ? 60 : 0); }
      if (m.q?.left != null) m.q.end = Date.now() + m.q.left;
      S = m; err = '';
      // Réponse partie pendant une coupure : on la renvoie.
      if (m.phase === 'open' && m.me && pick != null && m.mine == null) net.send({ t: 'answer', q: m.q.id, c: pick });
    } else if (m.t === 'token') { token = m.token; store.set(key, token); door = null; }
    else if (m.t === 'gone') { token = null; store.set(key, null); S = null; door = null; code = url.get('c') || code; net.rehello(); }
    else if (m.t === 'door') { door = m; }
    else if (m.t === 'error') { err = ERR[m.what] ?? 'Réessaie.'; busy = false; if (m.what === 'host') { hostCode = ''; store.set('m30-host', null); } if (m.what === 'margot') net.rehello(); }
    draw();
  },
});

const me = () => S?.players.find((p) => p.id === S.me);
const max = () => Math.max(1, ...S.players.map((p) => p.score));
const fill = (p) => (p.score / max()) * Math.max(0.12, S.progress);
const mid = (h) => `<div class="mid">${h}</div>`;

function draw() {
  const h = screen();
  if (h !== null) put(app, h);
  drawWrite(); drawHost();
  document.body.classList.toggle('hosting', !!S?.isHost);
}

const codeForm = () => `<div class="stack"><h1>Les 30 ans de Margot</h1><p>Scanne le QR code affiché sur la TV, ou tape le code de la partie.</p>
    <label>Code de la partie<input id="gc" type="text" maxlength="5" autocomplete="off" autocapitalize="characters"></label><p class="err">${err}</p><button class="b go" data-a="code">Continuer</button></div>`;
function screen() {
  if (lost) return keep('code', codeForm());
  if (HOST && !S?.isHost && !hostCode) return keep('login', `<div class="stack"><h1>Bonjour Antoine</h1><p>Entre ton code animateur pour piloter la partie depuis ce GSM.</p>
    <label>Code animateur<input id="hc" type="text" autocomplete="off" autocapitalize="off"></label><p class="err">${err}</p><button class="b go" data-a="login">Entrer</button></div>`);
  if (S && (S.me || S.isMargot)) return S.isMargot ? margot() : player();
  if (!door) return free(mid(`${cup([5, 6, 0], .3)}<h2>Connexion à la TV…</h2><p>${essais ? 'C’est plus long que prévu. Vérifie que la page de la TV est ouverte et que ton GSM a internet. On continue d’essayer.' : 'Quelques secondes.'}</p>`));
  if (!door.open) return keep('code', codeForm());
  if (sureMargot) return `<div class="mid"><h1>C’est bien toi, Margot ?</h1><p>Tu verras chaque question avant tout le monde. Tes réponses deviennent les bonnes réponses.</p><p class="err">${err}</p><button class="b go" data-a="margot">Oui, c’est moi</button><button class="lnk" data-a="notmargot">Non, je suis là pour jouer</button></div>`;
  return keep('join', `<div class="stack"><h1>${HOST ? 'Tu joues aussi' : 'Les 30 ans de Margot'}</h1>
    <label>Ton prénom<input id="nm" type="text" maxlength="14" autocomplete="given-name" enterkeyhint="done"></label>
    <div class="pick"><div id="cp">${cup(myCup, .45)}</div><div class="rows"><button class="b" data-a="cup0">Autre tasse</button><button class="b" data-a="cup1">Autre couleur</button><button class="b" data-a="cup2">Autre motif</button></div></div>
    <p class="err" id="er">${err}</p><button class="b go" data-a="join">Je joue</button>
    ${!HOST && door.margotFree ? '<button class="lnk" data-a="ismargot">Je suis Margot</button>' : ''}</div>`);
}
/* Garde le formulaire en place pendant la frappe ; seul le message d'erreur change. */
let form = '';
function keep(id, h) {
  const k = id + (id === 'join' ? !!door?.margotFree : '');
  if (form === k && app._f) { const e = $('.err', app); if (e && !S?.me && !S?.isMargot) e.textContent = err; return null; }
  form = k; app._h = null; put(app, h); app._f = 1; return null;
}
const num = (id) => { const s = ($(id)?.value ?? '').replace(/\D/g, ''); return s === '' ? null : Math.min(9999999, Number(s)); };
const said = (q) => (q.type === 'nombre' ? fmt(q.truth) : esc(q.options[q.truth]));
const free = (h) => { form = ''; app._f = 0; return h; };

const timebar = () => `<div class="bar"><i data-end="1"></i></div>`;
const opts = (q, fn) => `<div class="opts ${q.type}${q.type === 'qui' ? ' many' : ''}">${q.options.map((o, i) => `<button class="o ${fn(i)}" data-o="${i}">${q.cups ? cup(q.cups[i]) : ''}<span>${esc(o)}</span></button>`).join('')}</div>`;

function player() {
  const p = me(), q = S.q, rank = 1 + S.players.filter((x) => x.score > p.score).length;
  const pos = `${rank}${rank === 1 ? 'er' : 'e'}`;
  const head = `<div class="top">${cup(p.cup, fill(p))}<span>${esc(p.name)}</span><b>${fmt(p.score)} points</b></div>`;
  switch (S.phase) {
    case 'lobby': return free(`<div class="mid sm">${cup(p.cup, .45)}<h2>${esc(p.name)}, ta tasse est prête</h2><p>Elle se remplira à chaque bonne réponse. Garde cette page ouverte.</p></div>`);
    case 'scene': return free(`${head}${mid(q.duo.includes(p.id) ? `<h1>C’est à toi !</h1><p class="q">${esc(q.text)}</p><p>${q.type === 'choix' ? 'Avec' : 'Contre'} ${esc(q.names[1 - q.duo.indexOf(p.id)])}</p>` : `<h2>${q.type === 'choix' ? `Défi pour ${esc(q.names[0])} et ${esc(q.names[1])}` : `Duel : ${esc(q.names[0])} contre ${esc(q.names[1])}`}</h2><p>Regarde bien, tu vas voter.</p>`)}`);
    case 'round': return free(`${head}${mid(`<h1>${ROUND[S.round.type].name}</h1><p>${ROUND[S.round.type].rule}</p>`)}`);
    case 'margot': return free(`${head}${mid('<h2>Margot réfléchit…</h2><p>La question arrive.</p>')}`);
    case 'open': {
      if (q.duo?.includes(p.id)) return free(`${head}${mid('<h2>La salle vote…</h2><p>Croise les doigts.</p>')}`);
      if (q.type === 'nombre') {
        const v = S.mine ?? pick;
        if (v != null) return free(`<div class="stack">${head}${timebar()}<p class="q">${esc(q.text)}</p><div class="gain" style="text-align:center">${fmt(v)}</div><p class="note">C’est envoyé. Regarde la TV.</p></div>`);
        return keep('n' + q.id, `<div class="stack">${head}${timebar()}<p class="q">${esc(q.text)}</p><label>Ton nombre<input id="pn" class="num" type="text" inputmode="numeric" maxlength="7" autocomplete="off"></label><p class="err"></p><button class="b go" data-a="guess">Envoyer</button></div>`);
      }
      const img = q.photo ? `<img class="photo" src="${shot(q.photo, net.photo)}" alt="Photo souvenir">` : '';
      if (q.type === 'photo' && p.host) return free(`${head}<div class="stack" style="margin-top:18px">${img}<p class="q">${esc(q.text)}</p><p class="note">Tu connais les réponses : cette manche se joue sans toi.</p></div>`);
      const my = S.mine ?? pick;
      return free(`<div class="stack">${head}${timebar()}${img}<p class="q">${q.type === 'souvenir' ? `« ${esc(q.text)} »` : q.type === 'defi' ? 'Qui remporte ce duel ?' : q.type === 'choix' ? `${esc(q.names[0])} et ${esc(q.names[1])} ont-ils réussi ?` : esc(q.text)}</p>${q.own ? '<p class="note">C’est ton souvenir. Vote quand même, pour brouiller les pistes.</p>' : ''}${opts(q, (i) => my == null ? '' : i === my ? 'sel' : 'dim')}${my != null ? '<p class="note">C’est envoyé. Regarde la TV.</p>' : ''}</div>`);
    }
    case 'reveal': {
      if (Date.now() < revealAt) return free(`${head}${mid('<h2>Regarde la TV…</h2>')}`);
      const g = q.gains[p.id], v = q.votes[p.id];
      if (q.type === 'photo' && p.host) return free(`${head}${mid(`<p>La réponse était</p><h2>${esc(q.options[q.truth])}</h2>`)}`);
      const plus = (t) => free(`${head}${mid(`<p>${t}</p>${g ? `<div class="gain">+${g}</div>` : ''}<p>Tu es ${pos}.</p>`)}`);
      if (q.type === 'choix') return plus(q.duo.includes(p.id) ? (q.truth ? 'Bien tenté !' : 'Défi réussi !') : `La salle a voté : ${said(q).toLowerCase()}.`);
      if (q.type === 'defi') return q.duo.includes(p.id) ? plus(q.truth < 0 ? 'Égalité !' : q.duo[q.truth] === p.id ? 'Tu gagnes le duel !' : 'Bien tenté !') : plus(q.truth < 0 ? 'Égalité !' : `${said(q)} gagne le duel.`);
      if (q.own) return plus(g ? 'Tu les as bien eus.' : 'Ils t’ont tous reconnu.');
      return free(`${head}${mid(g ? `<p>${q.type === 'nombre' ? `Margot a répondu ${said(q)}.` : 'Bien vu !'}</p><div class="gain">+${g}</div><p>Tu es ${pos}.</p>` : `<h2>${v == null ? 'Pas de réponse à temps' : 'Raté !'}</h2><p>${q.type === 'photo' ? 'La réponse était' : q.type === 'souvenir' ? 'C’était' : ['libre', 'nombre'].includes(q.type) ? 'Margot a répondu' : 'Margot a choisi'} « ${said(q)} ».</p>`)}`);
    }
    case 'scores': return free(mid(`${cup(p.cup, fill(p))}<h2>Tu es ${pos}</h2><p>${fmt(p.score)} points</p>`));
    case 'podium': return free(`<div class="stack">${head}<h1>${rank === 1 ? 'Tu gagnes !' : `Tu finis ${pos}`}</h1></div>`);
    case 'mots': return free(`<div class="stack">${head}</div>`);
  }
}

let fakes = null, duo = { l: [] };
const mix = (n) => [...Array(n).keys()].map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const fakeList = () => fakes.d.map((i) => `<li>${esc(S.q.decoys[i])}</li>`).join('');
function margot() {
  const q = S.q;
  switch (S.phase) {
    case 'lobby': return free(mid(`${cup([5, 6, 0], .3)}<h1>Bon anniversaire Margot</h1><p>Tu verras chaque question avant tout le monde. Réponds, ou passe : personne ne le saura.</p><p class="note">Garde ton écran pour toi.</p>`));
    case 'round': return free(mid(`<h1>${ROUND[S.round.type].name}</h1><p>${S.round.type === 'libre' ? 'Écris une vraie réponse, courte. Le jeu invente les autres et mélange le tout.' : S.round.type === 'photo' ? 'Des photos de toi arrivent. Courage.' : S.round.type === 'nombre' ? 'Réponds par un nombre. Compter, tu sais faire.' : S.round.type === 'souvenir' ? 'Tes amis ont écrit des souvenirs. Tu les lis en premier.' : S.round.type === 'choix' ? 'Tu découvres le défi, puis tu choisis les deux personnes qui le font.' : S.round.type === 'defi' ? 'Tu vois chaque défi avant de le lancer.' : 'Réponds sincèrement, ils essaient de te deviner.'}</p>`));
    case 'margot': {
      if (q.type === 'libre') {
        if (fakes?.id !== q.id) fakes = { id: q.id, d: mix(q.decoys.length).slice(0, 3) };
        return keep('libre' + q.id, `<div class="stack"><p class="note">Toi seule vois cette question.</p><p class="q">${esc(q.text)}</p>
          <label>Ta vraie réponse<input id="mt" type="text" maxlength="45" autocomplete="off" enterkeyhint="done" placeholder="Deux à six mots"></label><p class="err"></p>
          <div><p><b>Elle sera mélangée à ces réponses inventées :</b></p><ul id="dc">${fakeList()}</ul><button class="lnk" data-a="fakes">En proposer d’autres</button></div>
          <button class="b go" data-a="libre">Je valide ma réponse</button><button class="b" data-a="pass">Je passe cette question</button></div>`);
      }
      if (q.type === 'nombre') return keep('m' + q.id, `<div class="stack"><p class="note">Toi seule vois cette question.</p><p class="q">${esc(q.text)}</p><label>Ton nombre<input id="mn" class="num" type="text" inputmode="numeric" maxlength="7" autocomplete="off"></label><p class="err"></p><button class="b go" data-a="nombre">Je valide ma réponse</button><button class="b" data-a="pass">Je passe cette question</button></div>`);
      if (q.type === 'choix') {
        if (duo.id !== q.id) duo = { id: q.id, l: [] };
        duo.l = duo.l.filter((i) => i < q.options.length);
        const ok = duo.l.length === 2, nm = duo.l.map((i) => esc(q.options[i]));
        return free(`<div class="stack"><p class="note">Toi seule vois ce défi.</p><p class="q">${esc(q.text)}</p><p><b>Qui doit le faire ? Choisis deux personnes.</b></p>${opts({ ...q, type: 'qui' }, (i) => duo.l.includes(i) ? 'sel' : ok ? 'dim' : '')}
          <button class="b go" data-a="duo" ${ok && !busy ? '' : 'disabled'}>${ok ? `Désigner ${nm[0]} et ${nm[1]}` : duo.l.length ? 'Choisis encore une personne' : 'Choisis deux personnes'}</button><button class="b" data-a="pass" ${busy ? 'disabled' : ''}>Je passe ce défi</button></div>`);
      }
      const ph = ['photo', 'souvenir', 'defi'].includes(q.type);
      return free(`<div class="stack"><p class="note">Toi seule vois cette question.</p>${q.photo ? `<img class="photo" src="${shot(q.photo, net.photo)}" alt="Photo souvenir">` : ''}<p class="q">${esc(q.text)}</p>${q.duo ? `<p>${esc(q.options[0])} contre ${esc(q.options[1])}</p>` : ''}
        ${ph ? '' : opts(q, (i) => pick == null ? '' : i === pick ? 'sel' : 'dim')}
        <button class="b go" data-a="truth" ${!ph && pick == null || busy ? 'disabled' : ''}>${q.type === 'photo' ? 'Montrer cette photo' : q.type === 'souvenir' ? 'Montrer ce souvenir' : ph ? 'Lancer ce duel' : pick == null ? 'Choisis une réponse' : 'Je valide ma réponse'}</button>
        <button class="b" data-a="pass" ${busy ? 'disabled' : ''}>Je passe cette question</button></div>`);
    }
    case 'scene': return free(mid(`<h2>${esc(q.names[0])} ${q.type === 'choix' ? 'et' : 'contre'} ${esc(q.names[1])}</h2><p class="q">${esc(q.text)}</p><p>La salle votera juste après.</p>`));
    case 'open': return free(['souvenir', 'defi', 'choix'].includes(q.type) ? `<div class="stack">${timebar()}<h2>${q.type !== 'souvenir' ? 'La salle vote…' : 'Et toi, tu as reconnu ?'}</h2>${q.type !== 'souvenir' ? '' : `<p class="q">« ${esc(q.text)} »</p>`}</div>` : `<div class="stack">${timebar()}<h2>Ils essaient de deviner…</h2><p class="q">${esc(q.text)}</p>${q.truth != null ? `<p class="note">Ta réponse : ${said(q)}</p>` : ''}<p>Ne laisse rien paraître.</p></div>`);
    case 'reveal': {
      if (Date.now() >= revealAt && q.type === 'choix') return free(mid(`<h2>${said(q)} !</h2><p>C’est la salle qui le dit.</p>`));
      if (Date.now() >= revealAt && q.type === 'defi') return free(mid(`<h2>${q.truth < 0 ? 'Égalité !' : `${said(q)} gagne le duel`}</h2>`));
      if (Date.now() >= revealAt && q.type === 'souvenir') return free(mid(`<p>C’était</p><h2>${said(q)}</h2><p>À vous deux de raconter la suite.</p>`));
      if (Date.now() >= revealAt && q.type === 'nombre') return free(mid(`<h2>${Object.values(q.votes).includes(q.truth) ? 'Quelqu’un a trouvé le nombre exact !' : 'Personne n’a le nombre exact'}</h2><p>Vérifiez ensemble, si vous osez.</p>`));
      const n = Object.keys(q.gains).length;
      return free(mid(Date.now() < revealAt ? '<h2>Regarde la TV…</h2>' : `<h2>${n === 0 ? 'Personne n’a trouvé' : n === 1 ? 'Une seule personne a trouvé' : `${n} personnes ont trouvé`}</h2><p>À toi de raconter l’histoire derrière.</p>`));
    }
    case 'scores': return free(mid('<h2>Petite pause</h2><p>Le classement est sur la TV.</p>'));
    case 'podium': return free(mid('<h1>Merci Margot</h1><p>Regarde la TV, ce n’est pas fini.</p>'));
    case 'mots': return free(`<div class="stack"><h1>Pour toi</h1>${(S.words ?? []).map((w) => `<div class="w">${esc(w.text)}<b>${esc(w.name)}</b></div>`).join('') || '<p>Tes amis écrivent…</p>'}</div>`);
  }
}

/* ---------- Mots doux ---------- */
function drawWrite() {
  const mem = !!(S?.me && S.memOpen && ['lobby', 'scores'].includes(S.phase)), box = $('#mem');
  box.hidden = !mem;
  if (mem) {
    if (!box._init) {
      box._init = 1;
      box.innerHTML = `<div class="stack" style="margin-top:22px"><h2>Un souvenir avec Margot</h2><p>Écris-le maintenant : plus tard, la TV l’affichera sans ton nom et les autres devineront. Plus tu les trompes, plus tu gagnes.</p><label>Ton souvenir<textarea id="mm" maxlength="160" placeholder="Évite ton prénom et les indices trop faciles"></textarea></label><p class="note" id="mo" hidden></p><button class="b" data-a="memory">Enregistrer mon souvenir</button></div>`;
    }
    if (box._v !== S.mem) { if (!$('#mm').value.trim()) $('#mm').value = S.mem; box._v = S.mem; $('#mo').hidden = !S.mem; $('#mo').textContent = 'C’est enregistré. Tu peux encore le modifier.'; }
  }
  const show = !!(S?.me && ['podium', 'mots'].includes(S.phase));
  if (write.hidden === !show && (!show || write._n === S.sent)) return;
  if (show && !write._init) {
    write._init = 1;
    write.innerHTML = `<div class="stack" style="margin-top:20px"><label>Un mot pour Margot<textarea id="wt" maxlength="280" placeholder="Un souvenir, un vœu, une bêtise…"></textarea></label><p id="wn"></p><button class="b go" data-a="word">Envoyer mon mot</button></div>`;
  }
  write.hidden = !show;
  if (show) { write._n = S.sent; $('#wn').textContent = S.sent ? 'Ton mot est envoyé. Il va s’afficher sur la TV. Tu peux en écrire un autre.' : ''; }
}

/* ---------- Télécommande d'Antoine ---------- */
function drawHost() {
  if (!S?.isHost) return put(host, '');
  const open = new Set([...host.querySelectorAll('details[open]')].map((d) => d.dataset.k));
  const ph = S.phase, n = S.players.length;
  const lab = { lobby: 'Lancer la partie', round: 'Première question', scene: 'Ouvrir le vote', open: 'Révéler maintenant', reveal: 'Suite', scores: 'Manche suivante', podium: 'Passer aux mots doux' }[ph];
  const wait = ph === 'lobby' && (!S.margot.here || n < 2);
  put(host, `<div class="stack"><h2>Télécommande</h2>
    ${S.round && !['podium', 'mots'].includes(ph) ? `<p>Manche ${S.round.n} sur ${S.round.of}, question ${S.round.q} sur ${S.round.total}</p>` : ''}
    ${wait ? `<p class="note">${S.margot.here ? '' : 'Margot doit encore se connecter. '}${n < 2 ? 'Il faut au moins deux joueurs.' : ''}</p>` : ''}
    ${ph === 'margot' ? `<p class="note">${S.margot.on ? 'Margot choisit sa réponse sur son GSM.' : 'Le GSM de Margot est déconnecté. Elle doit rouvrir la page.'}</p>` : ''}
    ${ph === 'open' ? `<p>${S.players.filter((p) => p.done).length} réponses sur ${S.players.filter((p) => p.on && !(p.host && S.q.type === 'photo') && !S.q.duo?.includes(p.id)).length}</p>` : ''}
    ${lab ? `<button class="b go nx" data-a="next" ${wait ? 'disabled' : ''}>${lab}</button>` : ''}
    ${ph === 'scene' ? '<p class="note">Laisse-les faire le défi, puis ouvre le vote.</p><button class="b" data-a="redraw">' + (S.q.type === 'choix' ? 'Laisser Margot choisir d’autres personnes' : 'Tirer deux autres joueurs') + '</button>' : ''}
    ${ph === 'open' ? '<button class="b" data-a="more">Ajouter 15 secondes</button>' : ''}
    ${['margot', 'scene', 'open'].includes(ph) ? '<button class="b" data-a="skip">Sauter cette question</button>' : ''}
    ${S.pending.length ? `<h2>Mots à valider</h2>${S.pending.map((w) => `<div class="w">${esc(w.text)}<b>${esc(w.name)}</b></div><div class="row"><button class="b sm go" data-a="ok" data-id="${w.id}">Afficher sur la TV</button><button class="b sm" data-a="no" data-id="${w.id}">Refuser</button></div>`).join('')}` : ''}
    <details data-k="j" ${open.has('j') ? 'open' : ''}><summary>Joueurs et scores (${n})</summary><div class="stack">${S.players.map((p) => `<div class="row"><span><i class="dot ${p.on ? '' : 'off'}"></i>${esc(p.name)}, ${fmt(p.score)}</span><button class="b sm" data-a="minus" data-id="${p.id}" aria-label="Retirer 50 points">−50</button><button class="b sm" data-a="plus" data-id="${p.id}" aria-label="Ajouter 50 points">+50</button><button class="b sm" data-a="kick" data-id="${p.id}">${armed === 'k' + p.id ? 'Sûr ?' : 'Retirer'}</button></div>`).join('')}</div></details>
    <details data-k="r" ${open.has('r') ? 'open' : ''}><summary>Réglages</summary><div class="stack"><p>Code de la partie : <b>${esc(S.code)}</b></p>
      <button class="b" data-a="free">${armed === 'free' ? 'Appuie encore pour confirmer' : 'Libérer la place de Margot'}</button>
      <button class="b" data-a="reset">${armed === 'reset' ? 'Tout effacer ? Appuie encore' : 'Nouvelle partie (efface joueurs, scores, souvenirs et mots)'}</button><a href="./prepa.html">Préparer les questions et les photos</a></div></details></div>`);
}

/* ---------- Actions ---------- */
document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-o]');
  if (o && S?.q) {
    const i = +o.dataset.o;
    if (S.isMargot && S.phase === 'margot' && S.q.type === 'choix') { duo.l = duo.l.includes(i) ? duo.l.filter((x) => x !== i) : duo.l.length < 2 ? [...duo.l, i] : duo.l; draw(); }
    else if (S.isMargot && S.phase === 'margot') { pick = i; draw(); }
    else if (S.me && S.phase === 'open' && S.mine == null && pick == null) { if (net.send({ t: 'answer', q: S.q.id, c: i })) { pick = i; navigator.vibrate?.(30); draw(); } }
    return;
  }
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id;
  const sure = (k, fn) => { if (armed === k) { armed = ''; fn(); } else { armed = k; setTimeout(() => { if (armed === k) { armed = ''; draw(); } }, 4000); } draw(); };
  const join = (x) => net.send({ t: 'join', code, ...x });
  if (a.startsWith('cup')) { const i = +a[3], n = [N.shape, N.color, N.motif][i]; myCup[i] = (myCup[i] + 1) % n; $('#cp').innerHTML = cup(myCup, .45); return; }
  ({
    login() { hostCode = $('#hc').value.trim(); store.set('m30-host', hostCode); err = ''; door = null; net.rehello(); },
    code() { code = $('#gc').value.trim().toUpperCase(); store.set('m30-code', code); err = 'Recherche de la partie…'; draw(); net.restart(); },
    join() { join({ name: $('#nm').value, cup: myCup }); },
    ismargot() { sureMargot = true; form = ''; app._f = 0; draw(); }, notmargot() { sureMargot = false; form = ''; draw(); },
    margot() { join({ margot: true }); },
    fakes() { const n = S.q.decoys.length, rest = mix(n).filter((i) => !fakes.d.includes(i)); fakes.d = [...rest, ...mix(n).filter((i) => !rest.includes(i))].slice(0, 3); $('#dc').innerHTML = fakeList(); },
    libre() { const t = $('#mt').value.trim(); if (!t) { $('.err', app).textContent = 'Écris ta réponse, ou passe la question.'; return $('#mt').focus(); } if (!net.send({ t: 'truth', q: S.q.id, text: t, d: fakes.d })) $('.err', app).textContent = 'Connexion en cours, réessaie dans un instant.'; },
    nombre() { const v = num('#mn'); if (v == null) return void ($('.err', app).textContent = 'Tape un nombre, ou passe la question.'); if (!net.send({ t: 'truth', q: S.q.id, c: v })) $('.err', app).textContent = 'Connexion en cours, réessaie dans un instant.'; },
    guess() { const v = num('#pn'); if (v == null) return void ($('.err', app).textContent = 'Tape un nombre.'); if (net.send({ t: 'answer', q: S.q.id, c: v })) { pick = v; draw(); } else $('.err', app).textContent = 'Connexion en cours, réessaie dans un instant.'; },
    memory() { const v = $('#mm').value.trim(); if (!net.send({ t: 'memory', text: v })) { $('#mo').hidden = false; $('#mo').textContent = 'Connexion en cours, réessaie dans un instant.'; } }, redraw() { net.send({ t: 'redraw' }); }, more() { net.send({ t: 'more' }); },
    duo() { if (net.send({ t: 'truth', q: S.q.id, duo: duo.l })) { busy = true; duo.l = [...duo.l]; draw(); } },
    truth() { busy = true; net.send({ t: 'truth', q: S.q.id, c: pick }); draw(); },
    pass() { busy = true; net.send({ t: 'truth', q: S.q.id, pass: true }); draw(); },
    word() { const t = $('#wt'); if (t.value.trim() && net.send({ t: 'word', text: t.value })) t.value = ''; },
    next() { net.send({ t: 'next', from: S.phase, qi: S.q?.id }); }, skip() { net.send({ t: 'skip' }); },
    plus() { net.send({ t: 'score', id, d: 50 }); }, minus() { net.send({ t: 'score', id, d: -50 }); },
    kick() { sure('k' + id, () => net.send({ t: 'kick', id })); }, free() { sure('free', () => net.send({ t: 'freeMargot' })); }, reset() { sure('reset', () => net.send({ t: 'reset' })); },
    ok() { net.send({ t: 'okWord', id, ok: true }); }, no() { net.send({ t: 'okWord', id }); },
  })[a]?.();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.target.blur(); if (!['mt', 'mn'].includes(e.target.id)) $('.b.go', app)?.click(); } });
draw();
(function tick() {
  if (S?.phase === 'open') { const i = $('[data-end]'); if (i) i.style.transform = `scaleX(${Math.max(0, Math.min(1, (S.q.end - Date.now()) / S.q.total))})`; }
  requestAnimationFrame(tick);
})();
// Garde l'écran allumé quand le GSM le permet.
let lock; const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('click', wake, { once: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && lock) wake(); });
document.addEventListener('input', (e) => { if (['mt', 'mn', 'pn'].includes(e.target.id)) $('.err', app).textContent = ''; });

import { $, esc, store, shot, ROUND, TAG, connect } from './common.js?v=6';
const p = $('#p'); let hostCode = store.get('m30-host') || '', cfg = null, dirty = false, net = null;
function gate(msg = '') {
  p.innerHTML = `<div class="stack"><h1>Préparation</h1><p>Les questions, les photos et le wifi. Laisse la page de la TV ouverte sur l’ordinateur : c’est elle qui garde tout.</p><label>Code animateur<input id="hc" type="text" autocomplete="off" autocapitalize="off" value="${esc(hostCode)}"></label><p class="err">${msg}</p><button class="b go" id="in">Ouvrir</button></div>`;
  $('#in').onclick = () => { hostCode = $('#hc').value.trim(); store.set('m30-host', hostCode); net ? net.rehello() : (net = connect({ room: () => store.get('m30-code'), secret: () => store.get('m30-cle') || '', hello: () => ({ host: hostCode, prepa: true }), on })); };
}
gate();
function on(m) {
  if (m.t === 'photo') { for (const i of document.querySelectorAll('[data-ph]')) i.src = shot(i.dataset.ph, net.photo); return; }
  if (m.t === 'nopeer' && !cfg) { const e = $('.err'); if (e) e.textContent = 'La page de la TV n’est pas ouverte. Ouvre-la sur l’ordinateur, puis réessaie.'; return; }
  if (m.t === 'error') { store.set('m30-host', null); return gate('Ce code n’est pas le bon.'); }
  if (m.t === 'config' && !cfg) { cfg = m.cfg; draw(); }
  if (m.t === 'saved') { dirty = false; status('Enregistré'); }
}
const status = (t) => { const s = $('#sv'); if (s) s.textContent = t; };
const touch = () => { dirty = true; status('Enregistrer'); };
const TYPES = ['duel', 'libre', 'nombre', 'qcm', 'qui', 'choix', 'defi'], BARE = ['qui', 'nombre', 'defi', 'choix'];
const qCard = (l, q, i) => `<div class="card" data-l="${l}" data-i="${i}"><input type="text" data-f="text" maxlength="160" value="${esc(q.text)}" aria-label="Question">
  ${q.type === 'libre' ? `<label>Aspect de sa vie<select data-f="tag">${Object.entries(TAG).map(([k, v]) => `<option value="${k}" ${q.tag === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p>Fausses réponses, au moins trois. Margot écrira la vraie.</p>` : ''}${BARE.includes(q.type) ? '' : `<div class="two">${Array.from({ length: q.type === 'duel' ? 2 : q.type === 'libre' ? 6 : 4 }, (_, k) => `<input type="text" data-o="${k}" maxlength="70" value="${esc(q.options[k] ?? '')}" aria-label="Choix ${k + 1}" placeholder="${q.type === 'libre' ? 'Fausse réponse' : 'Choix'} ${k + 1}">`).join('')}</div>`}
  <div class="r"><button class="b sm" data-a="mv">${l === 'main' ? 'Mettre en réserve' : 'Mettre dans le jeu'}</button><button class="b sm" data-a="del">Supprimer</button></div></div>`;
function draw() {
  const y = scrollY;
  const list = (l) => TYPES.map((t) => `<h3>${ROUND[t].name} (${cfg[l].filter((q) => q.type === t).length})</h3>${cfg[l].map((q, i) => (q.type === t ? qCard(l, q, i) : '')).join('')}<button class="lnk" data-add="${l}" data-t="${t}">Ajouter une question</button>`).join('');
  p.innerHTML = `<h1>Préparation</h1>
  <section><h2>Wifi des invités</h2><p>La TV affichera un QR code pour s’y connecter. Laisse vide pour ne pas l’afficher.</p><div class="two"><label>Nom du wifi<input type="text" id="ws" value="${esc(cfg.wifi.ssid)}" autocomplete="off"></label><label>Mot de passe<input type="text" id="wp" value="${esc(cfg.wifi.pass)}" autocomplete="off"></label></div></section>
  <section><h2>Photos souvenirs (${cfg.photos.length})</h2><p>Coche la bonne réponse de chaque photo. Sans photo, le jeu saute cette manche.</p>
  ${cfg.photos.map((f, i) => `<div class="card" data-l="photos" data-i="${i}"><img data-ph="${f.id}" src="${shot(f.id, net.photo)}" alt="Photo ${i + 1}"><input type="text" data-f="text" maxlength="160" value="${esc(f.text)}" aria-label="Question">${[0, 1, 2, 3].map((k) => `<div class="r"><input type="radio" name="t${i}" data-tr="${k}" ${f.truth === k ? 'checked' : ''} aria-label="Bonne réponse"><input type="text" data-o="${k}" maxlength="70" value="${esc(f.options[k] ?? '')}" placeholder="Choix ${k + 1}"></div>`).join('')}<button class="lnk" data-a="del">Supprimer cette photo</button></div>`).join('')}
  <label class="b file"><span id="up">Ajouter des photos</span><input type="file" accept="image/*" multiple id="fi"></label>
  <label class="r" style="display:flex"><input type="checkbox" id="vp" ${cfg.vetPhotos ? 'checked' : ''}>Margot voit chaque photo avant les autres et peut la passer</label></section>
  <section><h2>Questions du jeu</h2><p>La manche « Qui a écrit ça ? » n’est pas ici : tes invités écrivent leurs souvenirs sur leur GSM.</p>${list('main')}</section>
  <section><h2>Questions de réserve</h2><p>Elles remplacent celles que Margot passe.</p>${list('reserve')}</section>
  <button class="b go save" id="sv">${dirty ? 'Enregistrer' : 'Enregistré'}</button>`;
  scrollTo(0, y);
}
p.addEventListener('input', (e) => {
  const t = e.target; if (!cfg || t.id === 'fi') return;
  if (t.id === 'ws') cfg.wifi.ssid = t.value; else if (t.id === 'wp') cfg.wifi.pass = t.value; else if (t.id === 'vp') cfg.vetPhotos = t.checked;
  else { const c = t.closest('.card'); if (!c) return; const q = cfg[c.dataset.l][c.dataset.i]; if (t.dataset.f) q[t.dataset.f] = t.value; else if (t.dataset.tr) q.truth = +t.dataset.tr; else q.options[t.dataset.o] = t.value; }
  touch();
});
p.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !cfg) return;
  if (b.id === 'sv') return saveNow();
  if (b.dataset.add) { const t = b.dataset.t; cfg[b.dataset.add].push({ id: '', type: t, text: '', options: [], ...(t === 'libre' ? { tag: 'jeunesse' } : {}) }); touch(); return draw(); }
  const c = b.closest('.card'); if (!c) return; const l = c.dataset.l, i = +c.dataset.i;
  if (b.dataset.a === 'del') cfg[l].splice(i, 1);
  if (b.dataset.a === 'mv') cfg[l === 'main' ? 'reserve' : 'main'].push(cfg[l].splice(i, 1)[0]);
  touch(); draw();
});
function saveNow() {
  const bad = cfg.photos.findIndex((f) => f.options.filter(Boolean).length < 2 || !f.options[f.truth]);
  if (bad >= 0) return status(`Photo ${bad + 1} : écris au moins deux choix et coche le bon`);
  const thin = [...cfg.main, ...cfg.reserve].find((q) => q.type === 'libre' && q.text && q.options.filter(Boolean).length < 3);
  if (thin) return status(`« ${thin.text.slice(0, 30)}… » : écris au moins trois fausses réponses`);
  status(net.send({ t: 'config', cfg }) ? 'Enregistrement…' : 'Hors connexion, réessaie');
}
p.addEventListener('change', async (e) => {
  if (e.target.id !== 'fi') return;
  const files = [...e.target.files];
  for (const [n, f] of files.entries()) {
    $('#up').textContent = `Envoi ${n + 1} sur ${files.length}…`;
    try {
      // La photo est réduite ici : elle part plus vite, sans position GPS.
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const cut = async (max) => { const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas'); cv.width = bmp.width * k; cv.height = bmp.height * k; cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height); return (await new Promise((r) => cv.toBlob(r, 'image/jpeg', .82))).arrayBuffer(); };
      const id = await net.upload(hostCode, await cut(1500), await cut(700));
      cfg.photos.push({ id, text: 'Quel âge a Margot sur cette photo ?', options: ['', '', '', ''], truth: 0 });
    } catch { alert(`La photo « ${f.name} » n’a pas pu être ajoutée. Vérifie la connexion ou essaie-la en JPEG.`); }
  }
  touch(); draw();
});
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

// Décor 3D de la TV : un fond animé derrière le jeu, et les tasses en volume posées dessus.
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, HemisphereLight, DirectionalLight, Group, Mesh, InstancedMesh, Object3D, Color, Fog, Vector2, Vector3,
  LatheGeometry, TorusGeometry, SphereGeometry, BoxGeometry, ConeGeometry, CylinderGeometry, CircleGeometry, PlaneGeometry, TubeGeometry, CatmullRomCurve3, BufferGeometry, Float32BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial, Sprite, CanvasTexture, SRGBColorSpace, BackSide, DoubleSide,
} from 'three';
import { COLORS } from '../common.js';

const CAFE = '#3A1712', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const std = (color, o = {}) => new MeshStandardMaterial({ color, roughness: .35, metalness: 0, ...o });
const lights = (s, k = 1) => { s.add(new HemisphereLight('#ffffff', '#c98a7a', 2.1 * k)); const d = new DirectionalLight('#fff3df', 2.4 * k); d.position.set(-3, 6, 7); s.add(d); };

/* ---------- Tasses ---------- */
const PROFILES = [
  { p: [[20, -32], [26, -27], [26, 34]], handle: [26, 4, 17] },
  { p: [[10, -26], [22, -21], [30, -6], [32, 24]], handle: [29, 5, 13], saucer: true },
  { p: [[19, -34], [21, -33], [29, 34]], handle: [25, 6, 15] },
  { p: [[14, -26], [30, -19], [41, 0], [43, 24]] },
  { p: [[15, -41], [17, -40], [21, 41]], handle: [19, 10, 17] },
  { p: [[22, -32], [29, -25], [29, 28]], handle: [29, -2, 14], cat: true },
];
const textures = new Map();
function motif(c, m) {
  const k = c + '/' + m; if (textures.has(k)) return textures.get(k);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d');
  x.fillStyle = COLORS[c]; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = x.strokeStyle = [2, 5, 7].includes(c) ? CAFE : '#FFF6EC';
  if (m === 1) for (let i = 0; i < 4; i++) x.fillRect(0, 28 + i * 60, 1024, 20);
  if (m === 2) for (let r = 0; r < 5; r++) for (let i = 0; i < 17; i++) { x.beginPath(); x.arc(i * 64 + (r % 2) * 32, 26 + r * 51, 13, 0, 7); x.fill(); }
  if (m === 3) for (const u of [512, 0, 1024]) { x.save(); x.translate(u, 62); x.beginPath(); x.moveTo(0, 130); x.bezierCurveTo(-120, 50, -78, -30, -36, -22); x.quadraticCurveTo(-8, -18, 0, 12); x.quadraticCurveTo(8, -18, 36, -22); x.bezierCurveTo(78, -30, 120, 50, 0, 130); x.fill(); x.restore(); }
  if (m === 4) { x.lineWidth = 16; x.lineJoin = 'miter'; for (let r = 0; r < 3; r++) { x.beginPath(); for (let i = 0; i <= 32; i++) x.lineTo(i * 32, 45 + r * 78 + (i % 2) * 36); x.stroke(); } }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; textures.set(k, t); return t;
}
const smooth = (pts, n = 18) => {
  const c = new CatmullRomCurve3(pts.map(([a, b]) => new Vector3(a, b, 0)), false, 'catmullrom', .25);
  return c.getSpacedPoints(n).map((v) => new Vector2(Math.max(0, v.x), v.y));
};
const ink = new MeshBasicMaterial({ color: CAFE, side: BackSide }), dark = new MeshBasicMaterial({ color: CAFE });
const cream = std('#FFF9F2'), coffee = std('#4A2013', { roughness: .15 }), crema = std('#C98A4B', { roughness: .5 });
const geos = new Map();
const geo = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
export function makeCup([s, c, m]) {
  s %= PROFILES.length; c %= COLORS.length; m %= 5;
  const P = PROFILES[s], g = new Group(), out = geo('pts' + s, () => smooth(P.p)), rim = out[out.length - 1];
  const body = new Mesh(geo('b' + s, () => new LatheGeometry(out, 40, -Math.PI)), std('#fff', { map: motif(c, m) }));
  const inside = new Mesh(geo('i' + s, () => new LatheGeometry([new Vector2(rim.x, rim.y), new Vector2(rim.x - 1.6, rim.y + 1), new Vector2(rim.x - 3.4, rim.y - .6), ...[...out].reverse().slice(1).map((v) => new Vector2(Math.max(0, v.x - 3.4), v.y + 3))], 40)), cream);
  inside.material.side = DoubleSide;
  const floor = new Mesh(geo('f' + s, () => new CircleGeometry(out[0].x, 32)), std(COLORS[c])); floor.rotation.x = Math.PI / 2; floor.position.y = out[0].y;
  const line = new Mesh(geo('o' + s, () => new LatheGeometry([new Vector2(0, out[0].y - 2), ...out.map((v) => new Vector2(v.x + 2, v.y)), new Vector2(rim.x + 1.4, rim.y + 2.4), new Vector2(rim.x - 4.4, rim.y + 2.2)], 40)), ink);
  g.add(body, inside, floor, line);
  if (P.handle) {
    const [hx, hy, r] = P.handle;
    for (const [tube, mat] of [[4.2, std(COLORS[c])], [6, ink]]) {
      const h = new Mesh(geo('h' + s + tube, () => new TorusGeometry(r, tube, 12, 26, Math.PI * 1.16)), mat);
      h.position.set(hx, hy, 0); h.rotation.z = -Math.PI * .58; g.add(h);
    }
  }
  if (P.saucer) {
    const sg = geo('s', () => new LatheGeometry([[0, -30], [20, -30], [40, -25], [41, -23], [20, -27], [0, -27]].map((a) => new Vector2(...a)), 40));
    const so = geo('so', () => new LatheGeometry([[0, -32], [20, -32], [42, -26.5], [43, -22], [40, -21.4]].map((a) => new Vector2(...a)), 40));
    g.add(new Mesh(sg, std(COLORS[c], { side: DoubleSide })), new Mesh(so, ink));
  }
  if (P.cat) {
    for (const d of [-1, 1]) {
      const e = new Mesh(geo('ear', () => new ConeGeometry(10, 20, 4)), std(COLORS[c])), eo = new Mesh(geo('earo', () => new ConeGeometry(12.5, 25, 4)), ink);
      for (const k of [e, eo]) { k.position.set(d * 17, 39, 21); k.rotation.set(0, Math.PI / 4, -d * .16); g.add(k); }
      const eye = new Mesh(geo('eye', () => new SphereGeometry(3.4, 12, 10)), dark); eye.position.set(d * 10, 4, 27.6); g.add(eye);
    }
    const nose = new Mesh(geo('nose', () => new SphereGeometry(2.6, 10, 8)), std('#F2541B')); nose.position.set(0, -3, 29.5); nose.scale.set(1.3, .9, .7); g.add(nose);
  }
  const drink = new Group(), rAt = (y) => { let r = 8; for (const v of out) if (v.y <= y) r = v.x; return Math.max(4, r - 3); };
  const d1 = new Mesh(geo('disc', () => new CircleGeometry(1, 36)), crema), d2 = new Mesh(geo('disc'), coffee);
  d1.rotation.x = d2.rotation.x = -Math.PI / 2; d2.position.y = .3; d2.scale.setScalar(.84); drink.add(d1, d2); g.add(drink);
  let level = -1;
  g.userData.fill = (f) => { level = level < 0 ? f : level + (f - level) * .05; const y = out[0].y + 6 + (rim.y - out[0].y - 11) * (.35 + .65 * level); drink.visible = level > .01; drink.position.y = y; drink.scale.setScalar(rAt(y)); };
  return g;
}

/* ---------- Objets du décor ---------- */
function bean() {
  const g = new Group(), a = new Mesh(geo('bean', () => new SphereGeometry(1, 20, 14)), std('#5B2A17', { roughness: .45 })); a.scale.set(1.25, .62, .85); g.add(a);
  const pts = []; for (let i = 0; i <= 10; i++) { const x = -1 + i * .2; pts.push(new Vector3(x * 1.15, .6 * Math.sqrt(Math.max(0, 1 - x * x)) + .02, Math.sin(x * 3) * .1)); }
  g.add(new Mesh(geo('crease', () => new TubeGeometry(new CatmullRomCurve3(pts), 20, .07, 6)), std('#2A100A'))); g.scale.setScalar(.62); return g;
}
function book(c) {
  const g = new Group(); g.add(new Mesh(geo('pages', () => new BoxGeometry(1.9, 2.7, .42)), std('#FFF6EC')));
  for (const z of [-.26, .26]) { const k = new Mesh(geo('cover', () => new BoxGeometry(2.1, 2.9, .09)), std(c)); k.position.z = z; g.add(k); }
  const sp = new Mesh(geo('spine', () => new BoxGeometry(.1, 2.9, .6)), std(c)); sp.position.x = -1.05; g.add(sp);
  const st = new Mesh(star(), std('#FFC933', { metalness: .2 })); st.position.z = .33; st.scale.setScalar(.55); g.add(st); return g;
}
function star() {
  return geo('star', () => { const v = [], q = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .42 : 1; q.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i < 10; i++) { const [a, b] = q[i], [c, d] = q[(i + 1) % 10]; v.push(0, 0, .28, a, b, 0, c, d, 0, 0, 0, -.28, c, d, 0, a, b, 0); } const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; });
}
function spritz() {
  const g = new Group(), l = (p) => new LatheGeometry(p.map((a) => new Vector2(...a)), 28);
  g.add(new Mesh(geo('drink', () => l([[0, .1], [.55, .2], [.86, .7], [.92, 1.25], [0, 1.25]])), std('#F2701B', { roughness: .15, emissive: '#7a2600', emissiveIntensity: .35 })));
  g.add(new Mesh(geo('glass', () => l([[.75, -1.5], [.1, -1.4], [.08, -.2], [.6, .1], [.95, .7], [.9, 1.7]])), std('#ffffff', { transparent: true, opacity: .38, side: DoubleSide, roughness: .05, depthWrite: false })));
  const o = new Mesh(geo('slice', () => new CylinderGeometry(.5, .5, .1, 24)), std('#FFB03B')); o.position.set(.75, 1.55, .1); o.rotation.set(Math.PI / 2, 0, .4); g.add(o);
  const st = new Mesh(geo('straw', () => new CylinderGeometry(.05, .05, 2.4, 8)), std('#2746C7')); st.position.set(-.25, 1.5, 0); st.rotation.z = .25; g.add(st); return g;
}
function choco() {
  const g = new Group(); g.add(new Mesh(geo('cb', () => new BoxGeometry(1.7, 1.7, .4)), std('#5A2A18', { roughness: .3 })));
  for (const x of [-.42, .42]) for (const y of [-.42, .42]) { const k = new Mesh(geo('cs', () => new CylinderGeometry(.3, .48, .22, 4)), std('#6E3620', { roughness: .3 })); k.rotation.set(Math.PI / 2, Math.PI / 4, 0); k.position.set(x, y, .3); g.add(k); } return g;
}
function number(n) {
  const g = new Group(), mat = std(n ? '#2746C7' : '#F2541B', { roughness: .16, metalness: .25 });
  let pts;
  if (n) { pts = []; for (let i = 0; i <= 14; i++) { const a = 2.5 - i / 14 * 3.9; pts.push([Math.cos(a) * 1.05, 1.15 + Math.sin(a) * 1.05]); } for (let i = 0; i <= 14; i++) { const a = 1.5 - i / 14 * 4.1; pts.push([Math.cos(a) * 1.2, -1.15 + Math.sin(a) * 1.2]); } }
  else { pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; pts.push([Math.cos(a) * 1.25, Math.sin(a) * 2.25]); } }
  const v = pts.map(([x, y]) => new Vector3(x, y, 0)), c = new CatmullRomCurve3(v, !n, 'centripetal');
  g.add(new Mesh(new TubeGeometry(c, 120, .5, 18, !n), mat));
  if (n) for (const e of [v[0], v[v.length - 1]]) { const k = new Mesh(new SphereGeometry(.5, 18, 14), mat); k.position.copy(e); g.add(k); }
  return g;
}

/* ---------- Montage ---------- */
export function startScene() {
  const mk = (z, id) => { const c = document.createElement('canvas'); c.id = id; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:${z}`; document.body.prepend(c); return c; };
  const back = mk(0, 'fond'), front = mk(3, 'devant');
  let R1, R2;
  try { R1 = new WebGLRenderer({ canvas: back, antialias: true, powerPreference: 'high-performance' }); R2 = new WebGLRenderer({ canvas: front, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { back.remove(); front.remove(); throw e; }
  let ratio = Math.min(devicePixelRatio, 1.5), W = 0, H = 0;
  const S1 = new Scene(), C1 = new PerspectiveCamera(42, 16 / 9, .1, 120), S2 = new Scene(), C2 = new OrthographicCamera(0, 1, 0, -1, -2000, 2000);
  lights(S1); lights(S2, .95); C1.position.set(0, 0, 20);
  const wall = new Color('#F8B8C8'), wall2 = new Color('#F29DB2'), toW = wall.clone(), toW2 = wall2.clone();
  S1.background = wall; S1.fog = new Fog(wall, 14, 46);
  // Grands rayons qui tournent lentement au fond.
  const raysG = new BufferGeometry(), rv = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, b = a + Math.PI / 14; rv.push(0, 0, 0, Math.cos(a) * 70, Math.sin(a) * 70, 0, Math.cos(b) * 70, Math.sin(b) * 70, 0); } raysG.setAttribute('position', new Float32BufferAttribute(rv, 3));
  const rays = new Mesh(raysG, new MeshBasicMaterial({ color: wall2, fog: false, transparent: true, opacity: .42 })); rays.position.set(0, -4, -40); S1.add(rays);
  const things = [], add = (o, s) => { o.scale.multiplyScalar(s); S1.add(o); things.push({ o, x: rnd(-17, 17), y: rnd(-11, 11), z: rnd(-14, 1), vy: rnd(.25, .8), sp: new Vector3(rnd(-.5, .5), rnd(-.6, .6), rnd(-.4, .4)), ph: rnd(0, 6) }); };
  for (let i = 0; i < 15; i++) add(bean(), rnd(.7, 1.3));
  for (const c of ['#8E3B8C', '#2746C7', '#4FA36B', '#D92B4B', '#5CB8D6', '#F2541B', '#2746C7']) add(book(c), rnd(.6, .85));
  for (let i = 0; i < 7; i++) { add(spritz(), rnd(.75, 1)); add(choco(), rnd(.6, .9)); }
  for (let i = 0; i < 9; i++) add(new Mesh(star(), std(['#FFC933', '#F2541B', '#FFF6EC'][i % 3], { metalness: .15 })), rnd(.35, .75));
  for (let i = 0; i < 8; i++) { const c = makeCup([i % 6, (i * 3 + 1) % 8, (i + 1) % 5]); c.userData.fill(.8); add(c, .026); }
  const n3 = number(1), n0 = number(0); S1.add(n3, n0); n3.position.set(-10.9, 18, 0); n0.position.set(10.9, 18, 0); n3.scale.setScalar(.8); n0.scale.setScalar(.8);

  // Confettis en volume, devant le jeu.
  const MAXC = 260, conf = new InstancedMesh(new PlaneGeometry(1, .6), new MeshStandardMaterial({ side: DoubleSide, roughness: .5 }), MAXC), bits = [], dm = new Object3D();
  conf.frustumCulled = false; const cc = ['#2746C7', '#F2541B', '#FFC933', '#4FA36B', '#FFF6EC', '#8E3B8C'].map((c) => new Color(c));
  for (let i = 0; i < MAXC; i++) { bits.push({ life: 0 }); conf.setColorAt(i, cc[i % 6]); dm.scale.setScalar(0); dm.updateMatrix(); conf.setMatrixAt(i, dm.matrix); } S2.add(conf);
  // Vapeur.
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64); const puff = new CanvasTexture(sc);

  const cups = new Map(); let phase = '', gust = 0, rain = 0;
  function resize() { W = innerWidth; H = innerHeight; for (const r of [R1, R2]) { r.setPixelRatio(ratio); r.setSize(W, H, false); } C1.aspect = W / H; C1.updateProjectionMatrix(); C2.right = W; C2.bottom = -H; C2.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  function burst(n, from = 'bas') {
    const u = H / 100;
    for (const b of bits) { if (n <= 0) break; if (b.life > 0) continue; n--; const side = Math.random() < .5 ? -1 : 1;
      if (from === 'pluie') Object.assign(b, { x: rnd(0, W), y: rnd(0, H * .3), vx: rnd(-6, 6) * u, vy: rnd(-22, -10) * u, g: 0, life: rnd(4, 7) });
      else Object.assign(b, { x: side < 0 ? -10 : W + 10, y: -H, vx: -side * rnd(20, 95) * u, vy: rnd(75, 150) * u, g: 120 * u, life: rnd(2.2, 3.6) });
      Object.assign(b, { s: rnd(1, 2.3) * u, r: rnd(0, 6), q: rnd(-9, 9), w: rnd(-7, 7) }); }
  }
  // Relit les tasses présentes à l'écran ; chacune suit sa place dans la page.
  function scan() {
    const seen = new Set();
    for (const el of document.querySelectorAll('[data-c3]')) {
      const k = el.dataset.k, kind = el.dataset.c3; seen.add(k); let u = cups.get(k);
      if (u && u.kind !== kind) { S2.remove(u.o); cups.delete(k); u = null; }
      if (!u) { u = { o: makeCup(kind.split(',').map(Number)), kind, off: el.dataset.in === 'drop' ? 9 : 0, vel: 0, spin: 0, spinTo: 0, tilt: 0, size: 0, ph: rnd(0, 6), mode: '' }; S2.add(u.o); cups.set(k, u);
        if (el.dataset.steam) { u.steam = []; for (let i = 0; i < 7; i++) { const p = new Sprite(new SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); p.renderOrder = 5; S2.add(p); u.steam.push({ p, t: i / 7 }); } } }
      u.el = el; u.f = +el.dataset.f; const mode = el.dataset.m || '';
      if (mode !== u.mode) { if (mode === 'done' || mode === 'win') { u.vel = 9; u.spinTo += Math.PI * 2; } u.mode = mode; }
    }
    for (const [k, u] of cups) if (!seen.has(k)) { S2.remove(u.o); u.steam?.forEach((x) => S2.remove(x.p)); cups.delete(k); }
  }
  function mood(p, vars) {
    if (vars) { toW.set(vars[0]); toW2.set(vars[1]); }
    if (p !== phase) { phase = p; gust = 1; }
    if (p === 'podium') { rain = 9; burst(140); }
  }

  let last = performance.now(), slow = 0, n = 0, small = false;
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = t; return; }
    const real = t - last, dt = Math.min(.05, real / 1000); last = t;
    // Trop lourd pour cet ordinateur ? On allège, sans arrêter le jeu.
    if (++n > 60) { slow = slow * .97 + real * .03; if (slow > 38 && n > 200) { n = 0; if (ratio > .8) { ratio = Math.max(.75, ratio - .35); resize(); } else if (!small) { small = true; things.sort(() => Math.random() - .5).splice(20).forEach((x) => S1.remove(x.o)); } } }
    const s = t / 1000, k = 1 - Math.exp(-dt * 2.2);
    wall.lerp(toW, k); wall2.lerp(toW2, k); S1.fog.color.copy(wall); rays.material.color.copy(wall2);
    gust *= Math.exp(-dt * 1.5);
    // Pendant une question, les objets reculent dans la brume pour que le texte reste lisible.
    const busy = ['open', 'reveal', 'scores', 'lobby', 'scene', 'mots'].includes(phase), depth = busy ? -13 : -1;
    rays.rotation.z += dt * (.035 + gust * .5) * (calm ? 0 : 1);
    C1.position.x = Math.sin(s * .13) * 1.3; C1.position.y = Math.cos(s * .17) * .8; C1.lookAt(0, 0, -4);
    for (const h of things) {
      h.d = (h.d ?? depth) + (depth - (h.d ?? depth)) * k;
      h.y += dt * (h.vy + gust * 9) * (calm ? .2 : 1); const top = 12 + Math.max(0, -h.d) * .6; if (h.y > top) { h.y = -top; h.x = rnd(-1, 1) * (17 - h.d * .5); }
      // Au centre de l'écran, on laisse la place aux grands titres.
      const push = busy ? 0 : Math.max(0, 9 - Math.abs(h.x)) * Math.sign(h.x || 1);
      h.px = (h.px ?? 0) + (push - (h.px ?? 0)) * k;
      h.o.position.set(h.x + h.px + Math.sin(s * .5 + h.ph) * .6, h.y, h.z + h.d);
      const q = dt * (1 + gust * 7) * (calm ? .2 : 1); h.o.rotation.x += h.sp.x * q; h.o.rotation.y += h.sp.y * q; h.o.rotation.z += h.sp.z * q;
    }
    const show = ['round', 'podium'].includes(phase);
    [n3, n0].forEach((o, i) => { const y = show ? Math.sin(s * 1.1 + i) * .5 + (phase === 'podium' ? 1.5 : 0) : 19; o.position.y += (y - o.position.y) * (1 - Math.exp(-dt * 2)); o.rotation.y = Math.sin(s * .8 + i * 1.5) * .45; o.rotation.z = Math.sin(s * .6 + i) * .08; o.visible = o.position.y < 17; });
    R1.render(S1, C1);

    for (const u of cups.values()) {
      const b = u.el.getBoundingClientRect(), svg = b.width / 100; if (!b.width) { u.o.visible = false; continue; } u.o.visible = true;
      u.size += (svg - u.size) * (u.size ? 1 - Math.exp(-dt * 9) : 1);
      u.vel += (-u.off * 95 - u.vel * 7) * dt; u.off += u.vel * dt; // ressort
      u.spin += (u.spinTo - u.spin) * (1 - Math.exp(-dt * 4));
      const big = b.width > 150, tilt = u.mode === 'lose' ? .3 : 0; u.tilt += (tilt - u.tilt) * (1 - Math.exp(-dt * 5));
      const sway = calm ? 0 : Math.sin(s * (big ? .9 : .7) + u.ph) * (big ? .55 : .3), cy = -(b.top + b.height / 2);
      u.o.position.set(b.left + b.width / 2 - 3 * u.size, cy + u.off * u.size * 14 + (big && !calm ? Math.sin(s * 1.6 + u.ph) * u.size * 2.5 : 0), 0);
      u.o.rotation.set(.42, u.spin + sway, -u.tilt + (calm ? 0 : Math.sin(s * 1.3 + u.ph) * .03)); u.o.scale.setScalar(u.size * .94); u.o.userData.fill(u.f);
      u.steam?.forEach((x, i) => { x.t = (x.t + dt * .28) % 1; const z = u.size; x.p.position.set(u.o.position.x + Math.sin(x.t * 6 + i) * 9 * z, u.o.position.y + (38 + x.t * 46) * z, 80); x.p.scale.setScalar((16 + x.t * 26) * z); x.p.material.opacity = Math.sin(x.t * Math.PI) * .8; });
    }
    if (rain > 0) { rain -= dt; if (Math.random() < dt * 34) burst(2, 'pluie'); }
    for (let i = 0; i < MAXC; i++) { const b = bits[i]; if (b.life <= 0) continue; b.life -= dt; b.vy -= b.g * dt; b.vx *= 1 - dt * .6; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.q * dt;
      dm.position.set(b.x, b.y, 300); dm.rotation.set(b.r, b.r * .7, b.r * .4); dm.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 2) : 0); dm.updateMatrix(); conf.setMatrixAt(i, dm.matrix); }
    conf.instanceMatrix.needsUpdate = true;
    R2.render(S2, C2);
  }
  requestAnimationFrame(frame);
  document.body.classList.add('gl');
  return { scan, mood, burst, fps: () => Math.round(1000 / (slow || 16)) };
}

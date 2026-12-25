// Fait tourner la partie dans la page de la TV et relie les GSM en direct (WebRTC).
import { kv, room, hostCode, secret } from './env.mjs';
import { vault, mqtt, BROKERS } from '../relay.mjs';
import server from './server.mjs';
import { Peer } from '../peer.mjs';
export { room, hostCode, secret };
export const getPhoto = (id, small) => kv.get((small ? 'thumb/' : 'photo/') + id);

export function attach(out) {
  const h = {};
  const s = { readyState: 1, on: (k, f) => { h[k] = f; }, send: (d) => out(d), close() { if (s.readyState === 3) return; s.readyState = 3; h.close?.(); s.after?.(); }, terminate() { s.close(); } };
  server.emit('upgrade', { url: '/ws' }, s, null);
  return { recv: (d) => h.message?.(d), close: () => s.close(), onend: (f) => { s.after = f; } };
}
async function extra(d, reply) {
  if (d.op === 'get') { const b = await getPhoto(String(d.id), d.small); if (b) reply({ op: 'photo', id: d.id, b }); }
  if (d.op === 'put') {
    if (String(d.host).trim().toLowerCase() !== hostCode || !(d.full?.byteLength < 5e6) || !(d.small?.byteLength < 1e6)) return reply({ op: 'put', n: d.n });
    const id = crypto.randomUUID(); await kv.set('photo/' + id, d.full); await kv.set('thumb/' + id, d.small); reply({ op: 'put', n: d.n, id });
  }
}
let peer, wait;
const up = new Set();
export function listen(tell) {
  const mark = (k, ok) => { ok ? up.add(k) : up.delete(k); tell(up.size ? 'ok' : 'off'); };
  relays(mark);
  direct((st) => { if (st === 'double') tell('double'); else mark('direct', st === 'ok'); });
}
function direct(status) {
  clearTimeout(wait); peer?.destroy();
  peer = new Peer('margot30-' + room, window.PEER_OPTS);
  const me = peer, again = (ms) => { clearTimeout(wait); wait = setTimeout(() => direct(status), ms); };
  me.on('open', () => status('ok'));
  // Le service de mise en relation peut couper : les GSM déjà reliés restent connectés.
  me.on('disconnected', () => { if (me === peer && !me.destroyed) { status('off'); setTimeout(() => { if (me === peer && !me.destroyed && me.disconnected) me.reconnect(); }, 2000); } });
  me.on('error', (e) => { if (me !== peer) return; if (e.type === 'unavailable-id') { status('double'); again(4000); } else if (me.destroyed) { status('off'); again(4000); } });
  me.on('connection', (c) => {
    let a; const reply = (d) => { if (c.open) c.send(d); };
    c.on('open', () => { a = attach(reply); a.onend(() => c.close()); });
    c.on('data', (d) => { if (typeof d === 'string') a?.recv(d); else if (d && a) extra(d, reply).catch(console.error); });
    c.on('close', () => a?.close()); c.on('error', () => a?.close());
  });
}
/* Le relais : chaque GSM y a son numéro (cid). */
async function relays(mark) {
  const v = await vault(secret);
  for (const url of BROKERS) {
    const guests = new Map(); let inq = Promise.resolve();
    const dial = () => {
      const m = mqtt(url, v.topic + '/h', {
        onopen: () => mark(url, true),
        onclose: () => { mark(url, false); for (const g of guests.values()) g.a.close(); guests.clear(); setTimeout(dial, 3000); },
        onmsg: (b) => { inq = inq.then(async () => {
          const { head, bins } = await v.open(b), { cid } = head; let g = guests.get(cid);
          if (head.k === 'open') {
            if (!g) {
              let q = Promise.resolve();
              const post = (h, bs) => { q = q.then(async () => m.send(`${v.topic}/c/${cid}`, await v.seal(h, bs))).catch(() => {}); };
              g = { post }; guests.set(cid, g);
              g.reply = (d) => { if (typeof d === 'string') post({ k: 's', d }); else { const { b, ...r } = d; post({ k: 'o', d: r }, b ? [b] : []); } };
              g.a = attach(g.reply); g.a.onend(() => { if (guests.get(cid) === g) { guests.delete(cid); post({ k: 'lost' }); } });
            }
            return g.post({ k: 'ok' });
          }
          if (!g) { if (head.k !== 'bye') m.send(`${v.topic}/c/${cid}`, await v.seal({ k: 'lost' })); return; }
          if (head.k === 'bye') { guests.delete(cid); g.a.close(); }
          else if (head.k === 's') g.a.recv(head.d);
          else if (head.k === 'o') extra(bins.length ? { ...head.d, full: bins[0], small: bins[1] } : head.d, g.reply).catch(console.error);
        }).catch(() => {}); },
      });
    };
    dial();
  }
}
addEventListener('pagehide', () => peer?.destroy());
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

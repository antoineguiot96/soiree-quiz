// Mémoire du jeu : tout reste dans le navigateur de l'ordinateur relié à la TV.
const db = await new Promise((ok, ko) => { const r = indexedDB.open('margot30', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const op = (mode, f) => new Promise((ok, ko) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result ?? null); t.onerror = () => ko(t.error); });
export const kv = { get: (k) => op('readonly', (s) => s.get(k)), set: (k, v) => op('readwrite', (s) => s.put(v, k)), delete: (k) => op('readwrite', (s) => s.delete(k)) };
kv.setJSON = kv.set;
const rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x & 31]).join('');
export const room = (await kv.get('room')) ?? rnd(5); await kv.set('room', room);
export const hostCode = (await kv.get('host')) ?? rnd(8).toLowerCase(); await kv.set('host', hostCode);
export const secret = (await kv.get('secret')) ?? rnd(20); await kv.set('secret', secret);
globalThis.process ??= { env: {} }; process.env.HOST_CODE = hostCode; process.env.ROOM = room;
navigator.storage?.persist?.().catch(() => {});

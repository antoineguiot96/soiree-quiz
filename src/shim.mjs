// Petits équivalents, pour le navigateur, de ce que le serveur prend dans Node.
Number.prototype.unref ??= function () { return this; };
export const randomInt = (n) => Math.floor(Math.random() * n);
export const randomUUID = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join(''); };
export const createHash = () => ({ update(s) { this.s = s; return this; }, digest() { return this.s; } });
export const timingSafeEqual = (a, b) => a === b;
export const createServer = () => { const h = {}; return { on: (k, f) => { h[k] = f; }, emit: (k, ...a) => h[k](...a) }; };
export class WebSocketServer { handleUpgrade(r, s, h, cb) { cb(s); } }
export const onShutdown = () => {};

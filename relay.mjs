// Passage de secours quand un GSM ne peut pas joindre l'ordinateur en direct.
// Les messages passent par un relais MQTT public, chiffrés avec la clé contenue dans le QR code.
export const BROKERS = globalThis.RELAYS ?? ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const te = new TextEncoder(), td = new TextDecoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function vault(secret) {
  const h = await crypto.subtle.digest('SHA-256', te.encode('m30:' + secret));
  const key = await crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'm30/' + hex(await crypto.subtle.digest('SHA-256', te.encode('t:' + secret))).slice(0, 24);
  return {
    topic,
    // Un message : en-tête JSON, puis les données brutes éventuelles (photos).
    async seal(head, bins = []) {
      const h = te.encode(JSON.stringify({ ...head, n: bins.map((b) => b.byteLength) }));
      const out = new Uint8Array(4 + h.length + bins.reduce((s, b) => s + b.byteLength, 0));
      new DataView(out.buffer).setUint32(0, h.length); out.set(h, 4);
      let o = 4 + h.length; for (const b of bins) { out.set(new Uint8Array(b), o); o += b.byteLength; }
      const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, out));
      const r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r;
    },
    async open(buf) {
      const p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)));
      const n = new DataView(p.buffer).getUint32(0), head = JSON.parse(td.decode(p.subarray(4, 4 + n)));
      let o = 4 + n; const bins = head.n.map((l) => { const b = p.slice(o, o + l).buffer; o += l; return b; });
      return { head, bins };
    },
  };
}
const field = (s) => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, ...parts) => {
  let n = parts.reduce((s, p) => s + p.length, 0); const total = n, len = [];
  do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n);
  const out = new Uint8Array(1 + len.length + total); out[0] = type; out.set(len, 1);
  let o = 1 + len.length; for (const p of parts) { out.set(p, o); o += p.length; } return out;
};
export function mqtt(url, topic, { onopen, onmsg, onclose }) {
  const ws = new WebSocket(url, 'mqtt'); ws.binaryType = 'arraybuffer';
  let buf = new Uint8Array(0), ping, closed = false;
  const end = () => { if (closed) return; closed = true; clearInterval(ping); try { ws.close(); } catch {} onclose?.(); };
  ws.onopen = () => { ws.send(packet(0x10, field('MQTT'), [4, 2, 0, 60], field('m30' + hex(crypto.getRandomValues(new Uint8Array(9)))))); ping = setInterval(() => ws.readyState === 1 && ws.send(new Uint8Array([0xc0, 0])), 25000); };
  ws.onclose = ws.onerror = end;
  ws.onmessage = (e) => {
    const d = new Uint8Array(e.data), j = new Uint8Array(buf.length + d.length); j.set(buf); j.set(d, buf.length); buf = j;
    for (;;) {
      let i = 1, n = 0, m = 1, more = true;
      while (more) { if (i >= buf.length) return; const b = buf[i++]; n += (b & 127) * m; m *= 128; more = b > 127; }
      if (buf.length < i + n) return;
      const type = buf[0] >> 4, body = buf.slice(i, i + n); buf = buf.slice(i + n);
      if (type === 2) { if (body[1]) return end(); ws.send(packet(0x82, [0, 1], field(topic), [0])); }
      else if (type === 9) onopen?.();
      else if (type === 3) onmsg(body.slice(2 + (body[0] << 8 | body[1])));
    }
  };
  return { send(t, payload) { if (ws.readyState !== 1) return false; ws.send(packet(0x30, field(t), payload)); return true; }, close: () => { onclose = null; end(); } };
}

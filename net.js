// Live link between the coach's phone and the girls' phones.
// Two free public relays at once (if one is down the other carries it).
// Board messages are signed by the coach's phone; the girls' phones ignore anything unsigned.
'use strict';

const BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const PREFIX = 'hkh-coachboard/v1/';

const b64u = {
  enc(buf) { let s = ''; new Uint8Array(buf).forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); }
};
const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };

const Keys = {
  async coach() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('cb.key') || 'null'); } catch (e) {}
    if (saved) {
      const priv = await crypto.subtle.importKey('jwk', saved.priv, ALG, false, ['sign']);
      return { priv, pub: saved.pub };
    }
    const kp = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
    const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
    const pub = b64u.enc(await crypto.subtle.exportKey('raw', kp.publicKey));
    try { localStorage.setItem('cb.key', JSON.stringify({ priv, pub })); } catch (e) {}
    return { priv: kp.privateKey, pub };
  },
  async importPub(str) { return crypto.subtle.importKey('raw', b64u.dec(str), ALG, false, ['verify']); },
  async sign(priv, text) { return b64u.enc(await crypto.subtle.sign(SIG, priv, new TextEncoder().encode(text))); },
  async verify(pub, text, sig) {
    try { return await crypto.subtle.verify(SIG, pub, b64u.dec(sig), new TextEncoder().encode(text)); } catch (e) { return false; }
  }
};

// A connection to both relays. onMsg(subtopic, text). onStatus(connectedCount).
function Link(room, opts) {
  const base = PREFIX + room + '/';
  const clients = [];
  let up = 0;
  const seen = new Map();
  const status = () => { up = clients.filter(c => c.connected).length; opts.onStatus && opts.onStatus(up); };
  if (!window.mqtt) { setTimeout(() => opts.onStatus && opts.onStatus(0), 0); return { pub() {}, up: () => 0, end() {} }; }
  for (const url of BROKERS) {
    const o = { clientId: 'cb_' + Math.random().toString(16).slice(2, 12), clean: true, reconnectPeriod: 3000, connectTimeout: 10000, keepalive: 30 };
    if (opts.will) o.will = { topic: base + opts.will.topic, payload: opts.will.payload, retain: true, qos: 0 };
    let c;
    try { c = mqtt.connect(url, o); } catch (e) { continue; }
    clients.push(c);
    c.on('connect', () => { status(); c.subscribe((opts.subs || []).map(s => base + s), { qos: 0 }); opts.onConnect && opts.onConnect(); });
    c.on('close', status); c.on('offline', status); c.on('error', () => {});
    c.on('message', (topic, payload) => {
      const sub = topic.slice(base.length), text = payload.toString();
      const key = sub + '|' + text.length + '|' + text.slice(-40);
      const now = Date.now();
      if (seen.has(key) && now - seen.get(key) < 4000) return;   // same message from the second relay
      seen.set(key, now);
      if (seen.size > 400) for (const [k, t] of seen) if (now - t > 8000) seen.delete(k);
      opts.onMsg(sub, text);
    });
  }
  return {
    pub(sub, text, retain) { for (const c of clients) if (c.connected) c.publish(base + sub, text, { qos: 0, retain: !!retain }); },
    up: () => up,
    end() { for (const c of clients) try { c.end(true); } catch (e) {} }
  };
}

function newRoom() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; const r = crypto.getRandomValues(new Uint8Array(10));
  r.forEach(b => s += a[b % a.length]);
  return s;
}

window.Net = { Keys, Link, newRoom };

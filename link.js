// Storage on this device, and the sealed line to the engine.
let base;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open("vanilla", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("meets", { keyPath: "id" }); r.result.createObjectStore("takes", { keyPath: "id" }); r.result.createObjectStore("chunks", { keyPath: ["id", "track", "seq"] }); };
  r.onsuccess = () => { const b = r.result; b.onversionchange = () => { b.close(); base = null; }; b.onclose = () => { base = null; }; ok(b); }; r.onerror = () => no(r.error);
});
const within = (ms, p) => !ms ? p : Promise.race([p, new Promise((_, no) => setTimeout(() => no(new DOMException("This device's storage isn't answering", "TimeoutError")), ms))]);
// A phone that has slept can come back to a database that never answers again, so with `ms` it waits that long, opens it anew, and tries once more.
let sick = 0;  // when it last failed to answer twice over. For a minute after that nobody waits for it, so that sound can go straight to the laptop
async function tx(stores, mode, fn, ms) {
  if (ms && Date.now() - sick < 60000) throw new DOMException("This device's storage isn't answering", "TimeoutError");
  for (let go = 0; ; go++) try {
    return await within(ms, (async () => {
      const b = await (base ||= open());
      return new Promise((ok, no) => { const t = b.transaction(stores, mode), r = fn(...[stores].flat().map(s => t.objectStore(s))); t.oncomplete = () => ok(r?.result); t.onabort = t.onerror = () => no(t.error); });
    })());
  } catch (e) { base = null; if (go && e?.name === "TimeoutError") sick = Date.now(); if (go || e?.name === "QuotaExceededError") throw e; }
}
export const db = {
  get: (s, k, ms) => tx(s, "readonly", o => o.get(k), ms), all: (s, q, n, ms) => tx(s, "readonly", o => o.getAll(q, n), ms), keys: (s, q, ms) => tx(s, "readonly", o => o.getAllKeys(q), ms), count: (s, q, ms) => tx(s, "readonly", o => o.count(q), ms),
  put: (s, v, k, ms) => tx(s, "readwrite", o => o.put(v, k), ms), del: (s, k, ms) => tx(s, "readwrite", o => o.delete(k), ms), clear: s => tx(s, "readwrite", o => o.clear()),
  patch: (s, k, v, ms) => tx(s, "readwrite", o => { const r = o.get(k); r.onsuccess = () => r.result && o.put({ ...r.result, ...v }); return r; }, ms),  // only these fields, whatever else has changed meanwhile
  tx,
};
export const ofTake = id => IDBKeyRange.bound([id], [id, []]);
export const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join("") + Date.now().toString(36);

const te = new TextEncoder(), td = new TextDecoder(), join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of p) { o.set(x, at); at += x.length; } return o; };
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pack = (o, blob) => { const j = te.encode(JSON.stringify(o)), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, j.length); return join(n, j, blob ? new Uint8Array(blob) : new Uint8Array()); };
const unpack = b => { const n = new DataView(b.buffer, b.byteOffset).getUint32(0); return [JSON.parse(td.decode(b.subarray(4, 4 + n))), b.slice(4 + n)]; };
const aes = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);

export class Unlinked extends Error {}
export class Offline extends Error {}
let me, where, skew = 0, span;  // skew: how far this device's clock is from the laptop's, in ms. It lies in `span`, going by when questions left and their answers came

export async function linked() {
  if (!me && (me = await db.get("kv", "me", 8000))) skew = await db.get("kv", "skew", 8000).catch(() => 0) || 0;
  return !!me;
}
export const onLaptop = at => at + skew / 1000, time = () => onLaptop(Date.now() / 1000);  // a moment by this device's clock, by the laptop's; and the laptop's time. In seconds
/** The laptop's clock said `now` somewhere between `asked` and this moment. One quick answer pins it down, and slow ones don't loosen it again. */
export function learn(now, asked) {
  const lo = now * 1000 - Date.now(), hi = Math.max(lo, now * 1000 - asked), was = skew;
  span = span && lo <= span[1] && hi >= span[0] ? [Math.max(lo, span[0]), Math.min(hi, span[1])] : [lo, hi];  // nothing that fits both: one of the clocks has been set since
  skew = (span[0] + span[1]) / 2; if (Math.abs(skew - was) > 500) db.put("kv", skew, "skew").catch(() => {});
}

// On the home computer the engine is next door. Anywhere else, where.json beside the app says how to find it.
async function address(fresh) {
  if (where && !fresh) return where;
  const at = await fetch("where.json", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).catch(() => null);
  if (at?.pointer) {
    const a = await fetch(at.pointer + "?" + Date.now(), { cache: "no-store" }).then(r => r.ok ? r.text() : "").catch(() => "");
    if (/^https:\/\/[a-z0-9.-]+$/.test(a.trim())) { where = a.trim() + "/s"; db.put("kv", where, "where").catch(() => {}); }
  } else if (at) where = (at.url || "") + "/s";
  return where ||= await db.get("kv", "where") || "/s";
}

async function seal(who, op, args, blob) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: join(te.encode("q"), who.kid) }, who.key, pack({ op, ts: time(), ...args }, blob));
  return [iv, new Blob([who.kid, iv, body], { type: "text/plain" })];
}
/** `who.fresh`: with a code, a passkey or a call link instead of a key of this device's own. If the service that passes messages on (cloud/) knows no such number, then it isn't right. */
async function send(who, op, args, blob, wait) {
  for (let go = 0, first = Date.now(); ; go++) {
    const asked = Date.now(), [iv, body] = await seal(who, op, args.clock ? { ...args, clock: args.clock + (asked - first) / 1000 } : args, blob);  // the first try may have hung for a while
    let r, got;  // no answer, a refusal or junk may only mean that somebody else has the old address now, so the second try looks it up again
    try {
      r = await fetch(await address(go), { method: "POST", body, signal: AbortSignal.timeout(wait) });
      const b = new Uint8Array(await r.arrayBuffer());
      if (r.ok || r.status === 425) got = unpack(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12), additionalData: join(te.encode("a"), iv) }, who.key, b.subarray(12))));
    } catch (e) { if (go) throw new Offline("no answer"); continue; }
    if (r.status === 425 && go < 2) { learn(got[0].now, asked); continue; }
    if (!r.ok) { if (go) throw r.status === 401 || who.fresh && r.status === 404 ? new Unlinked() : new Offline("http " + r.status); continue; }
    const [o, data] = got; if (o.error) throw new Error(o.error);
    return data.length ? { ...o, data } : o;
  }
}
export async function call(op, args = {}, blob = null, wait = 45000) {
  if (!await linked()) throw new Unlinked(); const who = me;
  try { return await send(who, op, args, blob, wait); } catch (e) {  // another window of this browser may have linked it anew
    const kept = e instanceof Unlinked && await db.get("kv", "me", 8000).catch(() => null); if (!kept || String(kept.kid) === String(who.kid)) throw e; me = kept; return send(me, op, args, blob, wait);
  }
}
/** Settles when this page is looked at again. A phone puts a page to sleep with its question still open, and that one may never be answered. */
let woke, again = new Promise(r => { woke = r; }); document.addEventListener("visibilitychange", () => { if (!document.hidden) { woke({}); again = new Promise(r => { woke = r; }); } }); export const back = () => again;
/** A line that stays open: where it leads, and what has to be said on it first. */
export async function pipe(args, who = me) { const at = new URL(await address(), location.href), [, b] = await seal(who, "ring", args); return { url: at.href.replace(/^http/, "ws").replace(/s$/, "w"), first: await b.arrayBuffer() }; }
/** For somebody with a call link: the key in it, and the one thing it can ask. */
export async function guest(raw, at) {
  const who = { kid: raw.slice(0, 8), key: await aes(raw.slice(8)), fresh: true }, there = /^[a-z0-9-]+$/.test(at || "") && `https://${at}.trycloudflare.com/s`; if (there) where = there;  // the link says where the laptop is, so nothing has to be looked up
  return Object.assign(async (args, wait = 45000) => { try { return await send(who, "ring", args, null, wait); } catch (e) { if (!there || !(e instanceof Offline)) throw e; await new Promise(r => setTimeout(r, 1000)); where = there; return send(who, "ring", args, null, wait); } }, { pipe: args => pipe(args, who) });
}
/** For a question that takes a while: put again, with the same key, when the phone was locked or the line dropped, so that it is answered once. */
export async function patient(op, args, going = () => true) {
  const key = newId(); for (let go = 0; ; go++) try { return await call(op, { ...args, key }, null, 95000); } catch (e) { if (!(e instanceof Offline) || go > 5 || !going(e)) throw e; await new Promise(r => setTimeout(r, 4000)); }
}
// Something to say while the page is being put away, when there is no time left to seal anything. Gives the function that says it, once.
export async function parting(op, args) {
  if (!await linked()) return null;
  const at = await address(), [, body] = await seal(me, op, args); let said = false;
  return () => { if (!said) { said = true; navigator.sendBeacon(at, body); } };
}
const tries = {};
export async function link(code, name) {
  const c = code.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-HJKMNP-TV-Z]/g, "").slice(0, 16);  // `vanilla pair` says more behind it
  if (c.length !== 16) throw new Error("A code has 16 letters and numbers");
  const k = await crypto.subtle.importKey("raw", te.encode(c), "HKDF", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: te.encode("vanilla"), info: te.encode("pair") }, k, 320));
  return admit(bits.slice(0, 8), bits.slice(8), name, c);
}
/** Links this device with what a code or a passkey gave: a key id and a key that open nothing but this. */
export async function admit(kid, key, name, which) {
  const asked = Date.now(), a = await send({ kid, key: await aes(key), fresh: true }, "pair", { name, try: tries[which] ||= newId() }, null, 20000);  // the same `try` again gets the same answer again, if the first one was lost
  me = { kid: b64(a.kid), key: await aes(b64(a.key)) }; if (a.now) learn(a.now, asked);
  await db.put("kv", me, "me");
}

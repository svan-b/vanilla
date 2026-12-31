// The long way round for a call, beside the page, so that nothing the page is busy with holds up the sound. The browser's phone engine calls itself (`around` in peer.js), and here that line is cut open:
// what this microphone says leaves for the other device by way of the home computer, and what comes from there goes on to the loudspeaker. Every piece is locked from one device to the other.
const HEAD = 11, FULL = 60;  // a piece begins with who is speaking and its number. More of them in hand than this, 1.2 s, is no talk any more
let ws, key, mine, me, n = 0, on = false, hush = false, since = Date.now(), led = 0, still = false, chain = Promise.resolve(), from = "", last = -1, queue = [], want = 3, dry = true, low = FULL, turn = 0, size = 0;
const did = { came: 0, gaps: 0, skipped: 0 }, nonce = (side, head) => { const b = new Uint8Array(12); b[0] = side; b.set(head, 1); return b; };

async function go(m) {
  const t = new TextEncoder(), k = await crypto.subtle.importKey("raw", m.key, "HKDF", false, ["deriveKey"]);
  key = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: t.encode("vanilla"), info: t.encode(`voice ${m.tried}`) }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  mine = m.side; hush = m.hush; me = crypto.getRandomValues(new Uint8Array(7)); postMessage({ way: true });
}
const LOST = 20000, over = () => postMessage({ over: true });  // so long one of them may be without a network before the call is over
/** The line itself. A device that changes from Wi-Fi to mobile data loses it, and asks the page for a new one. */
function lead({ url, first }) {
  const s = ws = new WebSocket(url); let done = false; led = Date.now(); s.binaryType = "arraybuffer"; s.onopen = () => s.send(first); s.onclose = () => { if (done || s !== ws) return; done = true; on = false; setTimeout(() => postMessage({ way: true }), 500); };
  s.onmessage = ({ data }) => { if (typeof data !== "string") chain = chain.then(() => take(new Uint8Array(data))); else if (data === "bye") { done = true; over(); } else on = true; };
}
setInterval(() => {
  const t = Date.now(), q = t - since; if (q > LOST) return over(); if (q > 2000 !== still) postMessage({ still: still = !still });
  if (on && q > 4000 && t - led > 4000) { const old = ws; ws = null; on = false; old.close(); postMessage({ way: true }); }  // a phone that has changed its network may hold a dead line for minutes without being told
}, 500);
async function say(data) {
  if (!on || hush || ws?.readyState !== 1 || ws.bufferedAmount > 6000) return;  // on a line that can't keep up, what is said now matters more than what was said before
  const head = new Uint8Array(HEAD); head.set(me); new DataView(head.buffer).setUint32(7, n++); const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce(mine, head) }, key, data)), b = new Uint8Array(HEAD + c.length); b.set(head); b.set(c, HEAD); ws.send(b);
}
async function take(b) {
  let d; try { d = await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce(1 - mine, b.subarray(0, HEAD)) }, key, b.subarray(HEAD)); } catch { return; }
  const who = String(b.subarray(0, 7)), k = new DataView(b.buffer).getUint32(7); if (who === from && k <= last) return; from = who; last = k; since = Date.now(); if (!did.came++) postMessage({ heard: true }); size += (d.byteLength - size) / Math.min(did.came, 50); queue.push(d);
  if (queue.length > FULL) did.skipped += queue.splice(0, queue.length - want).length;  // the line stood still for a while, and then all of it came at once
  else if (queue.length > want + 4 && d.byteLength < size * .8) { queue.pop(); did.skipped++; }  // too far behind: caught up where nobody is saying much
}
/** What is heard in the next 20 ms. Nothing, when nothing is there: the browser covers a short hole by itself, and from then on a little more is kept in hand. */
function next() {
  if (dry && queue.length < want) return null; dry = false; low = Math.min(low, queue.length); if (!queue.length) { did.gaps++; dry = true; want = Math.min(want + 1, 20); low = FULL; turn = 0; return null; }
  if (++turn === 250) { if (low > 2) { queue.shift(); did.skipped++; want = Math.max(want - 1, 3); } low = FULL; turn = 0; }  // for five seconds there was always more than was needed
  return queue.shift();
}
const STEPS = { out: { async transform(f, c) { await say(f.data); c.enqueue(f); } }, in: { transform(f, c) { const d = next(); if (d) { f.data = d; c.enqueue(f); } } } };  // his own voice goes on to the other end of the short line only as its beat, 50 a second
const run = (side, r, w) => { r.pipeThrough(new TransformStream(STEPS[side])).pipeTo(w).catch(() => {}); };
self.onrtctransform = e => run(e.transformer.options.side, e.transformer.readable, e.transformer.writable);
onmessage = ({ data: m }) => { if (m.key) go(m).catch(over); else if (m.url) lead(m); else if (m.readable) run(m.side, m.readable, m.writable); else if (m.speak) hush = false; else if (m.how) postMessage({ how: { ...did, held: queue.length * 20 } }); else { if (ws?.readyState === 1) ws.send("bye"); ws?.close(); close(); } };

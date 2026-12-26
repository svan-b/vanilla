// Recording. Sound is cut into four second pieces, saved on this device first and only then sent, so nothing is lost when the line drops.
// What one device hears is its part of a meeting. `meet` is the meeting, which another device may have begun.
import { db, call, ofTake, newId, parting, time, onLaptop, Offline, Unlinked } from "./link.js";
import { book, change, tell, hear, flush, reach } from "./book.js";
const RATE = 16000, SIZE = RATE * 4, AWAY = 10 * 60e3;  // AWAY: gone for longer than this, and it doesn't start listening again by itself
export const host = window.chrome?.webview;  // the Windows app, which hears the computer's own sound
export const phone = /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const hears = !phone && !!navigator.mediaDevices?.getDisplayMedia && /Chrom(e|ium)\//.test(navigator.userAgent);  // only these browsers pass on a call's own sound
export let now = null;  // the recording under way on this device

const OPUS = { codec: "opus", sampleRate: RATE, numberOfChannels: 1, bitrate: 24000 };
async function coder() {
  try {
    if (!(await AudioEncoder.isConfigSupported(OPUS)).supported) return null;
    let out = [], bad = false; const e = new AudioEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); out.push(b); }, error: () => bad = true });
    e.configure(OPUS);
    const run = async x => {
      out = [];
      for (let i = 0; i < x.length; i += 1600) { const d = x.subarray(i, i + 1600); const a = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: d.length, numberOfChannels: 1, timestamp: i / 16 * 1000, data: d }); e.encode(a); a.close(); }
      await e.flush();
      if (bad || !out.length) throw 0;
      const n = out.reduce((s, p) => s + p.length + 2, 0), b = new Uint8Array(n); let at = 0;
      for (const p of out) { b[at] = p.length >> 8; b[at + 1] = p.length & 255; b.set(p, at + 2); at += p.length + 2; }
      return b.buffer;
    };
    await run(new Float32Array(RATE / 5));
    return run;
  } catch { return null; }
}
const ulaw = x => Uint8Array.from(x, v => { let s = Math.max(-32635, Math.min(32635, v * 32767 | 0)), g = s < 0 ? 128 : 0; s = Math.abs(s) + 132; const e = Math.max(0, 31 - Math.clz32(s) - 7); return ~(g | e << 4 | s >> e + 3 & 15); }).buffer;

const spare = [];  // pieces this device couldn't save. They wait in memory and go first
export const loose = () => spare.length > 0;  // some sound is nowhere but in this page, so the page has to stay
const own = new Map(), over = new Set();  // this page's recordings until the laptop has all of them, whether or not they could be saved here; and the ones it has
class Track {
  constructor(take, name) { Object.assign(this, { take, name, buf: new Float32Array(SIZE), n: 0, t: 0, end: 0, behind: 0, level: 0, heard: 0, work: coder().then(c => { this.code = c; }) }); }
  // `at` is when this sound was heard, in ms since the recording started. Where it belongs follows from how much came before it. The clock only
  // counts when it has said for a whole second of sound that some is missing: a page that was busy gets its sound late, but gets all of it.
  feed(x, at) {
    const t = this.take, clock = Date.now(), late = at - this.end;
    if (clock - t.last > AWAY && t.last) return pause(t);
    if (!this.begun) { this.begun = true; this.t = this.end = Math.max(0, at); }
    else if (late <= 400) this.behind = 0;
    else { if (!this.behind) this.cut(); if (++this.behind >= 10) { this.t += late; this.end += late; this.behind = 0; } }
    t.last = clock; let sum = 0, some = false; for (const v of x) { sum += v * v; some ||= v !== 0; }
    if (some) t.heard = this.heard = clock;
    const rms = Math.sqrt(sum / x.length); if (this.name === "sys" && rms > .003) t.loud = clock;
    if (t.mute && this.name === "mic") { x = new Float32Array(x.length); this.level = 0; } else { this.level = Math.max(rms, this.level * .8); if (rms > .001) t.sound = clock; }
    for (let i = 0; i < x.length;) {
      const k = Math.min(x.length - i, SIZE - this.n);
      this.buf.set(x.subarray(i, i + k), this.n); this.n += k; i += k; this.end += k / RATE * 1000;
      if (this.n === SIZE) this.cut();
    }
    if (clock - t.spoke > 5000) pulse(t);
  }
  cut() {
    const x = this.buf.slice(0, this.n), at = this.t, t = this.take; this.n = 0; this.t = this.end;
    if (x.length < 160 || !x.some(v => v)) return;  // silence isn't worth sending; the gap says it all
    const seq = t.counts[this.name] || 0; t.counts[this.name] = seq + 1;
    this.work = this.work.then(async () => {
      let data, codec = "opus"; try { data = await this.code(x); } catch { data = ulaw(x); codec = "ulaw"; }
      const c = { id: t.id, track: this.name, seq, codec, t: Math.round(at), data };
      try { await db.put("chunks", c, undefined, 5000); if (t.full && !spare.length) { t.full = false; tell("state"); } }
      catch { spare.push(c); if (!t.full) { t.full = true; tell("trouble", "This device can't save sound just now, so it goes straight to your home laptop. Keep Vanilla open"); tell("state"); } }
      await keep(t); pump();
    });
  }
}
const keep = t => db.put("takes", { id: t.id, meet: t.meet, started: t.started, tz: t.tz, hint: t.hint, title: t.title, file: t.file, counts: t.counts, muted: t.muted, begun: t.begun, ended: t.ended, last: t.last }, undefined, 5000).catch(() => {});

// ---- how it is doing, for this screen and for every other device
export const place = t => Math.max(...Object.values(t.tracks).map(k => k.end)) / 1000;  // how far into this part it is, in seconds
export const alive = t => !t.paused && Date.now() - t.heard < 4000;  // sound that isn't plain nothing
/** A microphone that gives plain nothing beside a call that is heard. Some are switched off by hand between answers, so one that has worked gets three minutes. */
export const hollow = t => "sys" in t.tracks && alive(t) && !t.mute && Date.now() - (t.tracks.mic.heard || t.started * 1000) > (t.tracks.mic.heard ? 180000 : 20000);
/** The call's side gives nothing at all: it plays on another speaker than the one that is listened to, or nobody has spoken yet. `callAt` is since when there is a call. */
export const half = t => !!t.callAt && "sys" in t.tracks && alive(t) && Date.now() - Math.max(t.callAt, t.tracks.sys.heard) > (t.tracks.sys.heard > t.callAt ? 180000 : 45000);
const spans = t => t.muted.map(([a, b]) => [a, b ?? place(t) + 5]);
const word = async t => ({ said: t.ended ? "gone" : !alive(t) ? "dead" : t.mute ? "muted" : "on", left: await left(t.id), muted: t.ended ? t.muted : spans(t) });
const left = async id => spare.filter(c => c.id === id).length + await db.count("chunks", ofTake(id), 5000).catch(() => 0);
export async function pulse(t) {
  t.spoke = Date.now(); if (!t.begun) return pump(); if (t.telling) return; t.telling = true;
  try { heed(t, await call("pulse", { id: t.id, ...await word(t) }, null, 10000)); reach(true); } catch (e) { if (e instanceof Offline) reach(false); } finally { t.telling = false; }
}
// The answer to every piece and every pulse says whether somebody pressed Stop, or deleted the meeting, on another device.
function heed(t, r) { if (now !== t) return; if (r.begin) { t.begun = false; pump(); } else if (r.gone || r.stop != null) stop(false).then(() => tell("halted", { id: t.meet, gone: !!r.gone, why: r.why })); }
export function mute(on) {
  const t = now; if (!t || !!t.mute === on) return; t.mute = on; t.line?.mute(on);
  if (on) t.muted.push([place(t), null]); else t.muted.at(-1)[1] = place(t);
  keep(t); pulse(t); tell("state");
}

let starting;  // pressing Record again while the browser is still asking about the microphone must not start a second one
export const start = async opt => now || await (starting ||= listen(opt).finally(() => { starting = null; }));
async function listen({ call: withCall = false, hint = "", meet, line } = {}) {  // `line`: a phone call made here, with the sound of both sides
  const id = newId(), t = { id, meet: meet || id, started: Date.now() / 1000, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hint, title: "", counts: {}, muted: [], begun: false, ended: false, tracks: {}, stops: [], last: 0, heard: 0, spoke: 0, sound: Date.now() };
  if (host && !line) {
    t.tracks = { mic: new Track(t, "mic"), sys: new Track(t, "sys") };
    t.open = () => { t.opened = Date.now(); t.base = t.opened - t.started * 1000; t.run = newId(); host.postMessage({ type: "start", run: t.run }); }; t.shut = () => host.postMessage({ type: "stop" }); t.stops.push(t.shut);
  } else {
    const ctx = line?.ctx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE }); ctx.resume().catch(() => {});
    try { navigator.audioSession.type = "play-and-record"; t.stops.push(() => { navigator.audioSession.type = "auto"; }); } catch {}
    t.stops.push(() => ctx.close());
    const wire = async (name, stream) => {
      const track = t.tracks[name] ||= new Track(t, name); track.off?.();  // the one it replaces must not go on sending silence
      const src = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, "mic");
      node.port.onmessage = ({ data: [at, x] }) => { if (now === t && !t.paused) track.feed(x, at - t.started * 1000 - x.length / 16); };
      track.off = () => { node.port.onmessage = null; src.disconnect(); }; src.connect(node); const off = () => shut(stream); t.stops.push(off); if (name === "mic") t.shut = off;
      stream.getAudioTracks()[0].addEventListener("ended", () => {  // pulled out, or the tab was closed. Not when it is stopped from here
        if (now !== t || t.line) return; if (name === "sys") { t.lone = true; tell("trouble", "The call's tab is no longer shared, so its sound has stopped"); tell("state"); } else if (!t.paused) { tell("trouble", "The microphone dropped out"); t.wake(true); }
      });
    }, shut = s => s?.getTracks().forEach(x => x.stop());
    const tab = async () => {  // a browser only shares a tab's sound along with its picture, which nobody needs
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: "include" });
      s.getVideoTracks().forEach(x => { x.stop(); s.removeTrack(x); }); if (!s.getAudioTracks().length) throw new Error("No sound was shared. Pick the call's tab and turn on its sound"); return s;
    };
    const mic = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: withCall, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
    let other; if (line) try {
      t.line = line; await ctx.audioWorklet.addModule("ear.js"); await wire("mic", line.mine); await wire("sys", line.theirs); t.shut = () => {};
    } catch (e) { ctx.close(); throw e; } else try {
      other = withCall && await tab(); const s = await mic().catch(e => { throw e.name === "NotAllowedError" ? new Error("Vanilla needs the microphone. Allow it in the browser's settings for this site") : e; });
      try { await ctx.audioWorklet.addModule("ear.js"); await wire("mic", s); if (other) await wire("sys", other); } catch (e) { shut(s); throw e; }
    } catch (e) { shut(other || null); ctx.close(); throw e; }
    t.share = async () => { await wire("sys", await tab()); t.lone = false; tell("state"); };  // its tab again, or another one
    const lock = () => navigator.wakeLock?.request("screen").then(l => t.off ? l.release() : t.lock = l).catch(() => {});
    t.wake = async lost => {  // back from a locked screen or a phone call, or the microphone was pulled out: pick it up again
      if (now !== t || t.paused) return; if (t.line) return ctx.resume().catch(() => {});  // the call holds the microphone, and gets it back itself
      if (t.last && Date.now() - t.last > AWAY) return pause(t);
      ctx.resume().catch(() => {}); if (t.waking) return; t.waking = true;
      for (await new Promise(r => setTimeout(r, 300)); now === t && !t.paused && (lost || ctx.state !== "running" || Date.now() - t.heard > 3000); await new Promise(r => setTimeout(r, 3000))) try {
        const s = await mic(); if (now !== t || t.paused) { shut(s); break; }  // stopped while the microphone was being opened
        t.shut(); await wire("mic", s); await ctx.resume(); if (lost === true) tell("trouble", "The microphone is back"); break;
      } catch {}
      t.waking = false; if (now === t) lock();
    };
    t.open = () => { ctx.resume().catch(() => {}); t.wake("on his word"); };
    lock(); t.stops.push(() => { t.off = true; t.lock?.release().catch(() => {}); });
  }
  t.started = Date.now() / 1000; now = t; if (withCall && !host || line) t.callAt = Date.now(); own.set(t.id, t); book.recording = true; if (host && !line) t.open(); if (line) t.stops.push(line.end);
  await keep(t); navigator.storage?.persist?.().catch(() => {}); pump();
  navigator.locks?.request("rec", () => new Promise(r => t.stops.push(r)));  // tells a second window that this one is recording
  const farewell = () => parting("pulse", { id: t.id, said: "gone" }).then(f => { t.bye = f; }).catch(() => {}), again = setInterval(farewell, 60000); farewell(); t.farewell = farewell; t.stops.push(() => clearInterval(again));
  tell("state"); return t;
}
// Away for longer than ten minutes. A microphone that comes on by itself after an hour would hear what it was never meant to.
function pause(t) { if (t.paused) return; for (const k of Object.values(t.tracks)) k.cut(); t.paused = t.last; try { t.shut(); } catch {} tell("state"); }
export function carryOn() { const t = now; if (!t) return; t.paused = null; t.last = 0; t.sound = Date.now(); t.open(); tell("state"); }

/** Stop. `all`: for the whole meeting, on every device, and "call" when it is the call that ended; otherwise only this one. */
export async function stop(all = true) {
  const t = now; if (!t) return null; now = null; book.recording = false;
  if (t.mute) t.muted.at(-1)[1] = place(t);
  if (all) change(t.meet, "stop", all);
  for (const f of t.stops) try { f(); } catch {}
  for (const k of Object.values(t.tracks)) k.cut();
  await Promise.all(Object.values(t.tracks).map(k => k.work));
  t.ended = true; await keep(t); tell("state"); pump(); return t;
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (phone && now) { for (const k of Object.values(now.tracks)) k.cut(); now.bye?.(); } }
  else { now?.wake?.(); now?.farewell(); pump(); }
});
addEventListener("pagehide", () => now?.bye?.());
host?.addEventListener("message", ({ data: m }) => {
  if (m.type === "pcm" && now?.tracks[m.track] && !now.paused) {
    // After it was told to stop, it still sends its last blocks. Those belong to the recording before this one, and an app that doesn't say which gives itself away by its clock
    if (m.run ? m.run !== now.run : Date.now() - now.opened < 3000 && m.t > Date.now() - now.opened + 500) return;
    const b = atob(m.data), x = new Float32Array(b.length / 2);
    for (let i = 0; i < x.length; i++) x[i] = ((b.charCodeAt(2 * i) | b.charCodeAt(2 * i + 1) << 8) << 16 >> 16) / 32768;
    now.tracks[m.track].feed(x, m.t + now.base);
  }
});

export async function addFile(f) {
  const id = newId(), t = { id, meet: id, started: (f.lastModified || Date.now()) / 1000, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, hint: "", file: f.name, title: "", counts: { file: 0 }, muted: [], begun: false, ended: false };
  try {
    for (let at = 0; at < f.size; at += 1 << 20) await db.put("chunks", { id, track: "file", seq: t.counts.file++, codec: "file", t: 0, data: await f.slice(at, at + (1 << 20)).arrayBuffer() });
    t.ended = true; await db.put("takes", t);
  } catch (e) { db.del("chunks", ofTake(id)).catch(() => {}); throw e?.name === "QuotaExceededError" ? new Error(`There isn't enough room on this device for ${f.name}`) : e; }
  tell("state"); pump(); return id;
}

// ---- sending: what is being said now first, then whatever waited longest, three pieces at a time, and again whenever the line comes back
let on = false, more = false, timer, pace = 0;
export async function pump() {
  if (on) { more = true; return; }
  on = true; clearTimeout(timer);
  try { do { more = false; while (await step()); } while (more); reach(true); }
  catch (e) {
    if (e instanceof Unlinked) tell("unlinked"); else if (e instanceof Offline) reach(false); else if (e.name !== "TimeoutError" && e.message) tell("trouble", e.message);
    timer = setTimeout(pump, now ? 4000 : 10000);
  } finally { on = false; }
}
// Everything recorded here that hasn't all gone over yet. What this page recorded is in it whatever state the storage is in.
async function rows() {
  const kept = await db.all("takes", undefined, undefined, 5000).catch(e => { if (own.size) return []; throw e; });
  return [...own.values(), ...kept.filter(r => !own.has(r.id) && !over.has(r.id))];
}
async function step() {  // false when there is nothing left to do
  const all = await rows();
  for (const t of all.sort((a, b) => (b === now) - (a === now) || a.started - b.started)) {
    const first = !t.begun && all.find(r => r !== t && r.id === t.meet && !r.begun); if (first) await begin(first);  // the laptop must know the meeting before it hears of another part of it
    if (!t.begun) await begin(t);
    // What sits in memory goes first, since that needs no storage. A storage that can't be read is not an empty one
    const loose = spare.filter(c => c.id === t.id).slice(0, 3); let blind = false; const cs = loose.length ? loose : await db.all("chunks", ofTake(t.id), 3, 5000).catch(e => { if (!own.has(t.id)) throw e; blind = true; return []; });
    if (cs.length) { await deliver(t, cs); return true; }
    if (t.ended) { await end(t, blind); return true; }
  }
  return false;
}
async function begin(t) {
  const r = await call("begin", { id: t.id, started: onLaptop(t.started), clock: time(), tz: t.tz, hint: t.hint, title: t.title, file: t.file, meet: t.meet });
  t.begun = true; if (t.meet !== r.meet) { t.meet = r.meet; if (t === now) tell("state"); } await db.patch("takes", t.id, { begun: true, meet: r.meet }, 5000).catch(() => {}); flush(true);
}
async function deliver(t, cs) {
  const from = Date.now(), w = t.file ? {} : await word(t); t.spoke = from;
  const rs = await Promise.all(cs.map(c => call("chunk", { id: c.id, track: c.track, seq: c.seq, codec: c.codec, t: c.t, ...w }, c.data, 45000 + c.data.byteLength / 8)));  // longer for a big piece on a slow line
  if (rs.some(r => r.begin)) return anew(t);
  for (const c of cs) {
    const i = spare.indexOf(c); if (i >= 0) spare.splice(i, 1);
    else await db.tx("chunks", "readwrite", o => { if (!t.file) o.put({ ...c, id: "sent:" + c.id, at: from }); return o.delete([c.id, c.track, c.seq]); }, 5000).catch(e => { if (e?.name !== "QuotaExceededError") throw e; return db.del("chunks", [c.id, c.track, c.seq], 5000); });  // no room for a copy: then without one
  }
  if (!t.file) kept.add(t.id);
  const each = (Date.now() - from) / cs.length; pace = pace ? pace * .8 + each * .2 : each; reach(true); tell("sent", t); heed(t, rs.at(-1));
}
async function end(t, blind) {  // `blind`: there may be more of it here than could be read. If the laptop misses any, this waits until it can be
  const say = force => call("end", { id: t.id, counts: t.counts, muted: t.muted, ...(force && { force }) }); let r = await say();
  if (r.begin) return anew(t);
  if (r.missing) { if (blind) throw new DOMException("the storage doesn't answer", "TimeoutError"); if (await back(t.id, r.missing)) return; r = await say(true); }
  if (!r.ok) throw new Offline("no answer that makes sense");
  over.add(t.id); own.delete(t.id); await db.del("takes", t.id, 5000).catch(() => {}); tell("across", t);
}
// What has gone stays on this device until the meeting is written up, in case the laptop turns out not to have it after all.
const kept = new Set();
async function anew(t) { t.begun = false; await db.patch("takes", t.id, { begun: false }, 5000).catch(e => { if (!own.has(t.id)) throw e; }); await back(t.id); }
async function back(id, which) {
  const cs = (await db.all("chunks", ofTake("sent:" + id), undefined, 5000)).filter(c => !which || which[c.track]?.includes(c.seq)); if (!cs.length) return false;
  await db.tx("chunks", "readwrite", o => { for (const { at, ...c } of cs) { o.delete(["sent:" + id, c.track, c.seq]); o.put({ ...c, id }); } }, 30000); return true;
}
const drop = id => { kept.delete(id); return db.del("chunks", ofTake("sent:" + id)).catch(() => {}); };
hear("synced", s => { for (const m of s.meetings) if (/^(ready|empty)$/.test(m.status)) for (const id of m.parts || [m.id]) if (kept.has(id)) drop(id); for (const id of s.gone) if (kept.has(id)) drop(id); });

/** What still has to go, not counting the recording under way: [{t, left, s, loose}], `s` in seconds as far as that can be told. `loose`: some of it couldn't be saved here. */
export async function waiting() {
  const out = []; for (const t of await rows()) if (t.ended && now?.id !== t.id) { const n = await left(t.id); out.push({ t, left: n, s: pace && Math.ceil(n * pace / 1000), loose: spare.some(c => c.id === t.id) }); }
  return out;
}
/** When the app opens: what was cut short is closed and sent. Gives the recording that was under way when the app went, if there was one. */
export async function tidy() {
  if ((await navigator.locks?.query())?.held.some(l => l.name === "rec")) return null;  // another window is recording
  let cut = null; for (const t of await db.all("takes", undefined, undefined, 5000).catch(() => [])) if (!t.ended) {
    const end = { ended: true, muted: t.muted.map(([a, b]) => [a, b ?? Math.max(a, t.last / 1000 - t.started)]) };
    await db.patch("takes", t.id, end, 5000).catch(() => own.set(t.id, { ...t, ...end }));  // no room even for that: then this page remembers it
    const last = t.last || t.started * 1000; if (!cut || last > cut.last) cut = { ...t, last };
  }
  try {
    const have = new Set(await db.keys("takes", undefined, 5000)), stray = new Set();
    for (const [id] of await db.keys("chunks", undefined, 5000)) if (id.startsWith("sent:")) kept.add(id.slice(5)); else if (!have.has(id) && Date.now() - parseInt(id.slice(-8), 36) > 864e5) stray.add(id);  // a file whose adding was cut short
    for (const id of stray) await db.del("chunks", ofTake(id), 5000);
    for (const id of kept) if (Date.now() - ((await db.all("chunks", ofTake("sent:" + id), 1, 5000))[0]?.at || 0) > 14 * 864e5) drop(id);
  } catch {}  // tidying can wait for a better day
  return cut;
}
addEventListener("online", pump);

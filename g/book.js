// The meetings on this device, and the changes he makes to them here. A change shows at once and is kept on the device until the laptop
// has it. Until then it is laid over every copy that comes in, so it holds with no connection, and after the app has been closed.
import { db, call, time, learn, newId, Unlinked, Offline } from "./link.js";
import { lay } from "./mine.js";

const bus = new EventTarget();
export const tell = (k, d) => bus.dispatchEvent(new CustomEvent(k, { detail: d }));
export const hear = (ks, fn) => { for (const k of ks.split(" ")) bus.addEventListener(k, e => fn(e.detail)); };

export const meets = new Map();
// `on` is what is being recorded at this moment, on any device. `only`: meetings the laptop has never heard of
export const book = { rev: 0, turn: -1, lib: null, words: [], on: [], off: -new Date().getTimezoneOffset(), links: false, owner: "", lacks: null, only: [], diary: null, line: true, why: "", at: 0, recording: false };
const KEPT = ["rev", "lib", "words", "off", "links", "owner", "only", "diary"], state = () => Object.fromEntries(KEPT.map(k => [k, book[k]]));
const out = new Map(), key = (m, k) => `out/${m}/${k}`;  // his changes that the laptop hasn't confirmed

export async function load() {
  Object.assign(book, await db.get("kv", "book", 8000));
  for (const e of await db.all("kv", IDBKeyRange.bound("out/", "out/\uffff"), undefined, 8000)) out.set(key(e.m, e.k), e);
  for (const m of await db.all("meets", undefined, undefined, 20000)) meets.set(m.id, dress(m));
}
function dress(m) {
  const es = [...out.values()].filter(e => e.m === m.id && !(m.mine?.[e.k]?.[0] > e.at)); if (!es.length) return m;
  m.mine = { ...m.mine }; for (const e of es) m.mine[e.k] = [e.at, e.v, e.id];
  return lay(m);
}
// Everything he has changed about a meeting, also while it is still being recorded and is only in `on`.
export function his(id) {
  const all = { ...book.on.find(x => x.id === id)?.mine, ...meets.get(id)?.mine };
  for (const e of out.values()) if (e.m === id && !(all[e.k]?.[0] > e.at)) all[e.k] = [e.at, e.v, e.id];
  return all;
}
export const gone = id => !!his(id).gone?.[1];
export const jots = id => Object.entries(his(id)).filter(([k, e]) => k.startsWith("jot/") && e[1]).map(([k, e]) => ({ id: k, ...e[1] })).sort((a, b) => a.t - b.t);
export const unsent = () => out.size, pending = (id, k) => out.has(key(id, k));  // not yet confirmed by the laptop

// `over` is when the value he was looking at was set, by the laptop's clock. Whoever changes what he sees comes after it, whatever his own clock says.
export async function change(id, k, v) {
  const seen = his(id)[k]?.[0] || 0, was = out.get(key(id, k)), e = { m: id, k, v, at: Math.max(time(), seen + .001), over: was ? was.over : seen, id: newId() }, m = meets.get(id);
  out.set(key(id, k), e);
  if (m) { dress(m); tell("meet", id); }
  tell("changed", e);
  await db.put("kv", e, key(id, k), 5000).catch(() => {});  // it is in memory and on its way all the same
  flush();
}
/** Takes a delete back. The laptop may have it in the trash by now, and gone from here too, so the copy he was looking at goes back first. */
export function bringBack(m) { const lost = !meets.has(m.id); if (lost) meets.set(m.id, m); const going = change(m.id, "gone", null); if (lost) { tell("list"); db.put("meets", m, undefined, 5000).catch(() => {}); } return going; }
// What the laptop has confirmed while it was already putting the next copy together. That copy may be from just before, so these are laid over it.
const sure = new Map(); let asks = 0;
function newest(m, on) { const es = [...sure.values()].filter(e => e.m === m.id && !(m.mine?.[e.k]?.[0] >= e.a[0])); if (es.length) { m.mine = { ...m.mine }; for (const e of es) m.mine[e.k] = e.a; if (!on) lay(m); } return m; }
const kept = id => { const k = key(id, "gone"), e = out.get(k); return e ? e.v === null : sure.has(k) && !sure.get(k).a[1]; };  // he has just taken its delete back
/** A copy from the laptop that didn't come with the others. */
export async function take(m) { await db.put("meets", m, undefined, 5000).catch(() => {}); meets.set(m.id, dress(m)); tell("list"); tell("meet", m.id); }
let going, again; const idle = new Set();  // `idle`: changes to a meeting the laptop has yet to hear of. They wait until a recording has reached it
export function flush(all) {
  if (all) idle.clear(); if (going) { again = true; return going; }
  return going = (async () => {
    do {
      again = false; const es = [...out.values()].filter(e => !idle.has(e.id)).sort((a, b) => a.at - b.at).slice(0, 500); if (!es.length) return;
      await settle(es, (await call("edits", { clock: time(), list: es })).now);
    } while (again);
  })().catch(e => { if (!(e instanceof Offline || e instanceof Unlinked)) tell("trouble", e.message); }).finally(() => { going = null; });
}
// How things stand on the laptop now: [when, value, …], just as it is kept there. null: it has never heard of that meeting yet, so the change is kept. false: it makes no sense there.
async function settle(es, now) {
  const due = new Set((await db.all("takes", undefined, undefined, 5000).catch(() => [])).flatMap(t => [t.id, t.meet])), by = {};  // recordings that are still to go over from here, so their meetings will be heard of
  es.forEach((e, i) => { if (now[i] !== null || !due.has(e.m) && time() - e.at > 14 * 86400) (by[e.m] ||= []).push([e, now[i]]); else idle.add(e.id); });
  const answer = (m, xs) => { let hit = false; for (const [e, a] of xs) { const cur = m.mine?.[e.k]; if (a && (!cur || (cur[2] === e.id ? cur[0] !== a[0] : cur[0] < a[0]) || cur[0] === a[0] && (cur[3]?.length || 0) < (a[3]?.length || 0))) { (m.mine ??= {})[e.k] = a; hit = true; } } return hit && lay(m); };
  await db.tx(["kv", "meets"], "readwrite", (kv, ms) => {
    for (const [id, xs] of Object.entries(by)) {
      for (const [e] of xs) { const k = key(e.m, e.k), r = kv.get(k); r.onsuccess = () => { if (r.result?.id === e.id) kv.delete(k); }; }  // unless he has changed it again since
      const r = ms.get(id); r.onsuccess = () => { if (r.result && answer(r.result, xs)) r.result.mine.gone?.[1] ? ms.delete(id) : ms.put(r.result); };
    }
  }, 10000).catch(() => {});  // then they go once more the next time Vanilla opens, which changes nothing
  for (const [id, xs] of Object.entries(by)) {
    for (const [e, a] of xs) { const k = key(e.m, e.k); if (a) sure.set(k, { m: e.m, k: e.k, a, asks }); if (out.get(k)?.id === e.id) out.delete(k); }
    const m = meets.get(id), s = book.on.find(x => x.id === id); if (s) for (const [e, a] of xs) if (a) s.mine = { ...s.mine, [e.k]: a };
    if (m && answer(m, xs)) { dress(m); if (gone(id)) { meets.delete(id); tell("list"); } tell("meet", id); }
  }
}

// ---- keeping this device's copy current
class Again extends Error {}
let syncing = false, wake = () => {}, full = false;
export const nudge = () => wake();  // back from sleep, or the line is back: the request under way may never be answered
export const reach = (up, why = "") => { if (book.line !== up || book.why !== why) { Object.assign(book, { line: up, why }); tell("line", up); if (up) nudge(); } };  // does the laptop answer?
export async function sync() {
  if (syncing) return; syncing = true;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; let wait = 0, seen = null;  // `seen`: the ids met on a pass through the whole library
  for (;;) {
    if (document.hidden && !book.recording) await new Promise(r => document.addEventListener("visibilitychange", r, { once: true }));
    try {
      const n = ++asks, from = Date.now(), asked = call("sync", { rev: book.rev, turn: book.turn, wait, tz, diary: book.diary?.v || "" }); asked.catch(() => {});
      const s = await Promise.race([asked, new Promise((_, no) => { wake = () => no(new Again()); })]); learn(s.now, from);
      for (const [k, e] of sure) if (e.asks < n) sure.delete(k);
      if (s.lib !== book.lib || s.rev < book.rev) {  // another library than the one it knew, or an older copy of it: go through all of it, and throw nothing away
        const fresh = !book.rev; Object.assign(book, { lib: s.lib, rev: 0 }); seen = new Set(); if (!fresh) { wait = 0; continue; }
      }
      for (const m of s.meetings) { newest(m); seen?.add(m.id); }
      for (const x of s.on) newest(x, true);  // else a Stop would be forgotten again for a moment, and with it that the recording can be carried on
      if (seen) {  // an older copy of the library may have been put back: what came after it and is still here goes back to the laptop
        const ours = s.meetings.map(m => meets.get(m.id)).filter((x, i) => (x?.notes?.written || 0) > (s.meetings[i].notes?.written || 0));
        for (const m of s.meetings) for (const [k, e] of Object.entries(meets.get(m.id)?.mine || {})) if (e[0] > (m.mine?.[k]?.[0] || 0) && !out.has(key(m.id, k))) { const x = { m: m.id, k, v: e[1], at: e[0], over: 0, id: e[2] || newId() }; out.set(key(m.id, k), x); db.put("kv", x, key(m.id, k), 5000).catch(() => {}); }
        if (ours.length) { s.meetings = s.meetings.filter(m => !ours.some(x => x.id === m.id)); tell("newer", ours); }
      }
      const moved = s.rev !== book.rev || s.turn !== book.turn;
      Object.assign(book, { rev: s.rev, turn: s.turn, words: s.words, phone: !!s.phone, on: s.on, links: s.links, owner: s.owner, lacks: s.lacks ?? null, at: Date.now() }, s.off != null && { off: s.off }, s.diary && { diary: s.diary });
      book.only = seen && !s.more ? [...meets.keys()].filter(id => !seen.has(id) && !s.gone.includes(id)) : book.only.filter(id => !s.meetings.some(m => m.id === id) && !s.gone.includes(id));
      if (!s.more) seen = null;
      await db.tx(["kv", "meets"], "readwrite", (kv, ms) => { for (const m of s.meetings) ms.put(m); for (const id of s.gone) if (!kept(id)) ms.delete(id); return kv.put(state(), "book"); }, 30000).catch(e => { if (!full) { full = true; tell("trouble", `This device ${e?.name === "QuotaExceededError" ? "is full" : "can't save anything just now"}, so it can't keep every meeting. They are all on your home computer`); } });
      for (const m of s.meetings) meets.set(m.id, dress(m));
      for (const id of s.gone) if (!kept(id)) meets.delete(id);
      reach(true); tell("synced", s); if (moved) tell("list"); for (const m of s.meetings) tell("meet", m.id);
      flush(); wait = s.more ? 0 : 20;
    } catch (e) {
      if (!(e instanceof Again)) {
        reach(false, e instanceof Offline || e instanceof Unlinked ? "" : e.message); if (e instanceof Unlinked) tell("unlinked");
        await new Promise(r => { wake = r; setTimeout(r, e instanceof Unlinked ? 15000 : 6000); });
      }
      wait = 0;
    }
  }
}
let left = 0;
document.addEventListener("visibilitychange", () => { if (document.hidden) left = Date.now(); else if (Date.now() - left > 5000) nudge(); });
addEventListener("online", nudge);

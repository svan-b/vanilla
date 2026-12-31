// His calendar: what comes next, and which meeting a recording is. The laptop keeps it (vanilla/diary.py), and every device holds the next day and a half of it.
import { h } from "./page.js";
import { hm, today, say, sheet, close, button, few, called, same, pressed, face as person } from "./ui.js";
import { book, meets, gone, hear, tell } from "./book.js";
import { db, call, time, onLaptop } from "./link.js";
import { now, host } from "./record.js";
import { shell, mac, toApp } from "./shell.js";
import { face, hour } from "./dial.js";
import { discreet, offer } from "./discreet.js";
import { lastTime, heardNow } from "./rec.js";

const all = () => book.diary?.list || [], DAY = 86400;
/** Which of them a recording is that began then: the one he began it from, the one its window names, or else the one that was on or about to begin. null when two came at once, since then only he knows.
    `debrief`: it tells of one that is over, so there it is the one he chose, or none. */
export function which(began, hint, pick, debrief) {
  if (debrief) return all().find(e => e.id === pick) || null;
  const es = all().filter(e => began > e.t - 900 && began < e.e - 60), sure = es.find(e => same(e.title, hint) || e.link && same(e.link, hint)) || all().find(e => e.id === pick); if (sure || called(hint)) return sure || null;
  const on = es.filter(e => e.t <= began), due = es.filter(e => e.t > began && (!on.length || e.t - began < 300)), [a, b] = (due.length ? due : on).sort((x, y) => Math.abs(x.t - began) - Math.abs(y.t - began));
  return a && !(b && Math.abs(a.t - b.t) < 300) ? a : null;
}
/** The one that has begun while this device records another, or is about to: he may have gone straight on into it. Not while a second device hears this too, since that one would be cut off, and the recording can be divided afterwards. The next call a computer notices for itself. */
export function following() {
  if (!now || now.line || now.paused || now.call && (host || mac)) return; const s = book.on.find(x => x.id === now.meet), t = time(), began = s?.started ?? onLaptop(now.started);
  if (s?.parts.some(p => p.id !== now.id && (p.said === "on" || p.said === "muted"))) return; const own = which(began, now.hint || s?.hint, now.pick || s?.pick, now.debrief)?.id;
  return all().filter(e => e.id !== own && e.t > began + 300 && e.t < t + 60 && e.t > t - 900 && e.e > t + 60).at(-1);
}
/** Whether it is being recorded, or was, for more than a moment, or he has told what came of it. One in which nobody was heard doesn't count. */
function had(e) {
  const is = (x, began = x.started) => x.booked ? x.booked.some(b => b.t === e.t && b.title === e.title) : which(began, x.hint, x.pick, x.debrief)?.id === e.id;
  const about = m => m.debrief && !m.booked?.length && m.started > e.e - 300 && m.started < e.e + 2700;  // he told something right after it, and never said of which one
  return now && !book.on.some(s => s.id === now.meet) && is(now, onLaptop(now.started)) || book.on.some(s => is(s)) || [...meets.values()].some(m => m.status !== "empty" && !gone(m.id) && (about(m) || is(m) && (m.debrief || Math.min(e.e, m.started + (m.length || 0)) - Math.max(e.t, m.started) > 120)));
}
/** The one of his calendar that a meeting was, where that is clear. */
export const eventOf = m => m && (m.booked ? m.booked.length === 1 && all().find(e => e.t === m.booked[0].t && e.title === m.booked[0].title) : which(m.started, m.hint, m.pick, m.debrief)) || null;
/** A recording of it in which nobody was heard. What he tells about it goes in there. */
export const blank = id => [...meets.values()].find(m => m.status === "empty" && !gone(m.id) && eventOf(m)?.id === id)?.id;
/** What the first screen shows: what comes within half a day, or began a moment ago, and isn't being recorded. Two when they begin together. */
export function next() {
  const t = time(), es = all().filter(e => e.t > t - 900 && e.t < t + DAY / 2 && e.e > t + 60 && !had(e)), due = es.filter(e => e.t < t + 600), from = (due.at(-1) || es[0])?.t;
  return es.filter(e => Math.abs(e.t - from) < 300).slice(0, 2);
}
const left = e => Math.ceil((e.t - time()) / 60), soon = e => left(e) > 60 ? "" : left(e) > 0 ? `in ${left(e)} min` : "now";
const first = n => n.split(" ")[0], at = e => `${Math.floor((e.t + book.off * 60) / DAY) === today() ? "" : "Tomorrow, "}${hm(e.t)}`;

/** One line of the first screen: a watch that shows when, what it is and with whom. */
export const coming = () => next().map(e => {
  const open = () => show(e), in_ = soon(e), names = e.who.length > 2 ? `${e.who.slice(0, 2).map(first).join(", ")} +${e.who.length - 2}` : e.who.map(first).join(" and ");
  return h("a", { role: "button", tabIndex: 0, className: "next", "data-id": e.id, onclick: open, onkeydown: pressed(open) }, face(40, hour(e.t, book.off)), h("b", {}, e.title), h("small", {}, at(e), names && ` · ${names}`), in_ && h("i", { className: `due${left(e) <= 15 ? " hot" : ""}` }, in_));
});
// ---- and what is over without having been recorded: he can still say what came of it
const no = new Set(); db.get("kv", "untold").then(ids => ids?.forEach(id => no.add(id)), () => {});  // he said that there is nothing to tell
/** What he may have something to tell about, the last one first. */
export const untold = () => { const t = time(); return all().filter(e => e.t < t - 300 && e.e > t - 3 * 3600 && !had(e)).sort((a, b) => b.e - a.e).slice(0, 3); };
/** A quiet line of the first screen for the last one, from shortly before it ends until three quarters of an hour later. Not when something else is about to begin. */
export function ended() {
  const t = time(); if (now && !now.paused || heardNow() || next().some(e => e.t < t + 300)) return [];
  const e = untold()[0]; if (!e || no.has(e.id) || !e.who.length || t < Math.max(e.t + 900, e.e - 300) || t > e.e + 2700) return []; const open = () => recall(e);
  return [h("a", { role: "button", tabIndex: 0, className: "next ended", "data-id": e.id, onclick: open, onkeydown: pressed(open) }, face(40, hour(e.t, book.off)), h("b", {}, e.title), h("small", {}, `${hm(e.t)} · not recorded`), h("i", { className: "due hot" }, "Debrief"))];
}
const who = e => h("div", { className: "event" }, h("h2", {}, e.title), h("p", {}, `${at(e)} to ${hm(e.e)}`), e.who.length > 0 && h("p", { className: "asked" }, h("span", { className: "crowd", "aria-hidden": "true" }, e.who.slice(0, 3).map(n => person(n))), few(e.who, 5)));
function recall(e) {
  const drop = () => { no.add(e.id); db.put("kv", [...no].slice(-30), "untold").catch(() => {}); close(); tell("next"); }, rest = e.e > time() + 60;
  sheet(who(e), h("p", {}, "It wasn't recorded. Say in half a minute what came of it"), h("div", { className: "stack" }, button("Debrief", () => { close(); tell("debrief", { pick: e.id }); }, { className: "main" }), rest && button("Record the rest", () => { close(); tell("press", { pick: e.id }); }), button("No need", drop)), button("Close", close));
}
const IN = [[/teams\./, "Teams"], [/zoom\./, "Zoom"], [/meet\.google\./, "Google Meet"], [/webex\./, "Webex"], [/whereby\./, "Whereby"], [/slack\./, "Slack"]];
/** What is open from the last time stands here too, a minute before he needs it. */
function show(e) {
  const opens = !!e.link && (!host || window.vanilla >= 5), name = opens && IN.find(([k]) => k.test(new URL(e.link).hostname))?.[1], both = opens && (host || mac), start = () => { close(); tell(now ? "another" : "press", { pick: e.id }); }, rec = now ? "Stop, and record this one" : "Record", dials = !!e.dial && book.phone && !now && !host && !mac;  // on a computer the meeting's own app is the better way in
  const link = (text, more) => h("a", { className: "main", href: e.link, target: "_blank", rel: "noreferrer", ...more }, text);
  const top = who(e); top.append(h("div", { className: "before" }, lastTime("", e.title))); sheet(top,
    h("div", { className: "stack" }, both ? [link(`Join ${name} and record`, { onclick: () => setTimeout(start) }), button(now ? rec : "Only record", start)] : [dials && button("Join by phone and record", () => { close(); tell("join", e); }, { className: "main" }), button(rec, start, { className: dials ? "" : "main" }), opens && link(`Open ${name}`, { className: "", onclick: () => setTimeout(close) })], button("Close", close)));
}

// ---- when one begins. Where Vanilla has a window of its own it says so, once. A call it hears for itself, so there it waits whether one comes
const said = new Set(), rings = !!shell?.diary && !mac; let was = "", told, rung;
/** Whether this device says when a meeting starts. A computer does until he turns that off. A phone does once he has turned it on: the app sets it with iOS, so it comes with Vanilla closed as well, and a tap records. `turn` gives false when iOS doesn't let it. */
export const tells = { can: !!(host || mac) || rings, get on() { return told ?? !rings; }, async turn(on) { if (rings && await ring(on) === false && on) return false; told = on; await db.put("kv", on, "tells").catch(() => {}); return true; } };
const ring = on => { rung = on; return toApp("remind", { on }); }, set = () => { const on = tells.on && !discreet; if (rings && told != null && on !== rung) ring(on).catch(() => {}); };
db.get("kv", "tells").then(x => { told = x; set(); }, () => {}); hear("state", set);
/** Which one the app rang for, when he has tapped that. */
export const rang = m => { const es = all().filter(e => Math.abs(e.t - m.at) < 2); return (es.find(e => e.title === m.title) || es[0])?.id; };
function tick() {
  const t = time(), like = [...next().map(e => [e.id, soon(e)]), ...ended().map(a => a.dataset.id + a.textContent), following()?.id].join(); if (like !== was) { was = like; tell("next"); }
  if (rings || !tells.can || !tells.on || discreet) return;
  for (const e of all()) {
    const due = e.t + (e.link ? 120 : 0); if (said.has(e.id) || t < due || t > due + 120) continue; said.add(e.id); if (had(e)) continue;
    if (!now && !heardNow()) offer(e.link ? `${e.title} has begun` : `${e.title} starts now`, "Record", () => tell("press", { pick: e.id })); else if (following()?.id === e.id) offer(`${e.title} starts now`, "New notes", () => tell("another", { pick: e.id }));
  }
}
setInterval(tick, 5000);

// ---- this device's own calendar. The Apple app reads it (apple/Both/Diary.swift), and it goes to the laptop, which keeps it for every device
export const reads = !!shell?.diary; let sent = "", since = 0;
/** Hands over what this device's calendar holds, when he has said yes to that and it has changed. `on`: he says yes now. Gives why it can't, or null. */
export async function bringDiary(on) {
  if (!reads || !on && !await db.get("kv", "diary").catch(() => 0)) return null;
  const r = await toApp("diary", { ask: !!on }); if (!r?.events) return r?.why || "no"; since = Date.now(); const like = JSON.stringify(r.events); let a = like === sent && !on && await call("diary");
  if (!a || !a.off && !a.from.some(x => x.you)) a = await call("diary", { events: r.events, ...(on && { on: true }) }, null, 40000); if (a.off) { await db.del("kv", "diary"); return null; }  // he took it off on another device
  if (on) await db.put("kv", 1, "diary"); sent = like; return null;
}
const again = () => bringDiary().catch(() => {});
if (reads) { hear("diary", again); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - since > 60e3) again(); }); setInterval(() => { if (!document.hidden && Date.now() - since > 900e3) again(); }, 60e3); }

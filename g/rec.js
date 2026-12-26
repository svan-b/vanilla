// The page of a meeting that is being recorded. It is the same on the device that records and on every other one.
import { h, clock, kept, by, nobody, sentences, forHim } from "./page.js";
import { svg, I, hm, date, say, button, sheet, close, dots, back, go, yours, upper, listed, about, calm, pressed, AWAY } from "./ui.js";
import { meets, book, change, his, jots, gone, pending, hear, tell } from "./book.js";
import { call, time, onLaptop, newId, Offline } from "./link.js";
import { now, stop, carryOn, mute, alive, hollow, half, pulse, waiting, host, phone, hears } from "./record.js";
import { STATE, jotting } from "./meet.js";
import { discreet, askDiscreet, whatToSay, dim, dimmer, lighten, aloud } from "./discreet.js";

let page = null, shown = null, record = () => {}, parts = {}, tick = 0, left = [];
export const setup = f => { record = f; };
export const thisOne = /iPad/.test(navigator.userAgent) || phone && navigator.platform === "MacIntel" ? "iPad" : /iPhone/.test(navigator.userAgent) ? "iPhone" : phone ? "phone" : "computer";
const MINUTE = 60, sleep = ms => new Promise(r => setTimeout(r, ms));
const own = new Set(), calls = new Set(), stops = new Map();  // parts recorded on this device; meetings whose call it heard through a tab; and when a meeting was stopped, since the laptop's list drops it as soon as everything has arrived

/** How a meeting stands: this device's part, the other ones, and whether somebody has pressed Stop. */
export function look(id) {
  const t = now?.meet === id ? now : null, s = book.on.find(x => x.id === id), e = his(id).stop; if (e || s) stops.set(id, e?.[1] ? e[0] : 0);
  return { t, s, stopped: !t && stops.get(id) || 0, m: meets.get(id), others: (s?.parts || []).filter(p => p.id !== t?.id && !own.has(p.id) && !left.some(w => w.t.id === p.id)), began: s?.started ?? (t ? onLaptop(t.started) : meets.get(id)?.started ?? time()) };
}
const hearing = p => p.said === "on" || p.said === "muted";
export const heardNow = () => Date.now() - book.at < 40000 && book.line ? book.on.find(x => !x.stop && !his(x.id).stop?.[1] && x.parts.some(hearing)) : null;

// ---- the words as they come
const lives = new Map();
function follow(id) {
  let l = lives.get(id); if (!l) lives.set(id, l = { id, run: "", rev: 0, lines: [], part: {}, quiet: 0, at: 0, asked: 0 });
  if (!l.on) { l.on = true; loop(l).finally(() => { l.on = false; }); } return l;
}
async function loop(l) {
  while (now?.meet === l.id || shown === l.id && book.on.some(x => x.id === l.id)) try {
    const r = await call("live", { id: l.id, run: l.run, rev: l.rev, have: l.lines.length }, null, 40000); if (r.run !== l.run) l.lines = [];
    const new_ = Object.keys(r.part).find(k => r.part[k] !== l.part[k]); if (new_ || r.lines.length) { l.at = Date.now(); l.last = new_ ? r.part[new_] : r.lines.at(-1).text; }
    Object.assign(l, { run: r.run, rev: r.rev, part: r.part, quiet: r.quiet, asked: Date.now() }); l.lines.push(...r.lines); words();
    if (!r.run) await sleep(1000);
  } catch { l.asked = 0; await sleep(4000); }
}
function words() {
  if (!parts.last) return; const l = lives.get(shown), old = !l?.last || Date.now() - l.at > 30000, w = old ? [] : l.last.split(" ");
  const e = parts.last; for (let n = Math.min(16, w.length); ; n--) { e.textContent = (w.length > n ? "… " : "") + w.slice(-n || w.length).join(" "); if (n < 5 || e.scrollHeight <= e.clientHeight) break; }  // always two lines high, so that nothing under it moves while people talk
}

/** For as long as this device records, whichever page is open. The seconds are counted, not read off the clock: a phone that slept picks up where it was. */
export function watch(t) {  // `dead`: seconds since it was found silent, which takes four, so that twelve have gone by when it turns red. At the start those four come first
  own.add(t.id); follow(t.meet); let dead = -4, still = 0; const from = Date.now();
  const every = setInterval(() => {
    if (now !== t) { clearInterval(every); lighten(); return; }
    if (lives.get(t.meet) === undefined || !lives.get(t.meet).on) follow(t.meet); if (!host && t.tracks.sys && !t.line) calls.add(t.meet);
    const was = t.dead, l = lives.get(t.meet), known = l && Date.now() - l.asked < 60000;
    dead = t.paused ? -4 : alive(t) ? 0 : dead + 1; t.dead = dead >= 8; t.lost ||= t.dead; still = Date.now() - t.sound < 2000 ? 0 : still + 1;
    if (t.dead !== was) { if (t.dead) { alarm(NONE); t.wake?.(); } tell("state"); }  // a phone call may have left the microphone open but silent, so it is opened once more
    if ((t.paused || t.dead) && Date.now() - t.spoke > 5000) pulse(t);  // sound brings the news of a Stop on another device. Without any, it has to be asked for
    if (hollow(t) !== !!t.hollow) { t.hollow = !t.hollow; if (t.hollow && !t.tracks.mic.heard) alarm(HOLLOW); tell("state"); }
    if (half(t) !== !!t.half) { t.half = !t.half; if (t.half && !t.tracks.sys.heard) alarm(HALF); tell("state"); }
    const quiet = t.paused ? 0 : known && l.run ? l.quiet : still;
    if (quiet > 45 * MINUTE) finish(false, `Stopped. Nobody had spoken since ${hm(time() - quiet)}`);
    else if (quiet > 15 * MINUTE && !t.wondered) { t.wondered = true; alarm(`Still recording? Nobody has spoken since ${hm(time() - quiet)}`); } else if (quiet < 60) t.wondered = false;
    if (Date.now() - from > 8 * 3600e3) finish(false, "Stopped after eight hours");
    dimmer(clock(time() - look(t.meet).began), t.dead ? NONE : t.paused ? `Nothing recorded since ${hm(t.paused / 1000)}` : "");
  }, 1000);
}
const TAKEN = `another app or a phone call has this ${thisOne}'s microphone`, NONE = `Nothing is being recorded. No sound is reaching Vanilla, ${phone ? `most likely because ${TAKEN}` : "so check the microphone or use another device"}`, HOLLOW = "Your microphone gives no sound, so only the call is recorded", HALF = "No sound from the call yet. If they're talking already, only your side is being recorded";
const alarm = text => text !== NONE ? aloud(text) : shown !== now?.meet && say(text);  // that nothing is heard stays on the page, and in the small window, for as long as it lasts

/** Stop. `all` is for the whole meeting ("call" when the call has ended). Otherwise only this device stops, and the others go on. */
export async function finish(all = true, why) {
  if (!now) return; jotNow(); const id = now.meet, from = location.hash, t = await stop(all); if (!t) return;
  const here = location.hash === from && (!why || shown === id);  // it may have stopped by itself while he was reading something else, or he went on to something else at once
  if (!Object.values(t.counts).some(Boolean) && !jots(id).length && !book.on.find(x => x.id === id)?.parts.some(p => p.id !== t.id)) { aloud(phone && t.lost ? `Nothing was recorded, most likely because ${TAKEN}` : why || "Nothing was recorded"); return here && go("#"); }
  if (why) aloud(why);
  if (here) go(`#rec/${id}`);
}
hear("halted", ({ id, gone, why }) => { const text = gone ? "Stopped. This meeting was deleted on another device" : why === "call" ? "Stopped when the call ended" : "Stopped on another device"; aloud(text); if (gone && shown === id) go("#"); else draw(); });

// ---- the page
export function leaveRec() { jotNow(); page = shown = null; parts = {}; clearInterval(tick); }
export function recPage(to, id) {
  page = to; shown = id; clearInterval(tick);
  // The box is made once and stays where it is, since he may be typing in it when the rest is drawn anew
  const box = h("textarea", { rows: 1, placeholder: "Jot anything", "aria-label": "Jot anything", enterKeyHint: "send", onkeydown: e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); jotNow(); } } });
  parts = { time: h("time"), bar: h("i"), how: h("div", { className: "how", role: "status" }), last: h("p", { className: "last" }), before: h("div", { className: "before" }), marks: h("ul", { className: "marks" }), box, miss: button("What did I miss?", () => missed(id), { className: "miss" }), row: h("div", { className: "row" }) };
  page.replaceChildren(h("div", { className: "rec" }, h("div", { className: "top" }, back(), parts.time, h("div", { className: "bar" }, parts.bar)), parts.how, parts.last, h("div", { className: "mid2" }, parts.before, parts.marks),
    h("div", { className: "foot" }, parts.miss, h("form", { className: "jotbar", onsubmit: e => { e.preventDefault(); jotNow(); } }, box, h("button", { "aria-label": "Add" }, svg(I.up))), parts.row)));
  draw(); if (look(id).s || look(id).t) follow(id); words();
  tick = setInterval(() => {
    const { t, s, began, stopped } = look(id); if (stopped || !t && (!s || !book.line)) return;
    parts.time.textContent = clock(time() - began); parts.bar.style.transform = `scaleX(${t && !t.paused ? Math.min(1, Math.sqrt(Math.max(...Object.values(t.tracks).map(k => k.level))) * 2.2).toFixed(3) : 0})`;
  }, 200);
}
function jotted(id, x) { const k = "jot/" + newId().slice(0, 14); if (now?.meet === id) (now.jots ||= []).push(k); change(id, k, { t: time(), text: x }); }
function jotNow() { const x = parts.box?.value.trim(); if (!x || !shown) return; parts.box.value = ""; jotted(shown, x); }
/** Jotted down in the Windows app's small window. */
export const jotDown = x => { if (now || last) jotted(now?.meet || last, x); };
function menuFor(id) {
  const { t, s, others, stopped } = look(id); if (stopped) return [["Discreet", askDiscreet]];
  return [!t && s && ["Listen here too", () => record({ meet: id })], t && !t.line && others.some(hearing) && [`Stop only this ${thisOne}`, async () => { try { const r = await call("rest", { id: t.id }); r.ok ? finish(false, `Stopped here. ${upper(yours(r.by))} is still recording`) : say("Nothing else is hearing this yet, so this one goes on"); } catch { say(AWAY); } }],
    t && !t.line && ["Record a different meeting", async () => { const call = calls.has(id); await finish(true); record({ fresh: true, call }); }], phone && t && !t.line && ["Dim the screen", dim], [discreet ? "Turn Discreet off" : "Discreet", askDiscreet], ["What to say", whatToSay]];
}
function draw() {
  if (!page || !shown) return; const id = shown, { t, s, m, stopped, others } = look(id), on = !stopped && !!(t || s), moved = !t && !s && book.on.find(x => x.parts.some(p => p.id === id));
  if (gone(id) && !moved) return go("#"); if (moved) return go("#rec/" + moved.id, true);  // it has been put with another one
  if (parts.on !== on) { parts.on = on; parts.at = Date.now(); }
  if (m && !t && !s && /^(ready|empty|failed|waiting)$/.test(m.status) && !document.hidden) return go("#m/" + id, true);
  page.firstChild.classList.toggle("over", !on); page.firstChild.classList.toggle("looks", !t);  // the bar is this device's own microphone
  parts.how.replaceChildren(...(on ? going(id, t, s, others) : after(id, m, stopped, others)).filter(Boolean));
  if (!on) parts.time.textContent = stopped ? "Stopped" : ""; parts.last.hidden = !on;
  parts.before.replaceChildren(...on ? lastTime(id, t?.hint || s?.hint) : []);
  const n = parts.marks.childElementCount, edit = j => jotting(id, j); parts.marks.replaceChildren(...jots(id).map(j => h("li", { role: "button", tabIndex: 0, onclick: () => edit(j), onkeydown: pressed(() => edit(j)) }, h("time", {}, hm(j.t)), " ", j.text)));
  if (parts.marks.childElementCount > n) parts.marks.lastElementChild.scrollIntoView({ block: "nearest" });
  parts.miss.hidden = !on; parts.row.replaceChildren(...(on ? [button(t?.line ? "Hang up" : "Stop", () => { if (soon()) return; t ? finish() : (jotNow(), change(id, "stop", true)); }, { className: "main stop" }), t && "sys" in t.tracks && button(t.mute ? "Unmute me" : "Mute me", () => mute(!t.mute), { "aria-pressed": String(!!t.mute) })]
    : [button("Close", () => soon() || go("#")), stopped > 0 && time() - stopped < 600 && button("Carry on", () => again(id))]).filter(Boolean), ...dots(menuFor(id)));
}
const keypad = t => { const out = h("p", { role: "status" }); sheet(h("h2", {}, "Keypad"), out, h("div", { className: "keys" }, [..."123456789*0#"].map(d => button(d, () => { if (now === t) { t.line.keys(d); out.textContent += d; } }))), h("div", { className: "row end" }, button("Close", close))); };
const soon = () => Date.now() - parts.at < 450;  // Stop lies where Record was, and Close where Stop was: the second of two quick taps isn't meant for it
async function again(id) {
  if (soon()) return; const { s, others } = look(id), here = s?.parts.some(p => own.has(p.id)), go = () => record({ meet: id, call: calls.has(id) }); change(id, "stop", null);
  if (here || !others.some(hearing)) return go();
  draw(); for (let i = 0; i < 3; i++) {  // the Stop may have reached the other one just before this did, and what is known of it here is a moment old
    await sleep(3000); const l = look(id); if (now || l.stopped || gone(id)) return; if (!book.line || !l.others.some(hearing)) return go();
  }
}

const whose = ps => listed(ps.map(p => yours(p.name))), are = ps => ps.length > 1 ? "are" : "is";
const line = (text, act, bad) => h("p", { className: bad ? "warn" : "" }, text, act && [" ", act]);
function going(id, t, s, others) {
  const out = [], on = others.filter(hearing), off = others.filter(p => !hearing(p) && p.said !== "done"), far = !t && on.length > 0, lost = off.some(p => p.said === "away"), hush = on.filter(p => p.said === "muted"), quiet = hush.length > 0 && `Muted on ${whose(hush)}, so nothing said in the room is kept`;  // muted on one is muted on all of them
  if (!t && !book.line) return [line(`${AWAY}. At ${hm(onLaptop(book.at / 1000))} ${on.length ? `${whose(on)} ${on.length > 1 ? "were" : "was"} recording` : "nothing was hearing this"}`, button("Listen here too", () => record({ meet: id })), true)];
  if (t) out.push(t.paused ? line(`Nothing recorded since ${hm(t.paused / 1000)}`, button("Carry on", carryOn), true) : t.dead ? line(NONE, !host && button("Try again", carryOn), true)
    : t.mute ? line("You're muted here. The call is still recorded", button("Unmute me", () => mute(false))) : quiet ? line(quiet) : !book.line ? line(`Recording on this ${thisOne}. It goes to your home laptop when that answers`) : line("Recording. Safe on your home laptop"));
  else out.push(...far ? [line(`${upper(whose(on))} ${are(on)} recording`), quiet && line(quiet)] : [line(`${lost ? "" : "Nothing is hearing this. "}${off.map(gap).join(". ")}`, button(lost ? "Listen here too" : "Carry on here", () => record({ meet: id })), true)]);
  if (t?.line) out.push(h("p", {}, t.line.keys && button("Keypad", () => keypad(t)), phone && button("Dim the screen", dim)));
  if (t?.full && !t.paused) out.push(line(`This ${thisOne} can't save sound just now. What hasn't reached your home laptop is lost if Vanilla closes, so keep it open`, null, true));
  if (t?.hollow && !t.dead) out.push(line(t.tracks.mic.heard ? `Nothing from your microphone since ${hm(t.tracks.mic.heard / 1000)}. The call is recorded` : HOLLOW, null, !t.tracks.mic.heard));
  if (t?.half && !t.dead && !t.lone && !t.line) out.push(t.tracks.sys.heard ? line(`Nothing from the call since ${hm(t.tracks.sys.heard / 1000)}`) : line(HALF, null, true), !t.tracks.sys.heard && h("p", { className: "hint" }, host ? "Choose Windows' own speaker in the call's sound settings" : "Share the call's tab again, with its sound turned on", !host && [" ", button("Share it again", () => shareAgain(t))]));
  if (t?.lone && !t.paused) out.push(line("The call's tab is no longer shared, so its sound has stopped", button("Share it again", () => shareAgain(t)), true));
  if (t && on.length) out.push(line(`${upper(whose(on))} ${are(on)} ${t.mute ? "muted" : "listening"} too`)); if (t || far) out.push(...off.map(p => line(gap(p))));
  if (t && !t.sure && book.line) {  // which meeting is it part of? The microphone is on either way, and this can be put right at any time
    const other = book.on.find(x => x.id !== id && !x.stop && x.parts.some(p => p.id !== t.id));
    if (t.meet !== t.id) out.push(line(`Part of the ${hm(s?.started ?? t.started)} meeting`, button("A different meeting", () => move(t))));
    else if (other) out.push(line(`Another recording began at ${hm(other.started)}`, button("The same meeting", () => move(t, other.id))));
  }
  if (t && phone && !discreet) out.push(h("p", { className: "hint" }, "Keep Vanilla open. Locking the screen stops the sound"));
  else if (t && !phone && !hears && !host) out.push(h("p", { className: "hint" }, "This browser hears the room, not a call's own sound. For a call, use the speakers, or open Vanilla in Chrome or Edge"));
  return out;
}
const shareAgain = t => t.share().catch(e => say(e.name === "NotAllowedError" ? "Nothing was shared" : e.message));
const gap = p => p.said === "away" ? `No word from ${yours(p.name)}${p.since ? ` since ${hm(p.since)}` : ""}. It may still be recording` : `${upper(yours(p.name))} stopped hearing${p.since ? ` at ${hm(p.since)}` : ""}`;
async function move(t, to) {
  try {
    const was = t.meet, r = await call("join", { id: t.id, ...(to && { to }) }); if (!to) for (const k of t.jots || []) { const v = his(was)[k]?.[1]; if (v) { change(r.meet, k, v); change(was, k, null); } }  // what he jotted down on this device goes with what it heard
    t.meet = r.meet; t.sure = true; go(`#rec/${r.meet}`, true);
  } catch (e) { say(e instanceof Offline ? AWAY : e.message); }
}

function after(id, m, stopped, others) {
  const mine = left.find(w => w.t.meet === id), out = [], rest = others.filter(p => p.said !== "done"), ago = stopped && time() - stopped, unsaid = pending(id, "stop") && (ago > 3 || !book.line);
  const deaf = unsaid || ago > 15 ? rest.filter(p => p.said !== "gone") : [], slow = rest.filter(p => !deaf.includes(p)), it = slow.length > 1 ? "them" : "it";  // deaf: the Stop hasn't reached these, as far as this one can tell
  if (mine?.loose) out.push(line(`Keep Vanilla open. This ${thisOne} couldn't save the sound, so it goes to your home laptop straight from here${book.line ? "" : ", as soon as that answers"}`, null, true));
  else if (mine) out.push(!book.line ? line(`It's all safe on this ${thisOne}, and goes to your home laptop when that answers`) : line(`Sending${mine.s > 3 ? `, about ${mine.s < 90 ? `${mine.s} seconds` : `${Math.round(mine.s / 60)} minutes`}` : ""}. Keep Vanilla open`));
  else if (slow.length) out.push(line(`${upper(whose(slow))} still ${slow.length > 1 ? "have" : "has"} to send the rest. ${slow.some(p => p.since) ? "Open Vanilla" : "Keep Vanilla open"} on ${it}`));
  else if (m && (m.lines.length || m.status !== "hearing")) out.push(line(`${STATE[m.status] || "Ready"}. You can put this away`));
  else if (m || stopped && !deaf.length) out.push(line("All on your home laptop. You can put this away"), m && h("p", { className: "busy" }, STATE.hearing));
  else if (!stopped && !others.length) out.push(line("This recording is over"));
  if (m?.notes && slow.length + deaf.length) out.push(line("The notes are ready, as far as they go without that", button("Open them", () => go("#m/" + id))));
  if (deaf.length) out.push(line(unsaid ? `Stop hasn't reached ${whose(deaf)} yet. Press Stop on ${deaf.length > 1 ? "them" : "it"} too` : `${upper(whose(deaf))} ${deaf.length > 1 ? "haven't" : "hasn't"} answered and may still be recording. Press Stop on ${deaf.length > 1 ? "them" : "it"} too`, null, true));
  return out;
}

// ---- what did I miss? The words themselves, at once, and above them the two or three things that matter as soon as the laptop has picked them out.
function missed(id) {
  const l = lives.get(id) || { lines: [], part: {} }, { began } = look(id), top = h("div", { className: "first", role: "status" }), box = h("div", { className: "lines" }), all = [...l.lines, ...Object.entries(l.part).map(([from, text]) => ({ t: time() - began, text, from }))].sort((a, b) => a.t - b.t);
  const both = all.some(x => x.from === "sys"), end = time() - began; let from = end - 130;
  const fill = low => { const was = box.scrollHeight, old = all.some(x => x.t < from); box.replaceChildren(old ? button("Further back", () => { from -= 300; fill(); }) : "", ...all.filter(x => x.t >= from).map(x => h("p", { className: x.t < end - 130 ? "old" : "" }, h("time", {}, hm(began + x.t)), " ", both && h("b", {}, x.from === "mic" ? "You " : "Call "), x.text))); box.scrollTop = low ? box.scrollHeight : box.scrollHeight - was; };
  sheet(h("div", { className: "missed" }, h("div", { className: "row end" }, h("h2", {}, "What did I miss?"), button(svg(I.x), close, { className: "quiet", "aria-label": "Close" })), top, box));
  if (!book.line) return top.append(h("p", {}, "The words come from your home laptop, and it isn't answering. The sound is being kept"));
  if (!all.some(x => x.t >= from)) return top.append(h("p", {}, "No words from the last two minutes yet. If somebody has been talking, look again in a minute"));
  fill(true); const wait = h("p", { className: "busy" }, "Picking out what matters"), late = setTimeout(() => wait.remove(), 12000); top.append(wait);
  call("miss", { id, key: newId() }, null, 60000).then(r => { if (top.isConnected) top.replaceChildren(...r.asked ? [h("p", { className: "asked" }, `You were asked: ${r.asked}`)] : [], ...r.lines.map(x => h("p", {}, x))); }).catch(() => {}).finally(() => { clearTimeout(late); wait.remove(); });
}

// What came out of the last meeting of the same series, by the title of the call.
export function lastTime(id, hint) {
  const a = about({ hint }), m = a && [...meets.values()].filter(x => x.id !== id && x.notes && !gone(x.id) && about(x) === a).sort((x, y) => y.started - x.started)[0]; if (!m) return [];
  const open = kept(m.notes.actions).filter(x => !x.done && x.todo !== "drop" && x.state !== "maybe" && !nobody(x.who)).slice(0, 3);
  return [h("h2", {}, h("a", { href: "#m/" + m.id }, `Last time, ${date(m.started, m.off)}`)), h("p", {}, sentences(m.notes.summary)[0]), h("ul", { className: "todo" }, open.map(x => h("li", {}, h("label", {}, h("input", { type: "checkbox", onchange: () => { change(m.id, "todo/" + x.id, "done"); draw(); } }), h("span", {}, forHim(m, x.who) ? x.what : `Waiting on ${x.who}: ${x.what}`, x.due && h("em", {}, by(x.due)))))))];
}

async function count() { left = await waiting().catch(() => []); tell("waiting"); }
export const sending = () => left;
const anew = calm(() => { if (page) draw(); }); let last = "", on = "";  // the meeting last recorded here, and the one being recorded
hear("state", () => { const was = on; on = now?.meet || ""; last = on || last; if (now && was && was !== on && shown === was) go(`#rec/${on}`, true); });  // the laptop put it with another meeting
hear("state sent across", count); hear("state list line changed waiting", anew); hear("meet", id => { if (id === shown) anew(); }); count();
setInterval(() => { if (page && !document.hidden) { words(); if (look(shown).stopped) anew(); } }, 5000);

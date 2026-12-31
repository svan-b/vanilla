// The page of a meeting that is being recorded: a watch that fills up with what is said. It is the same on the device that records and on every other one.
import { h, clock, sentences } from "./page.js";
import { svg, I, hm, day, say, button, sheet, close, dots, head, go, yours, upper, listed, called, about, calm, pressed, wide, tone, brief as few, facesOf, AWAY } from "./ui.js";
import { meets, book, change, his, jots, gone, pending, hear, tell } from "./book.js";
import { call, time, onLaptop, newId, Offline } from "./link.js";
import { now, stop, carryOn, mute, alive, hollow, half, pulse, waiting, host, phone, hears, phoning, choose } from "./record.js";
import { shell, mac, handheld, toApp } from "./shell.js";
import { STATE, jotting } from "./meet.js";
import { promises, dueWord, nth } from "./todo.js";
import { dial, drawn, needle, sides } from "./dial.js";
import { discreet, askDiscreet, whatToSay, dimmer, lighten, aloud, buzz, offer } from "./discreet.js";
import { which, following, untold } from "./next.js";

let page = null, shown = null, record = () => {}, parts = {}, tick = 0, left = [];
export const setup = f => { record = f; };
export const thisOne = shell ? { phone: "iPhone", tablet: "iPad", mac: "Mac" }[shell.kind] : /iPad/.test(navigator.userAgent) || phone && navigator.platform === "MacIntel" ? "iPad" : /iPhone/.test(navigator.userAgent) ? "iPhone" : phone ? "phone" : "computer";
const MINUTE = 60, sleep = ms => new Promise(r => setTimeout(r, ms));
const own = new Set(), calls = new Set(), stops = new Map();  // parts recorded on this device; meetings whose call it heard through a tab; and when a meeting was stopped, since the laptop's list drops it as soon as everything has arrived

/** How a meeting stands: this device's part, the other ones, and whether somebody has pressed Stop. */
export function look(id) {
  const t = now?.meet === id ? now : null, s = book.on.find(x => x.id === id), e = his(id).stop; if (e || s) stops.set(id, e?.[1] ? e[0] : 0);
  return { t, s, stopped: !t && stops.get(id) || 0, m: meets.get(id), others: (s?.parts || []).filter(p => p.id !== t?.id && !own.has(p.id) && !left.some(w => w.t.id === p.id)), began: s?.started ?? (t ? onLaptop(t.started) : meets.get(id)?.started ?? time()) };
}
const hearing = p => p.said === "on" || p.said === "muted";
export const heardNow = () => Date.now() - book.at < 40000 && book.line ? book.on.find(x => !x.stop && !x.debrief && !his(x.id).stop?.[1] && x.parts.some(hearing)) : null;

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
  if (!parts.last) return; const l = lives.get(shown), old = !l?.last || Date.now() - l.at > 30000, w = old ? [] : l.last.split(" "); parts.miss.hidden = !parts.on || parts.bad || now?.meet === shown && (!!now.debrief || hungUp(now) && !look(shown).others.some(hearing)) || !l?.last && !l?.lines.length;
  const e = parts.last; for (let n = Math.min(16, w.length); ; n--) { e.textContent = (w.length > n ? "… " : "") + w.slice(-n || w.length).join(" "); if (n < 5 || e.scrollHeight <= e.clientHeight) break; }  // always two lines high, so that nothing under it moves while people talk
}

/** For as long as this device records, whichever page is open. The seconds are counted, not read off the clock: a phone that slept picks up where it was. */
export function watch(t) {  // `dead`: seconds since it was found silent, which takes four, so that twelve have gone by when it turns red
  own.add(t.id); follow(t.meet); tell("second", time() - look(t.meet).began); let dead = 0, still = 0; const from = Date.now();
  const every = setInterval(() => {
    if (now !== t) { clearInterval(every); lighten(); return; }
    if (lives.get(t.meet) === undefined || !lives.get(t.meet).on) follow(t.meet); if (!host && t.tracks.sys && !t.line) calls.add(t.meet);
    beat(t); const secs = time() - look(t.meet).began; tell("second", secs);
    const was = t.dead, l = lives.get(t.meet), known = l && Date.now() - l.asked < 60000;
    dead = t.paused ? -4 : alive(t) ? 0 : dead + 1; t.dead = dead >= 8; if (!dead) t.tried = false; t.lost ||= t.dead; still = Date.now() - t.sound < 2000 ? 0 : still + 1;
    if (t.dead !== was) { if (t.dead) { alarm(NONE); buzz(true); t.wake?.(); } tell("state"); }  // a phone call may have left the microphone open but silent, so it is opened once more
    if ((t.paused || t.dead) && Date.now() - t.spoke > 5000) pulse(t);  // sound brings the news of a Stop on another device. Without any, it has to be asked for
    if (hollow(t) !== !!t.hollow) { t.hollow = !t.hollow; if (t.hollow && !t.tracks.mic.heard) alarm(HOLLOW); tell("state"); }
    if (half(t) !== !!t.half) { t.half = !t.half; if (t.half && !t.tracks.sys.heard) alarm(HALF); tell("state"); }
    const quiet = t.paused ? 0 : known && l.run ? l.quiet : still;
    if (t.debrief && (t.paused || quiet > (l?.last ? 1 : 5) * MINUTE)) finish(true, l?.last ? "Stopped, since nothing more was said" : t.paused ? "Stopped" : `Stopped. Nobody had spoken since ${hm(time() - quiet)}`);  // he has said it and put the phone away
    else if (quiet > 45 * MINUTE) finish(false, `Stopped. Nobody had spoken since ${hm(time() - quiet)}`);
    else if (quiet > 15 * MINUTE && !t.wondered) { t.wondered = true; alarm(`Still recording? Nobody has spoken since ${hm(time() - quiet)}`); } else if (quiet < 60) t.wondered = false;
    if (Date.now() - from > 8 * 3600e3) finish(false, "Stopped after eight hours");
    dimmer(clock(secs), hungUp(t) ? AFTER : t.dead ? phoning ? CALL : NONE : t.paused ? `Nothing recorded since ${hm(t.paused / 1000)}` : "", t.mute ? muted(t) : "");
  }, 1000);
}
const SAFARI = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);  // an icon on the home screen is another matter: iOS takes the microphone away from that when it locks
const TAKEN = `another app or a phone call has this ${thisOne}'s microphone`, NONE = `Nothing is being recorded. No sound is reaching Vanilla, ${phone ? `most likely because ${TAKEN}` : "so check the microphone or use another device"}`, CALL = "A phone call has the microphone, so it isn't recorded. When you hang up, say here what came of it", AFTER = "The call wasn't recorded. Say now what came of it", HOLLOW = "Your microphone gives no sound, so only the call is recorded", HALF = "No sound from the call yet. If they're talking already, only your side is being recorded";
/** A phone call has just ended in the middle of this recording. For a while the page asks what came of it, since that is in his head and nowhere else. */
const hungUp = t => !!t?.called && !phoning && Date.now() - t.called < (t.paused ? 45 : 3) * MINUTE * 1000 && (t.paused || !t.mute && (!t.dead || Date.now() - t.called < 6000));
/** What is worth saying about it. `known`: it is clear who was there. */
const cues = known => [h("h2", {}, "Half a minute is enough"), h("ul", { className: "cues" }, [!known && [I.people, "Who it was with"], [I.tick, "What was agreed"], [I.pen, "Who does what, by when"], [I.what, "What's still open"]].filter(Boolean).map(([i, x]) => h("li", {}, svg(i), x)))];
/** Opens the microphone once more. Where that hasn't helped the app's recorder on an iPhone or iPad, the page's own takes over, in another part of the same meeting. */
const retry = t => { if (t.tried && t.tape && handheld) { stop(false); return record({ meet: t.meet, spare: true, debrief: t.debrief }); } t.tried = true; carryOn(); };
const muted = t => "sys" in t.tracks ? "You're muted here. The call is still recorded" : "Muted, so nothing is being kept";
const alarm = text => text !== NONE ? aloud(text) : shown !== now?.meet && say(text);  // that nothing is heard stays on the page, and in the small window, for as long as it lasts

/** Stop. `all` is for the whole meeting ("call" when the call has ended). Otherwise only this device stops, and the others go on. */
export async function finish(all = true, why) {
  if (!now) return; jotNow(); const id = now.meet, from = location.hash, t = await stop(all); if (!t) return; buzz();
  const here = location.hash === from && (!why || shown === id);  // it may have stopped by itself while he was reading something else, or he went on to something else at once
  if (!Object.values(t.counts).some(Boolean) && !jots(id).length && !book.on.find(x => x.id === id)?.parts.some(p => p.id !== t.id)) {
    if (phone && t.lost && !t.debrief) offer(`Nothing was recorded, most likely because ${TAKEN}. Say what came of it`, "Debrief", () => record({ debrief: true, pick: which(onLaptop(t.started), t.hint, t.pick)?.id })); else aloud(why || "Nothing was recorded"); return here && go("#");
  }
  if (why) aloud(why);
  if (here) go(`#rec/${id}`);
}
hear("halted", ({ id, gone, why }) => { const text = gone ? "Stopped. This meeting was deleted on another device" : why === "call" ? "Stopped when the call ended" : "Stopped on another device"; aloud(text); if (gone && shown === id) go("#"); else draw(); });

// ---- how loud it was, for the ring of ticks around the watch: a tick for every quarter of a minute, outward for the others and inward for him
const STEP = 15, beats = new Map(), loud = k => k ? Math.max(0, Math.min(1, (20 * Math.log10(k.level + 1e-9) + 48) / 34)) : 0;  // from a quiet room to somebody close by. `beats`: by meeting, what this device heard
const level = t => { const you = loud(t.tracks.mic); return "sys" in t.tracks ? [you, loud(t.tracks.sys)] : [you, you]; };  // one microphone hears both sides, so it counts for either
function beat(t) { const q = Math.floor(time() / STEP), of = beats.get(t.meet) || new Map(), k = of.get(q) || [0, 0, 0], [a, b] = t.paused ? [0, 0] : level(t); beats.set(t.meet, of); of.set(q, [k[0] + a, k[1] + b, k[2] + 1]); }
/** The `n` ticks so far: by how loud it was where this device was there, by the words where it wasn't. */
function sofar(id, began, n, step) {
  const ls = lives.get(id)?.lines || [], two = ls.some(l => l.from === "sys"), [you, them] = sides(ls, l => two && l.from === "mic", n * step, n), of = beats.get(id);
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0, c = 0; if (!two) you[i] = them[i]; for (let q = Math.floor((began + i * step) / STEP); q < Math.floor((began + (i + 1) * step) / STEP); q++) { const k = of?.get(q); if (k) { a += k[0]; b += k[1]; c += k[2]; } }
    if (c > 4) { you[i] = Math.min(1, a / c * 1.5); them[i] = Math.min(1, b / c * 1.5); }
  }
  return [you, them];
}

// ---- the page
let env = [0, 0];
/** Ten times a second the clock and the hand, which reaches as far as the two sides are loud. The ticks only when another one is full. */
function paint() {
  const { t, s, began, stopped } = look(shown), on = !stopped && !!(t || s), away = on && !t && !book.line; parts.watch.hidden = !on && !stopped; if (!on && !stopped) return;
  const secs = Math.max(0, (away ? onLaptop(book.at / 1000) : on ? time() : stopped) - began), step = STEP * Math.ceil(Math.max(1, secs) / 3600), n = Math.max(1, Math.ceil(secs / step)), size = wide.matches ? 400 : 306, like = [size, step, n, on].join();
  if (parts.like !== like) { parts.like = like; parts.watch.querySelector(".dial")?.remove(); parts.watch.prepend(drawn(dial({ size, big: true, minutes: n * step / 60, sides: sofar(shown, began, n, step) }))); parts.hand = parts.watch.querySelector(".hand"); }
  const c = clock(secs); if (parts.time.textContent !== c) { parts.time.textContent = c; if (t) tell("second", secs); } parts.time.classList.toggle("hours", secs >= 3600);  // the small clock beside the page ticks along with this one
  if (parts.deaf?.isConnected && t) parts.deaf.textContent = deaf(t); if (!on) return parts.hand.setAttribute("d", "");
  const v = away || t?.paused || t?.dead ? [0, 0] : t ? level(t) : [.3, .3]; env = env.map((e, i) => e + (v[i] - e) * (v[i] > e ? .5 : .18)); parts.hand.setAttribute("d", needle(size, secs, n * step / 60, ...env));
}
const deaf = t => { const s = Math.round((Date.now() - Math.max(t.heard, t.started * 1000)) / 1000); return `No sound for ${s < 120 ? `${s} seconds` : `${Math.round(s / 60)} minutes`}`; };
export function leaveRec() { jotNow(); page = shown = null; parts = {}; clearInterval(tick); document.documentElement.classList.remove("alarm"); }
export function recPage(to, id) {
  page = to; shown = id; clearInterval(tick);
  // The box is made once and stays where it is, since he may be typing in it when the rest is drawn anew
  const box = h("textarea", { rows: 1, placeholder: "Jot anything", "aria-label": "Jot anything", enterKeyHint: "send", onkeydown: e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); jotNow(); } } });
  parts = { head: h("div"), time: h("time"), brief: h("div", { className: "how" }), how: h("div", { className: "how", role: "status" }), last: h("p", { className: "last" }), before: h("div", { className: "before" }), marks: h("ul", { className: "marks" }), box, miss: button("What did I miss?", () => missed(id), { className: "miss" }), row: h("div", { className: "row" }) };
  parts.watch = h("div", { className: "watch" }, h("div", { className: "in" }, parts.time, parts.brief)); parts.foot = h("div", { className: "foot" }, h("form", { className: "jotbar", onsubmit: e => { e.preventDefault(); jotNow(); } }, box, h("button", { "aria-label": "Add" }, svg(I.up))), parts.row); parts.pen = round(svg(I.pen), "Note", pen, { className: "pen", "aria-label": "Note something down" });
  page.replaceChildren(h("div", { className: "rec" }, parts.head, parts.watch, parts.how, parts.last, parts.miss, h("div", { className: "mid2" }, parts.before, parts.marks), parts.foot));
  draw(); if (look(id).s || look(id).t) follow(id); words(); tick = setInterval(() => { if (!document.hidden && !document.querySelector("#dark").open) paint(); }, 100);
}
const round = (icon, name, act, more = {}) => h("button", { type: "button", onclick: act, ...more, className: `round ${more.className || ""}`.trim() }, h("i", {}, icon), h("span", {}, name));
/** The box to write in comes up with the pen, and goes with it when there is nothing in it. */
const pen = () => { const on = parts.foot.classList.contains("jot") && !parts.box.value.trim(); parts.foot.classList.toggle("jot", !on); if (!on) parts.box.focus(); };
addEventListener("keydown", e => {  // with a keyboard he just begins to type
  if (!page || e.key.length !== 1 || e.key === " " || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open], :popover-open") || document.activeElement?.matches("input, textarea")) return; parts.foot.classList.add("jot"); parts.box.focus();
});
function jotted(id, x) { const k = "jot/" + newId().slice(0, 14); if (now?.meet === id) (now.jots ||= []).push(k); change(id, k, { t: time(), text: x }); }
function jotNow() { const x = parts.box?.value.trim(); if (!x || !shown) return; parts.box.value = ""; jotted(shown, x); }
/** Jotted down in the Windows app's small window. */
export const jotDown = x => { if (now || last) jotted(now?.meet || last, x); };
function menuFor(id) {
  const { t, s, others, stopped } = look(id); if (stopped) return [["Discreet", askDiscreet, I.eye]];
  return [!t && s && ["Listen here too", () => record({ meet: id }), I.mic], t && !t.line && others.some(hearing) && [`Stop only this ${thisOne}`, async () => { try { const r = await call("rest", { id: t.id }); r.ok ? finish(false, `Stopped here. ${upper(yours(r.by))} is still recording`) : say("Nothing else is hearing this yet, so this one goes on"); } catch { say(AWAY); } }, I.off],
    t && !t.line && ["Record a different meeting", () => another(), I.plus], [discreet ? "Turn Discreet off" : "Discreet", askDiscreet, I.eye], ["What to say", whatToSay, I.say]];
}
/** This meeting is over and the next one begins, in one press. */
function another({ pick } = {}) { if (!now) return record({ pick }); const call = calls.has(now.meet); finish(true); record({ fresh: true, call, pick }); }
hear("another", another);
const brief = p => !p?.className && p?.childNodes.length === 1 && p.textContent.length < 44;  // short enough to stand inside the watch
function draw() {
  if (!page || !shown) return; const id = shown, { t, s, m, stopped, others, began } = look(id), on = !stopped && !!(t || s), moved = !t && !s && book.on.find(x => x.parts.some(p => p.id === id));
  if (gone(id) && !moved) return go("#"); if (moved) return go("#rec/" + moved.id, true);  // it has been put with another one
  if (parts.on !== on) { parts.on = on; parts.at = Date.now(); }
  if (m && !t && !s && /^(ready|empty|failed|waiting)$/.test(m.status) && !document.hidden) return go("#m/" + id, true);
  const hung = on && hungUp(t), bad = parts.bad = on && !!t?.dead && !phoning && !hung, hint = t?.hint || s?.hint || m?.hint, debrief = (t || s || m)?.debrief, event = which(began, hint, t?.pick || s?.pick, debrief), title = his(id).title?.[1] || called(hint) || event?.title || debrief && "Debrief", menu = menuFor(id).filter(Boolean); const red = bad && !discreet; document.documentElement.classList.toggle("alarm", red); tone(red ? "#c23c05" : "#1a1b1d"); page.firstChild.classList.toggle("over", !on);
  anew_("head", [title, t?.id, menu.map(x => x[0])], () => parts.head.replaceWith(parts.head = head(undefined, title, ...dots(menu))));
  const out = (on ? going(id, t, s, others) : after(id, m, stopped, others)).filter(Boolean); parts.brief.replaceChildren(...on ? brief(out[0]) ? [out.shift()] : [] : stopped ? [h("p", {}, "Stopped")] : []);
  parts.how.replaceChildren(...bad ? [parts.deaf = h("h1", { "aria-live": "off" }, deaf(t)), t.heard && !t.full && h("p", {}, `Everything up to ${hm(t.heard / 1000)} is safe`)].filter(Boolean) : [], ...out);
  parts.last.hidden = !on || bad; parts.before.replaceChildren(...!on || bad ? [] : hung || t?.debrief ? cues(event?.who.length) : lastTime(id, title)); parts.before.hidden = !parts.before.firstChild;
  const n = parts.marks.childElementCount, edit = j => jotting(id, j); parts.marks.replaceChildren(...jots(id).map(j => h("li", { role: "button", tabIndex: 0, onclick: () => edit(j), onkeydown: pressed(() => edit(j)) }, h("time", {}, hm(j.t)), " ", j.text)));
  if (parts.marks.childElementCount > n && parts.foot.classList.contains("jot")) parts.marks.lastElementChild.scrollIntoView({ block: "nearest" });  // clear of the box, right above it
  const more = !on && stopped > 0 && time() - stopped < 600; anew_("row", [on, t?.id, t?.mute, !!t?.line, more], () => parts.row.replaceChildren(...on ? [t ? round(svg(t.mute ? I.off : I.mic), t.mute ? "Unmute me" : "Mute me", () => mute(!t.mute), { "aria-pressed": String(!!t.mute) }) : h("i"),
    round(t?.line && svg(I.phone), t?.line ? "Hang up" : "Stop", () => { if (soon()) return; t ? finish() : (jotNow(), change(id, "stop", true)); }, { className: t?.line ? "stop call" : "stop" }), parts.pen]
    : [button("Close", () => soon() || go("#")), more && button("Carry on", () => again(id)), (m || stopped || left.some(w => w.t.meet === id)) && button("Note", pen)].filter(Boolean))); paint(); words();
}
/** Draws a part of the page anew only when it isn't the same any more, so that a button he has reached with the keyboard stays the one he is on. */
const anew_ = (name, like, make) => { const k = JSON.stringify(like); if (parts[name + "Is"] !== k) { parts[name + "Is"] = k; make(); } };
const keypad = t => { const out = h("p", { role: "status" }); sheet(h("h2", {}, "Keypad"), out, h("div", { className: "keys" }, [..."123456789*0#"].map(d => button(d, () => { if (now === t) { t.line.keys(d); out.textContent += d; } }))), h("div", { className: "row end" }, button("Close", close))); };
const soon = () => Date.now() - parts.at < 450;  // Stop lies where Record was, and Close where Stop was: the second of two quick taps isn't meant for it
async function again(id) {
  if (soon()) return; const { s, others } = look(id), here = s?.parts.some(p => own.has(p.id)), go = () => record({ meet: id, call: calls.has(id), debrief: (s || look(id).m)?.debrief }); change(id, "stop", null);
  if (here || !others.some(hearing)) return go();
  draw(); for (let i = 0; i < 3; i++) {  // the Stop may have reached the other one just before this did, and what is known of it here is a moment old
    await sleep(3000); const l = look(id); if (now || l.stopped || gone(id)) return; if (!book.line || !l.others.some(hearing)) return go();
  }
}

/** What becomes of this recording when he locks the phone. */
const locked = t => t.line ? "Keep Vanilla open. Locking the screen can end the call" : t.tape ? `Lock the ${thisOne} or use another app, and it goes on` : SAFARI && !shell ? "In Safari it goes on when the phone locks, as long as this page stays open. Try that once before you count on it" : "Keep Vanilla open. Locking the screen stops the sound";
const whose = ps => listed(ps.map(p => yours(p.name))), are = ps => ps.length > 1 ? "are" : "is";
const line = (text, act, bad) => h("p", { className: bad ? "warn" : "" }, text, act && [" ", act]);
function going(id, t, s, others) {
  const out = [], on = others.filter(hearing), off = others.filter(p => !hearing(p) && p.said !== "done"), far = !t && on.length > 0, lost = off.some(p => p.said === "away"), hush = on.filter(p => p.said === "muted"), quiet = hush.length > 0 && `Muted on ${whose(hush)}, so nothing said in the room is kept`;  // muted on one is muted on all of them
  if (!t && !book.line) return [line(`${AWAY}. At ${hm(onLaptop(book.at / 1000))} ${on.length ? `${whose(on)} ${on.length > 1 ? "were" : "was"} recording` : "nothing was hearing this"}`, button("Listen here too", () => record({ meet: id })), true)];
  if (t) out.push(hungUp(t) ? t.paused ? line("The call wasn't recorded. Say what came of it", button("Debrief", () => { t.called = Date.now(); carryOn(); })) : line(AFTER) : t.paused ? phoning ? line(CALL, null, true) : line(`Nothing recorded since ${hm(t.paused / 1000)}`, button("Carry on", carryOn), true) : t.dead ? phoning ? line(CALL, null, true) : line(NONE, !host && button("Try again", () => retry(t)), true)
    : t.line?.away ? line("Reconnecting", null, true) : t.mute ? line(muted(t), button("Unmute me", () => mute(false))) : quiet ? line(quiet) : !book.line ? line(`Recording on this ${thisOne}. It goes to your home computer when that answers`) : line("Safe on your home computer"));
  else out.push(...far ? [line(`${upper(whose(on))} ${are(on)} recording`), quiet && line(quiet)] : [line(`${lost ? "" : "Nothing is hearing this. "}${off.map(gap).join(". ")}`, button(lost ? "Listen here too" : "Carry on here", () => record({ meet: id })), true)]);
  const of = t?.debrief && !t.pick ? untold() : []; if (of.length) out.push(h("p", {}, "About", of.map(e => button(e.title, () => choose(e.id)))));
  const next = t && following(); if (next) out.push(line(next.t > time() - 60 ? `${next.title} starts now` : `${next.title} began at ${hm(next.t)}`, button("New notes", () => another({ pick: next.id }))));
  if (t?.line?.keys) out.push(h("p", {}, button("Keypad", () => keypad(t))));
  if (t?.full && !t.paused) out.push(line(`This ${thisOne} can't save sound just now. What hasn't reached your home computer is lost if Vanilla closes, so keep it open`, null, true));
  if (t?.hollow && !t.dead) out.push(line(t.tracks.mic.heard ? `Nothing from your microphone since ${hm(t.tracks.mic.heard / 1000)}. The call is recorded` : HOLLOW, null, !t.tracks.mic.heard));
  if (t?.half && !t.dead && !t.lone && !t.line) out.push(t.tracks.sys.heard ? line(`Nothing from the call since ${hm(t.tracks.sys.heard / 1000)}`) : line(HALF, null, true), !t.tracks.sys.heard && h("p", { className: "hint" }, host ? "Choose Windows' own speaker in the call's sound settings" : mac ? ["macOS has to let Vanilla hear this Mac's sound. That is under Privacy & Security, Screen & System Audio Recording ", button("Settings", () => toApp("settings", { what: "sound" }))] : "Share the call's tab again, with its sound turned on", !host && !mac && [" ", button("Share it again", () => shareAgain(t))]));
  if (t?.lone && !t.paused) out.push(line("The call's tab is no longer shared, so its sound has stopped", button("Share it again", () => shareAgain(t)), true));
  if (t && on.length) out.push(line(`${upper(whose(on))} ${are(on)} ${t.mute ? "muted" : "listening"} too`)); if (t || far) out.push(...off.map(p => line(gap(p))));
  if (t && !t.sure && book.line) {  // which meeting is it part of? The microphone is on either way, and this can be put right at any time
    const other = book.on.find(x => x.id !== id && !x.stop && !x.debrief && x.parts.some(p => p.id !== t.id));
    if (t.meet !== t.id) out.push(line(`Part of the ${hm(s?.started ?? t.started)} meeting`, button("A different meeting", () => move(t))));
    else if (other) out.push(line(`Another recording began at ${hm(other.started)}`, button("The same meeting", () => move(t, other.id))));
  }
  if (t && phone && !discreet && !t.paused && !t.dead && !t.debrief && !hungUp(t)) out.push(h("p", { className: "hint" }, locked(t)));
  else if (t && !phone && !hears && !host && !shell && !t.debrief) out.push(h("p", { className: "hint" }, "This browser hears the room, not a call's own sound. For a call, use the speakers, or open Vanilla in Chrome or Edge"));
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
  if (mine?.loose) out.push(line(`Keep Vanilla open. This ${thisOne} couldn't save the sound, so it goes to your home computer straight from here${book.line ? "" : ", as soon as that answers"}`, null, true));
  else if (mine) out.push(!book.line ? line(`It's all safe on this ${thisOne}, and goes to your home computer when that answers`) : line(`Sending${mine.s > 3 ? `, about ${mine.s < 90 ? `${mine.s} seconds` : `${Math.round(mine.s / 60)} minutes`}` : ""}. Keep Vanilla open`));
  else if (slow.length) out.push(line(`${upper(whose(slow))} still ${slow.length > 1 ? "have" : "has"} to send the rest. ${slow.some(p => p.since) ? "Open Vanilla" : "Keep Vanilla open"} on ${it}`));
  else if (m && (m.lines.length || m.status !== "hearing")) out.push(line(`${STATE[m.status] || "Ready"}. You can put this away`));
  else if (m || stopped && !deaf.length) out.push(line("All on your home computer. You can put this away"), m && h("p", { className: "busy" }, STATE.hearing));
  else if (!stopped && !others.length) out.push(line("This recording is over"));
  if (m?.notes && slow.length + deaf.length) out.push(line("The notes are ready, as far as they go without that", button("Open them", () => go("#m/" + id))));
  if (!mine && !slow.length && !deaf.length && (m || stopped)) out.unshift(h("p", {}, h("b", {}, "Everything is kept")));
  if (deaf.length) out.push(line(unsaid ? `Stop hasn't reached ${whose(deaf)} yet. Press Stop on ${deaf.length > 1 ? "them" : "it"} too` : `${upper(whose(deaf))} ${deaf.length > 1 ? "haven't" : "hasn't"} answered and may still be recording. Press Stop on ${deaf.length > 1 ? "them" : "it"} too`, null, true));
  return out;
}

// ---- what did I miss? The words themselves, at once, and above them the two or three things that matter as soon as the laptop has picked them out.
/** Every line of a meeting that is going on, the ones that are only half there yet as well. */
const all_ = id => { const l = lives.get(id) || { lines: [], part: {} }, { began } = look(id); return [...l.lines, ...Object.entries(l.part).map(([from, text]) => ({ t: time() - began, text, from }))].filter(x => x.text).sort((a, b) => a.t - b.t); };
const side = x => x.from === "mic" ? "You" : "Call";
/** What was said here in the last two and a half minutes, [who, words], for the finger on the dark page. */
export function lately() { if (!now) return []; const all = all_(now.meet), two = all.some(x => x.from === "sys"), from = time() - look(now.meet).began - 150; return all.filter(x => x.t > from).map(x => [two && side(x), x.text]); }
function missed(id) {
  const { began } = look(id), top = h("div", { className: "first", role: "status" }), box = h("div", { className: "lines" }), all = all_(id);
  const both = all.some(x => x.from === "sys"), end = time() - began; let from = end - 130;
  const fill = low => { const was = box.scrollHeight, old = all.some(x => x.t < from); box.replaceChildren(old ? button("Further back", () => { from -= 300; fill(); }) : "", ...all.filter(x => x.t >= from).map(x => h("p", { className: x.t < end - 130 ? "old" : "" }, h("time", {}, hm(began + x.t)), " ", both && h("b", {}, side(x), " "), x.text))); box.scrollTop = low ? box.scrollHeight : box.scrollHeight - was; };
  sheet(h("div", { className: "missed" }, h("div", { className: "row end" }, h("h2", {}, "What did I miss?"), button(svg(I.x), close, { className: "quiet", "aria-label": "Close" })), top, box));
  if (!book.line) return top.append(h("p", {}, "The words come from your home computer, and it isn't answering. The sound is being kept"));
  if (!all.some(x => x.t >= from)) return top.append(h("p", {}, "No words from the last two minutes yet. If somebody has been talking, look again in a minute"));
  fill(true); const wait = h("p", { className: "busy" }, "Picking out what matters"), late = setTimeout(() => wait.remove(), 12000); top.append(wait);
  call("miss", { id, key: newId() }, null, 60000).then(r => { if (top.isConnected) top.replaceChildren(...r.asked ? [h("p", { className: "asked" }, `You were asked: ${r.asked}`)] : [], ...r.lines.map(x => h("p", {}, x))); }).catch(() => {}).finally(() => { clearTimeout(late); wait.remove(); });
}

// What is still open from the last meeting of the same series, by the title of the call or what his calendar calls it. When nothing is, how that one began.
export function lastTime(id, hint) {
  const a = about({ hint }), m = a && [...meets.values()].filter(x => x.id !== id && x.notes && !gone(x.id) && about(x) === a).sort((x, y) => y.started - x.started)[0]; if (!m) return [];
  const today = nth(time() - 4 * 3600, book.off), open = promises([m]).filter(x => !x.done).sort((a, b) => (a.due ?? 1e9) - (b.due ?? 1e9)).slice(0, 3), at = day(m.started, m.off).replace(/^(Today|Yesterday)$/, x => x.toLowerCase());
  return [h("h2", {}, h("a", { href: "#m/" + m.id }, open.length ? `Still open ${at === "today" ? "from" : "since"} ${at}` : at === "today" ? "Earlier today" : `Last time, ${at}`)), !open.length ? h("p", {}, sentences(m.notes.summary)[0]) : h("ul", { className: "todo" }, open.map(({ a, his, due }) => h("li", {}, h("input", { type: "checkbox", "aria-label": `Done: ${his ? "" : `Waiting on ${a.who}: `}${a.what}`, onchange: () => { change(m.id, "todo/" + a.id, "done"); draw(); } }),
    h("div", { className: "p" }, !his && h("span", { className: "sr" }, `${a.who}: `), h("span", { className: "x" }, a.what)), h("span", { className: `due${due != null && due <= today + 1 ? " hot" : ""}` }, few(dueWord(a.due, due, today))), !his && facesOf(a.who))))];
}

async function count() { left = await waiting().catch(() => []); tell("waiting"); }
export const sending = () => left;
const anew = calm(() => { if (page) draw(); }); let last = "", on = "";  // the meeting last recorded here, and the one being recorded
hear("state", () => { const was = on; on = now?.meet || ""; last = on || last; if (now && was && was !== on && shown === was) go(`#rec/${on}`, true); });  // the laptop put it with another meeting
hear("state sent across", count); hear("state list line changed waiting next", anew); hear("meet", id => { if (id === shown) anew(); }); count();
setInterval(() => { if (page && !document.hidden) { words(); if (look(shown).stopped) anew(); } }, 5000);

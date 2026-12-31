// Hearing a meeting again, a minute at a time. Sound only ever starts when he presses Play.
import { h, clock } from "./page.js";
import { $, svg, I, say, go, button, short, AWAY } from "./ui.js";
import { tell } from "./book.js";
import { call, Offline } from "./link.js";

const audio = new Audio(); let cur = null, at0 = 0, open = false, line, from;  // from: where he pressed Play. Of two lines that begin together, that one is shown
let asks = 0, wait = false;  // a minute is on its way, and only the one asked for last counts
const quiet = () => { const n = 800, b = new DataView(new ArrayBuffer(44 + n)); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([o, v]) => b.setUint32(o, v)); b.setUint32(4, 36 + n, true); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return new Blob([b], { type: "audio/wav" }); };
const silent = new Set();  // meetings whose sound has been cleared away
export const heard = m => !m.untimed && !silent.has(m.id);

/** Shows a line of the transcript, with everything around it. */
export function toLine(m, t) {
  go(`#m/${m.id}/words`); setTimeout(() => near(t), 80);
}
/** The same where the words are in view already. `along`: the page goes there only if he was reading along. */
export const near = (t, along) => { const l = $(`.words [data-t="${t}"]`); mark(l, along); if (!along) l?.scrollIntoView({ block: "center" }); }, lineAt = (m, t) => (m.lines.findLast(l => l.t <= t + .5) || m.lines[0]).t;
let marked = null; const seen = l => { const r = l.getBoundingClientRect(), b = $("#page").getBoundingClientRect(); return r.bottom > b.top + 60 && r.top < b.bottom - 60; };
function mark(l, follow) {  // follow: what plays moves on, and the page goes with it as long as he is reading along
  if (l && l === marked && l.classList.contains("now")) return; const along = follow && l && marked?.isConnected && seen(marked);
  document.querySelectorAll(".words .now").forEach(x => x.classList.remove("now")); l?.classList.add("now"); marked = l; if (along && !seen(l)) l.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export async function play(m, t) {
  from = t;
  if (!wait && cur?.id === m.id && audio.duration && t >= at0 && t < at0 + audio.duration - .5) { audio.currentTime = t - at0; audio.play(); return bar(); }
  if (open) audio.pause(); else { open = true; audio.src = URL.createObjectURL(quiet()); audio.play().catch(() => {}); }  // iPhones only let sound start from a tap, so start it now and fill it in
  const mine = ++asks; cur = m; at0 = t; wait = true; bar();
  try { const c = await call("clip", { id: m.id, t, length: 60 }); if (mine !== asks) return; wait = false; URL.revokeObjectURL(audio.src); audio.src = URL.createObjectURL(new Blob([c.data], { type: "audio/mp4" })); at0 = c.t; audio.currentTime = Math.max(0, t - c.t); await audio.play(); }
  catch (e) {
    if (mine !== asks) return; wait = false;
    if (e.name !== "AbortError") { cur = null; if (/no longer here/.test(e.message)) { silent.add(m.id); toLine(m, (m.lines.find(l => l.t === t) || m.lines.findLast(l => l.t <= t + .5) || m.lines[0]).t); say("The sound is no longer here, so this is the line"); } else say(e instanceof Offline ? `${AWAY}, so this can't play` : e instanceof DOMException ? "This browser can't play the sound" : e.message); }
  }
  bar();
}
export const hush = () => { const was = cur; audio.pause(); cur = null; asks++; wait = false; bar(); if (was) tell("hand", { id: was.id }); };
/** What is playing: which meeting, where in it, and whether it can be heard at this moment. */
export const playing = () => cur && { id: cur.id, t: at0 + (wait ? 0 : audio.currentTime), on: !audio.paused, wait };
export const toggle = (m, t) => cur?.id !== m.id ? play(m, t) : wait ? null : audio.paused ? audio.play() : audio.pause();
let there = null;  // the meeting whose words are open, {m, t}: the bar is there before anything plays, and t is where it would begin
export const stand = (m, t = 0) => { there = m ? { m, t } : null; bar(); };
let drag = null;  // his finger is on the bar: it shows where he is, and the sound follows once he lets go
/** The one bar at the bottom. Beside its own words it can be dragged. Anywhere else it says what is playing, and leads there. */
function bar() {
  const b = $("#play"), m = cur || there?.m; b.hidden = !m; if (!m) return; const here = location.hash.startsWith("#m/" + m.id); b.classList.toggle("here", here); b.classList.toggle("idle", !cur); if (cur) tell("hand", playing());
  // Its parts are made once, since the time moves on four times a second, and one made anew under a finger would lose the press
  if (!b.firstChild) b.append(button("", () => !cur ? there && play(there.m, there.t) : audio.paused ? audio.play() : audio.pause()),
    h("input", { type: "range", min: 0, step: 1, "aria-label": "Place in the recording", oninput: e => { drag = +e.target.value; bar(); }, onchange: e => { const t = +e.target.value, m = cur || there.m; drag = null; tell("move", t); if ($(".words")) near(lineAt(m, t)); } }), button([h("span"), h("b")], () => toLine(cur || there.m, line?.t ?? there?.t ?? 0), { className: "line" }), button(svg(I.x), hush, { "aria-label": "Close" }));
  const t = drag ?? (cur ? at0 + (wait ? 0 : audio.currentTime) : there.t), [press, reach, words] = b.children, does = !cur || audio.paused ? "Play" : "Pause", on = m.lines.filter(l => l.t <= t + .3); line = on.findLast(l => l.e > t) || on.reduce((a, b) => a?.e > b.e ? a : b, null);  // while nobody speaks, the one that ended last
  if (cur && line && line.t !== from && line.t < from + .35) line = on.find(l => l.t === from && l.e > t) || line;
  if (press.ariaLabel !== does) { press.ariaLabel = does; press.replaceChildren(svg(does === "Play" ? I.play : I.pause)); } press.disabled = wait;
  reach.max = Math.max(1, Math.floor(m.length)); if (drag == null) reach.value = t; reach.style.setProperty("--at", `${Math.min(100, t / m.length * 100).toFixed(2)}%`); reach.ariaValueText = clock(t); words.children[0].textContent = short(m); words.children[1].textContent = clock(t);
  if (cur && here && drag == null) mark(line && $(`.words [data-t="${line.t}"]`), true);
}
addEventListener("hashchange", () => (cur || there) && bar());
for (const e of ["timeupdate", "play", "pause"]) audio.addEventListener(e, () => cur && bar());
audio.addEventListener("ended", () => { if (cur && !wait && at0 + audio.duration < cur.length - 1) play(cur, at0 + audio.duration); });

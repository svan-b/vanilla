// Hearing a meeting again, a minute at a time. Sound only ever starts when he presses Play.
import { h, clock } from "./page.js";
import { $, svg, I, say, go, button, AWAY } from "./ui.js";
import { call, Offline } from "./link.js";

const audio = new Audio(); let cur = null, at0 = 0, open = false, line, from;  // from: where he pressed Play. Of two lines that begin together, that one is shown
let asks = 0, wait = false;  // a minute is on its way, and only the one asked for last counts
const quiet = () => { const n = 800, b = new DataView(new ArrayBuffer(44 + n)); [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([o, v]) => b.setUint32(o, v)); b.setUint32(4, 36 + n, true); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return new Blob([b], { type: "audio/wav" }); };
const silent = new Set();  // meetings whose sound has been cleared away
export const heard = m => !m.untimed && !silent.has(m.id);

/** Shows a line of the transcript, with everything around it. */
export function toLine(m, t) {
  go(`#m/${m.id}/words`); setTimeout(() => { const l = $(`.words [data-t="${t}"]`); mark(l); l?.scrollIntoView({ block: "center" }); }, 80);
}
const mark = l => { document.querySelectorAll(".words .now").forEach(x => x.classList.remove("now")); l?.classList.add("now"); };

export async function play(m, t) {
  from = t;
  if (!wait && cur?.id === m.id && audio.duration && t >= at0 && t < at0 + audio.duration - .5) { audio.currentTime = t - at0; audio.play(); return bar(); }
  if (open) audio.pause(); else { open = true; audio.src = URL.createObjectURL(quiet()); audio.play().catch(() => {}); }  // iPhones only let sound start from a tap, so start it now and fill it in
  const mine = ++asks; cur = m; at0 = t; wait = true; bar();
  try { const c = await call("clip", { id: m.id, t, length: 60 }); if (mine !== asks) return; wait = false; URL.revokeObjectURL(audio.src); audio.src = URL.createObjectURL(new Blob([c.data], { type: "audio/mp4" })); at0 = c.t; audio.currentTime = Math.max(0, t - c.t); await audio.play(); }
  catch (e) {
    if (mine !== asks) return; wait = false;
    if (e.name !== "AbortError") { cur = null; if (/no longer here/.test(e.message)) { silent.add(m.id); toLine(m, t); say("The sound is no longer here, so this is the line"); } else say(e instanceof Offline ? `${AWAY}, so this can't play` : e instanceof DOMException ? "This browser can't play the sound" : e.message); }
  }
  bar();
}
export const hush = () => { audio.pause(); cur = null; asks++; wait = false; bar(); };
function bar() {
  const b = $("#play"); b.hidden = !cur; if (!cur) return;
  // The buttons are made once, since the time moves on four times a second, and one made anew under a finger would lose the press
  if (!b.firstChild) b.append(button("", () => audio.paused ? audio.play() : audio.pause()), button("", () => toLine(cur, line?.t), { className: "line" }), button(svg(I.x), hush, { "aria-label": "Close" }));
  const t = at0 + (wait ? 0 : audio.currentTime), [press, words] = b.children, does = audio.paused ? "Play" : "Pause"; const on = cur.lines.filter(l => l.t <= t + .3); line = on.findLast(l => l.e > t) || on.reduce((a, b) => a?.e > b.e ? a : b, null);  // while nobody speaks, the one that ended last
  if (line && line.t !== from && line.t < from + .35) line = on.find(l => l.t === from && l.e > t) || line;
  if (press.ariaLabel !== does) { press.ariaLabel = does; press.replaceChildren(svg(audio.paused ? I.play : I.pause)); } press.disabled = wait; words.replaceChildren(h("b", {}, clock(t)), " ", line ? line.text : "");
  if (location.hash.startsWith("#m/" + cur.id)) mark(line && $(`.words [data-t="${line.t}"]`));
}
for (const e of ["timeupdate", "play", "pause"]) audio.addEventListener(e, () => cur && bar());
audio.addEventListener("ended", () => { if (cur && !wait && at0 + audio.duration < cur.length - 1) play(cur, at0 + audio.duration); });

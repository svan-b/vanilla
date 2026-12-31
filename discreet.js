// Discreet: this device keeps quiet about Vanilla. It says itself what that does and what it can't do, and it never pretends to be something else.
import { h } from "./page.js";
import { $, say, button, sheet, close, wide } from "./ui.js";
import { book, hear, tell, unsent } from "./book.js";
import { db, time } from "./link.js";
import { face, hour } from "./dial.js";
import { now, host, phone, alive } from "./record.js";
import { shell, mac, handheld, toApp } from "./shell.js";
import { sending, lately } from "./rec.js";

/** What the app around this page is told: how the recording stands, for its small window, the icon by the clock and the lock screen. `left`: something still has to go to the laptop, so the page mustn't be put to sleep. */
let stand = ["", ""]; export const report = (clock = stand[0], trouble = stand[1]) => { stand = now ? [clock, trouble] : ["", ""]; toApp("state", { recording: !!now && !now.paused, paused: !!now?.paused, mute: !!now?.mute, line: !!now?.line, clock: stand[0], trouble: stand[1], left: sending().length + unsent() > 0, ...shell && { heard: !!now && alive(now) } }); };
let spoke = ["", 0];
/** Said on this page, and by the app around it when this page can't be seen. */
export function aloud(text, act, ms, label) { say(text, act, ms); if ((host || shell) && !(text === spoke[0] && Date.now() - spoke[1] < 60e3)) { spoke = [text, Date.now()]; toApp("say", { text, ...(label && { offer: label, stay: `${Math.round(ms / 1000)}` }) }); } }
/** The same with one thing to do about it, for as long as it shows. `taken` does it when he presses it in the small window. */
let offered = null; export function offer(text, label, act, ms = 20000) { const mine = { until: Date.now() + ms, go() { offered = null; $("#toast")?.remove(); act(); } }; offered = mine; spoke = ["", 0]; aloud(text, button(label, mine.go), ms, label); }
export const taken = () => { const o = offered; if (!o || Date.now() > o.until + 2000) return false; o.go(); return true; };

/** Something he can feel, so that he needn't look: once when it begins and when it ends, and harder when no sound arrives any more. Never in Discreet. */
export const buzz = lost => { if (discreet) return; navigator.vibrate?.(lost ? [200, 120, 200] : 40); if (handheld) toApp("buzz", { lost: !!lost }); };

export const keeps = host ? window.vanilla >= 2 : !!shell?.keeps;  // whether the app can leave its window out of a shared screen. One from before can't, and some versions of macOS don't let it
export let discreet = false; let known = false, leaks = false;  // `known`: he has read what it does. `leaks`: the window isn't left out, though it was asked for
const put = () => { document.body.classList.toggle("discreet", discreet); toApp("discreet", { on: discreet }); if (!discreet) leaks = false; tell("state"); };
export async function loadDiscreet() { const x = await db.get("kv", "discreet", 8000); known = x != null; discreet = !!x; put(); }
async function turn(on) { discreet = on; known = true; put(); aloud(`Discreet is ${on ? "on" : "off"}`); await db.put("kv", on, "discreet", 5000).catch(() => {}); }
const LEAKS = `${mac ? "macOS" : "Windows"} doesn't keep this window out of shared screens here. Share one window instead of the whole screen`;
export const leaking = () => discreet && leaks && LEAKS;
/** What the app around the page says about it, or passes on from its menu. */
export function askedOf(m) {
  if (m.type === "kept" && leaks === m.ok) { leaks = !m.ok; if (leaks && discreet) aloud(LEAKS); tell("state"); }
  if (m.type === "discreet") discreet || known ? turn(!discreet) : (toApp("front"), askDiscreet());  // from the icon by the clock
}
/** The switch. The first time it says what it does. `again`: only that. */
export function askDiscreet(again) {
  if (again !== true && (discreet || known)) return turn(!discreet);
  sheet(h("h2", {}, "Discreet"), ...(mac && !keeps ? ["Nothing pops up, Vanilla leaves the Dock, and the page goes dark while it records and you aren't using it", "It can't hide the signs by the clock, and this macOS may show the window in a shared screen. So share one window instead of the whole screen"]
    : keeps ? ["This window stays out of shared screens and screenshots, and nothing pops up that others in the call could see", `It can't hide its icon by the clock${mac ? "" : " or on the taskbar"}, the microphone sign, or your screen from someone beside you. Some meeting apps may still show it, so sharing one window is safer`]
    : host ? ["Nothing pops up", "This Windows app is an old one and can't keep its window out of a shared screen. Get the new one from Vanilla's page"]
    : phone ? ["While it records, the screen goes dark after a few seconds and only shows a clock. Tap it to see the page again, or hold a finger on it to read the last words", "It can't hide the microphone sign at the top of the screen"] : ["Nothing pops up on this page, and it goes dark while it records and you aren't using it", "A browser can't keep a page out of a shared screen. The app for Windows or the Mac can"]).map(t => h("p", {}, t)),
    h("p", {}, "Tell people you're recording unless you know you don't have to. An employer, a client or the law where they are may ask for it"),
    h("div", { className: "stack" }, !discreet && button("Turn on", () => { close(); turn(true); }, { className: "main" }), button("What to say", whatToSay), button(discreet ? "Close" : "Cancel", close)));
}
export function whatToSay() {
  const words = "I'd like to record this so I can take better notes. Is that all right with everyone?";
  sheet(h("h2", {}, "What to say"), h("p", { className: "quote" }, words), h("p", {}, "In Canada you may record a conversation you're part of. Many employers and clients ask you to tell people first, and in Germany, Argentina and about a dozen US states everyone has to agree"), h("div", { className: "row end" }, button("Copy", async () => { await navigator.clipboard.writeText(words); close(); say("Copied"); }), button("Close", close, { className: "main" })));
}

// ---- the dark page: a dim watch with the real time. While it records, a finger on it lights the last words, and nothing else does.
// It is a dialog of its own, so that nothing shows over it: no menu, no question, no message. They are there again when he taps.
const dark = $("#dark"), under = h("div", { id: "under" }); let still = 0, told = ["", false], shows = "", press = null, quick = false, lit = 0;
function paint() {  // only when something on it has changed
  const like = [Math.floor(time() / 60), !!now, wide.matches, ...told].join(); if (!dark.open || like === shows) return; shows = like;
  dark.replaceChildren(...[face(wide.matches ? 260 : 220, hour(time(), book.off), !!now && !told[1]), told[0] && h("p", { className: told[1] ? "bad" : "" }, told[0]), under].filter(Boolean));
}
export const lighten = () => { still = 0; if (dark.open) dark.close(); }, dim = () => { if (dark.open) return; shows = ""; if (!now) told = ["", false]; dark.showModal(); paint(); };
hear("dim", dim); setInterval(paint, 5000);
/** Once a second while it records. `note`: for the dark page, but nothing that has to keep it lit. */
export function dimmer(clock, trouble, note = "") {
  report(clock, trouble); told = [trouble || note, !!trouble];
  const reading = $("#ask").open || $(":popover-open") || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  still = trouble || document.hidden ? 0 : still + 1;
  if (discreet && !host && !(mac && keeps && !leaks) && still >= (reading ? 45 : 8)) dim(); paint();
}
for (const e of ["pointerdown", "keydown", "wheel", "input"]) addEventListener(e, () => { still = 0; }, { capture: true, passive: true });
const lens = e => {
  if (!now) return; if (!dark.classList.contains("lens")) under.replaceChildren(...lately().map(([who, text]) => h("div", {}, who && h("b", {}, who, " "), text)));
  dark.style.setProperty("--x", `${e.clientX}px`); dark.style.setProperty("--y", `${e.clientY - (e.pointerType === "mouse" ? 0 : 58)}px`); dark.classList.add("lens");  // above the finger, or that would lie on the words
};
dark.addEventListener("pointerdown", e => { press = [e.clientX, e.clientY, performance.now()]; quick = true; try { dark.setPointerCapture(e.pointerId); } catch {} lens(e); });
dark.addEventListener("pointermove", e => { if (press) { if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 10) quick = false; lens(e); } });
for (const e of ["pointerup", "pointercancel"]) dark.addEventListener(e, () => { if (e === "pointercancel" || !press || performance.now() - press[2] > 260) quick = false; press = null; dark.classList.remove("lens"); });
dark.addEventListener("click", e => { if (e.detail === 0 || quick) lighten(); });  // on the click, which comes last: closed any sooner, the same tap would press what lies beneath
dark.addEventListener("keydown", e => { if (/^(Enter| |Escape)$/.test(e.key)) { e.preventDefault(); lighten(); } });
// The second of two quick taps on it isn't meant for the page that has just come back, where Stop may lie under the finger
dark.addEventListener("close", () => { lit = Date.now(); dark.classList.remove("lens"); press = null; });
addEventListener("click", e => { if (e.pointerType === "touch" && Date.now() - lit < 350) { e.preventDefault(); e.stopPropagation(); } }, true);

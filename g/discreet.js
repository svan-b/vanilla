// Discreet: this device keeps quiet about Vanilla. It says itself what that does and what it can't do, and it never pretends to be something else.
import { h } from "./page.js";
import { $, say, button, sheet, close } from "./ui.js";
import { tell, unsent } from "./book.js";
import { db } from "./link.js";
import { now, host, phone } from "./record.js";
import { sending } from "./rec.js";

/** What the Windows app is told: how the recording stands, for its small window and the icon by the clock. `left`: something still has to go to the laptop, so the page mustn't be put to sleep. */
let stand = ["", ""]; export const report = (clock = stand[0], trouble = stand[1]) => { stand = now ? [clock, trouble] : ["", ""]; host?.postMessage({ type: "state", recording: !!now && !now.paused, paused: !!now?.paused, mute: !!now?.mute, line: !!now?.line, clock: stand[0], trouble: stand[1], left: sending().length + unsent() > 0 }); };
let spoke = ["", 0];
/** Said on this page, and in the Windows app's small window when this page can't be seen. */
export function aloud(text, act, ms, label) { say(text, act, ms); if (host && !(text === spoke[0] && Date.now() - spoke[1] < 60e3)) { spoke = [text, Date.now()]; host.postMessage({ type: "say", text, ...(label && { offer: label, stay: `${Math.round(ms / 1000)}` }) }); } }
/** The same with one thing to do about it, for as long as it shows. `taken` does it when he presses it in the small window. */
let offered = null; export function offer(text, label, act, ms = 20000) { const mine = { until: Date.now() + ms, go() { offered = null; $("#toast")?.remove(); act(); } }; offered = mine; aloud(text, button(label, mine.go), ms, label); }
export const taken = () => { const o = offered; if (!o || Date.now() > o.until + 2000) return false; o.go(); return true; };

export const keeps = !!host && window.vanilla >= 2;  // an app from before that can't leave its window out of anything
export let discreet = false; let known = false, leaks = false;  // `known`: he has read what it does. `leaks`: Windows doesn't leave the window out
const put = () => { document.body.classList.toggle("discreet", discreet); host?.postMessage({ type: "discreet", on: discreet }); if (!discreet) leaks = false; tell("state"); };
export async function loadDiscreet() { const x = await db.get("kv", "discreet", 8000); known = x != null; discreet = !!x; put(); }
async function turn(on) { discreet = on; known = true; put(); aloud(`Discreet is ${on ? "on" : "off"}`); await db.put("kv", on, "discreet", 5000).catch(() => {}); }
const LEAKS = "Windows doesn't keep this window out of shared screens here. Share one window instead of the whole screen";
export const leaking = () => discreet && leaks && LEAKS;
host?.addEventListener("message", ({ data: m }) => {
  if (m.type === "kept" && leaks === m.ok) { leaks = !m.ok; if (leaks && discreet) aloud(LEAKS); tell("state"); }
  if (m.type === "discreet") discreet || known ? turn(!discreet) : (host.postMessage({ type: "front" }), askDiscreet());  // from the icon by the clock
});
/** The switch. The first time it says what it does. `again`: only that. */
export function askDiscreet(again) {
  if (again !== true && (discreet || known)) return turn(!discreet);
  sheet(h("h2", {}, "Discreet"), ...(keeps ? ["This window stays out of shared screens and screenshots, and nothing pops up that others in the call could see", "It can't hide its icon by the clock or on the taskbar, the microphone sign, or your screen from someone beside you. Some meeting apps may still show it, so sharing one window is safer"]
    : host ? ["Nothing pops up", "This Windows app is an old one and can't keep its window out of a shared screen. Get the new one from Vanilla's page"]
    : phone ? ["While it records, the screen goes dark after a few seconds and only shows the time. Tap to see the page again", "It can't hide the microphone sign at the top of the screen"] : ["Nothing pops up on this page, and it goes dark while it records and you aren't using it", "A browser can't keep a page out of a shared screen. The Windows app can"]).map(t => h("p", {}, t)),
    h("p", {}, "Tell people you're recording unless you know you don't have to. An employer, a client or the law where they are may ask for it"),
    h("div", { className: "stack" }, !discreet && button("Turn on", () => { close(); turn(true); }, { className: "main" }), button("What to say", whatToSay), button(discreet ? "Close" : "Cancel", close)));
}
export function whatToSay() {
  const words = "I'd like to record this so I can take better notes. Is that all right with everyone?";
  sheet(h("h2", {}, "What to say"), h("p", { className: "quote" }, words), h("p", {}, "In Canada you may record a conversation you're part of. Many employers and clients ask you to tell people first, and in Germany, Argentina and about a dozen US states everyone has to agree"), h("div", { className: "row end" }, button("Copy", async () => { await navigator.clipboard.writeText(words); close(); say("Copied"); }), button("Close", close, { className: "main" })));
}

// ---- the dark page, on the device that is recording
// It is a dialog of its own, so that nothing shows over it: no menu, no question, no message. They are there again when he taps.
let still = 0; const dark = $("#dark");
export const lighten = () => { still = 0; if (dark.open) dark.close(); }, dim = () => { if (!dark.open) dark.showModal(); };
export function dimmer(clock, trouble) {  // once a second while it records
  report(clock, trouble);
  const reading = $("#ask").open || $(":popover-open") || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
  still = trouble || document.hidden ? 0 : still + 1;
  if (discreet && !host && still >= (reading ? 45 : 8)) dim();
  if (dark.open) dark.replaceChildren(h("p", { className: trouble ? "bad" : "" }, trouble || clock));
}
for (const e of ["pointerdown", "keydown", "wheel", "input"]) addEventListener(e, () => { still = 0; }, { capture: true, passive: true });
dark.addEventListener("click", lighten); dark.addEventListener("keydown", lighten);

// Small things every screen uses. Lists, menus and questions are drawn in the page itself, never by the system: what the system draws
// is a window of its own, and Discreet can't keep that out of a shared screen.
import { h, when, dated } from "./page.js";
import { book, meets } from "./book.js";

export const $ = s => document.querySelector(s);
export const svg = d => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content; };  // only ever our own drawings
export const I = {
  back: '<path d="M15 5l-7 7 7 7"/>', dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M6 12v8h12v-8"/>', plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M6 9l6 6 6-6"/>', tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
// Drawing a screen anew while a finger is on it would lose the press, and would shut a menu that is open. So it waits for both.
// The click comes a moment after the finger is lifted, so the wait starts over then. Whatever came in meanwhile is drawn once.
let down = false, timer = 0; const late = new Set();
const flush = anew => { if (anew) { clearTimeout(timer); timer = 0; } timer ||= setTimeout(() => { timer = 0; if (down || $(":popover-open")) return; const fs = [...late]; late.clear(); for (const f of fs) f(); }, 60); }, up = () => { down = false; flush(true); };
addEventListener("pointerdown", () => { down = true; }, true); for (const e of ["pointerup", "pointercancel"]) addEventListener(e, up, true);
addEventListener("blur", up); addEventListener("pointermove", e => { if (down && !e.buttons) up(); }, true);  // let go somewhere outside the window
addEventListener("toggle", () => flush(true), true);
export const calm = fn => () => { late.add(fn); flush(); };

export const here = location.hostname === "localhost", AWAY = here && window.chrome?.webview ? "Vanilla is starting again on this laptop" : "Your home laptop isn't answering";

// Times are shown as the clock read where the meeting was. The engine works the offset out, since browsers can be a law behind on it.
export const hm = (t, z = book.off) => when(t, { hour: "numeric", minute: "2-digit" }, z);
const nth = (t, z = book.off) => Math.floor((t + z * 60) / 86400), year = t => when(t, { year: "numeric" }, book.off);
export const today = () => nth(Date.now() / 1000);
const old = t => year(t) !== year(Date.now() / 1000);
export const date = (t, z = book.off) => dated(t, z, false, old(t));
export const day = (t, z = book.off) => { const d = nth(t, z), now = today(); return d === now ? "Today" : d === now - 1 ? "Yesterday" : dated(t, z, true, old(t)); };

let unseen = null;  // said while the page was dark: it waits until he looks again
export function say(text, act, ms = 6000) {
  if ($("#dark").open) { unseen = [text, act, ms]; return; }
  $("#toast")?.remove(); const t = h("div", { id: "toast", role: "status" }, h("span", {}, text), act); document.body.append(t); setTimeout(() => t.remove(), ms);
}
$("#dark").addEventListener("close", () => { const x = unseen; unseen = null; if (x) say(...x); });
export const button = (label, onclick, more = {}) => h("button", { type: "button", onclick, ...more }, label);

export function sheet(...kids) { const d = $("#ask"); d.replaceChildren(h("div", {}, ...kids)); if (!d.open) d.showModal(); return d; }
export const close = () => $("#ask").close();
/** A question with a box to answer in. `done` gets the answer, `none` is for an empty one. */
export function ask({ title, text, value = "", placeholder = "", yes = "Save", known = [], done, none = () => {} }) {
  const box = h("input", { value, placeholder, "aria-label": title, autocomplete: "off", spellcheck: false, oninput: () => draw() }), list = h("div", { className: "known" });
  const give = v => { close(); v.trim() ? done(v.trim()) : none(); };
  const draw = () => { const q = box.value.trim().toLowerCase(); list.replaceChildren(...known.filter(k => k.toLowerCase() !== q && (!q || k.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || k.toLowerCase().startsWith(q))).slice(0, 5).map(k => button(k, () => give(k)))); };
  sheet(h("form", { method: "dialog", onsubmit: e => { e.preventDefault(); give(box.value); } }, h("h2", {}, title), text && h("p", {}, text), box, known.length > 0 && list, h("div", { className: "row end" }, button("Cancel", close), h("button", { className: "main" }, yes)))); draw(); box.focus(); box.select();
}
/** A list to choose one thing from: [[value, label]]. */
export function choice(label, options, value, pick) {
  const id = "list-" + label.replace(/\W+/g, "-").toLowerCase(), shown = h("span", {}, options.find(([v]) => v === value)?.[1] || "");
  const menu = h("div", { className: "menu", popover: "auto", role: "listbox", "aria-label": label }, options.map(([v, text]) => button(text, () => { menu.hidePopover(); if (v !== value) { value = v; shown.textContent = text; pick(v); } }, { role: "option", ariaSelected: String(v === value) })));
  const open = button([shown, svg(I.down)], () => popup(menu, open), { className: "choice", id, "aria-label": label, "aria-haspopup": "listbox" }); return h("div", { className: "pick" }, open, menu);
}
/** Opens a menu under what was pressed, or above it when there is no room below. */
export function popup(menu, by) {
  if (menu.matches(":popover-open")) return menu.hidePopover();
  menu.showPopover(); const r = by.getBoundingClientRect(), m = menu.getBoundingClientRect(), below = r.bottom + 6 + m.height < innerHeight;
  menu.style.top = `${Math.max(8, below ? r.bottom + 6 : r.top - m.height - 6)}px`; menu.style.left = `${Math.max(8, Math.min(innerWidth - m.width - 8, r.width > m.width ? r.left : r.right - m.width))}px`;
}
/** A round button with a menu behind it: [[label, what it does]]. */
export function dots(items, label = "More") {
  const menu = h("div", { className: "menu", popover: "auto" }, items.filter(Boolean).map(([k, f]) => button(k, () => { menu.hidePopover(); f(); })));
  const open = button(svg(I.dots), () => popup(menu, open), { className: "quiet more", "aria-label": label }); return [open, menu];
}
export const back = (to = "#") => h("a", { href: to, className: "back quiet", "aria-label": "Back" }, svg(I.back));
/** What was opened may lie below the edge: brings it into view, but never at the cost of the line it belongs to. */
export function shown(box) {
  const w = box?.querySelector(".why"), of = w?.previousElementSibling; if (!of) return; w.scrollIntoView({ block: "nearest" });
  if (of.getBoundingClientRect().top < box.getBoundingClientRect().top + parseFloat(getComputedStyle(box).scrollPaddingTop || 0)) of.scrollIntoView({ block: "start" });
}
/** Opens a page. `instead`: in place of the one that shows now, so that Back doesn't lead there again. */
export const go = (to, instead) => { if (instead) history.replaceState(null, "", to); if ((location.hash || "#") === to) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = to; };
/** For something to press that isn't a button: Enter and the space bar press it too. */
export const pressed = f => e => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); f(); } };

export const yours = name => /^(iPhone|iPad|Android)$/.test(name || "") ? `your ${name}` : name || "another device";
export const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
export const listed = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/** Everyone named in his meetings, the people of meetings like this one first. */
export function people(m) {
  const n = new Map(); for (const x of meets.values()) for (const v of Object.values(x.voices || {})) if (!/^(You|Speaker \d+)$/.test(v) && v !== book.owner) n.set(v, (n.get(v) || 0) + (m && about(x) && about(x) === about(m) ? 1000 : 1));
  return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}
/** What a call was about, from the title of its window: the same words mean the same series of meetings. Plain ones say nothing. */
/** Do two windows' names mean the same call? null: they don't tell. A Meet without a name still has its code. */
export function same(a, b) {
  const x = about({ hint: a }), y = about({ hint: b }), code = s => (s || "").match(/\b[a-z]{3}-[a-z]{4}-[a-z]{3}\b/i)?.[0].toLowerCase(), i = code(a), j = code(b);
  return x && y ? x === y : i && j ? i === j : null;
}
export function about(m) {
  const s = (m?.hint || "").replace(/^File: .*/, "").replace(/ [|–—-] (Microsoft Teams|Zoom|Webex|Google Meet|Slack|Huddle)\b.*$/i, "").replace(/^(Google )?Meet(ing)?( with)?\s*[-–—:|]\s*/i, "").replace(/^\(\d+\)\s*/, "").trim();
  return !s || /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(s) || /^(google |microsoft )?(meet|meeting|zoom( meeting| workplace)?|teams( meeting)?|webex( meeting)?|huddle|call|a window|meeting (now|in .*))$/i.test(s) ? "" : s.toLowerCase();
}

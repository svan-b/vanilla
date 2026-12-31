// Small things every screen uses. Lists, menus and questions are drawn in the page itself, never by the system: what the system draws
// is a window of its own, and Discreet can't keep that out of a shared screen.
import { h, when, dated, named, clock, linesOf, UNDER } from "./page.js";
import { book, meets, tell, hear, gone } from "./book.js";
import { handheld, toApp } from "./shell.js";

export const $ = s => document.querySelector(s);
export const svg = d => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content; };  // only ever our own drawings
export const I = {
  back: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>', dots: '<path class="dots" d="M6 12h.01M12 12h.01M18 12h.01"/>', play: '<path class="solid" d="M8.5 6v12l9.5-6Z"/>', pause: '<path class="dots" d="M9 6.5v11M15 6.5v11"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  up: '<path d="M12 18.5V6M6.5 11 12 5.5l5.5 5.5"/>', share: '<path d="M12 15V4M8 7.5l4-4 4 4M6 12v8h12v-8"/>', plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M6 9l6 6 6-6"/>', tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  eye: '<path d="M4 10c4 5 12 5 16 0M7 13.3l-1.6 2.4M12 14.6v2.9M17 13.3l1.6 2.4"/>', pen: '<path d="m5 19 1-4L16 5l3 3L9 18Z"/>', phone: '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 6.2 2 2 0 0 1 6.5 4Z"/>',
  mic: '<rect x="9.2" y="3.5" width="5.6" height="10.5" rx="2.8"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21"/>', off: '<rect x="9.2" y="3.5" width="5.6" height="10.5" rx="2.8"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21M4.5 4.5l15 15"/>', keys: '<path class="dots" d="M7 6h.01M12 6h.01M17 6h.01M7 12h.01M12 12h.01M17 12h.01M7 18h.01M12 18h.01M17 18h.01"/>', say: '<path d="M4.5 6h15v10h-8L7.5 19.5V16h-3Z"/>', what: '<path d="M8.4 9a3.7 3.7 0 1 1 5.4 3.3c-1.2.7-1.8 1.4-1.8 2.7"/><path class="dots" d="M12 18.6h.01"/>', again: '<path d="M19 12.5a7 7 0 1 1-2-5.4M19.3 3.8v4h-4"/>', folder: '<path d="M4 18V6.8A1.8 1.8 0 0 1 5.8 5h3.7l2 2.3h6.7A1.8 1.8 0 0 1 20 9.1V18a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 18Z"/>', bin: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7"/>', people: '<circle cx="9.5" cy="8.5" r="3.5"/><path d="M3.5 19c.6-3.2 3-5 6-5s5.4 1.8 6 5M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 14.6c1.5.8 2.4 2.3 2.6 4.4"/>',
};
/** Room for the list beside the page. */
export const wide = matchMedia("(min-width: 760px)");
/** The colour of the bar around the page: dark where the page is. Without one it is the ground's own. The iPhone app writes the time in white over what is dark, and on an iPad its strip always is. */
let under; export const tone = (c = handheld && wide.matches ? "#1a1b1d" : "") => { document.querySelectorAll("meta[name=theme-color]").forEach((m, i) => { m.content = c || ["#f2f2f2", "#0f1011"][i]; }); if (handheld && under !== !!c) toApp("tone", { dark: under = !!c }); };
// Drawing a screen anew while a finger is on it would lose the press, and would shut a menu that is open. So it waits for both.
// The click comes a moment after the finger is lifted, so the wait starts over then. Whatever came in meanwhile is drawn once.
let down = false, timer = 0; const late = new Set();
const flush = anew => { if (anew) { clearTimeout(timer); timer = 0; } timer ||= setTimeout(() => { timer = 0; if (down || $(":popover-open")) return; const fs = [...late]; late.clear(); for (const f of fs) f(); }, 60); }, up = () => { down = false; flush(true); };
addEventListener("pointerdown", () => { down = true; }, true); for (const e of ["pointerup", "pointercancel"]) addEventListener(e, up, true);
addEventListener("blur", up); addEventListener("pointermove", e => { if (down && !e.buttons) up(); }, true);  // let go somewhere outside the window
addEventListener("toggle", () => flush(true), true);
export const calm = fn => () => { late.add(fn); flush(); };

export const here = location.hostname === "localhost" && location.protocol === "http:", AWAY = here && window.chrome?.webview ? "Vanilla is starting again on this computer" : "Your home computer isn't answering";

// Times are shown as the clock read where the meeting was. The engine works the offset out, since browsers can be a law behind on it.
export const hm = (t, z = book.off) => when(t, { hour: "numeric", minute: "2-digit" }, z);
const nth = (t, z = book.off) => Math.floor((t + z * 60) / 86400), year = t => when(t, { year: "numeric" }, book.off);
export const today = () => nth(Date.now() / 1000);
const old = t => year(t) !== year(Date.now() / 1000);
export const date = (t, z = book.off) => dated(t, z, false, old(t));
export const day = (t, z = book.off) => { const d = nth(t, z), now = today(); return d === now ? "Today" : d === now - 1 ? "Yesterday" : d < now && d > now - 7 ? when(t, { weekday: "long" }, z) : dated(t, z, true, old(t)); };

let unseen = null;  // said while the page was dark: it waits until he looks again
export function say(text, act, ms = 6000) {
  if ($("#dark").open) { unseen = [text, act, ms]; return; }
  $("#toast")?.remove(); const t = h("div", { id: "toast", className: "panel", role: "status" }, h("span", {}, text), act); document.body.append(t); setTimeout(() => t.remove(), ms);
}
$("#dark").addEventListener("close", () => { const x = unseen; unseen = null; if (x) say(...x); });
export const button = (label, onclick, more = {}) => h("button", { type: "button", onclick, ...more }, label);
/** The box at the foot of a page to ask in. It is made once, so that he can go on typing in it while the answer to the last question comes in. */
export function askBar(label, send) {
  const q = h("input", { placeholder: label, "aria-label": label, enterKeyHint: "send", autocomplete: "off" }), said = h("div", { className: "said", role: "status" });
  return { said, bar: h("form", { className: "askbar", onsubmit: e => { e.preventDefault(); const x = q.value.trim(); if (x) { q.value = ""; send(x); } } }, said, h("div", {}, q, h("button", { "aria-label": "Ask" }, svg(I.up)))) };
}
/** The way back from what was just done, for the line that says so. */
export const undone = f => button("Undo", () => { $("#toast")?.remove(); f(); });

export function sheet(...kids) { const d = $("#ask"); d.replaceChildren(h("div", {}, ...kids)); if (!d.open) d.showModal(); return d; }
export const close = () => $("#ask").close();
/** A question with a box to answer in. `done` gets the answer, `none` is for an empty one. */
export function ask({ title, text, value = "", placeholder = "", yes = "Save", known = [], done, none = () => {} }) {
  const box = h("input", { value, placeholder, "aria-label": title, autocomplete: "off", spellcheck: false, oninput: () => draw() }), list = h("div", { className: "known" });
  const give = v => { close(); v.trim() ? done(v.trim()) : none(); };
  const draw = () => { const q = box.value.trim().toLowerCase(); list.replaceChildren(...known.filter(k => k.toLowerCase() !== q && (!q || k.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || k.toLowerCase().startsWith(q))).slice(0, 5).map(k => button(k, () => give(k)))); };
  sheet(h("form", { method: "dialog", onsubmit: e => { e.preventDefault(); give(box.value); } }, h("h2", {}, title), text && h("p", {}, text), box, known.length > 0 && list, h("div", { className: "row end" }, button("Cancel", close), h("button", { className: "main" }, yes)))); draw(); box.focus(); box.select();
}
/** A list to choose one thing from: [[value, label]]. With `under` it is a row of a card: what it is, those words under it, and what was chosen at the right. */
export function choice(label, options, value, pick, under) {
  const id = "list-" + label.replace(/\W+/g, "-").toLowerCase(), shown = h("span", {}, options.find(([v]) => v === value)?.[1] || "");
  const menu = h("div", { className: "menu", popover: "auto", role: "listbox", "aria-label": label }, options.map(([v, text]) => button(text, () => { menu.hidePopover(); if (v !== value) { value = v; shown.textContent = text; pick(v); } }, { role: "option", ariaSelected: String(v === value) })));
  const open = button([shown, svg(I.down)], () => popup(menu, open), { className: "choice", id, "aria-label": label, "aria-haspopup": "listbox" }); return under ? h("div", { className: "pick line" }, h("label", {}, h("span", {}, label, h("small", {}, under)), open), menu) : h("div", { className: "pick" }, open, menu);
}
/** Opens a menu under what was pressed, or above it when there is no room below. */
export function popup(menu, by) {
  if (menu.matches(":popover-open")) return menu.hidePopover();
  menu.showPopover(); const r = by.getBoundingClientRect(), m = menu.getBoundingClientRect(), below = r.bottom + 6 + m.height < innerHeight;
  menu.style.top = `${Math.max(8, below ? r.bottom + 6 : r.top - m.height - 6)}px`; menu.style.left = `${Math.max(8, Math.min(innerWidth - m.width - 8, r.width > m.width ? r.left : r.right - m.width))}px`;
}
/** Puts a menu behind a button: [[label, what it does, a drawing or a face, whether it is the one chosen]]. */
export function behind(open, items) {
  const menu = h("div", { className: "menu", popover: "auto" }, items.filter(Boolean).map(([k, f, icon, on]) => button([typeof icon === "string" ? svg(icon) : icon, k], () => { menu.hidePopover(); f(); }, { "aria-pressed": on == null ? null : String(on) })));
  open.ariaHasPopup = "menu"; open.addEventListener("click", () => popup(menu, open)); return [open, menu];
}
export const dots = (items, label = "More") => behind(button(svg(I.dots), null, { className: "quiet more", "aria-label": label }), items);
let from = "#"; export const came = to => { from = to; };  // the page he opened this one from
export const back = (to = from) => h("a", { href: to, className: "back quiet", "aria-label": "Back" }, svg(I.back));
/** The closed eye: one press and nothing can be read any more. It is on every page. */
export const eye = () => button(svg(I.eye), () => tell("dim"), { className: "quiet eye", "aria-label": "Hide everything" });
/** The line on top of a page: the way back, unless `to` is null, a name, and what can be done there. */
export const head = (to, title, ...acts) => h("div", { className: "head" }, to !== null && back(to), title && h("b", {}, title), h("div", { className: "acts" }, acts, eye()));
/** The words behind a point, in the order they were said. */
export const bits = (m, p, most = 9) => linesOf(p).slice().sort((a, b) => a - b).map(i => m.lines[i - 1]).filter(Boolean).slice(0, most).map(l => h("div", { className: "bit" }, h("p", {}, h("b", {}, m.voices[l.v]), !m.untimed && [" ", h("time", {}, clock(l.t))]), h("q", {}, l.text), l.over && h("small", {}, UNDER)));
/** Draws a page or a list again without losing where he was: how far down, and what he had reached with the keyboard. */
export function anew(box, fn) {
  const at = box.scrollTop, f = document.activeElement, of = box.contains(f) && f.closest("[data-id]"), parts = e => [e, ...e.querySelectorAll("button, input, [tabindex], a")], n = of ? parts(of).indexOf(f) : -1; fn(); box.scrollTop = at;
  if (n >= 0) { const e = [...box.querySelectorAll("[data-id]")].find(e => e.dataset.id === of.dataset.id); if (e) parts(e)[n]?.focus({ preventScroll: true }); }
}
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
/** What a meeting is called where there is little room: "Northgate weekly: covenant and the audit" is Northgate weekly. */
export const short = m => m.title.split(": ")[0];
/** A first name is enough, unless somebody else in that meeting has the same one. */
export const first = (who, m) => { const all = [...new Set(Object.values(m.voices))]; return who.split(/(, | and | & )/).map(x => { const f = x.split(" ")[0]; return all.includes(x) && named(x) && !/^(Dr|Mr|Mrs|Ms|Prof|The)\b/.test(x) && all.filter(v => v.split(" ")[0] === f).length < 2 ? f : x; }).join(""); };
/** For a promise that follows a name, "Marcus to get the term sheet back": it starts with a small letter, unless its first word is a name itself. */
export const low = (s, m) => { const w = s.split(/[\s'’,.]/)[0]; return [m.owner, ...Object.values(m.voices)].some(n => (n || "").split(" ").includes(w)) || /^(\p{Lu}.*\p{Lu}|I$|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$|(January|February|March|April|June|July|August|September|October|November|December)$)/u.test(w) ? s : s.charAt(0).toLowerCase() + s.slice(1); };
/** A day in as few letters as it takes: "Fri", "8 Jan". Under a heading that says the day already, `under`, only the hour. */
export const brief = (word, under) => { const [d, ...at] = word.split(", "); return [d === under ? "" : d.replace(/^(\w{3})\w*day$/, "$1").replace(/^(\d+ \p{L}{3})\p{L}*$/u, "$1"), ...at].filter(Boolean).join(", "); };
/** Two or three names as they are, and of more than that how many. */
export const few = (xs, most = 3) => xs.length > most ? `${xs.slice(0, most - 1).join(", ")} and ${xs.length - most + 1} more` : listed(xs);
export const listed = xs => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

// Everybody has a face: their letters, in a colour worked out from the name, so it is the same in every meeting and on every device. The letters are drawn, and are in no text he copies.
const met = new WeakMap(), whole = xs => xs.map(n => [...n]); hear("meet", id => { const m = meets.get(id); if (m) met.delete(m); });
export const tint = n => `c${[...n].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 9973, 7) % 7}`;
export const initials = n => { const x = n.match(/^Speaker (\d+)$/); if (x) return x[1]; const w = whole(n.replace(/^(Dr|Mr|Mrs|Ms|Prof|The)\.? /, "").split(/[\s-]+/).filter(s => /^\p{L}/u.test(s))); return (w.length > 1 ? w[0][0] + w.at(-1)[0] : (w[0] || [...n])[0] || "").toUpperCase(); };
export const face = (n, letters = initials(n)) => h("span", { className: `av ${n === "You" ? "me" : tint(n)}`, "data-n": letters, "aria-hidden": "true" });
/** The others in a meeting: those with a name first, and of them whoever said most. */
export function crowd(m) {
  let ns = met.get(m); if (ns) return ns; const said = {}; for (const l of m.lines || []) { const n = m.voices[l.v]; said[n] = (said[n] || 0) + l.text.length; }
  ns = [...new Set(Object.values(m.voices || {}))].filter(n => n !== "You" && n !== m.owner).sort((a, b) => named(b) - named(a) || (said[b] || 0) - (said[a] || 0)); met.set(m, ns); return ns;
}
/** One round picture for a meeting: whoever was there, or the two who said most. */
export function faces(m) {
  const all = crowd(m), known = all.filter(named); if (!known.length) return h("span", { className: "av some", "aria-hidden": "true" }, svg(all.length ? I.people : I.mic));
  return known.length < 2 ? face(known[0]) : h("span", { className: "avs", "aria-hidden": "true" }, known.slice(0, 2).map(n => face(n, [...initials(n)][0])));
}
/** The faces of whoever promised something, which can be two of them. */
export const facesOf = who => { const ns = who.split(/, | and | & /).filter(Boolean); return ns.length < 2 ? face(ns[0] || who) : h("span", { className: "crowd", "aria-hidden": "true" }, ns.slice(0, 2).map(n => face(n))); };

/** What his meetings are filed under, each with its meetings, the last one first: a deal, a client, a case. The names in the meetings are the only list there is. */
export function projects() { const all = new Map(); for (const m of [...meets.values()].filter(m => m.notes?.about?.length && !gone(m.id)).sort((a, b) => b.started - a.started)) for (const n of m.notes.about) all.has(n) ? all.get(n).push(m) : all.set(n, [m]); return all; }
export const projectAt = n => "#projects/" + encodeURIComponent(n);
/** A project has its letters on a square, where a person's are on a round. */
export const tile = n => h("span", { className: `av tile ${tint(n)}`, "data-n": initials(n), "aria-hidden": "true" });

/** Everyone named in his meetings, the people of meetings like this one first. */
export function people(m) {
  const n = new Map((m?.booked || []).flatMap(e => e.who).map(v => [v, 2000])); for (const x of meets.values()) for (const v of Object.values(x.voices || {})) if (!/^(You|Speaker \d+)$/.test(v) && v !== book.owner) n.set(v, (n.get(v) || 0) + (m && about(x) && about(x) === about(m) ? 1000 : 1));
  return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k);
}
/** Do two windows' names mean the same call? null: they don't tell. A Meet without a name still has its code. */
export function same(a, b) {
  const x = about({ hint: a }), y = about({ hint: b }), code = s => (s || "").match(/\b[a-z]{3}-[a-z]{4}-[a-z]{3}\b/i)?.[0].toLowerCase(), i = code(a), j = code(b);
  return x && y ? x === y : i && j ? i === j : null;
}
/** What a call is called, from the title of its window. Plain ones say nothing. */
export function called(hint) {
  const s = (hint || "").replace(/^File: .*/, "").replace(/ [|–—-] (Microsoft Teams|Zoom|Webex|Google Meet|Slack|Huddle)\b.*$/i, "").replace(/^(Google )?Meet(ing)?( with)?\s*[-–—:|]\s*/i, "").replace(/^\(\d+\)\s*/, "").trim();
  return !s || /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(s) || /^(google |microsoft )?(meet|meeting|zoom( meeting| workplace)?|teams( meeting)?|webex( meeting)?|huddle|call|a window|meeting (now|in .*))$/i.test(s) ? "" : s;
}
/** What it is in his calendar, when only one thing there can be it. */
export const planned = m => (m?.booked || []).find(e => !e.own && !e.or);
/** What it was about: the same words mean the same series of meetings. */
export const about = m => (called(m?.hint) || called(planned(m)?.title)).toLowerCase();

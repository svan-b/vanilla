// The small window of the Mac app: the clock, and a line to write on, for while the big one is put away. Whatever he has to know is told here too, and
// nothing else ever pops up. The app holds the window (apple/Mac/Small.swift) and says how things stand; what shows, and how big it is, is decided here.
const box = document.getElementById("box"), post = (type, more) => window.webkit?.messageHandlers?.small?.postMessage({ type, ...more });
let on = false, paused = false, mute = false, line = false, clock = "", trouble = "", quiet = false, kept = true, seen = false;  // as the app says it
let said = "", until = 0, offer = "", does = "", near = false, over = false;  // a message, how long it stays, and the button beside it. `near`: also while he can see the big window. `over`: the pointer lies on this one
let open = false, closed = false, noted = 0, fresh = 0, words = "", loud = 0, was = "", grip = null;
const h = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const svg = (size, inside) => { const t = document.createElement("template"); t.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${inside}</svg>`; return t.content.firstChild; };
const at = (r, turn) => { const a = (turn - .25) * 2 * Math.PI; return `${(14 + r * Math.cos(a)).toFixed(2)} ${(14 + r * Math.sin(a)).toFixed(2)}`; };

/** A watch with a full turn for each hour. What has gone is ink, and the hand moves with the voices. */
function dial() {
  const [m, s] = clock.split(":").slice(-2).map(Number), turn = ((m || 0) + (s || 0) / 60) / 60; let rest = "", done = "";
  for (let i = 0; i < 24; i++) { const mark = `M${at(9.5, i / 24)}L${at(11.5, i / 24)}`; if (i / 24 < turn) done += mark; else rest += mark; }
  return svg(28, `<path class="rest" d="${rest}"/><path class="done" d="${done}"/><path class="hand" d="M${at(9 - 4 * loud, turn)}L${at(12 + 1.5 * loud, turn)}"/>`);
}
const press = (what, text = "") => post("do", { what, text });
const button = (name, act, more) => h("button", { type: "button", textContent: name, onclick: act, ...more });
const away = (label, act) => { const b = h("button", { type: "button", className: "away", onclick: act }, svg(14, label === "Close" ? '<path d="M3 3l8 8M11 3l-8 8"/>' : '<path d="M2.500 7h9"/>')); b.setAttribute("aria-label", label); return b; };
const jot = () => { const x = words.trim(); words = ""; if (!x) return; noted = Date.now() + 3000; press("jot", x); };
const less = () => { jot(); open = false; draw(); };

/** What it shows now, or nothing. It takes no room when there is nothing to say and he can see the big window. */
function draw() {
  const ours = on || paused, now = Date.now(); if (until && now > until && !over && !box.matches(":hover")) { said = offer = ""; until = 0; near = false; }
  const text = !closed && trouble || said;
  const want = (kept || !quiet) && (open || said && (near || !seen) || !seen && !closed && (trouble || ours && (!quiet || now < fresh)));
  if (!want) { over = false; if (was) { was = ""; box.replaceChildren(); post("fit", { w: 0 }); } return; }
  const typing = document.activeElement?.tagName === "INPUT", parts = [];
  if (ours) parts.push(h("div", { className: "top" + (mute || paused ? " quiet" : "") }, dial(), h("time", { textContent: clock }), noted > now ? h("span", { textContent: "Jotted down" }) : mute ? h("span", { textContent: "Muted" }) : "", open ? away("Smaller", less) : text ? away("Close", shut) : ""));
  if (text) parts.push(h("div", { className: "text" }, h("p", { textContent: text, className: trouble && text === trouble ? "bad" : "" }), ours ? "" : away("Close", shut)));
  const row = []; if (offer && text === said) row.push(button(offer, () => { const what = does; said = offer = ""; press(what); draw(); }, { className: "main" })); if (paused && text === trouble && text) row.push(button("Carry on", () => press("on"), { className: "main" }));
  if (open && on) row.push(button(line ? "Hang up" : "Stop", () => { jot(); open = false; press("stop"); draw(); }, { className: "main" }), button(mute ? "Unmute me" : "Mute me", () => press("mute")));
  let field = open ? box.querySelector("input") || h("input", { placeholder: "Jot anything", autocomplete: "off", value: words, oninput: e => { words = e.target.value; }, onkeydown: e => { if (e.key === "Enter") less(); if (e.key === "Escape") { words = ""; less(); } } }) : null;
  if (field) { field.setAttribute("aria-label", "Jot anything"); parts.push(field); } if (row.length) parts.push(h("div", { className: "row" }, ...row));
  box.className = open || text ? "wide" : ""; box.replaceChildren(...parts); if (field && typing) field.focus();
  const { width: w, height: t } = box.getBoundingClientRect(), size = `${Math.ceil(w)} ${Math.ceil(t)}`; if (size !== was) { was = size; post("fit", { w: Math.ceil(w), h: Math.ceil(t) }); }
}
function shut() { if (said) { said = offer = ""; until = 0; } else closed = true; draw(); }

// It is drawn anew twice a second. A button made anew while he holds it down would lose the press, so then it waits
let down = false, missed = false, lift; const calm = () => { if (down) missed = true; else draw(); }, let_ = () => { down = false; if (missed) { missed = false; draw(); } };
addEventListener("pointerdown", e => { if (!e.target.closest?.("button")) return; down = true; clearTimeout(lift); lift = setTimeout(let_, 4000); }, true);
for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => { clearTimeout(lift); lift = setTimeout(let_, 60); }, true);  // the click comes a moment after

/** From the app. */
window.hear = m => {
  if ("seen" in m) seen = m.seen;
  if (m.type === "level") { loud = Math.min(1, Math.max(m.me, m.them) * 4); if (was && on) { const d = box.querySelector(".top svg"); d?.replaceWith(dial()); } return; }
  if (m.type === "over") over = m.on;
  if (m.type === "say") said = m.text, offer = m.offer || "", does = m.does || "", near = !!m.near, until = Date.now() + (m.stay || 8) * 1000;
  if (m.type === "state") {
    const before = on || paused; if (m.on && !on) { fresh = Date.now() + 5000; closed = false; said = offer = ""; } if (m.trouble !== trouble) closed = false;
    ({ on, paused, mute, line, trouble, quiet, kept } = m); clock = m.clock || clock;
    if (before && !on && !paused) { jot(); open = false; clock = ""; if (!said) said = "Stopped", until = Date.now() + 3000; }
  }
  calm();
};
setInterval(() => { if (was || until) calm(); }, 1000);

// He opens it by clicking it, and moves it by dragging it
box.addEventListener("pointerdown", e => { if (e.target.closest("button, input")) return; grip = { x: e.screenX, y: e.screenY, far: 0 }; box.setPointerCapture(e.pointerId); });
box.addEventListener("pointermove", e => {
  if (!grip) return; const x = e.screenX - grip.x, y = e.screenY - grip.y; if (!grip.far && Math.hypot(x, y) < 4) return;
  grip = { x: e.screenX, y: e.screenY, far: 1 }; post("move", { x, y });
});
box.addEventListener("pointerup", () => { const g = grip; grip = null; if (!g) return; if (g.far) post("moved"); else if (on && !open) { open = true; draw(); post("write"); box.querySelector("input")?.focus(); } else if (!on && !paused) press("open"); });

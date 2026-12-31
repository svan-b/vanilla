// One meeting: what came out of it, who does what, what was settled, and everything that was said.
import { h, clock, long, named, kept, linesOf, by, nobody, sentences, forHim, UNDER } from "./page.js";
import { $, svg, I, wide, hm, day, say, button, ask, sheet, close, dots, behind, head, go, yours, upper, few, people, projects, projectAt, tile, askBar, undone, about, calm, shown, pressed, bits, first, short, brief, face, facesOf, crowd, initials, tint, AWAY } from "./ui.js";
import { meets, book, change, bringBack, jots, gone, hear, tell } from "./book.js";
import { call, patient, time, newId, Offline } from "./link.js";
import { play, toLine, near, lineAt, heard, playing, toggle, hush, stand } from "./play.js"; import { talk, needle, pressedAt } from "./dial.js";
import { shareBox, stale, fresh } from "./give.js";
import { typed, dueOn, dueWord, nth } from "./todo.js";

export const STATE = { hearing: "Going through the recording", writing: "Writing the notes", waiting: "Transcript ready, notes to follow", failed: "Something went wrong", empty: "Nobody spoke" };
const view = { id: null };
let page;

export function meetPage(to, id, tab) {
  page = to; if (view.id !== id) Object.assign(view, { id, tab: "notes", open: null, edit: null, save: null, folds: new Map(), ask: null, list: false, given: 0, at: {}, hand: null, who: "", top: null, head: h("div", { className: "head" }), body: h("article", { onfocusout: () => setTimeout(() => { if (view.late && !typing()) draw(); }, 200) }), ...askBar("Ask about this meeting", q => question(id, q)) });
  const was = view.tab, now = tab === "words" ? "words" : "notes", at = page.scrollTop, stuck = rests(); if (now !== was) { view.at[was] = at; view.tab = now; view.top = null; }
  draw(); if (now !== was) page.scrollTop = view.at[now] ?? Math.min(at, stuck);  // the title stands above both, so what he turns to begins where he is
  stale(meets.get(id)).then(n => { if (n && view.id === id) { view.given = n; draw(); } });
}
export const leaveMeet = () => { if (page) { settle(); stand(null); } page = null; }, showing = () => page && view.id;
// He went on to something else with changed words still in a box: they are kept, and he can take that back.
function settle() { const undo = view.save?.(); view.save = view.edit = null; if (undo) say("Your change is kept", undone(undo)); }
/** Makes these changes to a meeting, [[key, value]], and gives what takes them back. */
function put(id, xs) { const mine = meets.get(id)?.mine || {}, was = xs.map(([k]) => [k, mine[k]?.[1] ?? null]); for (const [k, v] of xs) change(id, k, v); return xs.length > 0 && (() => { for (const [k, v] of was) change(id, k, v); }); }
// A change from another device is drawn at once, unless he is in the middle of typing here: a phone would put its keyboard away.
const BOX = "textarea, input:not([type=checkbox])", typing = () => { const a = document.activeElement; return view.body?.contains(a) && a.matches(BOX); };
const again = calm(() => { if (page && !gone(view.id)) typing() ? view.late = true : draw(); }); hear("day", again); hear("meet", id => { if (id === view.id) again(); }); wide.addEventListener("change", again);

// ---- where he is on the page. What stands at the top is noted as he scrolls, and is there again once the device is turned, since every line then breaks elsewhere
/** How far down the page the tabs come to rest at the top. They stick there, so where they stand of themselves has to be asked for. */
function rests() { const l = page.querySelector(".tabline"); if (!l) return 0; const top = parseFloat(getComputedStyle(l).top); l.style.position = "static"; const at = l.offsetTop; l.style.position = ""; return Math.max(0, at - top); }
const edge = () => page.getBoundingClientRect().top + parseFloat(getComputedStyle(page).scrollPaddingTop || 0);
let width = innerWidth, turned = 0, noting = 0;
$("#page").addEventListener("scroll", () => { if (!page || innerWidth !== width) return; clearTimeout(noting); noting = setTimeout(() => {
  if (!page || innerWidth !== width) return; const top = edge(), l = page.scrollTop > 8 && [...view.body.querySelectorAll("[data-id]")].find(e => e.getBoundingClientRect().bottom > top); view.top = l ? [l.dataset.id, l.getBoundingClientRect().top - top] : null;
}, 150); }, { passive: true });
const hold = () => { const [id, off] = page && view.top || [], l = id && [...view.body.querySelectorAll("[data-id]")].find(e => e.dataset.id === id); if (l) page.scrollTop += l.getBoundingClientRect().top - edge() - off; };
addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; turned = Date.now(); clearTimeout(noting); hold(); });

// Drawn anew each time. What he has typed stays, and so does the place of the cursor or of the keyboard.
const spot = e => [e.closest("[data-id]")?.dataset.id, e.tagName, e.getAttribute("aria-label") || e.textContent].join("|");
function draw() {
  const m = meets.get(view.id); if (!page || !m) return; if (view.who && !m.lines.some(l => m.voices[l.v] === view.who)) view.who = ""; const { body } = view, boxes = () => [...body.querySelectorAll(BOX)];
  if (view.head.parentElement !== page) page.replaceChildren(view.head, body, view.bar);
  view.late = false; const n = m.notes, words = m.lines.length > 0 && (view.tab === "words" || !n), at = page.scrollTop, a = body.contains(document.activeElement) && document.activeElement, on = a && spot(a), cursor = a && a.matches(BOX) && [a.selectionStart, a.selectionEnd];
  const had = new Map(boxes().filter(b => b.value !== b.defaultValue).map(b => [spot(b), b.value]));
  for (const d of body.querySelectorAll("[data-fold]")) if (d.open || d.dataset.was) view.folds.set(d.dataset.fold, d.open);  // a fold he never touched may still open by itself, once something in it is in doubt
  const [more, menu] = dots([["Change the title", () => rename(m), I.pen], n && ["Project", () => filed(m), I.folder], !/^File/.test(m.hint || "") && time() - m.started - (m.length || 0) < 3 * 3600 && ["Carry on recording", () => { change(m.id, "stop", null); tell("record", { meet: m.id, debrief: m.debrief }); }, I.mic], m.apart?.length > 0 && ["Two different meetings", () => apart(m), I.people], m.cut && meets.has(m.cut) && ["Put the two together again", () => rejoin(m.id), I.plus], m.lines.length > 0 && ["Write the notes again", () => call("again", { id: m.id }).then(() => say("Writing them again. Your changes stay")).catch(sorry), I.again], ["Delete", () => remove(m), I.bin]]);
  const tabs = h("div", { className: "tabs", role: "tablist" }, [["notes", "Notes"], ["words", "Transcript"]].map(([k, v]) => button(v, () => { settle(); view.open = null; go(`#m/${m.id}${k === "words" ? "/words" : ""}`); }, { role: "tab", ariaSelected: String((k === "words") === words), disabled: k === "notes" && !n })));
  view.head.replaceChildren(...head(undefined, "", (n || m.lines.length > 0) && button(svg(I.share), () => shareBox(m.id, words), { className: "quiet", id: "share", "aria-label": "Share" }), more, menu).childNodes);
  body.replaceChildren(...[cover(m), m.lines.length > 0 && h("div", { className: "tabline" }, tabs), state(m), words ? transcript(m) : n && notes(m)].flat(9).filter(Boolean));
  view.bar.hidden = !m.lines.length; view.bar.classList.toggle("off", words); answered(m); stand(words && heard(m) && m, view.hand || 0);
  for (const b of boxes()) { if (had.has(spot(b))) b.value = had.get(spot(b)); if (b.tagName === "TEXTAREA") grow(b); }
  const same = on && [...body.querySelectorAll("a, button, summary, input, textarea, [tabindex]")].find(e => spot(e) === on); if (same) { same.focus({ preventScroll: true }); if (cursor) same.setSelectionRange(...cursor); }
  if (view.edit && !body.querySelector("form.why")) settle();  // the notes were written anew meanwhile, and what he was changing isn't in them
  page.scrollTop = at; if (Date.now() - turned < 1000) hold();
}
/** The dark card on top: what it was called, when, who was there, and the watch that plays it. */
function cover(m) {
  const all = crowd(m), size = long(m), name = short(m), only = n => () => { view.who = n; go(`#m/${m.id}/words`); }, i = ["You", m.owner].find(n => n && m.lines.some(l => m.voices[l.v] === n));
  return h("div", { className: "hd panel" }, h("div", {}, h("h1", { onclick: () => { if (!getSelection().toString()) rename(m); } }, name, m.title !== name && h("i", {}, m.title.slice(name.length))), h("p", { className: "meta" }, `${day(m.started, m.off)} `, h("span", {}, hm(m.started, m.off)), size && [" · ", h("span", {}, size)], m.notes?.about?.length > 0 && h("span", { className: "of" }, m.notes.about.map((n, i) => [i ? " · " : h("i", {}, " · "), h("a", { href: projectAt(n) }, n)]))),
    all.length > 0 && m.lines.length > 0 && behind(button([h("span", { className: "crowd", "aria-hidden": "true" }, all.slice(0, 3).map(n => face(n))), h("span", {}, few(all.map(n => first(n, m))))], null, { className: "with" }),
      [["Everyone", only(""), I.people, !view.who], i && ["You", only(i), face("You", initials(m.owner || "You")), view.who === i], ...all.map(n => [n, only(n), face(n), view.who === n])])), player(m));
}
/** What it is filed under: a tap puts it there or takes it out again, and a name that is new makes a project of its own. */
function filed(m) {
  const on = () => meets.get(m.id)?.notes?.about || [], all = [...new Set([...on(), ...projects().keys()])], put = n => { change(m.id, "about", on().includes(n) ? on().filter(x => x !== n) : [...on(), n].slice(-3)); box.value = ""; list(); }, rows = h("div", { className: "stack pickto" });
  const list = () => { const q = box.value.trim().toLowerCase(); rows.replaceChildren(...all.filter(n => !q || n.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || n.toLowerCase().startsWith(q)).slice(0, 6).map(n => button([tile(n), h("span", {}, n), on().includes(n) && svg(I.tick)], () => put(n), { "aria-pressed": String(on().includes(n)) }))); };
  const box = h("input", { placeholder: all.length ? "Another one" : "A deal, a client or a case", "aria-label": "Name of a project", maxLength: 60, autocomplete: "off", spellcheck: false, oninput: list });
  list(); sheet(h("form", { method: "dialog", onsubmit: e => { e.preventDefault(); const v = box.value.replace(/\s+/g, " ").trim(), n = all.find(x => x.toLowerCase() === v.toLowerCase()) || v; if (n && !on().includes(n)) put(n); close(); } }, h("h2", {}, "Project"), rows, box, h("div", { className: "row end" }, h("button", { className: "main" }, "Done"))));
}
// ---- the watch is the player: its hand is where he is
const when_ = (m, p) => { const ts = linesOf(p).map(i => m.lines[i - 1]?.t).filter(t => t != null); return m.untimed || !ts.length ? null : Math.min(...ts); };
function player(m) {
  if (m.untimed || !m.lines.length) return null; const plays = playing(); if (plays?.id === m.id) view.hand = plays.t; const can = heard(m);
  const dial = talk(m, 132, { big: true, hand: view.hand }), step = by => move(Math.max(0, Math.min(m.length - 1, (view.hand || 0) + by)));
  const box = h("div", { className: can ? "player" : "player mute" }, dial, button([svg(I.play), h("time")], () => can && toggle(m, view.hand || 0), { onkeydown: e => { const by = { ArrowLeft: -10, ArrowRight: 10 }[e.key]; if (by) { e.preventDefault(); step(by); } } }));
  dial.addEventListener("click", e => { const t = pressedAt(e, dial, m.length / 60); if (t == null) return; move(t); if ($(".words")) near(lineAt(m, t)); }); hand(m, box); return box;
}
/** He puts the hand somewhere else. What plays goes on from there, and what doesn't stays silent. */
function move(t) { const m = page && meets.get(view.id), p = playing(); if (!m) return; view.hand = t; if (p?.id === m.id) p.on || p.wait ? play(m, t) : hush(); view.hand = t; hand(m); if ($(".words")) { stand(heard(m) && m, t); if (playing()?.id !== m.id) near(lineAt(m, t), true); } }
hear("move", move);
/** The hand, the time under Play, and whether it plays. Nothing else is drawn as it moves. */
function hand(m, box = $(".player")) {
  if (!box) return; const dial = box.querySelector(".dial"), b = box.querySelector("button"), p = playing(), on = p?.id === m.id && p.on, can = !box.classList.contains("mute"), does = !can ? "The sound is no longer here" : on ? "Pause" : "Play";
  dial.querySelector(".hand").setAttribute("d", view.hand == null ? "" : needle(dial.viewBox.baseVal.width, Math.min(view.hand, m.length), m.length / 60)); b.querySelector("time").textContent = view.hand == null || !can ? "" : clock(view.hand);
  if (b.ariaLabel !== does) { b.ariaLabel = does; b.disabled = !can; b.querySelector("svg")?.remove(); if (can) b.prepend(svg(on ? I.pause : I.play)); }
}
hear("hand", p => { const m = page && p.id === view.id && meets.get(p.id); if (m) { if (p.t != null) view.hand = p.t; hand(m); } });
const sorry = e => say(e instanceof Offline ? AWAY : upper(e.message));
/** One recording that was two meetings: the second one begins at `t`. Taken back, it is just as it was. */
async function split(m, t) { try { const r = await call("cut", { id: m.id, at: t, key: newId() }); say("They are two meetings now, and both are written up again", button("Undo", () => { $("#toast")?.remove(); rejoin(r.meet); }), 15000); } catch (e) { sorry(e); } }
async function rejoin(id) { try { const r = await call("cut", { id, back: true, key: newId() }); go("#m/" + r.meet); say("One meeting again"); } catch (e) { sorry(e); } }
/** Two recordings were taken for one meeting, and that was wrong. */
function apart(m) {
  const own = async p => { close(); try { const r = await call("join", { id: p.id }); say("They are two meetings now, and both are written up again", button("Open the other one", () => { $("#toast")?.remove(); go("#m/" + r.meet); }), 15000); } catch (e) { sorry(e); } };
  sheet(h("h2", {}, "Two different meetings"), h("p", {}, "Which part is a meeting of its own? Both are written up again. What you wrote or changed stays with the first"), h("div", { className: "stack" }, ...m.apart.map(p => button(`${upper(yours(p.name))}, from ${hm(p.at, m.off)}`, () => own(p))), button("Cancel", close)));
}
const ODD = "The notes didn't come out right", retry = (m, label = "Try again") => button(label, () => call("again", { id: m.id, ...(m.status !== "waiting" && m.why !== ODD && { sound: true }) }).then(() => say("Trying again")).catch(sorry));
function state(m) {
  const late = m.held && (m.held.s < 90 ? "A minute" : `${Math.round(m.held.s / 60)} minutes`), busy = (...x) => h("p", { className: "busy" }, x);
  return [m.status === "empty" && !/^File/.test(m.hint || "") && time() - m.started < 86400 ? h("div", { className: "notice" }, h("p", {}, "Nobody was heard. Say in half a minute what came of it"), h("div", { className: "row" }, button("Debrief", () => tell("debrief", { meet: m.id })))) : STATE[m.status] && busy(STATE[m.status], m.status === "waiting" && [`. ${m.why || "Claude couldn't write just now"}. It tries again by itself `, retry(m, "Try now")], m.status === "failed" && [`. ${m.why} `, retry(m)]),
    m.status === "ready" && m.why && busy(m.why === ODD ? "These are the notes from before. The new ones didn't come out right " : `Some new sound couldn't be added. ${m.why} `, retry(m)),
    m.held && h("div", { className: "notice" }, h("p", {}, `${late} came in from ${yours(m.held.name)} after you pressed Stop`), h("div", { className: "row" }, button("Add it", () => { change(m.id, "held", "add"); say("Adding it"); }), button("Let it go", () => change(m.id, "held", "drop")))),
    m.seam && m.status === "ready" && !m.mine?.whole?.[1] && h("div", { className: "notice" }, h("p", {}, `${m.seam.title} began at ${hm(m.started + m.seam.t, m.off)}`), h("div", { className: "row" }, button("Make it two meetings", () => split(m, m.seam.t)), button("Keep it as one", () => change(m.id, "whole", true)))),
    m.lost > 0 && busy(`About ${m.lost < 90 ? `${m.lost} seconds` : `${Math.round(m.lost / 60)} minutes`} of sound never reached your home computer`),
    m.check === "on" && m.notes && busy("Still being checked, about a minute"), m.check === "wait" && busy(`Not checked yet. ${m.stuck || "Claude couldn't do it just now"}. It tries again by itself`), m.check === "failed" && busy("These notes haven't been checked against the transcript"),
    view.given > 0 && h("div", { className: "notice" }, h("p", {}, `${view.given} put right after you copied ${view.given === 1 ? "it" : "them"}`), h("div", { className: "row" }, button("Share again", () => { fresh(m); view.given = 0; draw(); shareBox(m.id); }), button("Fine", () => { fresh(m); view.given = 0; draw(); })))];
}
const all = n => [...n.decisions, ...n.actions, ...n.questions, ...(n.figures || []), ...n.sections.flatMap(s => s.points)];
/** How well the notes were checked against what was said. It stands under them, with what was put right. */
function checked(m) {
  const c = m.notes.checked, some = (n, what) => n > 0 && `${n} ${what}`; if (!c || m.check || m.status !== "ready") return null;
  const what = [c.points < c.of ? `${c.points} of ${c.of} points checked` : c.of === 1 ? "1 point checked" : `All ${c.of} points checked`, some(c.fixed, "put right"), some(c.added, "added"), some([m.notes, ...kept(all(m.notes))].filter(p => p.doubt).length, "to hear for yourself")].filter(Boolean).join(", ");
  if (!c.changes?.length) return h("p", { className: "check" }, what);
  return [button([what, svg(I.down)], () => { view.list = !view.list; draw(); page.querySelector(".was")?.scrollIntoView({ block: "nearest" }); }, { className: "check", "aria-expanded": String(!!view.list) }), view.list && h("ul", { className: "was" }, c.changes.map(x => h("li", {}, h("del", {}, x.was), " ", x.now || (x.aside ? "Left out, as somebody asked" : "Left out, since nobody said it"))))];
}

// ---- the notes: what has to be done, what was settled, what is still open. Everything else is a tap away
const PLAIN = /^((by|on|this|next) )?((\w+day|tomorrow|today|tonight),? ?)?((the )?\d{1,2}(st|nd|rd|th)? ?(of )?(\p{L}{3,9})?|\p{L}{3,9} \d{1,2}(st|nd|rd|th)?)?(,? 20\d\d)?(,? ((at|by|before) )?(\d{1,2}(:\d\d)? ?([ap]m)?|noon|midday|midnight))?\.?$/iu;  // a deadline that is a day and nothing else
function notes(m) {
  const n = m.notes, todo = kept(n.actions), mine = todo.filter(a => forHim(m, a.who)), theirs = todo.filter(a => !forHim(m, a.who) && !nobody(a.who)), loose = todo.filter(a => nobody(a.who)), all_ = kept(n.decisions), settled = all_.filter(p => p.state !== "leaning"), marks = jots(m.id), old = (m.raw?.jot ?? (marks.length ? "" : m.jot) ?? "").trim();
  const asides = kept(n.aside).filter(p => !p.free), part = (name, items, look) => items.length > 0 && [h("h2", {}, name), h("ul", { className: look }, items)], unsure = (s, i) => n.doubt && n.doubt.includes(i) ? h("span", { className: "unsure" }, s) : s;
  const tick = a => {
    const his = forHim(m, a.who), d = a.due ? dueOn(a.due, m.started, m.off) : null, today = nth(time() - 4 * 3600, book.off), fits = (a.due || "").length < 23, more = d == null ? !fits : !PLAIN.test(a.due);  // at the edge the day as it is called now. Under the text what was said, when that says more
    const end = a.due && (fits || d != null) && h("span", { className: `due${!a.done && d != null && d <= today + 1 ? " hot" : ""}` }, d == null ? upper(a.due) : brief(dueWord(a.due, d, a.done ? -1e9 : today)));
    return point(m, "a", a, a.what, { sub: [a.who === "Everyone" && "Everyone", a.due && more && upper(by(a.due).slice(2)), a.state === "maybe" && "Not settled"].filter(Boolean).join(". "), said: !his && a.who, end: [end, !his && facesOf(a.who)],
      lead: h("input", { type: "checkbox", checked: !!a.done, "aria-label": `Done: ${his ? "" : `Waiting on ${a.who}: `}${a.what}`, onchange: e => { const was = a.todo || ""; change(m.id, "todo/" + a.id, e.target.checked ? "done" : ""); if (e.target.checked) say("Done", undone(() => change(m.id, "todo/" + a.id, was)), 8000); } }) });
  };
  // What others promised is one row where there is little room, with their faces on it. What is in doubt is never behind a fold, neither here nor under a heading
  if (!view.folds.has("theirs") && theirs.some(a => a.doubt)) view.folds.set("theirs", true);
  const many = mine.length > 0 && theirs.length > (wide.matches ? 6 : 2), unfolded = view.folds.get("theirs"), whose = [...new Set(theirs.flatMap(a => a.who.split(/, | and | & /)))], rest = many && h("li", { className: "others" }, button([h("span", { className: "crowd", "aria-hidden": "true" }, whose.slice(0, 3).map(n => face(n))), h("span", {}, `${theirs.length} for ${few(whose.map(n => first(n, m)))}`)], () => { view.folds.set("theirs", !unfolded); draw(); }, { className: "fold", "aria-expanded": String(!!unfolded) }));
  const firm = p => point(m, "d", p, p.text, { lead: h("span", { className: "lead" }, svg(I.tick)) }), loosely = (kind, p, text, sub) => point(m, kind, p, text, { sub, lead: h("span", { className: "lead ask", "aria-hidden": "true" }) });
  const plain = !all_.length && !todo.length;  // nothing came of it but what was said, so that comes first, and unfolded
  const summary = [h("h2", {}, "Summary"), h("div", { className: "about" }, point(m, "s", { id: "sum", text: n.summary, lines: n.lines, doubt: n.doubt }, sentences(n.summary).map((s, i) => [i > 0 && " ", unsure(s, i + 1)]), { tag: "div", look: "sum" }), n.sections.filter(s => kept(s.points).length).map(s => fold(s.heading, s.id || s.heading, plain || kept(s.points).some(p => p.doubt), h("ul", {}, kept(s.points).map(p => point(m, "t", p, p.text))))))];
  const folds = [names(m), asides.length > 0 && fold("Kept out of the notes", "aside", false, [h("p", {}, "Somebody asked for this to stay out. Only you see it here, and it isn't in anything you share but the sound"), h("ul", {}, asides.map(p => point(m, "x", p, p.text)))]),
    (marks.length > 0 || old) && fold("Your jottings", "jots", false, h("ul", {}, old && old.split("\n").filter(x => x.trim()).map(x => h("li", {}, h("div", { className: "p" }, x))), marks.map(j => h("li", {}, h("div", { className: "p", role: "button", tabIndex: 0, onclick: () => jotting(m.id, j), onkeydown: pressed(() => jotting(m.id, j)) }, h("time", {}, hm(j.t, m.off)), " ", j.text)))))].filter(Boolean);
  return h("div", { className: "notes" }, plain && summary, part("To do", [...mine.map(tick), rest, ...!many || unfolded ? theirs.map(tick) : []].filter(Boolean), "todo"), part("Decided", settled.map(firm)),
    part("Still open", [...all_.filter(p => p.state === "leaning").map(p => loosely("d", p, p.text, "Leaning this way")), ...kept(n.questions).map(p => loosely("q", p, p.text)), ...loose.map(a => loosely("a", a, a.what + by(a.due), "Nobody took this on"))]),
    who(m), part("Numbers", kept(n.figures).map(p => point(m, "n", p, [h("b", {}, p.value), p.what], { bare: true })), "nums"), !plain && summary, folds.length > 0 && h("div", { className: "card folds" }, folds), checked(m));
}
export const jotting = (id, j) => ask({ title: "Change this jotting", text: "Leave it empty to remove it", value: j.text, done: x => change(id, j.id, { t: j.t, text: x }), none: () => change(id, j.id, null) });
function fold(head, id, open, body, count) {
  const on = view.folds.get(id) ?? open; return h("details", { open: on, "data-fold": id, "data-was": on && "open" }, h("summary", {}, head, count && h("small", {}, String(count))), body);
}
// One thing the notes say. Tapped, it shows the words it rests on, and what can be done about it.
const FIELD = { a: "what", n: "value" };
function point(m, kind, p, text, { lead, end, sub, said, bare, tag = "li", look = "" } = {}) {
  const open = view.open === p.id, press = () => { if (getSelection().toString()) return; settle(); view.open = open ? null : p.id; if (!open && !playing()) view.hand = when_(m, p) ?? view.hand; draw(); shown(page); };
  return h(tag, { className: `${look}${open ? " on" : ""}`.trim(), "data-id": p.id }, lead, h("div", { className: "p", role: "button", tabIndex: 0, "aria-expanded": String(open), onclick: press, onkeydown: pressed(press) }, said && h("span", { className: "sr" }, `${said}: `), bare ? text : h("span", { className: "x" }, text), p.doubt && h("em", { className: "doubt" }, "Hear this for yourself"), sub && h("small", {}, sub)), end, open && detail(m, kind, p));
}
function detail(m, kind, p) {
  if (view.edit) return form(m, kind, p);
  const ls = linesOf(p).map(i => m.lines[i - 1]).filter(Boolean), t = ls[0]?.t, f = FIELD[kind] || "text", was = kind === "s" ? m.notes.raw?.summary : p.raw?.[f], key = kind === "s" ? "sum" : `text/${p.id}`;
  return h("div", { className: "why" }, kind === "a" && !nobody(p.who) && !forHim(m, p.who) && h("small", {}, p.who), kind === "d" && p.why && h("p", {}, `Because ${p.why}`), bits(m, p), was && m.mine?.[key]?.[1] && h("p", {}, "Vanilla wrote: ", was, " ", button("Put it back", () => change(m.id, key, null), { className: "plain" })),
    h("div", { className: "row" }, ls.length > 0 && heard(m) && button([svg(I.play), "Play"], () => play(m, t)), p.doubt && button("That's right", () => change(m.id, "right/" + p.id, true)), changing(), kind !== "s" && button("Remove", () => say(kind === "x" ? "Removed here, and still kept out of what you share" : "Removed", undone(put(m.id, [["out/" + p.id, true]])))), kind === "x" && button("Let it be shared", () => say("It can be shared now", undone(put(m.id, [["free/" + p.id, true]])))), ls.length > 0 && button("In the transcript", () => toLine(m, t))));
}
const changing = () => button("Change", () => { view.edit = true; draw(); $(".why textarea")?.focus(); });
const grow = e => { const b = e.target || e; b.style.height = "auto"; b.style.height = b.scrollHeight + 2 + "px"; }, area = text => h("textarea", { defaultValue: text, rows: 1, "aria-label": "Words", oninput: grow, onfocus: grow }), new_ = b => b.value.trim() !== b.defaultValue.trim() && b.value.trim();
/** Boxes to change something in. `changes` says what he has changed in them so far, [[key, value]], and `was` is how the words read before. */
function editor(m, was, box, more, changes, id) {
  const done = () => { view.edit = view.save = null; document.activeElement?.blur(); draw(); }; view.save = () => put(m.id, changes());
  const save = () => { const x = new_(box); put(m.id, changes()); done(); if (x) everywhere(m, was, x); };
  return h("form", { className: "why", "data-id": id, onsubmit: e => { e.preventDefault(); save(); }, onkeydown: e => { if (e.key === "Escape") done(); else if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target === box) { e.preventDefault(); save(); } } }, box, more, h("div", { className: "row" }, h("button", { className: "main" }, "Save"), button("Cancel", done)));
}
function form(m, kind, p) {
  const f = FIELD[kind] || "text", small = (label, value, placeholder) => h("input", { defaultValue: value, placeholder, "aria-label": label }), box = area(p[f]), who_ = kind === "a" && small("Who", nobody(p.who) ? "" : p.who, "Nobody yet"), due = kind === "a" && small("By when", p.due || "", "No date");
  return editor(m, p[f], box, who_ && h("div", { className: "two" }, h("label", {}, "Who", who_), h("label", {}, "By when", due)), () => [
    new_(box) && [kind === "s" ? "sum" : "text/" + p.id, new_(box)], who_ && new_(who_) !== false && ["who/" + p.id, new_(who_) || "Not said"], due && new_(due) !== false && ["due/" + p.id, typed(new_(due), m, time(), book.off)]].filter(Boolean));
}

// He put a name or a term right in one place: offer to do it everywhere else it was written that way.
const words = s => s.match(/[\p{L}\p{N}][\p{L}\p{N}'’&.-]*/gu) || [];
// An ordinary word, there with a capital because it began the sentence.
const ordinary = (x, text) => !x.includes(" ") && x !== x.toLowerCase() && words(text).some(w => w === x.toLowerCase());
export function swapped(was, now, text) {
  const a = words(was), b = words(now); let i = 0, j = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  while (j < a.length - i && j < b.length - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const clean = xs => xs.join(" ").replace(/[.'’&-]+$/, "").replace(/['’]s$/, ""), x = clean(a.slice(i, a.length - j)), y = clean(b.slice(i, b.length - j));
  if (!x || !y || x === y || x.split(" ").length > 3 || y.split(" ").length > 3 || !/\p{Lu}/u.test(y) || /^[\d.,]+$/.test(x)) return null;
  if (ordinary(x, text)) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])${x.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u").test(text.replace(was, "")) ? [x, y] : null;
}
const written = m => [m.title, m.notes?.summary || "", ...(m.notes ? all(m.notes).map(p => `${p.who || ""} ${p.what || ""} ${p.value || ""} ${p.text || ""}`) : []), ...m.lines.map(l => l.text)].join("\n");
const learn = async o => { book.words = (await call("words", o)).words; };
function everywhere(m, was, now) {
  const got = swapped(was, now, written(m)); if (!got) return;
  const [x, y] = got, slip = Object.entries(m.mine || {}).some(([k, e]) => k.startsWith("word/") && e[1] === x), fix = () => put(m.id, [meets.get(m.id)?.mine?.["word/" + y]?.[1] === x ? ["word/" + y, null] : ["word/" + x, y]]);  // he may have changed it the other way round before: then that change goes
  say(`Write "${y}" for "${x}" in the rest too?`, [button("This meeting", () => say(`"${y}" in the rest of this meeting too`, undone(fix()))), button("Always", async () => {
    const undo = fix(), had = book.words.includes(y), drop = slip && book.words.includes(x) ? [x] : [];  // his own slip has no business on that list
    try { await learn({ add: [y], drop }); say(`"${y}" in the rest of this meeting too, and it's on your list of words to get right`, undone(() => { undo(); learn({ add: drop, drop: had ? [] : [y] }).catch(() => {}); })); } catch { say(`Changed here. ${AWAY}, so it isn't on your list of words yet`, undone(undo)); }
  })], 15000);
}

// Names that were only heard and may be spelled wrong. Once he has said how one is written, every later meeting has it right.
function names(m) {
  const listed = new Set(book.words.map(w => w.toLowerCase())), ps = kept(m.notes.names || []).filter(p => p.doubt && p.raw?.text == null && !listed.has(p.text.toLowerCase()));
  const some = ps.filter(p => p.maybe), every = some.length > 1 && h("div", { className: "row" }, button(`Use all ${some.length} spellings`, () => spelled(m, some.map(p => [p, p.maybe]))));
  return ps.length > 0 && fold(ps.length === 1 ? "A name to check" : "Names to check", "names", false, [every, ...ps.map(p => h("div", { className: "voice", "data-id": p.id }, h("p", {}, h("b", {}, p.text), p.what && `, ${p.what}`), h("div", { className: "row" },
    heard(m) && m.lines[p.line - 1] && button([svg(I.play), "Play"], () => play(m, m.lines[p.line - 1].t)), p.maybe && button(`It's ${p.maybe}`, () => spelled(m, [[p, p.maybe]])), button("It's right", () => spelled(m, [[p, p.text]])),
    button(p.maybe ? "Something else" : "Change", () => ask({ title: "How is it spelled?", value: p.text, done: x => spelled(m, [[p, x]]) })))))], ps.length > 1 && ps.length);
}
/** Whether somebody else has that name too: Will Chen may be Will Cheng, and Lisa Chen is still Lisa Chen. */
function others(x, full, text) {
  const q = x.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"), cap = "(\\p{Lu}\\p{Ll}+)", rest = text.replaceAll(full, "");
  return x !== full && [...rest.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${cap} ${q}(?![\\p{L}\\p{N}])|${q} ${cap})`, "gu"))].some(([, a, b]) => !ordinary(a || b, text) && !/^(Mrs?|Ms|Miss|Dr|Sir|Prof|Professor|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day)$/.test(a || b));
}
/** [[the name, how it is written]] */
async function spelled(m, xs) {
  const text = written(m), one = ([p, now]) => {
    if (now === p.text) return ["right/" + p.id, true];
    const part = swapped(p.text, now, `${p.text}\n${p.text}`), [x, y] = part && !ordinary(part[0], text) && !others(part[0], p.text, text) ? part : [p.text, now]; return ["word/" + x, y];
  };
  const [p, now] = xs[0], same = xs.length === 1 && now === p.text, undo = put(m.id, xs.map(one)), add = xs.map(([, now]) => now), more = add.filter(x => !book.words.includes(x)), what = same ? "" : `${xs.length > 1 ? `${xs.length} names put right` : `"${now}"`} everywhere in this meeting`;
  try { await learn({ add }); say(same ? `"${now}" is on your list of words to get right` : `${what}, and on your list of words to get right`, undone(() => { undo(); if (more.length) learn({ drop: more }).catch(() => {}); })); } catch { say(`${what || "Kept here"}. ${AWAY}, so ${add.length > 1 ? "they aren't" : "it isn't"} on your list of words yet`, undone(undo)); }
}

// Voices without a name, those with the most to say first.
function who(m) {
  const size = {}, clear = m.lines.filter(l => !l.over); for (const l of clear) size[l.v] = (size[l.v] || 0) + l.text.length;  // nobody is known by what was said under somebody else's words
  const some = Object.keys(m.voices).filter(v => /^Speaker \d+$/.test(m.voices[v]) && size[v] > 200).sort((a, b) => size[b] - size[a]).slice(0, 4), me = !Object.values(m.voices).some(v => v === "You" || v === m.owner) && !/^File/.test(m.hint || "");
  const near = people(m).filter(k => !Object.values(m.voices).includes(k)).slice(0, about(m) ? 3 : 2);
  return some.length > 0 && [h("h2", {}, me && some.length > 1 ? "Who is who?" : "Who is this?"), some.map(v => {
    const l = clear.filter(l => l.v === v).reduce((a, b) => b.text.length > a.text.length && b.text.length < 220 ? b : a), name = x => say(x === "You" ? `${m.voices[v]} is you` : `${x}, from now on`, undone(put(m.id, [["voice/" + v, x]])));
    return h("div", { className: "voice" }, h("p", {}, h("b", {}, m.voices[v]), " ", h("q", {}, l.text)), h("div", { className: "row" }, heard(m) && button([svg(I.play), "Play"], () => play(m, l.t)), me && button("Me", () => name("You")), near.map(k => button(k, () => name(k))), button("Someone else", () => naming(m, v))));
  })];
}
const naming = (m, v) => ask({ title: `Who is ${m.voices[v]}?`, value: named(m.voices[v]) ? m.voices[v] : "", placeholder: "Name", known: [m.owner, ...people(m)].filter(Boolean), done: x => change(m.id, "voice/" + v, x === m.owner ? "You" : x) });

// ---- everything that was said, as a conversation: his words at the right, everybody else's at the left with their face
function transcript(m) {
  const topic = {}, names = m.lines.map(l => m.voices[l.v]), his = n => n === "You" || !!m.owner && n === m.owner; for (const s of m.notes?.sections || []) { const i = Math.min(...kept(s.points).slice(0, 1).flatMap(linesOf)); if (i < Infinity) topic[i] ??= s.heading; }  // where each subject came up first
  let last, shownAt = 0; const starts = m.lines.map((l, i) => i === 0 || !!topic[i + 1] || l.v !== m.lines[i - 1].v);
  return h("div", { className: "words" }, view.who && button([his(view.who) ? "Your words" : `${first(view.who, m)}'s words`, svg(I.x)], () => { view.who = ""; draw(); }, { className: "only" }), m.lines.map((l, i) => {
    const about = topic[i + 1], name = names[i], you = his(name), off = view.who && name !== view.who, late = !m.untimed && starts[i] && l.t - shownAt >= 300, id = "line" + i, open = view.open === id, press = () => { if (getSelection().toString()) return; settle(); view.open = open ? null : id; draw(); shown(page); };
    const over = (about || late) && h("h3", {}, about, !m.untimed && [about && " ", h("time", {}, clock(l.t))]), turn = starts[i] || !!over; if (over) shownAt = l.t;
    return [over, turn && (you ? h("p", { className: "sr" }, "You") : h("p", { className: `who${off ? " off" : ""}` }, button(name, () => naming(m, l.v)))),
      h("p", { "data-t": l.t, "data-id": id, "data-n": !you && (i + 1 === m.lines.length || starts[i + 1]) ? initials(name) : null, className: [you ? "his" : tint(name), turn && "turn", open && "on", l.over && "over", off && "off"].filter(Boolean).join(" "), role: "button", tabIndex: 0, "aria-expanded": String(open), "aria-description": l.over ? UNDER : null, onclick: press, onkeydown: pressed(press) }, l.text), open && lineBox(m, l, id)];
  }));
}
function lineBox(m, l, id) {
  const k = lineKey(m, l), box = view.edit && area(l.text), name = m.voices[l.v];
  if (!box) return h("div", { className: "why", "data-id": id }, h("small", {}, [name, !m.untimed && clock(l.t)].filter(Boolean).join(", ")), l.over && h("p", {}, UNDER), h("div", { className: "row" }, heard(m) && button([svg(I.play), "Play from here"], () => play(m, l.t)), changing(), button(named(name) || name === "You" ? "Wrong name" : "Who is this?", () => naming(m, l.v)), k && button("Put back what was heard", () => change(m.id, k, null)), heard(m) && l.t > 30 && !m.apart?.length && button("A new meeting starts here", () => split(m, l.t))));
  return editor(m, l.text, box, null, () => new_(box) ? [[k || "line/" + newId().slice(0, 12), { t: l.t, was: l.raw?.text ?? l.text, text: new_(box) }]] : [], id);
}
const lineKey = (m, l) => l.raw?.text != null && Object.entries(m.mine || {}).find(([k, e]) => k.startsWith("line/") && e[1] && Math.abs(e[1].t - l.t) <= 2 && (e[1].text === l.text || e[1].was === l.raw.text))?.[0];

// ---- asking about it
function answered(m) {
  const a = view.ask, at = view.said.scrollTop;
  view.said.replaceChildren(...a ? [button(svg(I.x), () => { view.ask = null; answered(m); }, { className: "quiet", "aria-label": "Close" }), h("p", { className: "q" }, a.q), a.answer ? h("p", {}, a.answer, " ", a.lines.map((i, k) => m.lines[i - 1] && button(m.untimed ? `Line ${i}` : clock(m.lines[i - 1].t), () => toLine(m, m.lines[i - 1].t), { className: "t", "aria-label": `Where that was said, ${k + 1}` }))) : h("p", { className: "busy" }, a.trouble || "Reading the transcript")] : []); view.said.scrollTop = at;
}
async function question(id, q) {
  const a = view.ask = { q }, show = () => { const m = meets.get(id); if (view.ask === a && m) answered(m); return view.ask === a; }, wrong = e => { a.trouble = e instanceof Offline ? AWAY : e.message; return show(); }; show();
  try { Object.assign(a, await patient("ask", { id, q }, wrong), { trouble: "" }); show(); } catch (e) { wrong(e); }
}

const rename = m => ask({ title: "Title", value: m.title, done: x => { if (x !== m.title) change(m.id, "title", x); } });
function remove(m) { change(m.id, "gone", true); go("#"); say(`Deleted "${m.title}"`, button("Undo", () => { bringBack(m); $("#toast")?.remove(); go("#m/" + m.id); }), 8000); }

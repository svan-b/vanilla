// One meeting: what came out of it, who does what, what was settled, and everything that was said.
import { h, clock, long, named, kept, linesOf, by, nobody, decided, sentences, forHim, UNDER } from "./page.js";
import { $, svg, I, hm, day, say, button, ask, sheet, close, dots, back, go, yours, upper, listed, people, about, calm, shown, pressed, AWAY } from "./ui.js";
import { meets, book, change, bringBack, jots, gone, hear, tell } from "./book.js";
import { call, patient, time, newId, Offline } from "./link.js";
import { play, toLine, heard } from "./play.js";
import { shareBox, stale, fresh } from "./give.js";
import { typed } from "./todo.js";

export const STATE = { hearing: "Going through the recording", writing: "Writing the notes", waiting: "Transcript ready, notes to follow", failed: "Something went wrong", empty: "Nobody spoke" };
const wide = matchMedia("(min-width: 900px)"), view = { id: null };
let page;

export function meetPage(to, id, tab) {
  page = to; if (view.id !== id) Object.assign(view, { id, tab: "notes", open: null, edit: null, save: null, folds: new Map(), ask: null, list: false, given: 0, at: {}, head: h("div", { className: "head" }), body: h("article", { onfocusout: () => setTimeout(() => { if (view.late && !typing()) draw(); }, 200) }), ...askBar(id) });
  const was = view.tab, now = tab === "words" ? "words" : "notes"; if (now !== was) { view.at[was] = page.scrollTop; view.tab = now; }
  draw(); if (now !== was) page.scrollTop = view.at[now] || 0;
  stale(meets.get(id)).then(n => { if (n && view.id === id) { view.given = n; draw(); } });
}
export const leaveMeet = () => { if (page) settle(); page = null; }, showing = () => page && view.id;
// He went on to something else with changed words still in a box: they are kept, and he can take that back.
function settle() { const undo = view.save?.(); view.save = view.edit = null; if (undo) say("Your change is kept", undone(undo)); }
/** Makes these changes to a meeting, [[key, value]], and gives what takes them back. */
function put(id, xs) { const mine = meets.get(id)?.mine || {}, was = xs.map(([k]) => [k, mine[k]?.[1] ?? null]); for (const [k, v] of xs) change(id, k, v); return xs.length > 0 && (() => { for (const [k, v] of was) change(id, k, v); }); }
const undone = f => button("Undo", () => { $("#toast")?.remove(); f(); });
// A change from another device is drawn at once, unless he is in the middle of typing here: a phone would put its keyboard away.
const BOX = "textarea, input:not([type=checkbox])", typing = () => view.body?.contains(document.activeElement) && document.activeElement.matches(BOX);
const again = calm(() => { if (page && !gone(view.id)) typing() ? view.late = true : draw(); }); hear("meet", id => { if (id === view.id) again(); });

// Drawn anew each time. What he has typed stays, and so does the place of the cursor or of the keyboard.
const spot = e => [e.closest("[data-id]")?.dataset.id, e.tagName, e.getAttribute("aria-label") || e.textContent].join("|");
function draw() {
  const m = meets.get(view.id); if (!page || !m) return; const { head, body } = view;
  if (head.parentElement !== page) page.replaceChildren(head, body, view.bar);
  view.late = false; const n = m.notes, words = view.tab === "words" || !n && m.lines.length > 0, at = page.scrollTop, a = body.contains(document.activeElement) && document.activeElement, on = a && spot(a), cursor = a && a.matches(BOX) && [a.selectionStart, a.selectionEnd];
  const had = new Map([...body.querySelectorAll(BOX)].filter(b => b.value !== b.defaultValue).map(b => [spot(b), b.value]));
  const [more, menu] = dots([["Change the title", () => rename(m)], !/^File/.test(m.hint || "") && time() - m.started - (m.length || 0) < 3 * 3600 && ["Carry on recording", () => { change(m.id, "stop", null); tell("record", { meet: m.id }); }], m.apart?.length > 0 && ["Two different meetings", () => apart(m)], m.lines.length > 0 && ["Write the notes again", () => call("again", { id: m.id }).then(() => say("Writing them again. Your changes stay")).catch(sorry)], ["Delete", () => remove(m)]]);
  const tabs = h("div", { className: "tabs", role: "tablist" }, [["notes", "Notes"], ["words", "Transcript"]].map(([k, v]) => button(v, () => { settle(); view.open = null; go(`#m/${m.id}${k === "words" ? "/words" : ""}`); }, { role: "tab", ariaSelected: String((k === "words") === words), disabled: k === "notes" && !n })));
  head.replaceChildren(back(), tabs, h("div", { className: "acts" }, (n || m.lines.length > 0) && button(svg(I.share), () => shareBox(m.id, words), { className: "quiet", id: "share", "aria-label": "Share" }), more, menu));
  body.replaceChildren(...[h("h1", { onclick: () => { if (!getSelection().toString()) rename(m); } }, m.title), h("p", { className: "meta" }, meta(m)), state(m), words ? transcript(m) : n && notes(m)].flat(9).filter(Boolean));
  view.bar.hidden = !m.lines.length; answered(m);
  for (const b of body.querySelectorAll(BOX)) { if (had.has(spot(b))) b.value = had.get(spot(b)); if (b.tagName === "TEXTAREA") grow(b); }
  const same = on && [...body.querySelectorAll("button, summary, input, textarea, [tabindex]")].find(e => spot(e) === on); if (same) { same.focus({ preventScroll: true }); if (cursor) same.setSelectionRange(...cursor); }
  if (view.edit && !body.querySelector("form.why")) settle();  // the notes were written anew meanwhile, and what he was changing isn't in them
  page.scrollTop = at;
}
const sorry = e => say(e instanceof Offline ? AWAY : e.message);
/** Two recordings were taken for one meeting, and that was wrong. */
function apart(m) {
  const own = async p => { close(); try { const r = await call("join", { id: p.id }); say("They are two meetings now, and both are written up again", button("Open the other one", () => { $("#toast")?.remove(); go("#m/" + r.meet); }), 15000); } catch (e) { sorry(e); } };
  sheet(h("h2", {}, "Two different meetings"), h("p", {}, "Which part is a meeting of its own? Both are written up again. What you wrote or changed stays with the first"), h("div", { className: "stack" }, ...m.apart.map(p => button(`${upper(yours(p.name))}, from ${hm(p.at, m.off)}`, () => own(p))), button("Cancel", close)));
}
function meta(m) {
  const all = [...new Set(Object.values(m.voices).filter(v => named(v) && v !== m.owner))], rest = Object.values(m.voices).filter(v => !named(v) && v !== "You").length, top = [day(m.started, m.off), hm(m.started, m.off), long(m)].filter(Boolean).join(", ");
  if (all.length > 6 && view.everyone !== m.id) return [`${top}, with ${all.slice(0, 4).join(", ")} and`, button(`${all.length - 4 + rest} more`, () => { view.everyone = m.id; draw(); }, { className: "plain" })];
  return top + (all.length ? `, with ${listed(rest ? [...all, rest === 1 ? "one more" : `${rest} more`] : all)}` : "");
}
const ODD = "The notes didn't come out right", retry = (m, label = "Try again") => button(label, () => call("again", { id: m.id, ...(m.status !== "waiting" && m.why !== ODD && { sound: true }) }).then(() => say("Trying again")).catch(sorry));
function state(m) {
  const c = m.notes?.checked, some = (n, one, more = one) => n > 0 && `${n} ${n === 1 ? one : more}`, late = m.held && (m.held.s < 90 ? "A minute" : `${Math.round(m.held.s / 60)} minutes`);
  return [STATE[m.status] && h("p", { className: "busy" }, STATE[m.status], m.status === "waiting" && [`. ${m.why || "Claude couldn't write just now"}. It tries again by itself `, retry(m, "Try now")], m.status === "failed" && [`. ${m.why} `, retry(m)]),
    m.status === "ready" && m.why && h("p", { className: "busy" }, m.why === ODD ? "These are the notes from before. The new ones didn't come out right " : `Some new sound couldn't be added. ${m.why} `, retry(m)),
    m.held && h("div", { className: "notice" }, h("p", {}, `${late} came in from ${yours(m.held.name)} after you pressed Stop`), h("div", { className: "row" }, button("Add it", () => { change(m.id, "held", "add"); say("Adding it"); }), button("Let it go", () => change(m.id, "held", "drop")))),
    m.lost > 0 && h("p", { className: "busy" }, `About ${m.lost < 90 ? `${m.lost} seconds` : `${Math.round(m.lost / 60)} minutes`} of sound never reached your home laptop`),
    m.check === "on" && m.notes && h("p", { className: "busy" }, "Still being checked, about a minute"), m.check === "wait" && h("p", { className: "busy" }, `Not checked yet. ${m.stuck || "Claude couldn't do it just now"}. It tries again by itself`), m.check === "failed" && h("p", { className: "busy" }, "These notes haven't been checked against the transcript"),
    c && !m.check && m.status === "ready" && checked(m, c, [some(c.fixed, "put right"), some(c.added, "added"), some([m.notes, ...kept(all(m.notes))].filter(p => p.doubt).length, "to hear for yourself")].filter(Boolean)),
    view.given > 0 && h("div", { className: "notice" }, h("p", {}, `${view.given} put right after you copied ${view.given === 1 ? "it" : "them"}`), h("div", { className: "row" }, button("Share again", () => { fresh(m); view.given = 0; draw(); shareBox(m.id); }), button("Fine", () => { fresh(m); view.given = 0; draw(); })))];
}
const all = n => [...n.decisions, ...n.actions, ...n.questions, ...(n.figures || []), ...n.sections.flatMap(s => s.points)];
function checked(m, c, more) {
  const what = [c.points < c.of ? `${c.points} of ${c.of} points checked` : c.of === 1 ? "1 point checked" : `All ${c.of} points checked`, ...more].join(", ");
  if (!c.changes?.length) return h("p", { className: "check" }, what);
  return [button([what, svg(I.down)], () => { view.list = !view.list; draw(); }, { className: "check", "aria-expanded": String(!!view.list) }), view.list && h("ul", { className: "was" }, c.changes.map(x => h("li", {}, h("del", {}, x.was), " ", x.now || (x.aside ? "Left out, as somebody asked" : "Left out, since nobody said it"))))];
}

// ---- the notes
function notes(m) {
  const n = m.notes, todo = kept(n.actions), mine = todo.filter(a => forHim(m, a.who)), theirs = todo.filter(a => !forHim(m, a.who) && !nobody(a.who)), loose = todo.filter(a => nobody(a.who)), [first, ...rest] = sentences(n.summary), marks = jots(m.id), old = (m.raw?.jot ?? (marks.length ? "" : m.jot) ?? "").trim();
  const asides = kept(n.aside).filter(p => !p.free), part = (head, items) => items.length > 0 && [h("h2", {}, head), h("ul", {}, items)], unsure = (s, i) => n.doubt && n.doubt.includes(i) ? h("span", { className: "unsure" }, s) : s, ever = ps => ps.some(p => p.doubt != null);  // ever in doubt: that fold stays open once he has said it's right
  const tick = (a, name) => point(m, "a", a, [name && [h("b", {}, name + ": ")], a.who === "Everyone" && h("b", {}, "Everyone: "), a.what, a.due && h("em", {}, by(a.due)), a.state === "maybe" && h("em", {}, ", not settled")], h("input", { type: "checkbox", checked: !!a.done, "aria-label": `Done: ${a.what}`, onchange: e => change(m.id, "todo/" + a.id, e.target.checked ? "done" : "") }));
  return h("div", { className: "notes" },
    point(m, "s", { id: "sum", text: n.summary, lines: n.lines, doubt: n.doubt }, [h("strong", {}, unsure(first, 1)), rest.map((s, i) => [" ", unsure(s, i + 2)])], null, "div"),
    part("You said you would", mine.map(a => tick(a))), part("They said they would", theirs.map(a => tick(a, a.who))),
    part("Decided", kept(n.decisions).map(p => point(m, "d", p, decided(p)))),
    part("Still open", [...kept(n.questions).map(p => point(m, "q", p, p.text)), ...loose.map(a => point(m, "a", a, `Nobody took this on: ${a.what}${by(a.due)}`))]),
    who(m), names(m),
    kept(n.figures).length > 0 && fold("Numbers", "numbers", ever(kept(n.figures)), h("ul", { className: "nums" }, kept(n.figures).map(p => point(m, "n", p, [p.what, h("b", {}, p.value)])))),
    n.sections.map(s => kept(s.points).length > 0 && fold(s.heading, s.id, wide.matches || ever(kept(s.points)), h("ul", {}, kept(s.points).map(p => point(m, "t", p, p.text))))),
    asides.length > 0 && fold("Kept out of the notes", "aside", false, [h("p", {}, "Somebody asked for this to stay out. Only you see it here, and it isn't in anything you share but the sound"), h("ul", {}, asides.map(p => point(m, "x", p, p.text)))]),
    (marks.length > 0 || old) && fold("Your jottings", "jots", true, h("ul", {}, old && old.split("\n").filter(x => x.trim()).map(x => h("li", {}, h("div", { className: "p" }, x))), marks.map(j => h("li", {}, h("div", { className: "p", role: "button", tabIndex: 0, onclick: () => jotting(m.id, j), onkeydown: pressed(() => jotting(m.id, j)) }, h("time", {}, hm(j.t, m.off)), " ", j.text))))));
}
export const jotting = (id, j) => ask({ title: "Change this jotting", text: "Leave it empty to remove it", value: j.text, done: x => change(id, j.id, { t: j.t, text: x }), none: () => change(id, j.id, null) });
function fold(head, id, open, body) {
  const now = view.folds.get(id) ?? open; return h("details", { open: now, ontoggle: e => { if (e.target.open !== now) view.folds.set(id, e.target.open); } }, h("summary", {}, head), body);
}
// One thing the notes say. Tapped, it shows the words it rests on, and what can be done about it.
const FIELD = { a: "what", n: "value" };
function point(m, kind, p, text, lead, tag = "li") {
  const open = view.open === p.id, press = () => { if (getSelection().toString()) return; settle(); view.open = open ? null : p.id; draw(); shown(page); };
  return h(tag, { className: open ? "on" : "", "data-id": p.id }, lead, h("div", { className: "p", role: "button", tabIndex: 0, "aria-expanded": String(open), onclick: press, onkeydown: pressed(press) }, text, p.doubt && h("em", { className: "doubt" }, "Hear this for yourself")), open && detail(m, kind, p));
}
function detail(m, kind, p) {
  if (view.edit) return form(m, kind, p);
  const ls = linesOf(p).map(i => m.lines[i - 1]).filter(Boolean), t = ls[0]?.t, f = FIELD[kind] || "text", was = kind === "s" ? m.notes.raw?.summary : p.raw?.[f], key = kind === "s" ? "sum" : `text/${p.id}`;
  return h("div", { className: "why" }, ls.map((l, i) => [l.v !== ls[i - 1]?.v && h("b", {}, m.voices[l.v]), h("q", {}, l.text), l.over && !ls[i + 1]?.over && h("small", {}, UNDER)]), was && m.mine?.[key]?.[1] && h("p", {}, "Vanilla wrote: ", was, " ", button("Put it back", () => change(m.id, key, null), { className: "plain" })),
    h("div", { className: "row" }, ls.length > 0 && heard(m) && button([svg(I.play), "Play"], () => play(m, t)), p.doubt && button("That's right", () => change(m.id, "right/" + p.id, true)), changing(), kind !== "s" && button("Remove", () => say(kind === "x" ? "Removed here, and still kept out of what you share" : "Removed", undone(put(m.id, [["out/" + p.id, true]])))), kind === "x" && button("Let it be shared", () => say("It can be shared now", undone(put(m.id, [["free/" + p.id, true]])))), ls.length > 0 && button("In the transcript", () => toLine(m, t))));
}
const changing = () => button("Change", () => { view.edit = true; draw(); view.body.querySelector(".why textarea")?.focus(); });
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
  return ps.length > 0 && fold(ps.length === 1 ? "1 name to check" : `${ps.length} names to check`, "names", false, [every, ...ps.map(p => h("div", { className: "voice", "data-id": p.id }, h("p", {}, h("b", {}, p.text), p.what && `, ${p.what}`), h("div", { className: "row" },
    heard(m) && m.lines[p.line - 1] && button([svg(I.play), "Play"], () => play(m, m.lines[p.line - 1].t)), p.maybe && button(`It's ${p.maybe}`, () => spelled(m, [[p, p.maybe]])), button("It's right", () => spelled(m, [[p, p.text]])),
    button(p.maybe ? "Something else" : "Change", () => ask({ title: "How is it spelled?", value: p.text, done: x => spelled(m, [[p, x]]) })))))]);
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

// ---- everything that was said
function transcript(m) {
  let last; return h("div", { className: "words" }, m.lines.map((l, i) => {
    const head = l.v !== last && h("p", { className: "who" }, button(m.voices[l.v], () => naming(m, l.v)), !m.untimed && h("time", {}, clock(l.t))); last = l.v; const id = "line" + i, open = view.open === id, press = () => { if (getSelection().toString()) return; settle(); view.open = open ? null : id; draw(); shown(page); };
    return [head, h("p", { "data-t": l.t, "data-id": id, className: [open && "on", l.over && "over"].filter(Boolean).join(" "), role: "button", tabIndex: 0, "aria-expanded": String(open), "aria-description": l.over ? UNDER : null, onclick: press, onkeydown: pressed(press) }, l.text), open && lineBox(m, l, id)];
  }));
}
function lineBox(m, l, id) {
  const k = lineKey(m, l), box = view.edit && area(l.text);
  if (!box) return h("div", { className: "why", "data-id": id }, l.over && h("p", {}, UNDER), h("div", { className: "row" }, heard(m) && button([svg(I.play), "Play from here"], () => play(m, l.t)), changing(), k && button("Put back what was heard", () => change(m.id, k, null))));
  return editor(m, l.text, box, null, () => new_(box) ? [[k || "line/" + newId().slice(0, 12), { t: l.t, was: l.raw?.text ?? l.text, text: new_(box) }]] : [], id);
}
const lineKey = (m, l) => l.raw?.text != null && Object.entries(m.mine || {}).find(([k, e]) => k.startsWith("line/") && e[1] && Math.abs(e[1].t - l.t) <= 2 && (e[1].text === l.text || e[1].was === l.raw.text))?.[0];

// ---- asking about it. The box is made once for a meeting, so that he can go on typing in it while the answer to the last question comes in
function askBar(id) {
  const q = h("input", { placeholder: "Ask about this meeting", "aria-label": "Ask about this meeting", enterKeyHint: "send", autocomplete: "off" }), said = h("div", { className: "said", role: "status" });
  return { said, bar: h("form", { className: "askbar", onsubmit: e => { e.preventDefault(); const x = q.value.trim(); if (x) { q.value = ""; question(id, x); } } }, said, h("div", {}, q, h("button", { "aria-label": "Ask" }, svg(I.up)))) };
}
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

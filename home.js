// The first screen: what was promised and is still open, then the meetings by day. The box above them finds a meeting, and puts a question to all of them.
import { h, clock, long, by, sentences, pieces, linesOf, UNDER } from "./page.js";
import { $, svg, I, hm, day, date, say, button, back, go, yours, upper, listed, calm, shown, pressed, AWAY } from "./ui.js";
import { meets, book, change, gone, hear, jots } from "./book.js";
import { patient, time, onLaptop, Offline } from "./link.js";
import { now, addFile } from "./record.js";
import { sending, look } from "./rec.js";
import { STATE, showing } from "./meet.js";
import { toLine } from "./play.js";
import { asks, wanted, line } from "./seek.js";
import { everything } from "./share.js";
import { promises, picked, laterOn, nth, dueWords } from "./todo.js";

const mine = () => [...meets.values()].filter(m => !gone(m.id)), DAY = 86400;
let open = null, answer = null, all = null;  // the to-do that is opened; the question he put to every meeting; the page with every to-do, while it is showing
const texts = new Map(); hear("meet", id => texts.delete(id));
const words = m => { let t = texts.get(m.id); if (!t) texts.set(m.id, t = [...pieces(m).filter(([, x]) => x !== "~ " + UNDER).flatMap(([, text, x]) => [text, typeof x === "string" ? x : x?.who]), ...jots(m.id).map(j => j.text), m.jot].filter(Boolean).join("\n").toLowerCase()); return t; };

// ---- finding
function found(q, open) {
  const use = wanted(q, open), count = m => use.filter(f => f(words(m))).length, some = mine().map(m => [count(m), m]), best = Math.max(0, ...some.map(([n]) => n)), least = !asks(q) ? use.length : Math.max(1, Math.min(best, Math.ceil(use.length / 2)));
  const ms = some.filter(([n]) => n >= least).sort(([a, x], [b, y]) => (asks(q) ? b - a : 0) || y.started - x.started).map(([, m]) => m); return !ms.length && !open && /\d$/.test(q) ? found(q, true) : [ms, use];  // 76 is on its way to being 766
}
async function askAll(q) {
  if (answer?.q === q && !answer.trouble) return; const a = answer = { q }, wrong = e => { a.trouble = e instanceof Offline ? `${AWAY}, so it can't be asked. These meetings have your words in them` : e.message; draw(); return answer === a; }; draw();
  try { Object.assign(a, await patient("find", { q, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, wrong), { trouble: "" }); if (answer === a) draw(); } catch (e) { wrong(e); }
}
function said(a) {
  return h("div", { className: "answer", role: "status" }, h("p", { className: "q" }, a.q), a.trouble ? h("p", {}, a.trouble) : a.answer == null ? h("p", { className: "busy" }, "Reading your meetings") : [h("p", {}, a.found === "no" ? "I couldn't find that in your meetings" : a.answer),
    a.proof.map(p => { const m = meets.get(p.m); return m && button([h("small", {}, `${date(m.started, m.off)}, ${m.title}`), h("q", {}, p.text), p.who && h("small", {}, p.who), p.over && h("small", {}, UNDER)], () => toLine(m, p.t), { className: "proof" }); })]);
}

// ---- to do
const mark = (x, v) => change(x.m.id, `todo/${x.a.id}`, v);
function row(x, today, place, named) {  // named: the heading above it says whose it is
  const { m, a } = x, on = open === place + x.id, late = x.due != null && x.due < today, due = x.due == null ? by(a.due).slice(2) : `${late ? "was " : ""}due ${dueWords(a.due, x.due, today)}`, said_ = `Said on ${date(m.started, m.off)}`;
  const sub = x.his ? upper(due) : due ? `${said_}, ${due}` : said_, to = laterOn(x, today), name = x.his || named ? "" : `Waiting on ${a.who}: `;
  const press = () => { open = on ? null : place + x.id; draw(); shown($(place === "all/" ? "#page" : "#list")); };
  return h("li", { className: on ? "on" : "" }, h("input", { type: "checkbox", checked: x.done, "aria-label": `Done: ${name}${a.what}`, onchange: e => mark(x, e.target.checked ? "done" : "") }),
    h("div", { className: "p", role: "button", tabIndex: 0, "aria-expanded": String(on), onclick: press, onkeydown: pressed(press) }, name, a.what, a.doubt && h("em", { className: "doubt" }, "Hear this for yourself"), sub && h("small", { className: late && !x.done ? "late" : "" }, sub)),
    on && h("div", { className: "why" }, h("small", {}, `${m.title}, ${date(m.started, m.off)}`), linesOf(a).slice(0, 2).map(i => m.lines[i - 1]).filter(Boolean).map(l => [h("b", {}, m.voices[l.v]), h("q", {}, l.text), l.over && h("small", {}, UNDER)]),
      h("div", { className: "row" }, !x.done && button(x.his ? "Done" : "Got it", () => { open = null; mark(x, "done"); }), !x.done && !x.later && to && button(`Not until ${new Date(to * 864e5).toLocaleDateString([], { weekday: "long", timeZone: "UTC" })}`, () => { open = null; mark(x, `later:${to * DAY - book.off * 60 + 4 * 3600}`); say("It comes back then", undo(x, a.done ? "done" : "")); }),
        a.doubt && button("That's right", () => change(m.id, `right/${a.id}`, true)), x.later > time() && button("Show it again", () => { open = null; mark(x, ""); }), !x.done && button("Take it off the list", () => { open = null; mark(x, "drop"); say("Taken off the list. It stays in the notes", undo(x, "")); }), button("Open the meeting", () => go("#m/" + m.id)))));
}
const undo = (x, v) => button("Undo", () => { mark(x, v); $("#toast")?.remove(); });
function todo() {
  const all_ = promises(mine()), p = picked(all_, time(), book.off); if (!p.show.length && !p.open.length) return null;
  const over = p.show.length > 0 && p.show.every(x => x.done), count = p.open.filter(x => !p.faded(x)).length;
  return h("section", { className: "todos" }, h("h2", {}, "To do", h("a", { href: "#todo" }, `All ${count || ""}`.trim())), p.show.length > 0 && h("ul", { className: "todo" }, p.show.map(x => row(x, p.today, "home/"))),
    over ? h("p", {}, "That's it for today") : !p.show.length && h("p", {}, "Nothing for today"), p.more > 0 && h("p", {}, h("a", { href: "#todo" }, `${p.more} more ${p.more === 1 ? "is" : "are"} due today or late`)));
}
export function todoPage(page) {
  all = page; const every = promises(mine()), p = picked(every, time(), book.off), at = page.scrollTop, live = every.filter(x => !x.done && x.later <= time() && !p.faded(x)), ul = (xs, named) => h("ul", { className: "todo" }, xs.map(x => row(x, p.today, "all/", named)));
  const due = xs => xs.sort((a, b) => (a.due ?? 1e9) - (b.due ?? 1e9) || b.m.started - a.m.started), who = [...new Set(live.filter(x => !x.his).map(x => x.a.who))].sort(), later = every.filter(x => !x.done && x.later > time()), old = every.filter(x => !x.done && x.later <= time() && p.faded(x)), done = every.filter(x => x.done && x.at > time() - 14 * DAY).sort((a, b) => b.at - a.at);
  const part = (head, xs) => xs.length > 0 && [h("h2", {}, head), ul(xs, true)], fold = (head, xs) => xs.length > 0 && h("details", { open: page.querySelector(`details[data-k="${head}"]`)?.open || false, "data-k": head }, h("summary", {}, `${head}, ${xs.length}`), ul(xs));
  page.replaceChildren(h("div", { className: "head" }, back()), h("article", { className: "todos" }, h("h1", {}, "To do"), !every.length && h("p", {}, "What you and others promise in a meeting shows up here by itself"), every.length > 0 && !live.length && h("p", {}, "Nothing is open"),
    part("You said you would", due(live.filter(x => x.his))), who.map(w => part(`Waiting on ${w}`, due(live.filter(x => x.a.who === w && !x.his)))), fold("Later", due(later)), fold("Older than two weeks", old.sort((a, b) => b.m.started - a.m.started)), fold("Done", done)));
  page.scrollTop = at;
}
export const leaveTodo = () => { all = null; };

// ---- the list
function going() {  // what is being recorded or sent, and what is kept nowhere but here
  const out = [];
  for (const s of book.on) if (!look(s.id).stopped && s.id !== now?.meet) { const on = s.parts.filter(p => p.said === "on" || p.said === "muted"), lost = s.parts.filter(p => p.said === "away"); out.push(h("a", { href: "#rec/" + s.id, className: "live" }, h("b", {}, book.line ? "Being recorded now" : `Was being recorded at ${hm(onLaptop(book.at / 1000))}`), h("small", {}, `Since ${hm(s.started)}, ${on.length ? `on ${listed(on.map(p => yours(p.name)))}` : lost.length ? `but no word from ${listed(lost.map(p => yours(p.name)))} since ${hm(Math.max(...lost.map(p => p.since)))}` : "but nothing is hearing it"}`))); }
  for (const { t, s } of sending()) out.push(h(t.file ? "p" : "a", { className: "busy", href: "#rec/" + t.meet }, book.line ? `Sending ${t.file || `your ${hm(t.started)} recording`}${s > 3 ? `, about ${s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`}` : ""}. Keep Vanilla open` : `${t.file || `Your ${hm(t.started)} recording`} is safe here, and goes to your home laptop when that answers`, !t.file && [" ", h("u", {}, "Open it")]));
  const out_ = mine().map(m => m.status === "waiting" ? m.why : m.check === "wait" ? m.stuck : "").find(x => /signed out/.test(x)); if (out_) out.push(h("div", { className: "notice" }, h("p", {}, `${out_}. The transcripts are here, and the notes follow by themselves after that`)));
  if (book.only.length && book.line) { const n = book.only.length; out.push(h("div", { className: "notice" }, h("p", {}, `${n} ${n === 1 ? "meeting is" : "meetings are"} only on this device`), button("Put back on your home laptop", async () => { const ms = book.only.map(id => meets.get(id)).filter(Boolean); book.only = []; draw(); await addFile(new File([await everything(ms, [])], "Vanilla.zip")); say("Putting them back"); }))); }
  return out;
}
const rows = new Map();  // the list is put together again at every change, and a meeting that reads the same keeps its row
function meeting(m, use) {
  const hit = use && line(m.lines, use), named = use?.every(f => f(m.title.toLowerCase())), [l, i, n] = hit || [], from = i > 40 ? l.text.lastIndexOf(" ", i - 20) + 1 : 0;  // so that the word he looked for can be seen
  const sub = l ? [`${m.untimed ? "" : clock(l.t) + " "}${from ? "… " : ""}${l.text.slice(from, i)}`, l.text.slice(i, i + n), l.text.slice(i + n)] : [STATE[m.status] || (m.notes ? sentences(m.notes.summary)[0] : "")];
  const on = showing() === m.id, what = [hm(m.started, m.off), long(m)].filter(Boolean).join(", "), like = [m.title, what, m.status, on, named, ...sub].join("\n"), was = rows.get(m.id); if (was?.like === like) return was.row;
  const row = h("a", { href: "#m/" + m.id, className: `${on ? "on" : ""}${l ? " hit" : ""}`.trim(), onclick: l && !named && (e => { e.preventDefault(); toLine(m, l.t); }) }, h("b", {}, m.title), h("small", {}, what), h("span", { className: STATE[m.status] ? "busy" : "" }, sub[0], l && [h("mark", {}, sub[1]), sub[2]])); rows.set(m.id, { like, row }); return row;
}
hear("newer", async ms => { await addFile(new File([await everything(ms, [])], "Vanilla.zip")); });  // the laptop has an older copy of these
let call = "";  // the call going on beside Vanilla, for as long as it lasts
export const onCall = text => { call = text; draw(); };
export function draw() {
  const q = $("#find").value.trim(), box = $("#list"), out = []; let last, ms, use;
  if (q) {
    [ms, use] = found(q); if (answer && answer.q !== q) answer = null;
    if (answer) out.push(said(answer)); else if (asks(q)) out.push(button(`Ask: ${q}`, () => askAll(q), { className: "asking" }));
    if (!ms.length && !answer) out.push(h("p", { className: "none" }, "Nothing matches"));
  } else { answer = null; ms = mine().sort((a, b) => b.started - a.started); out.push(...going(), todo() || ""); }
  for (const m of ms) { const d = q && asks(q) ? "" : day(m.started, m.off); if (d && d !== last) out.push(h("h2", {}, last = d)); out.push(meeting(m, use)); }
  if (!q && !ms.length) out.push(h("div", { className: "none" }, "Press Record when a meeting starts. The notes and the full transcript land here a minute or two after it ends", button("How to use Vanilla", () => go("#help"))));
  const f = document.activeElement?.closest?.("#list a")?.hash, at = box.scrollTop; box.replaceChildren(...out); box.scrollTop = at; if (f) [...box.querySelectorAll("a")].find(a => a.hash === f)?.focus({ preventScroll: true });
  const n = $("#net"); n.hidden = book.line; n.textContent = book.line ? "" : book.why || `${AWAY}. Recording and your changes still work`;
  const on = now && !now.paused; $("#rec").className = on && !now.dead ? "live" : ""; $("#rec span").textContent = !now ? "Record" : !on ? "Not recording" : now.dead ? "No sound" : "Recording"; $("#offer").hidden = !call || !!on; $("#offer").textContent = call;
  if (all) todoPage(all);
}
$("#find").oninput = () => { draw(); $("#list").scrollTop = 0; };
$("#find").onkeydown = e => { if (e.key === "Enter" && asks(e.target.value)) { askAll(e.target.value.trim()); if (matchMedia("(pointer: coarse)").matches) e.target.blur(); } else if (e.key === "Escape") { e.target.value = ""; draw(); } };
const again = calm(draw); hear("list meet changed state sent across line waiting", again);
let was = nth(Date.now() / 1000 - 4 * 3600, book.off); setInterval(() => { const d = nth(Date.now() / 1000 - 4 * 3600, book.off); if (d !== was) { was = d; again(); } }, 60000);  // a new day has begun

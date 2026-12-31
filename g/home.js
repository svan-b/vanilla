// The first screen: what was promised and is still open, then the meetings by day, each with the faces of whoever was there. The box above finds a meeting, and puts a question to all of them.
import { h, clock, by, dated, when, long, pieces, UNDER } from "./page.js";
import { $, wide, hm, day, date, say, button, head, go, yours, upper, listed, calm, shown, pressed, people, short, first, bits, anew, brief, faces, facesOf, projects, here, AWAY } from "./ui.js";
import { meets, book, change, gone, hear, tell, jots } from "./book.js";
import { patient, time, onLaptop, Offline } from "./link.js";
import { now, addFile } from "./record.js";
import { sending, look } from "./rec.js";
import { STATE, showing } from "./meet.js";
import { toLine } from "./play.js";
import { asks, wanted, line } from "./seek.js";
import { everything } from "./share.js";
import { promises, picked, laterOn, nth, dueWord, dueWords, agoWord, stretch } from "./todo.js";
import { askCard } from "./who.js"; import { shell } from "./shell.js"; import { stale, dayDial, hour } from "./dial.js"; import { coming, ended } from "./next.js"; import { project } from "./projects.js";

export const mine = () => [...meets.values()].filter(m => !gone(m.id)); const DAY = 86400;
let answer = null, all = null, side = "you", beside = null;  // the question he put to every meeting; the page with every to-do, while it is showing, and whose it shows; what draws another page that has to-dos on it
export const opened = { id: null }, besides = fn => { beside = fn; };  // the to-do that is opened
const texts = new Map(), rows = new Map();  // the list is put together again at every change, and a meeting that reads the same keeps its row
hear("meet", id => { texts.delete(id); rows.delete(id); stale(meets.get(id)); });
const words = m => { let t = texts.get(m.id); if (!t) texts.set(m.id, t = [...pieces(m).filter(([, x]) => x !== "~ " + UNDER).flatMap(([, text, x]) => [text, typeof x === "string" ? x : x?.who]), ...jots(m.id).map(j => j.text), m.jot, ...(m.booked || []).flatMap(e => [e.title, ...e.who])].filter(Boolean).join("\n").toLowerCase()); return t; };

// ---- finding
function found(q, open) {
  const use = wanted(q, open), count = m => use.filter(f => f(words(m))).length, some = mine().map(m => [count(m), m]), best = Math.max(0, ...some.map(([n]) => n)), least = !asks(q) ? use.length : Math.max(1, Math.min(best, Math.ceil(use.length / 2)));
  const ms = some.filter(([n]) => n >= least).sort(([a, x], [b, y]) => (asks(q) ? b - a : 0) || y.started - x.started).map(([, m]) => m); return !ms.length && !open && /\d$/.test(q) ? found(q, true) : [ms, use];  // 76 is on its way to being 766
}
/** A question to his meetings: `a` has it, and gets the answer. `among`: only these, and `a.of` says what they are filed under. `show` puts what there is so far on the page, and says whether it is still wanted. */
export async function find(a, show, away = AWAY, among) {
  const wrong = e => { a.trouble = e instanceof Offline ? away : e.message; return show(); }; show();
  try { Object.assign(a, await patient("find", { q: a.q, in: among, of: a.of, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }, wrong), { trouble: "" }); show(); } catch (e) { wrong(e); }
}
function askAll(q) { if (answer?.q === q && !answer.trouble) return; const a = answer = { q }; find(a, () => { const is = answer === a; if (is) draw(); return is; }, `${AWAY}, so it can't be asked. These meetings have your words in them`); }
/** The question, and the answer with the lines it rests on. */
export function said(a) {
  return h("div", { className: "answer", role: "status" }, h("p", { className: "q" }, a.q), a.trouble ? h("p", {}, a.trouble) : a.answer == null ? h("p", { className: "busy" }, "Reading your meetings") : [h("p", {}, a.found === "no" ? `I couldn't find that in ${a.of ? `the ${a.of}` : "your"} meetings` : a.answer),
    a.proof.map(p => { const m = meets.get(p.m); return m && button([h("small", {}, `${date(m.started, m.off)}, ${m.title}`), h("q", {}, p.text), p.who && h("small", {}, p.who), p.over && h("small", {}, UNDER)], () => toLine(m, p.t), { className: "proof" }); })]);
}
/** The projects whose name he is typing. */
function filed(q, count) { const ws = q.toLowerCase().split(/\s+/); return [...projects()].filter(([n]) => { const has = n.toLowerCase().split(/[\s-]+/); return ws.every(w => has.some(x => x.startsWith(w))); }).slice(0, 3).map(([n, ms]) => project(n, ms, count)); }
/** Somebody he talks to, by the whole name or the first one: what is still open between them comes before the meetings. */
function person(q, every, today) {
  const s = q.toLowerCase(), who = s.length > 1 && [...people(), ...every.map(x => x.a.who)].find(n => n.toLowerCase() === s || n.toLowerCase().split(" ")[0] === s); if (!who) return null;
  const ms = mine().filter(m => Object.values(m.voices).includes(who)), live = every.filter(x => !x.done && x.later <= time()), last = ms.length && day(Math.max(...ms.map(m => m.started)));
  const part = (name, xs, how) => xs.length > 0 && [h("h2", {}, name), h("ul", { className: "todo" }, byDue(xs).map(x => row(x, today, "who/", how)))];
  return h("section", { className: "todos" }, last && h("p", {}, `You last talked ${/^(Today|Yesterday)$/.test(last) ? last.toLowerCase() : `on ${last}`}`),
    part("You said you would", live.filter(x => x.his && ms.includes(x.m))), part(`Waiting on ${who.split(" ")[0]}`, live.filter(x => !x.his && x.a.who.split(/, | and | & /).includes(who)), { bare: true }));
}

// ---- to do
export const byDue = xs => xs.sort((a, b) => (a.due ?? 1e9) - (b.due ?? 1e9) || b.m.started - a.m.started), mark = (x, v) => change(x.m.id, `todo/${x.a.id}`, v), undo = (x, v) => button("Undo", () => { mark(x, v); $("#toast")?.remove(); });
/** How many of his own promises still need him, by meeting: the orange number. */
export function counted(every = promises(mine())) { const t = time(), p = picked(every, t, book.off), n = Object.create(null); for (const x of every) if (x.his && !x.done && x.later <= t && !p.faded(x)) n[x.m.id] = (n[x.m.id] || 0) + 1; return n; }
/** One promise, in one line: which meeting it comes from shows when it is opened. `under`: what its heading says about the day already. `bare`: its heading says whose it is. `wait`: it stands among his own, so it says whom he is waiting for. */
export function row(x, today, place, { under, bare, wait } = {}) {
  const { m, a } = x, id = place + x.id, on = opened.id === id, to = laterOn(x, today), who = !x.his && a.who, sub = [wait && who && `Waiting on ${first(who, m)}`, x.due == null && a.due && upper(by(a.due).slice(2))].filter(Boolean).join(", "), was = a.todo || (x.done ? "done" : "");
  const end = x.done ? "" : under === "Late" ? agoWord(x.due, today) : brief(dueWord(a.due, x.due, today), under);
  const press = () => { opened.id = on ? null : id; draw(); shown($(/^(home|who)/.test(place) ? "#list" : "#page")); }, act = (v, text) => { opened.id = null; mark(x, v); if (text) say(text, undo(x, was === "done" && v === "done" ? "" : was), 8000); };
  return h("li", { "data-id": id, className: on ? "on" : "" }, h("input", { type: "checkbox", checked: x.done, "aria-label": `Done: ${who ? `Waiting on ${who}: ` : ""}${a.what}`, onchange: e => act(e.target.checked ? "done" : "", e.target.checked && "Done") }),
    h("div", { className: "p", role: "button", tabIndex: 0, "aria-expanded": String(on), onclick: press, onkeydown: pressed(press) }, who && !bare && !wait && h("span", { className: "sr" }, `${who}: `), h("span", { className: "x" }, a.what), a.doubt && h("em", { className: "doubt" }, "Hear this for yourself"), sub && h("small", {}, sub)),
    end && h("span", { className: `due${x.due != null && x.due <= today + 1 ? " hot" : ""}` }, end), who && !bare && facesOf(who),
    on && h("div", { className: "why" }, h("small", {}, `${who ? `${who}, ` : ""}${m.title}, ${date(m.started, m.off)}${x.due != null ? `, ${x.due < today ? "was " : ""}due ${dueWords(a.due, x.due, today)}` : ""}`), bits(m, a, 3),
      h("div", { className: "row" }, a.doubt && button("That's right", () => change(m.id, `right/${a.id}`, true)), !x.done && !x.later && to && button(`Not until ${new Date(to * 864e5).toLocaleDateString([], { weekday: "long", timeZone: "UTC" })}`, () => act(`later:${to * DAY - book.off * 60 + 4 * 3600}`, "It comes back then")),
        x.later > time() && button("Show it again", () => act("")), !x.done && button("Take it off the list", () => act("drop", "Taken off the list. It stays in the notes")), button("Open the meeting", () => go("#m/" + m.id)))));
}
function todo(every, his) {
  const p = picked(every, time(), book.off); if (!p.show.length && !p.open.length) return null; const said = !p.show.length ? "Nothing for today" : p.show.every(x => x.done) && "That's it for today";
  return h("section", { className: "todos" }, h("h2", {}, "To do", h("a", { href: "#todo" }, `All ${his || ""}`.trim())), h("ul", { className: "todo" }, p.show.map(x => row(x, p.today, "home/", { wait: true })), said && h("li", { className: "said" }, said),
    p.more > 0 && h("li", { className: "rest" }, h("a", { href: "#todo" }, `${p.more} more for today`))));
}
/** Everything that is open: his own by when it is due, and what he waits for by person. `home`: on a computer this is the first screen. */
export function todoPage(page, home = all?.home) {
  all = { page, home }; const t = time(), every = promises(mine()), p = picked(every, t, book.off), his = side === "you", ours = every.filter(x => x.his === his), open_ = x => !x.done && x.later <= t && !p.faded(x), ul = (xs, how) => h("ul", { className: "todo" }, xs.map(x => row(x, p.today, "all/", how)));
  const by = new Map(); for (const x of byDue(ours.filter(open_))) { const k = his ? stretch(x.due, p.today) : x.a.who; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  const fold = (name, xs) => {  // its rows are made when it is opened, since there can be thousands
    const open = page.querySelector(`details[data-k="${name}"]`)?.open || false, d = xs.length > 0 && h("details", { open, "data-k": name, ontoggle: () => { if (d.open && d.childElementCount < 2) d.append(ul(xs)); } }, h("summary", {}, name, h("small", {}, String(xs.length))), open && ul(xs)); return d;
  };
  const folds = [fold("Put off", byDue(ours.filter(x => !x.done && x.later > t))), fold("Older than two weeks", ours.filter(x => !x.done && x.later <= t && p.faded(x)).sort((a, b) => b.m.started - a.m.started)), fold("Done", ours.filter(x => x.done && x.at > t - 14 * DAY).sort((a, b) => b.at - a.at))].filter(Boolean);
  const tabs = h("div", { className: "tabs", role: "tablist", "data-id": "whose" }, [["you", "You"], ["others", "Others"]].map(([k, v]) => { const n = every.filter(x => x.his === (k === "you") && open_(x)).length; return button([v, n > 0 && [" ", h("i", {}, String(n))]], () => { side = k; opened.id = null; todoPage(page); page.scrollTop = 0; }, { role: "tab", ariaSelected: String(side === k) }); }));
  anew(page, () => page.replaceChildren(head(home ? null : "#"), h("article", { className: "todos" }, h("div", { className: "up" }, h("h1", {}, "To do"), every.length > 0 && tabs),
    !by.size && h("p", { className: "hint" }, !every.length ? "What you and others promise in a meeting shows up here by itself" : his ? "Nothing on your list" : "You aren't waiting on anybody"),
    [...by].map(([k, xs]) => [h("h2", {}, !his && facesOf(k), k), ul(xs, his ? { under: k } : { bare: true })]), folds.length > 0 && h("div", { className: "card folds" }, folds))));
}
export const leaveTodo = () => { all = null; };

// ---- the list
function going() {  // what is being recorded or sent, and what is kept nowhere but here
  const out = [];
  for (const s of book.on) if (!look(s.id).stopped && s.id !== now?.meet) { const on = s.parts.filter(p => p.said === "on" || p.said === "muted"), lost = s.parts.filter(p => p.said === "away"); out.push(h("a", { href: "#rec/" + s.id, className: "live" }, h("span", { className: "av onair" }), h("b", {}, book.line ? "Being recorded now" : `Was being recorded at ${hm(onLaptop(book.at / 1000))}`), h("small", {}, `Since ${hm(s.started)}, ${on.length ? `on ${listed(on.map(p => yours(p.name)))}` : lost.length ? `but no word from ${listed(lost.map(p => yours(p.name)))} since ${hm(Math.max(...lost.map(p => p.since)))}` : "but nothing is hearing it"}`))); }
  for (const { t, s } of sending()) out.push(h(t.file ? "p" : "a", { className: "busy", href: "#rec/" + t.meet }, book.line ? `Sending ${t.file || `your ${hm(t.started)} recording`}${s > 3 ? `, about ${s < 90 ? `${s} seconds` : `${Math.round(s / 60)} minutes`}` : ""}. Keep Vanilla open` : `${t.file || `Your ${hm(t.started)} recording`} is safe here, and goes to your home computer when that answers`, !t.file && [" ", h("u", {}, "Open it")]));
  const out_ = mine().map(m => m.status === "waiting" ? m.why : m.check === "wait" ? m.stuck : "").find(x => /signed out/.test(x)); if (out_) out.push(h("div", { className: "notice" }, h("p", {}, `${out_}. The transcripts are here, and the notes follow by themselves after that`)));
  if (book.lacks != null) out.push(h("div", { className: "notice" }, h("p", {}, book.lacks ? `Your subscription ended on ${date(book.lacks)}. Recording and transcripts go on, and the notes wait` : "The notes wait for your invitation"), here || shell?.home ? button("Paste an invitation", askCard) : ""));
  if (book.only.length && book.line) { const n = book.only.length; out.push(h("div", { className: "notice" }, h("p", {}, `${n} ${n === 1 ? "meeting is" : "meetings are"} only on this device`), button("Put back on your home computer", async () => { const ms = book.only.map(id => meets.get(id)).filter(Boolean); book.only = []; draw(); await addFile(new File([await everything(ms, [])], "Vanilla.zip")); say("Putting them back"); }))); }
  return out;
}
function meeting(m, use, count = 0) {
  const hit = use && line(m.lines, use), named = use?.every(f => f(m.title.toLowerCase())), [l, i, n] = hit || [], from = i > 40 ? l.text.lastIndexOf(" ", i - 20) + 1 : 0;  // so that the word he looked for can be seen
  const sub = l ? [`${m.untimed ? "" : clock(l.t) + " "}${from ? "… " : ""}${l.text.slice(from, i)}`, l.text.slice(i, i + n), l.text.slice(i + n)] : [STATE[m.status]], name = use ? m.title : short(m);
  const on = showing() === m.id, at = hm(m.started, m.off), size = long(m), like = [name, m.title, at, size, m.status, on, named, count, m.rev, ...sub].join("\n"), was = rows.get(m.id); if (was?.like === like) return was.row;
  const row = h("a", { href: "#m/" + m.id, className: use ? "found" : null, "aria-current": on ? "page" : null, onclick: l && !named && (e => { e.preventDefault(); toLine(m, l.t); }) }, faces(m), h("b", {}, name, m.title !== name && h("i", {}, m.title.slice(name.length))), h("small", {}, at, size && h("i", {}, ` · ${size}`)), count > 0 && [h("i", { className: "count", "aria-hidden": "true" }, String(count)), h("i", { className: "sr" }, `${count} open`)], sub[0] != null && h("span", {}, sub[0], l && [h("mark", {}, sub[1]), sub[2]])); rows.set(m.id, { like, row }); return row;
}
hear("newer", async ms => { await addFile(new File([await everything(ms, [])], "Vanilla.zip")); });  // the laptop has an older copy of these
let call = "";  // the call going on beside Vanilla, for as long as it lasts
export const onCall = text => { call = text; draw(); };
/** `only`: just the list, as a word is being typed in the search. */
export function draw(only) {
  const q = $("#find").value.trim(), box = $("#list"), out = [], every = promises(mine()), count = counted(every), his = Object.values(count).reduce((a, b) => a + b, 0); let last, ms, use;
  if (q) {
    [ms, use] = found(q); if (answer && answer.q !== q) answer = null; const who = person(q, every, nth(time() - 4 * 3600, book.off));
    if (answer) out.push(said(answer)); else if (asks(q)) out.push(button(`Ask: ${q}`, () => askAll(q), { className: "asking" })); const ps = filed(q, count); out.push(...ps);
    if (who) out.push(who); if (!ms.length && !answer && !who && !ps.length) out.push(h("p", { className: "none" }, "Nothing matches"));
  } else { answer = null; ms = mine().sort((a, b) => b.started - a.started); out.push(...going(), ...ended(), ...coming(), !wide.matches && todo(every, his) || ""); }
  for (const m of ms) { const d = q && asks(q) ? "" : day(m.started, m.off); if (d && d !== last) out.push(h("h2", {}, last = d)); out.push(meeting(m, use, count[m.id])); }
  if (!q && !ms.length) out.push(h("div", { className: "none" }, "Press the orange button when a meeting starts. The notes and the full transcript land here a minute or two after it ends", button("How to use Vanilla", () => go("#help"))));
  const f = document.activeElement?.closest?.("#list > a"); anew(box, () => box.replaceChildren(...out)); if (f) [...box.querySelectorAll("a")].find(a => a.hash === f.hash && a.dataset.id === f.dataset.id)?.focus({ preventScroll: true });
  const n = $("#net"); n.hidden = book.line; n.textContent = book.line ? "" : book.why || `${AWAY}. Recording and your changes still work`;
  const on = now && !now.paused; $("#rec").className = !now ? "" : !on ? "odd" : now.dead ? "odd bad" : "live"; $("#rec b").textContent = !now ? "Record" : !on ? "Not recording" : now.dead ? "No sound" : "Recording"; $("#todos small").textContent = his || "";
  for (const [e, is] of [["#todos", /^(todo)?$/], ["#weeks", /^weeks$/], ["#projects", /^projects/]]) is.test($("#page").dataset.at) ? $(e).setAttribute("aria-current", "page") : $(e).removeAttribute("aria-current"); $("#offer").hidden = !call || !!on; $("#offer").textContent = call;
  watch(); if (only) return; if (all) todoPage(all.page); beside?.();
}

// ---- the watch around Record: today, twelve hours round, with what was recorded so far
let drawn = "";
function watch() {
  const t = Date.now() / 1000, off = book.off, today = nth(t, off), size = wide.matches ? 86 : 96, part = (from, secs) => { const a = hour(from, off); return [a, a + secs / 43200]; };
  const done = mine().filter(m => nth(m.started, off) === today && !m.untimed && !m.debrief).map(m => part(m.started, m.length || 0)); if (now && !now.paused) done.push(part(now.started, t - now.started));
  const like = JSON.stringify([size, Math.floor(t / 60), done.length, now?.meet]); if (like === drawn) return; drawn = like;
  $("#rec .dial")?.remove(); $("#rec").prepend(dayDial(size, hour(t, off), done)); $("#date b").textContent = when(t, { weekday: "long" }, off); $("#date small").textContent = dated(t, off); $("#rec span").textContent = `${when(t, { weekday: "short" }, off)} ${dated(t, off)}`;
}
hear("second", secs => { $("#rec time").textContent = clock(secs); });

const finder = on => { $("#side").classList.toggle("finding", on); $("#seek").ariaExpanded = String(on); $("#seek").ariaLabel = on ? "Close the search" : "Search or ask"; };
const seek = on => { finder(on); if (on) $("#find").focus(); else if ($("#find").value) { $("#find").value = ""; draw(); } };
$("#seek").onclick = () => seek(!$("#side").classList.contains("finding"));
$("#find").oninput = () => { draw(true); $("#list").scrollTop = 0; };
$("#find").onkeydown = e => { if (e.key === "Enter" && asks(e.target.value)) { askAll(e.target.value.trim()); if (matchMedia("(pointer: coarse)").matches) e.target.blur(); } else if (e.key === "Escape") { e.stopPropagation(); if ($("#side").classList.contains("finding") && !wide.matches) { seek(false); $("#seek").focus(); } else { e.target.value = ""; draw(); } } };
const again = calm(draw); hear("list meet changed state sent across line waiting next", again); wide.addEventListener("change", () => { if ($("#find").value) finder(true); again(); });  // what he looked for goes on counting, so the box has to be there
const days = () => [0, 4].map(h => nth(Date.now() / 1000 - h * 3600, book.off)).join(); let was = days(); setInterval(() => { watch(); const d = days(); if (d !== was) { was = d; tell("day"); again(); } }, 15000);  // a new day has begun: its name at midnight, its list at four

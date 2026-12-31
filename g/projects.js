// The projects: a deal, a client, a case, each with its meetings and all that came of them. No list of them is kept anywhere: one is there as long as a meeting carries its name.
import { h, kept, nobody, dated, long, by, decided, sentences, marked, named, OPEN } from "./page.js";
import { svg, I, date, day, say, button, ask, dots, head, go, short, few, face, faces, crowd, shown, pressed, bits, anew, brief, projects, projectAt, tile, askBar, undone } from "./ui.js";
import { book, change } from "./book.js";
import { time } from "./link.js";
import { counted, byDue, row, opened, besides, find, said } from "./home.js";
import { twins } from "./weeks.js";
import { promises, nth, dueWords } from "./todo.js";
import { talk } from "./dial.js";
import { shareAll } from "./give.js";

const MOST = 5, full = new Set(), on = m => brief(dated(m.started, m.off));  // `full`: the lists he has opened to their end. `on`: "8 Dec"
let page = null, name = null, foot = null, asked = null;  // `foot`: the box to ask in, and the answer above it

const entry = (to, picture, title, sub, count) => h("a", { href: to, "data-id": to }, picture, h("b", {}, title), h("small", {}, sub), count > 0 && [h("i", { className: "count", "aria-hidden": "true" }, String(count)), h("i", { className: "sr" }, `${count} open`)]);
const open = (ms, count) => ms.reduce((a, m) => a + (count[m.id] || 0), 0), many = ms => ms.length === 1 ? "1 meeting" : `${ms.length} meetings`;
/** One project as a row: here, and in the list when he looks for it. */
export const project = (n, ms, count) => entry(projectAt(n), tile(n), n, `${many(ms)} · ${day(ms[0].started, ms[0].off)}`, open(ms, count));

export function projectsPage(to = page, of = name) {
  page = to; if (of !== name) { name = of; full.clear(); asked = null; foot = askBar("Ask about this project", question); } besides(() => page && projectsPage()); const all = projects(), count = counted();
  if (name != null) { const n = [...all.keys()].find(n => n.toLowerCase() === name.toLowerCase()); if (!n) return go("#projects", true); name = n; return one(n, all.get(n), count); }
  anew(page, () => page.replaceChildren(head("#"), h("article", { className: "todos" }, h("div", { className: "up" }, h("h1", {}, "Projects"), twins("projects")),
    all.size ? h("div", { className: "files" }, [...all].map(([n, ms]) => project(n, ms, count))) : h("p", { className: "hint" }, "Meetings about the same deal, client or case are kept together here by themselves"))));
}
export const leaveProjects = () => { page = null; besides(null); };

/** A heading and what stands under it. What matters less by now is one row at its end, until he presses that. */
function part(title, now, rest, label, look, kind) {
  const all = full.has(title); if (!now.length && !rest.length) return null; if (now.length && rest.length === 1) { now = [...now, ...rest]; rest = []; }
  return [h("h2", {}, title), h(kind === "files" ? "div" : "ul", { className: kind }, now.map(look), rest.length > 0 && h(kind === "files" ? "div" : "li", { className: "others", "data-id": "more/" + title }, button(h("span", {}, `${rest.length} ${label}`), () => { all ? full.delete(title) : full.add(title); projectsPage(); }, { className: "fold", "aria-expanded": String(all) })), all && rest.map(look))];
}
/** One thing out of a meeting, with the day it was. Opened, it shows what was said. */
function point([m, p, text, { sub, lead, small } = {}]) {
  const id = `file/${m.id}/${p.id}`, is = opened.id === id, press = () => { opened.id = is ? null : id; projectsPage(); shown(page); };
  return h("li", { "data-id": id, className: is ? "on" : "" }, lead && h("span", { className: lead === "ask" ? "lead ask" : "lead", "aria-hidden": "true" }, lead !== "ask" && svg(I[lead])),
    h("div", { className: "p", role: "button", tabIndex: 0, "aria-expanded": String(is), onclick: press, onkeydown: pressed(press) }, h("span", { className: "x" }, text), p.doubt && h("em", { className: "doubt" }, "Hear this for yourself"), sub && h("small", {}, sub)), !small && h("span", { className: "due" }, on(m)),
    is && h("div", { className: "why" }, h("small", {}, `${m.title}, ${date(m.started, m.off)}`), bits(m, p, 3), h("div", { className: "row" }, p.doubt && button("That's right", () => change(m.id, `right/${p.id}`, true)), button("Open the meeting", () => go("#m/" + m.id)))));
}
/** What a meeting settled, and what it left open. */
const settled = m => kept(m.notes.decisions).filter(p => p.state !== "leaning").map(p => [m, p, p.text, { lead: "tick" }]);
const left = m => [...kept(m.notes.decisions).filter(p => p.state === "leaning").map(p => [m, p, p.text, { sub: "Leaning this way", lead: "ask" }]), ...kept(m.notes.questions).map(p => [m, p, p.text, { lead: "ask" }]), ...kept(m.notes.actions).filter(a => nobody(a.who) && !a.done && a.todo !== "drop").map(a => [m, a, a.what + by(a.due), { sub: "Nobody took this on", lead: "ask" }])];
/** The numbers as they stood last, and what one was before when it has changed since: [[meeting, number, the one before with its meeting]]. */
function numbers(ms) {
  const by = new Map(); for (const m of ms) for (const p of kept(m.notes.figures)) { const k = p.what.toLowerCase(), x = by.get(k); if (!x) by.set(k, [m, p]); else if (!x[2] && x[0] !== m && p.value !== x[1].value) x[2] = [m, p]; } return [...by.values()];
}
const people = ms => [...new Set(ms.flatMap(m => crowd(m).filter(named)))];

function one(n, ms, count) {
  const today = nth(time() - 4 * 3600, book.off), all = promises(ms), live = byDue(all.filter(x => !x.done)), last = ms[0], who = people(ms), hours = ms.reduce((a, m) => a + (m.untimed || m.debrief ? 0 : m.length || 0), 0), done = ms.flatMap(settled), nums = numbers(ms), show = (...xs) => foot.bar.parentNode === page ? xs.forEach((x, i) => page.children[i].replaceWith(x)) : page.replaceChildren(...xs, foot.bar);  // he may be typing in it
  const [more, menu] = dots([["Rename", () => rename(n, ms), I.pen], ["Remove", () => remove(n, ms), I.bin]]), gist = sentences(marked(last.notes)).slice(0, 2).join(" ");
  anew(page, () => show(head("#projects", "", button(svg(I.share), () => shareAll(n, () => file(n, ms), ms), { className: "quiet", id: "share", "aria-label": "Share" }), more, menu), h("article", {},
    h("div", { className: "hd panel file" }, h("h1", { onclick: () => { if (!getSelection().toString()) rename(n, ms); } }, n), h("p", { className: "meta" }, `${many(ms)}${ms.length > 1 ? ` since ${on(ms.at(-1))}` : ""}`, hours > 0 && [" · ", h("span", {}, long({ length: hours }))]),
      who.length > 0 && h("p", { className: "with" }, h("span", { className: "crowd", "aria-hidden": "true" }, who.slice(0, 4).map(n => face(n))), h("span", {}, few(who.map(n => n.split(" ")[0])))),
      h("nav", { className: "past", "aria-label": "Its meetings" }, ms.slice(0, 12).map(m => h("a", { href: "#m/" + m.id, "aria-label": `${m.title}, ${date(m.started, m.off)}${count[m.id] ? `, ${count[m.id]} open` : ""}` }, talk(m, 52, { count: count[m.id] }), h("small", { "aria-hidden": "true" }, on(m)))))),
    h("div", { className: "notes" }, gist && [h("h2", {}, "Last time"), h("a", { className: "gist", href: "#m/" + last.id }, h("span", {}, gist), h("small", {}, `${short(last)}, ${day(last.started, last.off).replace(/^(Today|Yesterday)$/, x => x.toLowerCase())}`))],
      part("To do", live, byDue(all.filter(x => x.done)).reverse(), "done", x => row(x, today, "file/"), "todo"), part("Decided", done.slice(0, MOST), done.slice(MOST), "earlier", point, ""), part("Left open", left(last), ms.slice(1).flatMap(left), "from earlier meetings", point, ""),
      part("Numbers", nums.slice(0, 6), nums.slice(6), "more", ([m, p, was]) => point([m, p, [h("b", {}, p.value), p.what], { sub: was ? `Was ${was[1].value} on ${on(was[0])}` : on(m), small: true }]), "nums"),
      part("Meetings", ms.slice(0, MOST), ms.slice(MOST), "earlier", m => entry("#m/" + m.id, faces(m), short(m), [day(m.started, m.off), long(m)].filter(Boolean).join(" · "), count[m.id]), "files")))));
}

function question(q) { const a = asked = { q, of: name }; find(a, () => { const is = asked === a; if (is) answered(); return is; }, undefined, projects().get(name)?.map(m => m.id)); }
function answered() { const at = foot.said.scrollTop; foot.said.replaceChildren(...asked ? [button(svg(I.x), () => { asked = null; answered(); }, { className: "quiet", "aria-label": "Close" }), said(asked)] : []); foot.said.scrollTop = at; }

/** The whole project on a page or two, to paste or to send: what is open, what was settled, and a line for each of its meetings. */
export function file(n, ms) {
  const own = ms.find(m => m.owner)?.owner || "Me", when = m => dated(m.started, m.off), who = people(ms), out = [["title", n]], sure = p => p.doubt ? OPEN : "", add = (title, xs) => xs.length && out.push(["h", title], ...xs), at = m => dated(m.started, m.off, false, true);
  out.push(["meta", `${many(ms)}, ${ms.length > 1 ? `${at(ms.at(-1))} to ${at(ms[0])}` : at(ms[0])}${who.length ? `. With ${few(who, 99)}` : ""}`]);
  add("To do", byDue(promises(ms).filter(x => !x.done)).map(x => ["do", `${x.a.what}${x.due != null ? by(dueWords(x.a.due, x.due, -1e9)) : by(x.a.due)}${sure(x.a)}`, { who: x.a.who === "You" ? own : x.a.who, done: false }]));
  add("Decided", ms.flatMap(m => settled(m).map(([, p]) => ["li", `${when(m)}: ${decided(p)}${sure(p)}`]))); add("Left open last time", left(ms[0]).map(([, p, text, { sub }]) => ["li", `${text}${sub ? ` (${sub.toLowerCase()})` : ""}${sure(p)}`]));
  add("Numbers", numbers(ms).map(([m, p, was]) => ["li", `${p.what}: ${p.value}${sure(p)}, ${when(m)}${was ? `. It was ${was[1].value} on ${when(was[0])}` : ""}`])); add("Meetings", ms.map(m => ["li", `${dated(m.started, m.off, true, true)}, ${m.title}${m.notes.summary ? `. ${sentences(marked(m.notes))[0]}` : ""}`])); return out;
}

// ---- its name. It lies in the meetings, so each of them gets the other one, and what follows about it goes there too
function put(ms, was, now) {
  const had = ms.map(m => [m.id, m.mine?.about?.[1] ?? null]); for (const m of ms) change(m.id, "about", [...new Set(m.notes.about.flatMap(x => x === was ? now || [] : x))]);
  return () => { for (const [id, v] of had) change(id, "about", v); };
}
function rename(n, ms) {
  const others = [...projects().keys()].filter(x => x !== n);
  ask({ title: "Rename", value: n, known: others, done: v => {
    v = v.replace(/\s+/g, " ").slice(0, 60).trim(); if (v === n) return; const same = others.find(x => x.toLowerCase() === v.toLowerCase()), to = same || v; name = to; const back = put(ms, n, to); go(projectAt(to), true);
    say(same ? `Put together with ${same}` : "Renamed", undone(() => { name = n; back(); go(projectAt(n), true); }), 10000);
  } });
}
function remove(n, ms) { const back = put(ms, n); go("#projects", true); say("Removed. Its meetings stay", undone(() => { back(); go(projectAt(n), true); }), 10000); }

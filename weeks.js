// The weeks: every meeting as its dial, on the day it was. A month, a week or one meeting opens what came of it, ready to be pasted into a log.
import { h, kept, dated, by } from "./page.js";
import { wide, head, go, button, day, say, short, first, low, upper, brief, anew, calm, projectAt } from "./ui.js";
import { book, hear } from "./book.js";
import { mine, counted } from "./home.js";
import { STATE } from "./meet.js";
import { promises, nth, dueWord, dueWords } from "./todo.js";
import { talk } from "./dial.js";

let page = null, at = null, many = 0;  // what is open: a month ("2026-12"), a week (the day number of its Monday), a meeting (its id) or nothing
const DAY = 86400, on = d => new Date(d * 864e5), part = (d, o) => on(d).toLocaleDateString("en", { timeZone: "UTC", ...o }), monday = d => d - (on(d).getUTCDay() + 6) % 7, month = d => on(d).toISOString().slice(0, 7);
const span = w => { const a = `${on(w).getUTCDate()}`, m = d => part(d, { month: "long" }), e = w + 4; return `${a}${m(w) === m(e) ? "" : ` ${m(w)}`} to ${on(e).getUTCDate()} ${m(e)}`; };
/** Where there is no room for both on the first screen, one leads to the other. */
export const twins = at => h("div", { className: "tabs twins", role: "tablist" }, [["weeks", "Weeks"], ["projects", "Projects"]].map(([k, v]) => button(v, () => go("#" + k, true), { role: "tab", ariaSelected: String(k === at) })));
const hours = ms => { const n = ms.reduce((a, m) => a + (m.untimed || m.debrief ? 0 : m.length || 0), 0) / 3600; return !n ? "" : n < 1 ? `${Math.max(1, Math.round(n * 60))} minutes` : `${+n.toFixed(1)} hours`; };

/** What came of these meetings, in the order they were held. Those of one project stand together under its name, each point with its day, and the others after them, each under its own: [{ file, ms, xs: [{ kind, text, due, until, on }] }]. `kind`: 0 settled, 1 done, 2 still open. `due` is for the screen, i.e. "tomorrow", and `until` for a log, where it has to say the same next month. */
function came(ms, today) {
  const all = new Map();
  for (const m of ms.slice().sort((a, b) => a.started - b.started)) {
    const file = ms.length > 1 && m.notes?.about?.[0], k = file || m.id, on = file && brief(dated(m.started, m.off)), say = x => `${x.his ? "You" : first(x.a.who, m)} to ${low(x.a.what, m)}`; if (!all.has(k)) all.set(k, { file, ms: [], xs: [] });
    const it = all.get(k), put = (kind, text, due, until) => it.xs.push({ kind, text, due, until, on }); it.ms.push(m); for (const p of kept(m.notes?.decisions)) if (p.state !== "leaning") put(0, p.text.replace(/\.$/, ""));
    for (const x of promises([m])) { const w = !x.done && dueWord(x.a.due, x.due, today); x.done ? put(1, `Done: ${say(x)}`) : put(2, say(x), w && (w === "Late" ? "late" : low(w, m)), by(x.due != null ? dueWords(x.a.due, x.due, -1e9) : x.a.due)); }
  }
  for (const it of all.values()) it.xs.sort((a, b) => a.kind - b.kind); return [...all.values()].sort((a, b) => !!b.file - !!a.file);
}
function log(name, ms, today) {
  const all = came(ms, today), one = ms.length === 1, what = one ? `${short(ms[0])}, ${day(ms[0].started, ms[0].off).replace(/^(Today|Yesterday)$/, x => x.toLowerCase())}` : [`${ms.length} meetings`, hours(ms)].filter(Boolean).join(", ");
  const text = () => [one ? "" : `${name}, ${what}`, ...all.map(({ file, ms: [m], xs }) => [file || `${dated(m.started, m.off, true)}, ${m.title}`, ...xs.map(x => `- ${x.kind === 2 ? "Open: " : ""}${x.text}${x.until || ""}${x.on ? ` (${x.on})` : ""}`)].join("\n"))].filter(Boolean).join("\n\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text()); say("Copied"); } catch { say("It couldn't be copied here"); } };
  return h("section", { className: "log" }, h("h2", {}, one ? h("a", { href: "#m/" + ms[0].id }, what) : what, button("Copy", copy)), all.map(({ file, ms: [m, ...more], xs }) => [!one && h("h3", {}, h("a", { href: file ? projectAt(file) : "#m/" + m.id }, file || short(m)), " ", h("small", {}, file ? more.length > 0 && `${more.length + 1} meetings` : dated(m.started, m.off, true))),
    h("ul", {}, xs.length ? xs.map(x => h("li", { className: x.kind === 2 ? "open" : "" }, h("span", {}, x.text, x.due && [", ", h("em", {}, x.due)]), x.on && h("small", {}, x.on))) : h("li", { className: "hint" }, m.notes ? "Nothing was decided or promised" : STATE[m.status] || "No notes yet"))]));
}
export function weeksPage(to = page) {
  page = to; many ||= wide.matches ? 4 : 5; const today = nth(Date.now() / 1000, book.off), ms = mine().sort((a, b) => a.started - b.started), of = m => nth(m.started, m.off), by = new Map(); for (const m of ms) { const w = monday(of(m)); by.has(w) || by.set(w, []); by.get(w).push(m); }
  const all = [...by.keys()].sort((a, b) => b - a), shown = all.slice(0, many), days = Math.max(5, ...shown.flatMap(w => by.get(w)).map(m => of(m) - monday(of(m)) + 1)), pick = v => () => { at = at === v ? null : v; weeksPage(); }, open = v => ({ className: "wn", "aria-expanded": String(at === v), "data-id": String(v) });
  const grid = (name, kids) => { const g = h("div", { className: `wk ${name}`.trim() }, kids); g.style.setProperty("--days", days); return g; }, names = () => { const g = grid("names", Array.from({ length: days }, (_, i) => h("span", {}, part(monday(today) + i, { weekday: "short" })))); g.setAttribute("aria-hidden", "true"); return g; }; let last;
  const count = counted();
  anew(page, () => page.replaceChildren(head("#"), h("article", { className: "weeks todos" }, h("div", { className: "up" }, h("h1", {}, "Weeks"), twins("weeks")), !all.length && h("p", { className: "hint" }, "Your meetings stand here by week, once there are some"),
    shown.map(w => {
      const its = by.get(w), some = its.map(m => month(of(m))), mid = month(w + 3), k = some.includes(mid) ? mid : some[0], begins = k !== last && (last = k), day1 = Date.parse(k) / 864e5, year = on(day1).getUTCFullYear() !== on(today).getUTCFullYear();  // a week stands under the month its middle lies in, and a month's log has that month's own meetings
      return [begins && [h("h2", { className: "month" }, button(part(day1, { month: "long", ...year && { year: "numeric" } }), pick(k), open(k))), at === k && log(part(day1, { month: "long", year: "numeric" }), ms.filter(m => month(of(m)) === k), today), names()],
        h("div", { className: "week" }, button(w === monday(today) ? "This week" : w === monday(today) - 7 ? "Last week" : span(w), pick(w), open(w)),
          grid("", Array.from({ length: days }, (_, d) => h("div", {}, its.filter(m => of(m) - w === d).map(m => button([talk(m, 44, { count: count[m.id] }), h("span", {}, short(m))], pick(m.id), { className: "st", "aria-pressed": String(at === m.id), "aria-label": `${m.title}, ${day(m.started, m.off)}${count[m.id] ? `, ${count[m.id]} open` : ""}`, "data-id": m.id }))))),
          at === w ? log(upper(span(w)), its, today) : its.some(m => m.id === at) && log("", its.filter(m => m.id === at), today))];
    }), all.length > many && button("Earlier weeks", () => { many += 8; weeksPage(); }, { className: "plain" }))));
}
export const leaveWeeks = () => { page = null; };
hear("list meet changed day", calm(() => page && weeksPage()));

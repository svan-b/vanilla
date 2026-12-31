// What a meeting looks like outside the app. `pieces` lists it once and `paper` draws that list; share.js writes the same list out as text or a Word file.
export const h = (tag, p = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(p)) if (v != null && v !== false) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : k in e && k !== "list" ? e[k] = v : e.setAttribute(k, v === true ? "" : v);
  e.append(...kids.flat(9).filter(k => k != null && k !== false)); return e;
};
export const clock = t => { t = Math.max(0, Math.floor(t)); const m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, "0"); return t >= 3600 ? `${Math.floor(t / 3600)}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`; };
export const mins = s => s < 90 ? "1 min" : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
export const long = m => m.debrief ? "from memory" : m.length && !m.untimed ? mins(m.length) : "";  // a transcript that came without times doesn't say how long it was, and a debrief is no recording of the meeting at all
const forms = {};  // making one of these takes far longer than using it, and a list of a year's meetings needs it hundreds of times
export const when = (t, o, z) => { const d = new Date((t + z * 60) * 1000); return isNaN(d) ? "" : (forms[JSON.stringify(o)] ||= new Intl.DateTimeFormat([], { ...o, timeZone: "UTC" })).format(d); };  // `z`: minutes from UTC where the meeting was
/** "23 December", with the weekday and the year when asked for: the way the notes write a date. */
export const dated = (t, z, week, year) => [week && { weekday: "long" }, { day: "numeric" }, { month: "long" }, year && { year: "numeric" }].filter(Boolean).map(o => when(t, o, z)).join(" ");
export const named = v => !/^(You|Speaker \d+)$/.test(v);

// How the notes read as lines of text, on every screen and in everything that is shared. vanilla/notes.py writes the files on the laptop the same way.
export const kept = ps => (ps || []).filter(p => !p.out);
export const linesOf = p => p.lines?.length ? p.lines : p.line ? [p.line] : [];
export const by = due => {
  if (!due) return ""; due = due.replace(/(\d [A-Z][a-z]+|day), (tonight|today|this (morning|afternoon|evening))$/i, "$1"); const low = due.replace(/^[A-Z](?=[a-z ])/, x => x.toLowerCase()); if (/^(first|second|third|fourth|last)? ?(week|half|quarter) of\b/i.test(due)) return ", in the " + low;
  if (/^(by|before|after|on|at|in|within|during|until|till|this|next|every|each|when|once|as|early|late|later|around|about|sometime|end|today|tomorrow|tonight|asap|immediately|soon|shortly|between|from|upon|whenever|following|right|now|the|over)\b/i.test(due)) return ", " + low;
  if (/ to (the )?(\d|(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b)/i.test(due)) return ", " + due;  // from one day to another
  return ", by " + (/^(an?|first|second|third|fourth|last|mid)\b/i.test(due) ? low : due);
};
export const nobody = who => /^(not (said|given|clear|known|specified|assigned|stated|named)|no ?one|nobody|none|some(one|body)|unknown|un(assigned|clear|specified|named)|tb[acd]|n\/?a|-)?$/i.test((who || "").trim());
export const forHim = (m, who) => (who || "").split(/,| and | & /).some(x => [m.owner, "You", "Everyone"].includes(x.trim()));
export const decided = p => (p.state === "leaning" ? "Leaning towards: " : "") + p.text + (p.why ? `, because ${p.why}` : "");
export const sentences = s => s.trim().split(/(?<=[.?!])(?<!\b(?:Mr|Mrs|Ms|Dr|St|No|vs|Inc|Ltd|Co|Corp|Jr|Sr|Prof|approx|\p{Lu})\.)(?<!\b[ap]\.m\.(?=\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Pacific|Mountain|Central|Eastern)))\s+(?=[\p{Lu}\d"'])/u);  // the full stop in "Mr. Lee" or "10 a.m. Friday" doesn't end one

export const OPEN = " (to be confirmed)"; const sure = (p, text) => p.doubt ? text + OPEN : text;  // after a point that two readers couldn't agree on, wherever the notes leave the app
export const marked = n => n.doubt ? sentences(n.summary).map((s, i) => n.doubt.includes(i + 1) ? s.replace(/[.?!]?$/, OPEN + "$&") : s).join(" ") : n.summary;

// "You" means nothing to anyone else, so it becomes the owner's name. What he jotted down is his and never listed.
// `aside` for what goes to others: the lines with something somebody asked to keep out of the notes are left out as well.
const LEFT = "(Left out, as asked)"; export const UNDER = "Said while somebody else was talking, so a word may be wrong";  // such a line has ~ before it wherever it leaves the app
export const hidden = n => new Set((n?.aside || []).filter(p => !p.free).flatMap(p => p.lines));  // also when he has removed such a point from his own page
export function pieces(m, what = "both", aside) {
  const name = v => v === "You" ? m.owner || "Me" : v, n = what !== "words" && m.notes, z = m.off || 0, out = [["title", m.title]], short = what === "short";
  const all = [...new Set(Object.values(m.voices))], known = all.filter(v => v === "You" && m.owner || named(v)).map(name), more = all.length - known.length, who = more && known.length ? [...known, `${more} more`] : known;
  out.push(["meta", [dated(m.started, z, true, true), when(m.started, { hour: "numeric", minute: "2-digit" }, z), long(m)].filter(Boolean).join(", ") + (who.length > 1 && !short ? `. With ${who.slice(0, -1).join(", ")} and ${who.at(-1)}` : "")]);
  const part = (head, ps) => ps.length && out.push(["h", head], ...ps), li = p => ["li", sure(p, p.text)];
  if (n) {
    const todo = kept(n.actions), mine = a => !nobody(a.who);
    out.push(["p", short ? sentences(marked(n))[0] : marked(n)]);
    part("Decided", kept(n.decisions).filter(p => !short || p.state !== "leaning").map(p => ["li", sure(p, short ? p.text : decided(p))]));
    part("To do", todo.filter(a => mine(a) && !(short && a.state === "maybe")).map(a => ["do", sure(a, a.what + by(a.due) + (a.state === "maybe" ? " (not settled)" : "")), { who: name(a.who), done: !!a.done }]));
    if (!short) part("Still open", [...kept(n.questions).map(li), ...todo.filter(a => !mine(a)).map(a => ["li", sure(a, `Nobody took this on: ${a.what}${by(a.due)}`)])]);
    if (!short) { for (const s of n.sections) part(s.heading, kept(s.points).map(li)); part("Numbers", kept(n.figures).map(p => ["li", sure(p, `${p.what}: ${p.value}`)])); }
  }
  if (/^(words|both)$/.test(what) && m.lines.length) {
    if (n) out.push(["h", "Transcript"]);
    const off = aside ? hidden(m.notes) : new Set(); let last; if (m.lines.some((l, i) => l.over && !off.has(i + 1))) out.push(["meta", "~ " + UNDER]);
    m.lines.forEach((l, i) => { if (off.has(i + 1) && off.has(i)) return; if (l.v !== last) out.push(["who", name(m.voices[last = l.v]), m.untimed ? "" : clock(l.t)]); out.push(off.has(i + 1) ? ["say", LEFT] : l.over ? ["say", "~ " + l.text, { over: true }] : ["say", l.text]); });
  }
  return out;
}

export function paper(ps) {
  const out = h("article", { className: "paper" }); let list, was;
  for (const [k, text, x] of ps) {
    if (k === "li" || k === "do") {
      if (k !== was) out.append(list = h("ul", { className: k === "do" ? "todo" : null }));
      list.append(h("li", {}, k === "do" && [x.done ? "\u2611 " : "\u2610 ", h("b", {}, x.who), " "], text));
    } else out.append(k === "who" ? h("p", { className: "who" }, text, " ", h("span", {}, x)) : h({ title: "h1", h: "h2" }[k] || "p", { className: k === "meta" ? k : x?.over ? "over" : null }, text));
    was = k;
  }
  return out;
}

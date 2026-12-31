// What was promised in his meetings and is still open, worked out from the notes on this device, so it is there with no connection.
import { kept, nobody, forHim } from "./page.js";
const DAY = 86400, MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" "), WEEK = "sun mon tue wed thu fri sat".split(" ");
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?", DAYS = "(sun|mon|tue|wed|thu|fri|sat)(?:s|r|rs|day|sday|nesday|rsday|urday)?";
const COUNT = Object.fromEntries("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen".split(" ").map((w, i) => [w, i + 1]).concat([["a", 1], ["an", 1], ["couple", 2], ["few", 3], ["twenty", 20], ["thirty", 30], ["sixty", 60], ["ninety", 90]]));
const MANY = `\\b(${Object.keys(COUNT).sort((a, b) => b.length - a.length).join("|")}|\\d{1,3})(?: of)?[ -](?:more |full )?(business |working )?(hour|day|week|fortnight|month|year)s?\\b`;
const LASTS = new RegExp(`\\b20\\d\\d\\b|\\b\\d{1,2}/\\d{1,2}\\b|\\bq[1-4]\\b|\\bchristmas\\b|\\b${MONTH}`, "i");  // words that mean the same day whenever they are read
export const nth = (t, off = 0) => Math.floor((t + off * 60) / DAY);  // which day that is, counted from 1970 where he is

/** The day a deadline falls on, or null when its words don't say one. They are counted from the day they were said: "Friday" is the first one
    after the meeting, "next Friday" the one in the week after. tests/todo.py has the list of what is understood. */
export function dueOn(due, started, off) {
  const s = (due || "").toLowerCase().replace(/’/g, "'"), from = nth(started, off), at = new Date(from * 864e5), y = at.getUTCFullYear(), mo = at.getUTCMonth(), dd = at.getUTCDate(), wd = at.getUTCDay(), utc = (...x) => Date.UTC(...x) / 864e5, has = re => re.test(s);
  const month = x => MONTHS.indexOf(x.slice(0, 3)), monday = from + ((8 - wd) % 7 || 7), friday = monday - 3 >= from ? monday - 3 : monday + 4, week = d => new Date(d * 864e5).getUTCDay(); let x;
  const early = has(/\b(early|start|beginning|first week)\b/), mid = has(/\b(mid|middle)\b/), end = has(/\b(end|late|later)\b/);
  const span = (a, b) => early ? a + 6 : mid ? Math.floor((a + b) / 2) : end ? b : has(/\bbefore\b/) ? a - 1 : has(/\bby\b/) ? a : b;  // a month or a quarter by its name: "by March" is before it has begun, "in March" before it is over
  // A date. One without a year is never read as long before the meeting
  if (x = s.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/)) return utc(x[1], x[2] - 1, x[3]);
  const near = (m, d, year) => { if (year) return utc(+year < 100 ? 2000 + +year : year, m, d); const [a, b] = [y - 1, y, y + 1].map(k => utc(k, m, d)).filter(k => k >= from - 14), w = s.match(`\\b${DAYS}\\b`); return a < from && b && w && week(b) === WEEK.indexOf(w[1]) ? b : a; };
  if (x = s.match(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}(?:,? (20\\d\\d))?`)) return near(month(x[2]), x[1], x[3]);
  if (x = s.match(`\\b${MONTH} (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (20\\d\\d))?`)) return near(month(x[1]), x[2], x[3]);
  if ((x = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d\d|20\d\d))?\b/)) && x[0] !== "24/7" && Math.min(x[1], x[2]) <= 12) return x[1] > 12 ? near(x[2] - 1, x[1], x[3]) : near(x[1] - 1, x[2], x[3]);
  if (has(/\b(every|each|daily|weekly|monthly|ongoing)\b/)) return null;  // it comes round again and again, so it is never late
  // So long from then
  const ahead = (n, unit, work) => { if (unit === "month" || unit === "year") { const k = mo + n * (unit === "year" ? 12 : 1); return Math.min(utc(y, k, dd), utc(y, k + 1, 0)); } if (!work) return from + Math.floor(n * { hour: 1 / 24, day: 1, week: 7, fortnight: 14 }[unit]); let d = from; for (let left = n; left > 0;) if (![0, 6].includes(week(++d))) left--; return d; };
  if ((x = s.match(MANY)) && !has(/\b(next|this) (week|month)\b/)) {
    const before = s.slice(0, x.index), after = s.slice(x.index + x[0].length), n = COUNT[x[1]] ?? +x[1], on = after.match(`^ (?:from|after|on) (?:next )?${DAYS}\\b`);
    if (on) return from + (WEEK.indexOf(on[1]) - wd + 6) % 7 + 1 + (x[3] === "week" ? 7 * n : 0);
    if (/\b(in|within|for|over|next|another|inside|under|max|maximum)\b[^,]*$/.test(before) && !/^ (before|ahead|prior)\b/.test(after) || /^('? time)?( or (two|so))?( (from (now|today|then)|out|later|at most|at the latest|max|tops))?\.?$/.test(after) && /^((by|about|around|the|roughly|maybe|a|and) ?)*$/.test(before)) return ahead(n, x[3], x[2]);
  }
  if (has(/\btomorrow\b/)) return from + 1 + has(/\bday after tomorrow\b/);
  if (x = s.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/)) { const k = has(/\bnext month\b/) || +x[1] < dd ? mo + 1 : mo; return utc(y, k, x[1]); }
  // Weeks
  if (has(/\bweekend\b/)) return has(/\bafter\b/) ? monday : has(/\b(by|before)\b/) ? friday : has(/\bnext\b/) ? monday + 6 : monday - 1;
  const days = [...s.matchAll(new RegExp(`(next )?\\b${DAYS}\\b`, "g"))].map(x => x[1] || has(/\bnext week\b/) ? monday + (WEEK.indexOf(x[2]) + 6) % 7 : from + (WEEK.indexOf(x[2]) - wd + 6) % 7 + 1); if (days.length) return Math.max(...days);
  if (has(/\bweek after next\b/)) return monday + 11;
  if (has(/\bnext week\b/)) return monday + (has(/\b(start|beginning)\b/) ? 0 : early ? 1 : mid ? 2 : 4);
  if (has(/\b(this|the|end of) week\b|\bweek'?s? end\b|\beow\b/)) return friday;
  // Months, quarters and years
  if (has(/\bnext month\b/)) return span(utc(y, mo + 1, 1), utc(y, mo + 2, 0));
  if (has(/\b(this|the|end of) month\b|\bmonth'?s?[ -]end\b|\beom\b/)) return utc(y, mo + 1, 0);
  if (has(/\bchristmas\b/)) return near(11, has(/\b(before|by|eve)\b/) ? 24 : has(/\bafter\b/) ? 26 : 25);
  if (x = s.match(/\bq([1-4])\b(?:,? (20\d\d))?/)) { const q = x[1] - 1, k = +x[2] || (q >= Math.floor(mo / 3) ? y : y + 1); return span(utc(k, q * 3, 1), utc(k, q * 3 + 3, 0)); }
  if (has(/\bquarter\b/)) { const q = 3 * Math.floor(mo / 3) + 3 * has(/\bnext\b/); return span(utc(y, q, 1), utc(y, q + 3, 0)) < from ? utc(y, q + 3, 0) : has(/\bnext\b/) ? span(utc(y, q, 1), utc(y, q + 3, 0)) : utc(y, q + 3, 0); }
  if (has(/\bnew year\b/)) return has(/\b(by|before|eve)\b/) ? utc(y, 12, 0) : utc(y + 1, 1, 0);
  if (has(/\bnext year\b/)) return early ? utc(y + 1, 1, 0) : utc(y + 1, 12, 0);
  if (has(/\b(this|the|end of) year\b|\byear'?s?[ -]end\b|\beoy\b/)) return utc(y, 12, 0);
  if (x = s.match(`\\b${MONTH}(?: (20\\d\\d))?`)) if (x[1] !== "may" || /(^|\b(by|before|in|of|early|mid|late|until|till|during|for|this|next)[ -])may\b/.test(s)) { const m = month(x[1]), k = +x[2] || (m >= mo ? y : y + 1); return span(utc(k, m, 1), utc(k, m + 1, 0)); }
  return has(/\b(today|tonight|this (morning|afternoon|evening)|end of (the )?day|eod|cob|close of business|now|right away|straight away|immediately|asap|as soon as possible)\b/) ? from : null;
}
/** What he types as a deadline is counted from today, and the meeting may have been days ago. Where that makes another day of it, the date is written instead. */
export function typed(due, m, now, off) { const d = dueOn(due, now, off); return d == null || d === dueOn(due, m.started, m.off) ? due : dayName(d) + hour(due); }
const hour = due => { const x = due.match(/\b\d{1,2}(:\d\d)? ?([ap]\.?m\b\.?)|\b\d{1,2}:\d\d\b|\bnoon\b/i); return x ? `, ${x[0]}` : ""; };
const part = (d, k) => new Date(d * 864e5).toLocaleDateString("en", { [k]: k === "day" ? "numeric" : "long", timeZone: "UTC" }), dayName = d => `${part(d, "weekday")} ${part(d, "day")} ${part(d, "month")}`;
/** A deadline as it stands today. Words that were counted from the day of the meeting, i.e. "tomorrow", have become a date by now. */
export const dueWords = (due, d, today) => d === today ? "today" + hour(due) : d === today + 1 ? "tomorrow" + hour(due) : d === today - 1 ? "yesterday" : LASTS.test(due) ? due.replace(/^(by|on) (?=(the )?\d|\w+day\b)/i, "").replace(/, (tonight|today|this (morning|afternoon|evening))$/i, "") : dayName(d) + hour(due);
/** The same in a word, for the edge of a list: "Tomorrow", "Friday", "8 January". Nothing when its words don't say a day. */
export const dueWord = (due, d, today) => d == null ? "" : d < today ? "Late" : d < today + 7 ? (d === today ? "Today" : d === today + 1 ? "Tomorrow" : part(d, "weekday")) + hour(due) : `${part(d, "day")} ${part(d, "month")}`;

/** The day a late one was due: "Mon", or "2 Dec" when that is longer ago. */
export const agoWord = (d, today) => d > today - 7 ? part(d, "weekday").slice(0, 3) : `${part(d, "day")} ${part(d, "month").slice(0, 3)}`;
/** The part of the days ahead it falls in, for the headings of a list. A week ends with its Sunday. */
export const stretch = (d, today) => { const sunday = today + (7 - new Date(today * 864e5).getUTCDay()) % 7; return d == null ? "No date" : d < today ? "Late" : d === today ? "Today" : d === today + 1 ? "Tomorrow" : d <= sunday ? "This week" : d <= sunday + 7 ? "Next week" : "Later"; };

/** Every promise in these meetings. `later`: when he wants to see it again. `at`: when he last did something about it. */
export function promises(ms) {
  const out = [];
  for (const m of ms) for (const a of kept(m.notes?.actions)) {
    if (a.state === "maybe" || a.todo === "drop" || nobody(a.who) || /^Speaker \d+$/.test(a.who)) continue;
    out.push({ id: `${m.id}/${a.id}`, m, a, his: forHim(m, a.who), due: dueOn(a.due, m.started, m.off), done: !!a.done, at: m.mine?.[`todo/${a.id}`]?.[0] || 0, later: +a.todo?.match(/^later:(\d+)/)?.[1] || 0 });
  }
  return out;
}

/** The three to show today. They are settled at four in the morning, the same on every device: one he ticks stays, ticked, and no new one
    slides into its place, so the list can be finished. `more`: how many others of his are due by today. `open`: all that are, for the page with the rest. */
export function picked(all, now, off) {
  const today = nth(now - 4 * 3600, off), four = today * DAY - off * 60 + 4 * 3600, day = x => Math.max(x.due ?? nth(x.m.started, off), x.later <= now && nth(x.later, off)), fresh = x => (x.m.notes.written || x.m.started) >= four;
  const live = all.filter(x => !((x.done || x.later > now) && x.at < four) && today - day(x) <= 14);
  const rank = x => x.his && x.due != null && x.due <= today + 2 ? 0 : !x.his && x.due != null && x.due < today ? 1 : x.his ? 2 : today - nth(x.m.started, off) >= 3 ? 3 : 9;
  const three = live.filter(x => rank(x) < 9).sort((a, b) => fresh(a) - fresh(b) || rank(a) - rank(b) || (rank(a) < 2 ? a.due - b.due : 0) || b.m.started - a.m.started || (a.id < b.id ? -1 : 1)).slice(0, 3);
  return { today, show: three.filter(x => x.later <= now), more: live.filter(x => x.his && !x.done && x.later <= now && x.due != null && x.due <= today && !three.includes(x)).length, open: all.filter(x => !x.done), faded: x => today - day(x) > 14, fresh };
}
/** The day "later" means: next Monday, or the day it is due when that comes first. Once it is late, Monday again. null on the day itself. */
export const laterOn = (x, today) => { const mon = today + ((8 - new Date(today * 864e5).getUTCDay()) % 7 || 7); return x.due === today ? null : x.due > today ? Math.min(mon, x.due) : mon; };

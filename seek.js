// Finding words in what was said and written down.
const SMALL = new Set("a about all am an and any are as at be been but by can could did do does for from get got had has have he her him his how i if in into is it its just last me meeting meetings my not of on or our said say she should so some tell than that the their them then there these they this to up us was we were what when where which who why will with would you your".split(" "));
export const asks = q => q.includes("?") || q.trim().split(/\s+/).length > 2;
function where(w, open) {
  const n = w.replace(/^(?:us|ca?d?|aud?)?[$€£¥]|%$/g, ""), m = n.match(/^(\d{1,3}(?:,\d{3})+(?!\d)|\d+)(.*)$/); if (!m) return t => { const i = t.indexOf(w); return i < 0 ? null : [i, w.length]; };
  const r = new RegExp(`(?<!\\d|\\d[.,:])${m[1].replace(/,/g, "").replace(/\B(?=(\d{3})+$)/g, ",?")}${m[2].replace(/\W/g, "\\$&")}${open ? "" : "(?!\\d|[.,:]\\d)"}`);
  return t => { const x = t.match(r); return x && [x.index, x[0].length]; };
}
/** The words of a search, each as a function that says where a text in small letters has it: [from, how long], or null. A number counts only as a whole, with or without its thousands
 *  comma and whatever sign is beside it: 4.25 is neither in 14.25 nor in "4 of the 25". `open`: it may go on, since he is still typing. */
export function wanted(q, open) {
  const ws = q.toLowerCase().split(/[\s?!;"()]+|[.,:](?!\d)|(?<!\d)[.,:]/).filter(Boolean), big = ws.filter(w => !SMALL.has(w)); return (asks(q) && big.length ? big : ws).map(w => where(w, open));
}
/** The line that has the most of them, and where the first of them begins in it: [line, from, how long]. */
export function line(ls, use) {
  let best = null, most = 0; for (const l of ls) { const t = l.text.toLowerCase(), hits = use.map(f => f(t)).filter(Boolean); if (hits.length > most) { most = hits.length; best = [l, ...hits.sort((a, b) => a[0] - b[0])[0]]; if (most === use.length) break; } } return best;
}

// What he changed by hand, laid over what the machine wrote: vanilla/mine.py explains it, and does the same on the laptop. tests/mine.py holds the two to one another.
const WORDS = { a: "what", h: "heading", n: "value" };
export function* points(n) {
  for (const [k, kind] of [["decisions", "d"], ["actions", "a"], ["questions", "q"], ["figures", "n"], ["aside", "x"], ["names", "m"]]) for (const p of n[k] || []) yield [kind, p];
  for (const s of n.sections) { yield ["h", s]; for (const p of s.points) yield ["t", p]; }
}
const quote = s => s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"), byName = (a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);
const ALONE = "(?!\\s+(?!(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|May|June|July|August|September|October|November|December)(?![\\p{L}\\p{N}_]))[A-ZÀ-ÖØ-Þ][a-zß-öø-ÿ])";
function pass(to, people = new Set()) {  // of the ones in `people`, a first name counts only where it stands alone: "Tom" is Tom Baker, and Tom Lee stays Tom Lee
  const olds = Object.keys(to).filter(a => a).sort(byName); if (olds.every(a => a === to[a])) return s => s;
  const one = a => { const b = to[a]; return (b.endsWith(" " + a) ? `(?<!${quote(b.slice(0, -a.length))})` : "") + quote(a) + (b.startsWith(a + " ") ? `(?!${quote(b.slice(a.length))})` : "") + (people.has(a) && a !== b && !a.includes(" ") ? ALONE : ""); };
  const pat = new RegExp(`(?<![\\p{L}\\p{N}_'])(?:${olds.map(one).join("|")})(?![\\p{L}\\p{N}_])`, "gu");
  return s => s.replace(pat, a => to[a]);
}
const WORDY = new Set("april art august bill chase dawn dean drew faith frank grace grant hope joy june mark may miles pat ray rich rob rose skip sue summer will".split(" "));
function names(pairs) {
  const full = new Map(), first = new Map(), add = (to, a, b) => to.set(a, (to.get(a) || new Set()).add(b));
  for (const [a, b] of pairs) { add(full, a, b); const x = a.split(" ")[0], y = b.split(" ")[0]; if (a !== x && x !== "Speaker" && y !== "Speaker" && !WORDY.has(x.toLowerCase())) add(first, x, y); }
  return [...new Map([...first, ...full])].filter(([, b]) => b.size === 1).map(([a, b]) => [a, [...b][0]]);
}
const same = (a, b) => (a ?? null) === (b ?? null), put = (o, f, v) => { if (!same(o[f], v)) { o.raw ??= {}; if (!(f in o.raw)) o.raw[f] = o[f] ?? null; o[f] = v; } };

export function strip(m) {
  const n = m.notes;
  for (const o of [m, ...m.lines, ...(n ? [n, ...[...points(n)].map(p => p[1])] : [])]) {
    const raw = o.raw; if (!raw) continue; delete o.raw;
    for (const [f, v] of Object.entries(raw)) {
      if (o === m && f.startsWith("voice/")) { if (f.slice(6) in m.voices) m.voices[f.slice(6)] = v; }
      else if (v == null) delete o[f]; else o[f] = v;
    }
  }
  return m;
}
const said = t => t.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
function line(lines, e) {
  const a = said(e.was); let best = 0, at = null;
  for (const l of lines) if (Math.abs(l.t - e.t) <= 2) {
    const b = said(l.text), left = [...b]; let n = 0;
    for (const w of a) { const i = left.indexOf(w); if (i >= 0) { left.splice(i, 1); n++; } }
    const score = a.length || b.length ? 2 * n / (a.length + b.length) : 1;
    if (score >= .6 && (score > best || score === best && Math.abs(l.t - e.t) < Math.abs(at.t - e.t))) { best = score; at = l; }
  }
  return at;
}
function shared(a, b) {
  const n = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)), out = [];
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) n[i][j] = a[i] === b[j] ? n[i + 1][j + 1] + 1 : Math.max(n[i + 1][j], n[i][j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] === b[j]) out.push([i++, j++]); else if (n[i + 1][j] >= n[i][j + 1]) i++; else j++;
  return out;
}
function mend(lines, e, typed) {  // only the words he changed, where they stand in lines that are cut in other places now
  const cut = t => [...t.matchAll(/[\p{L}\p{N}_]+/gu)].map(x => [x[0], x.index, x.index + x[0].length]), a = cut(e.was), b = cut(e.text), low = a.map(w => w[0].toLowerCase()), fresh = b.map(w => w[0].toLowerCase());
  const ops = []; let i = 0, j = 0;
  for (const [x, y] of [...shared(a.map(w => w[0]), b.map(w => w[0])), [a.length, b.length]]) {
    if (x > i || y > j) { const o = ops.at(-1); if (o && i - o[1] <= 1) { o[1] = x; o[3] = y; } else ops.push([i, x, j, y]); }
    i = x + 1; j = y + 1;
  }
  const long = .4 * a.length + 2, voices = new Map(), edits = [], is = (said, p, ws) => ws.length && ws.every((w, k) => said[p + k] === w);
  for (const l of lines) if (l.t <= e.t + long + 2 && (l.e ?? l.t) >= e.t - 2) { const c = cut(l.text); if (!voices.has(l.v)) voices.set(l.v, []); c.forEach(([w, s, z], k) => voices.get(l.v).push([w.toLowerCase(), s, z, l, l.t + ((l.e ?? l.t) - l.t) * k / c.length])); }
  for (const [i, x, j, y] of ops) {
    const before = low.slice(Math.max(0, i - 5), i), after = low.slice(x, x + 5), around = before.length + after.length, at = e.t + long * i / Math.max(1, a.length); let best = null;
    for (const c of voices.values()) {
      const said = c.map(w => w[0]);
      for (let p = 0; p <= c.length; p++) {
        let ends = new Set(); if (is(said, p, low.slice(i, x))) ends.add(p + x - i); if (is(said, p, fresh.slice(j, y))) ends.add(p + y - j);
        const sure = ends.size ? 2 : 0; if (!ends.size && i > 0 && x < a.length && p && said[p - 1] === low[i - 1]) for (let q = p; q < Math.min(c.length, p + x - i + 3); q++) if (said[q] === low[x]) ends.add(q);
        for (const q of [...ends].sort((a, b) => a - b)) {
          if (new Set((q > p ? c.slice(p, q) : p ? c.slice(p - 1, p) : []).map(w => w[3])).size !== 1) continue;
          const near = shared(before, said.slice(Math.max(0, p - 7), p)).length + shared(after, said.slice(q, q + 7)).length; if (near < Math.max(sure ? 2 : 3, (sure ? .5 : .6) * around)) continue;
          const rank = [near + sure, -Math.abs(c[Math.min(p, c.length - 1)][4] - at)]; if (!best || rank[0] > best[0][0] || rank[0] === best[0][0] && rank[1] > best[0][1]) best = [rank, c, p, q];
        }
      }
    }
    if (!best) { edits.push(null); continue; }
    const [, c, p, q] = best, l = c[q > p ? p : p - 1][3]; let text = y > j ? typed(e.text.slice(b[j][1], b[y - 1][2])) : "", s = q > p ? c[p][1] : c[p - 1][2], z = q > p ? c[q - 1][2] : s;
    if (q === p) text = text && " " + text; else if (!text) { const gap = l.text.slice(z).match(/^[,;:]? /); if (gap) z += gap[0].length; else if (l.text[s - 1] === " ") s--; }
    edits.push(edits.every(o => !o || o[0] !== l || z <= o[1] || s >= o[2]) ? [l, s, z, text] : null);
  }
  return [!edits.includes(null), edits.filter(Boolean)];
}
const up = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export function lay(m) {
  strip(m);
  const mine = m.mine || {}, his = k => mine[k]?.[1] ?? null, all = p => Object.entries(mine).filter(([k, e]) => k.startsWith(p) && e[1]);
  const words = all("word/").sort(([a, x], [b, y]) => x[0] - y[0] || up(a, b)), right = since => {  // a slip in the new word that he put right later counts for the first one too
    const to = new Map(); for (const [k, e] of words) if (e[0] > since) { const a = k.slice(5), then = pass({ [a]: e[1] }); for (const [x, y] of to) to.set(x, then(y)); to.set(a, e[1]); } return to;
  }, swap = (since = 0, ns = []) => { const them = names(ns), typed = right(since); return pass(Object.fromEntries([...them, ...typed]), new Set(them.map(x => x[0]).filter(a => !typed.has(a)))); };
  const typed = k => his(k) && swap(mine[k][0])(his(k)), heard = { ...m.voices }; let fix = swap(); put(m, "title", typed("title") || fix(m.title));
  for (const [v, x] of Object.entries(m.voices)) { const to = typed("voice/" + v) || fix(x); if (to !== x) { (m.raw ??= {})["voice/" + v] = x; m.voices[v] = to; } }
  const jots = all("jot/").sort(([a, x], [b, y]) => x[1].t - y[1].t || up(a, b));
  if (jots.length) put(m, "jot", [...(m.jot?.trim() ? [m.jot.trim()] : []), ...jots.map(([, e]) => e[1].text)].join("\n"));
  if (words.length) for (const l of m.lines) put(l, "text", fix(l.text));
  for (const [, e] of all("line/").sort(([, a], [, b]) => a[0] - b[0])) {
    const l = line(m.lines, e[1]), typed = swap(e[0]), [whole, edits] = l && (e[1].was === l.text || e[1].was === l.raw?.text) ? [true, []] : mend(m.lines, e[1], typed);
    if (l && !(whole && edits.length)) put(l, "text", typed(e[1].text)); else for (const [x, s, z, text] of edits.sort((a, b) => b[1] - a[1])) put(x, "text", x.text.slice(0, s) + text + x.text.slice(z));
    if (l?.over) put(l, "over", false);
  }
  const n = m.notes; if (!n) return m;
  const sure = i => his("right/" + i) && mine["right/" + i][0] >= (n.written || 0);  // said of these notes, not of ones written before them
  const own = m.owner || "You", called = x => x === "You" ? own : x, now = Object.fromEntries(Object.entries(m.voices).map(([v, x]) => [v, called(x)])), then = Object.keys(n.called || {}).length ? n.called : heard;
  fix = swap(0, Object.entries(then).filter(([v]) => v in now).map(([v, x]) => [called(x), now[v]]));
  const wordsOf = k => {  // what he wrote himself, when the voices may have had other names
    if (!his(k)) return null; const at = mine[k][0], pairs = [];
    for (const [v, to] of Object.entries(now)) {
      const e = mine["voice/" + v] || [0, null], given = [...(e[3] || []), e].sort((a, b) => a[0] - b[0]).filter(x => x[0] <= at).at(-1), old = [heard[v], ...(n.once?.[v] || []), ...(v in then ? [then[v]] : [])];
      pairs.push(...(given?.[1] ? [given[1]] : old).map(x => [called(x), to]), ...old.filter(x => /^Speaker \d+$/.test(x)).map(x => [x, to]));
    }
    return swap(at, pairs)(his(k));
  };
  put(n, "summary", wordsOf("sum") || fix(n.summary)); const about = his("about") ?? n.about?.map(x => fix(x)); if (about && (!n.about || about.join("\n") !== n.about.join("\n"))) put(n, "about", about); if (n.doubt && (sure("sum") || his("sum"))) put(n, "doubt", false);
  for (const [kind, p] of points(n)) {
    const i = p.id, f = WORDS[kind] || "text", text = wordsOf("text/" + i);
    put(p, f, text || fix(p[f]));
    if (kind === "d" && p.why) put(p, "why", fix(p.why));
    if (kind === "n") put(p, "what", fix(p.what));
    if (kind === "a") {
      const due = his("due/" + i), todo = his("todo/" + i);
      put(p, "who", wordsOf("who/" + i) || fix(p.who));
      if (due !== null) put(p, "due", due);
      if (todo !== null) { if ((todo === "done") !== !!p.done) put(p, "done", todo === "done"); if (todo && todo !== "done") put(p, "todo", todo); }
    }
    for (const k of ["out", "free"]) if (his(`${k}/${i}`)) put(p, k, true);
    if (p.doubt && (sure(i) || text)) put(p, "doubt", false);
  }
  return m;
}

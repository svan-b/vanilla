// The dial: every meeting is an hour on a watch. It starts at twelve and runs clockwise; a full turn is sixty minutes, two hours for a longer one.
// Ticks outward are the others, ticks inward are him, and how long one is says how much was said just then. One colour, and it means one thing:
// still open. Plain lines, so it is as sharp on paper as on a phone. Only numbers go into the markup, never a word from a meeting.
const TAU = Math.PI * 2, BIG = { base: .36, out: .098, in: .08, gap: .009, rest: 60 }, SMALL = { base: .335, out: .15, in: .115, gap: .022, rest: 24 };
const xy = (c, r, a) => { const t = (a - .25) * TAU; return [(c + r * Math.cos(t)).toFixed(2), (c + r * Math.sin(t)).toFixed(2)]; }, seg = (c, a, r0, r1) => `M${xy(c, r0, a)}L${xy(c, r1, a)}`;
const arc = (c, r, a, b) => `M${xy(c, r, a)}A${r} ${r} 0 ${b - a > .5 ? 1 : 0} 1 ${xy(c, r, Math.min(b, a + .9999))}`;
const turn = minutes => 60 * Math.ceil(Math.max(minutes, 1) / 60), slices = (minutes, round) => Math.max(1, Math.round(minutes / turn(minutes) * round));
export const drawn = markup => { const t = document.createElement("template"); t.innerHTML = markup; return t.content.firstElementChild; };
const frame = (size, name, inside) => `<svg class="dial ${name}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${inside}</svg>`;

/** How much each side said in each of `n` slices of a talk of `secs` seconds: [him, the others], from 0 to 1. It is counted in letters, so a dial needs nothing but the transcript. */
export function sides(lines, his, secs, n) {
  const out = [new Float32Array(n), new Float32Array(n)], w = secs / n || 1;
  for (const l of lines) {
    const from = l.t, to = Math.max(l.e || 0, from + .5), side = out[his(l) ? 0 : 1];
    for (let i = Math.max(0, Math.floor(from / w)); i < n && i * w < to; i++) side[i] += l.text.length * Math.max(0, Math.min(to, (i + 1) * w) - Math.max(from, i * w)) / (to - from);
  }
  const some = [...out[0], ...out[1]].filter(x => x > 0).sort((a, b) => a - b), top = some[Math.floor(some.length * .92)] || 1; return out.map(s => s.map(x => x && .1 + .9 * Math.min(1, x / top) ** 1.3));
}
/** One talk. `marks`: [{t, open}], the points of its notes around the edge. `hand`: a time in seconds. `count`: what stands in the middle of a small one. */
export function dial({ size = 44, minutes, sides: [you, them] = [[], []], marks = [], big = false, hand = null, count = 0 }) {
  const c = size / 2, per = minutes / turn(minutes), n = you.length, k = big ? BIG : SMALL, base = size * k.base, gap = size * k.gap; let ink = "", rest = "", dots = "";
  for (let i = 0; i < n; i++) ink += seg(c, (i + .5) / n * per, base - gap - size * k.in * you[i], base + gap + size * k.out * them[i]);
  for (let i = 0; i < k.rest; i++) { const five = big && i % 5 === 0 ? 1.6 : .7; if (i / k.rest >= per + (n ? .5 / k.rest : 0) || !n) rest += seg(c, i / k.rest, base - gap * five, base + gap * five); }
  marks.forEach((m, i) => { const [x, y] = xy(c, base + size * (k.out + .034), m.t / 60 / turn(minutes)); dots += `<circle class="${m.open ? "open" : ""}" data-i="${i}" cx="${x}" cy="${y}" r="${(size * .0105).toFixed(2)}"/>`; });
  return frame(size, big ? "big" : "", `<path class="rest" d="${rest}"/><path class="ink" d="${ink}"/>${dots}${big ? `<path class="hand" d="${hand == null ? "" : needle(size, hand, minutes)}"/>` : ""}${count ? `<text x="${c}" y="${c}" dy=".35em">${+count}</text>` : ""}`);
}
/** The hand of a big one at `at` seconds. `you` and `them`: how far it reaches in and out, for the level of the two sides while it records. */
export function needle(size, at, minutes, you = 1, them = 1) { const live = you < 1 || them < 1; return seg(size / 2, at / 60 / turn(minutes), size * (BIG.base - BIG.in * you - (live ? .012 : .027)), size * (BIG.base + BIG.out * them + (live ? .012 : .009))); }

const made = new WeakMap(); export const stale = m => m && made.delete(m);  // he has changed something about that meeting
const his = m => l => { const v = m.voices[l.v]; return v === "You" || !!m.owner && v === m.owner; };
/** A meeting's dial, from its transcript. Without times in that there is nothing to draw it from, and the ring stays plain. */
export function talk(m, size, more = {}) {
  const minutes = m.untimed || !m.lines?.length ? 0 : m.length / 60, key = more.big ? -size : size, had = made.get(m) || {}; if (!made.has(m)) made.set(m, had);
  const s = minutes ? had[key] ||= sides(m.lines, his(m), m.length, slices(minutes, Math.round(size * (more.big ? .82 : .92)))) : undefined; return drawn(dial({ size, minutes, sides: s, ...more }));
}
/** The day on the same watch, twelve hours round: what was recorded today, and a hand at now. `done`: [[from, to]] as parts of a turn. In its middle stands Record. */
export function dayDial(size, now, done) {
  const c = size / 2, r = size * .43; let t = "", five = ""; for (let i = 0; i < 60; i++) if (i % 5) t += seg(c, i / 60, r - size * .012, r + size * .012); else five += seg(c, i / 60, r - size * .03, r + size * .03);
  return drawn(frame(size, "day", `<path class="rest" d="${t}"/><path class="hour" d="${five}"/>${done.map(([a, b]) => `<path class="arc" d="${arc(c, r, a, Math.max(b, a + 1 / 90))}"/>`).join("")}<path class="hand" d="${seg(c, now, r - size * .062, r + size * .062)}"/>`));
}
/** A plain watch with the real time, for the dark page. `on`: with a small mark in the middle, since it is recording. */
export function face(size, now, on) {
  const c = size / 2; let t = ""; for (let i = 0; i < 12; i++) t += seg(c, i / 12, size * .43, size * .47); const [h, m] = [now % 1, now * 12 % 1];
  return drawn(frame(size, "face", `<path class="rest" d="${t}"/><path class="hour" d="${seg(c, h, 0, size * .22)}${seg(c, m, 0, size * .34)}"/>${on ? `<circle class="open" cx="${c}" cy="${c}" r="4.5"/>` : ""}`));
}
/** Which part of a turn of the twelve-hour watch a moment is, where the clock is `off` minutes from UTC. */
export const hour = (t, off) => ((t + off * 60) % 43200 + 43200) % 43200 / 43200;
/** Where on a big dial somebody pressed: the seconds into the talk, or null in its middle and past its end. */
export function pressedAt(e, box, minutes) {
  const r = box.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, far = Math.hypot(x, y) / r.width; if (far < .24) return null;
  const at = ((Math.atan2(y, x) / TAU + .25 + 1) % 1) * turn(minutes) * 60; return at <= minutes * 60 ? at : at > turn(minutes) * 60 * .985 ? 0 : null;
}

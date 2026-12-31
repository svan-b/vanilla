// The page behind a call link, for somebody who doesn't have Vanilla: one button, and they are talking.
import { guest, newId, back, Unlinked } from "./link.js"; import { line, MIC, APART } from "./peer.js"; import { dial, drawn, needle } from "./dial.js";
const $ = s => document.querySelector(s), say = t => { $("#how").textContent = t; }, button = (t, f, main) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = f; if (main) b.className = main; return b; }, row = (...b) => $("#row").replaceChildren(...b);
const OVER = "This link has been used or is too old. Ask for a new one", why = e => e instanceof Unlinked ? OVER : /^(no answer|http )/.test(e.message) ? "Their Vanilla can't be reached. Wait a minute and try again, or change to another Wi-Fi or mobile data" : e.message; const [key, at] = location.hash.slice(1).split("."); let raw, ask, on = null;
// The watch: its hand goes round while it rings, and it fills up while they talk, outward for the other one and inward for the guest, who sees by it that the microphone works
const SIZE = 326, STEP = 15, watch = $(".watch"), middle = (...x) => $(".in").replaceChildren(...x), time = document.createElement("time"), loud = v => Math.max(0, Math.min(1, (20 * Math.log10(v + 1e-9) + 48) / 34)); let beats = [], hand, env = [0, 0];
const draw = () => { watch.querySelector("svg")?.remove(); watch.prepend(drawn(dial({ size: SIZE, big: true, minutes: beats.length * STEP / 60, sides: beats.length ? [0, 1].map(k => beats.map(b => Math.min(1, b[k] / b[2] * 1.5))) : undefined }))); hand = watch.querySelector(".hand"); }, still = () => { watch.classList.remove("ringing"); hand.setAttribute("d", ""); }; draw();
function told(secs, levels) {
  const n = Math.floor(secs / STEP); if (!beats[n]) { while (beats.length <= n) beats.push([0, 0, 1]); draw(); } const b = beats[n], v = levels.map(loud); b[0] += v[0]; b[1] += v[1]; b[2]++;
  env = env.map((e, i) => e + (v[i] - e) * (v[i] > e ? .6 : .3)); hand.setAttribute("d", needle(SIZE, secs, beats.length * STEP / 60, ...env)); const s = Math.floor(secs); time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
try { raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); } catch {}
if (raw?.length === 40) try { ask = await guest(raw, at); const { owner } = await Promise.race([ask({ hello: true }, 12000), new Promise((_, no) => setTimeout(() => no(new Error("no answer")), 20000))]); if (owner) $("h1").textContent = document.title = `Call with ${owner}`; say("Tap Join, and allow the microphone if you're asked. Nothing has to be installed"); $("#name").hidden = false; middle(button("Join", join, "join")); } catch (e) { say(why(e)); if (!(e instanceof Unlinked)) row(button("Try again", () => location.reload())); }
else say("This link isn't whole. Open it again from the message it came in");
async function join() {
  row(); middle(); beats = []; draw(); $("#name").hidden = true; say("Allow the microphone"); const tried = newId(); let mine, l, lock, tick;
  const stop = text => { clearInterval(tick); still(); on = null; lock?.release().catch(() => {}); l?.end(); say(text); };
  try {
    mine = await navigator.mediaDevices.getUserMedia(MIC).catch(() => { throw new Error("The microphone isn't allowed. Allow it for this page in your browser's settings, then try again"); });
    try { navigator.audioSession.type = "play-and-record"; } catch {}
    l = on = line(mine, () => { stop("The call has ended. You can close this page"); row(); }, { lead: () => ask.pipe({ pipe: tried }), key: raw.slice(8), tried, side: 1 }, { waits: on => say(on ? "Reconnecting" : "You're on the call") }); const knock = { offer: await l.offer(), name: $("#name").value, try: tried }; await ask(knock); say("Ringing. Keep this page open"); hand.setAttribute("d", needle(SIZE, 0, 60)); watch.classList.add("ringing");
    let left = false; row(button("Hang up", () => { left = true; stop("You left the call"); row(button("Join again", join)); }, "main stop"));
    for (let miss = 0; !left;) { const r = await Promise.race([ask({ wait: true, try: tried }), back()]).catch(e => { if (e instanceof Unlinked || ++miss > 5) throw e; return new Promise(r => setTimeout(r, 2000, {})); }); if (left) return; if (r.over) throw new Error(OVER); if (r.lost) await ask(knock); if (r.answer) { await l.take(r.answer); break; } }
    if (left) return; say("Connecting"); await Promise.race([l.open, new Promise((_, no) => setTimeout(() => no(new Error(APART)), 25000))]); if (left) return;
    navigator.wakeLock?.request("screen").then(x => { lock = x; }).catch(() => {}); const from = Date.now(), look = async () => { const v = await l.level().catch(() => [0, 0]); if (on === l) told((Date.now() - from) / 1000, v); }; still(); say("You're on the call"); middle(time); told(0, [0, 0]); tick = setInterval(look, 200);
    let quiet = false; const m = button("Mute me", () => { quiet = !quiet; l.mute(quiet); m.textContent = quiet ? "Unmute me" : "Mute me"; }); row(button("Hang up", () => { stop("You left the call. You can close this page"); row(); }, "main stop"), m);
  } catch (e) { mine?.getTracks().forEach(t => t.stop()); stop(why(e)); row(...e.message === OVER || e instanceof Unlinked ? [] : [button("Try again", join, "main")]); }
}
addEventListener("pagehide", () => on?.end());

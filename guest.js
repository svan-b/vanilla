// The page behind a call link, for somebody who doesn't have Vanilla: one button, and they are talking.
import { guest, newId, back, Unlinked } from "./link.js"; import { line, MIC, APART } from "./peer.js";
const $ = s => document.querySelector(s), say = t => { $("#how").textContent = t; }, button = (t, f, main) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = f; if (main) b.className = main; return b; }, row = (...b) => $("#row").replaceChildren(...b);
const OVER = "This link has been used or is too old. Ask for a new one", why = e => e instanceof Unlinked ? OVER : e.message === "no answer" ? "Their Vanilla can't be reached. Wait a minute and try again, or change to another Wi-Fi or mobile data" : e.message; const [key, at] = location.hash.slice(1).split("."); let raw, ask, on = null;
try { raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)); } catch {}
if (raw?.length === 40) try { ask = await guest(raw, at); await Promise.race([ask({}, 12000), new Promise((_, no) => setTimeout(() => no(new Error("no answer")), 20000))]); say("Tap Join, and allow the microphone if you're asked. Nothing has to be installed"); $("#name").hidden = false; row(button("Join", join, "main")); } catch (e) { say(why(e)); if (!(e instanceof Unlinked)) row(button("Try again", () => location.reload())); }
else say("This link isn't whole. Open it again from the message it came in");
async function join() {
  row(); $("#name").hidden = true; say("Allow the microphone"); const tried = newId(); let mine, l, lock, tick;
  const stop = text => { clearInterval(tick); on = null; lock?.release().catch(() => {}); l?.end(); say(text); };
  try {
    mine = await navigator.mediaDevices.getUserMedia(MIC).catch(() => { throw new Error("The microphone isn't allowed. Allow it for this page in your browser's settings, then try again"); });
    try { navigator.audioSession.type = "play-and-record"; } catch {}
    l = on = line(mine, () => { stop("The call has ended. You can close this page"); row(); }); const knock = { offer: await l.offer(), name: $("#name").value, try: tried }; await ask(knock); say("Ringing. Keep this page open");
    let left = false; row(button("Hang up", () => { left = true; stop("You left the call"); row(button("Join again", join)); }, "main stop"));
    for (let miss = 0; !left;) { const r = await Promise.race([ask({ wait: true, try: tried }), back()]).catch(e => { if (e instanceof Unlinked || ++miss > 5) throw e; return new Promise(r => setTimeout(r, 2000, {})); }); if (left) return; if (r.over) throw new Error(OVER); if (r.lost) await ask(knock); if (r.answer) { await l.take(r.answer); break; } }
    if (left) return; say("Connecting"); await Promise.race([l.open, new Promise((_, no) => setTimeout(() => no(new Error(APART)), 25000))]); if (left) return;
    navigator.wakeLock?.request("screen").then(x => { lock = x; }).catch(() => {}); const from = Date.now(), clock = () => { const s = (Date.now() - from) / 1000 | 0; say(`You're on the call. ${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`); }; clock(); tick = setInterval(clock, 1000);
    let quiet = false; const m = button("Mute me", () => { quiet = !quiet; l.mute(quiet); m.textContent = quiet ? "Unmute me" : "Mute me"; }); row(button("Hang up", () => { stop("You left the call. You can close this page"); row(); }, "main stop"), m);
  } catch (e) { mine?.getTracks().forEach(t => t.stop()); stop(why(e)); row(...e.message === OVER || e instanceof Unlinked ? [] : [button("Try again", join, "main")]); }
}
addEventListener("pagehide", () => on?.end());

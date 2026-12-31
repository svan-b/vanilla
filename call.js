// A phone call made in Vanilla: this device's microphone, and the other one's voice as it comes in. Nobody else is on the line.
import { call, pipe } from "./link.js"; import { start } from "./record.js"; import { line, MIC, APART } from "./peer.js"; import { LEAVE } from "./shell.js"; import { tell as show } from "./book.js";
let kit; const load = () => kit ||= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "twilio.js"; s.onload = ok; s.onerror = () => { kit = null; no(new Error("The part for phone calls can't be fetched. Check the connection")); }; document.head.append(s); });
const failed = e => new Error(`The call failed: ${e.message || e.code}`);
/** Calls a number, or the test robot for "test", and records both sides from the moment the line is open. `left` fails when he gives up, and `over` is called when the other side hangs up. */
export async function dial(to, hint, left, over, pick) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 }); ctx.resume().catch(() => {});  // made while the press still counts, or a phone won't let it run
  const who = "vanilla" + crypto.randomUUID().replaceAll("-", "").slice(0, 16), late = []; let dev, c, held, quit = false, live = false; const free = () => held?.getTracks().forEach(t => t.stop());
  const end = () => { live = false; quit = true; free(); late.forEach(clearTimeout); try { c?.disconnect(); } catch {} try { dev?.destroy(); } catch {} };
  const first = (p, ms, why) => Promise.race([p, left, new Promise((_, no) => late.push(setTimeout(() => no(new Error(why)), ms)))]);
  try {
    const mic = navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { held = s; if (quit) free(); }, () => { throw new Error(`Vanilla needs the microphone. ${LEAVE}`); });  // asked for before anybody's phone rings, and held until the call has its own: a phone lets a page play sound while it listens
    await first(Promise.all([mic, load()]), 60000, "The microphone didn't open"); const { pass } = await first(call("phone", { who, to }), 30000, "Your home computer isn't answering");
    dev = new window.Twilio.Device(pass, { codecPreferences: ["opus", "pcmu"], disableAudioContextSounds: true, closeProtection: true, logLevel: "error" });
    const rung = new Promise((ok, no) => { dev.on("incoming", ok); dev.on("error", e => no(failed(e))); }); rung.catch(() => {});
    dev.on("tokenWillExpire", () => call("phone", { who, to }).then(r => dev.updateToken(r.pass)).catch(() => {}));  // a pass lasts an hour, a call may last longer
    dev.audio?.incoming(false); await first(dev.register(), 15000, "The phone company can't be reached");
    await first(call("phone", { who, to, ring: true }), 40000, "Your home computer isn't answering"); c = await first(rung, 25000, "The phone company didn't put the call through");
    const open = new Promise((ok, no) => { c.on("accept", ok); c.on("error", e => no(failed(e))); c.on("disconnect", () => { no(new Error("The call ended before it began")); if (live) { live = false; over(); } }); }); open.catch(() => {});
    c.accept(); await first(open, 15000, "The call didn't open. Allow the microphone and try again"); free();
    let theirs, mine; for (let i = 0; i < 50 && !((theirs = c.getRemoteStream()) && (mine = c.getLocalStream())); i++) await new Promise(r => setTimeout(r, 100)); if (!theirs || !mine) throw new Error("No sound came from the call");
    const t = await start({ hint, pick, line: { ctx, mine, theirs, end, mute: on => c.mute(on), keys: d => c.sendDigits(d) } }); late.forEach(clearTimeout); live = true;
    if (c.status() === "closed") { live = false; setTimeout(over); } return t;
  } catch (e) { end(); if (ctx.state !== "closed") ctx.close(); throw e; }
}
/** Answers somebody who opened a call link. Pressed by him, so the phone lets the page listen and play. The two devices talk to each other directly, or by way of the laptop with the `key` that is in the link. */
export async function pickUp(id, offer, key, hint, left, over) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); let l, mine, timer, quit = false, told = false, t;  // at the device's own rate, since a phone may bring the whole call down to a lower one
  const tell = what => { if (l && !told) { told = true; call("ring", { id, how: `${what}: ${l.how()}` }).catch(() => {}); } };
  try {
    const got = navigator.mediaDevices.getUserMedia(MIC).then(s => { mine = s; if (quit) s.getTracks().forEach(t => t.stop()); return s; }, () => { throw new Error(`Vanilla needs the microphone. ${LEAVE}`); });
    await Promise.race([got, left]); try { navigator.audioSession.type = "play-and-record"; } catch {}
    l = line(mine, () => { tell("they hung up"); over(); }, { lead: () => pipe({ id, pipe: offer.try }), key, tried: offer.try, side: 0 }, { moved: s => { t.theirs = s; t.turn?.(s); }, waits: on => { if (t) t.away = on; show("state"); } }); await Promise.race([l.answer(offer.sdp).then(answer => call("ring", { id, try: offer.try, answer })), left]);
    const theirs = await Promise.race([l.open, left, new Promise((_, no) => { timer = setTimeout(() => no(new Error(APART)), 25000); })]); clearTimeout(timer);
    t = { ctx, mine, theirs, end: () => { tell("ended here"); l.end(); }, mute: l.mute }; return await start({ hint, line: t });
  } catch (e) { quit = true; clearTimeout(timer); tell("no call"); l?.end(); mine?.getTracks().forEach(t => t.stop()); if (ctx.state !== "closed") ctx.close(); throw e; }
}

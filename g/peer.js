// The line between two devices: they talk to each other, and nobody carries the sound, unless their networks keep them apart: then the home computer passes it on. Shared by the app and by the page a guest opens.
// Each has to learn how the internet sees it, which it asks a public server that hears nothing else.
const SEEN = [{ urls: "stun:stun.cloudflare.com:3478" }];
export const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }, APART = "The call didn't get through. Try again, with one of you on another Wi-Fi or on mobile data";
/** What the other side asks of this one's sound. Left to itself, a browser that isn't sure of the line sends a voice like an old telephone's. A call has no picture to
 *  make room for, so it is told to send the whole voice at a steady rate, every packet twice where both know how, and to leave no holes where somebody is quiet. */
const full = sdp => { const o = /^a=rtpmap:(\d+) opus\/48000/m.exec(sdp)?.[1]; return !o ? sdp : sdp.replace(/^a=(rtcp-fb:\d+ transport-cc|extmap:\d+ \S*transport-wide-cc\S*)\r?\n/gm, "").replace(new RegExp(`^a=fmtp:${o} .*\r?\n`, "m"), "").replace(new RegExp(`^(a=rtpmap:${o} .*\r?\n)`, "m"), `$1a=fmtp:${o} minptime=10;useinbandfec=1;usedtx=0;stereo=0;maxplaybackrate=48000;maxaveragebitrate=48000\r\n`); };
const twice = pc => { try { const c = RTCRtpReceiver.getCapabilities("audio").codecs, red = c.filter(x => /\/red$/i.test(x.mimeType)); if (red.length) pc.getTransceivers().forEach(t => t.receiver.track.kind === "audio" && t.setCodecPreferences([...red, ...c.filter(x => !red.includes(x))])); } catch {} };
/** The long way round. The browser's phone engine calls itself, and wire.js cuts that short line open and leads its two ends through the home computer to the other device's. So the voice is packed, evened out and freed of echo as on any call.
 *  `way`: which side this is, the key only the two devices have, and `lead()` for the address and what to say there first, asked again each time the line is lost. `hush`: say nothing before `speak()`. `heard(sound)` when the other one comes through, `still(on)` when nothing comes for a while, `over()` when it is gone. */
function around(mine, way, hush, heard, still, over) {
  const old = !window.RTCRtpScriptTransform, set = old ? { encodedInsertableStreams: true } : {}, a = new RTCPeerConnection(set), b = new RTCPeerConnection(set), w = new Worker(new URL("wire.js", import.meta.url)); let theirs, came, done = false, did = {};
  const cut = (x, side) => { if (!old) x.transform = new RTCRtpScriptTransform(w, { side }); else { const { readable, writable } = x.createEncodedStreams(); w.postMessage({ side, readable, writable }, [readable, writable]); } };
  const end = () => { if (done) return; done = true; w.postMessage({ bye: true }); a.close(); b.close(); }, lost = () => { if (!done) { end(); over(); } }, both = () => { if (theirs && came && !done) heard(theirs); };
  a.onicecandidate = e => b.addIceCandidate(e.candidate).catch(() => {}); b.onicecandidate = e => a.addIceCandidate(e.candidate).catch(() => {}); b.ontrack = e => { cut(e.receiver, "in"); theirs = e.streams[0] || new MediaStream([e.track]); both(); };
  const lead = async () => { while (!done) try { const x = await way.lead(); return done || w.postMessage(x); } catch { await new Promise(r => setTimeout(r, 1000)); } };
  w.onmessage = ({ data: m }) => { if (m.heard) { came = true; both(); } else if (m.how) did = m.how; else if (m.way) lead(); else if ("still" in m) still(m.still); else lost(); }; w.onerror = lost;
  (async () => {
    mine.getAudioTracks().forEach(t => cut(a.addTrack(t, mine), "out")); w.postMessage({ key: way.key, tried: way.tried, side: way.side, hush });
    await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await a.setRemoteDescription({ type: "answer", sdp: full(b.localDescription.sdp) });
  })().catch(lost);
  const stats = async () => [...(await a.getStats()).values(), ...(await b.getStats()).values()];
  return { end, stats, speak: () => w.postMessage({ speak: true }), how: () => { w.postMessage({ how: true }); return `through the laptop, ${did.came || 0} came, ${did.gaps || 0} gaps, ${did.skipped || 0} left out, held ${did.held || 0} ms`; } };
}
const TURNS = !!(window.RTCRtpScriptTransform || window.RTCRtpSender?.prototype.createEncodedStreams);
/** `over()` is called once when the other side hangs up or is gone. `open` settles when they can hear each other, and gives the other one's sound; `moved(sound)` when that changes later, and `waits(on)` while they are looking for each other again. `way`: the way through the laptop, for when they can't meet, or lose each other later since one of them left the house. */
export function line(mine, over, way, { moved, waits } = {}) {
  const pc = new RTCPeerConnection({ iceServers: SEEN }), talk = pc.createDataChannel("talk", { negotiated: true, id: 0 }), sound = new Audio(); sound.autoplay = true; let done = false, live = false, away, yes, no, theirs, far = null, round = false, due; const home = way?.side === 0, up = () => pc.connectionState === "connected";
  const open = new Promise((a, b) => { yes = a; no = b; }); open.catch(() => {});
  const end = (gone = false) => { if (done) return; done = true; clearTimeout(away); clearTimeout(due); clearInterval(tick); far?.end(); try { if (!gone) talk.send("bye"); } catch {} mine.getTracks().forEach(t => t.stop()); setTimeout(() => { sound.srcObject = null; pc.close(); }, 250); if (!live) no(new Error("The call ended")); };
  const lost = () => { if (done) return; const was = live; end(true); if (was) over(); };
  mine.getTracks().forEach(t => pc.addTrack(t, mine)); talk.onmessage = e => { if (e.data === "bye") lost(); };
  const play = s => { theirs = s; sound.srcObject = s; sound.play().catch(() => {}); }, apart = () => { if (!live) no(new Error(APART)); lost(); };
  pc.ontrack = e => play(e.streams[0] || new MediaStream([e.track]));
  /** Networks that let two devices meet do so within a second or two. After that each side goes to the laptop as well. The guest talks there at once, his device only when it stays there, because the two still haven't met: so what the guest hears first that way settles it for both. */
  const stay = s => { const was = live; clearTimeout(away); live = round = true; play(s); pc.close(); yes(s); if (was) { moved?.(s); waits?.(false); } };
  const detour = () => { if (far || done || up()) return; const f = far = around(mine, way, home, s => home ? setTimeout(() => { if (far === f && !done && !up()) { f.speak(); stay(s); } }, 500) : stay(s), on => round && waits?.(on), () => { far = null; if (round || pc.connectionState === "failed") apart(); }); };
  const back = () => { if (!round) { far?.end(); far = null; } };
  const soon = () => { if (way && TURNS) due = setTimeout(detour, 3000); };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState; clearTimeout(away);
    if (round) return; if (s === "connected") { if (live) waits?.(false); live = true; clearTimeout(due); setTimeout(() => up() && back(), home ? 0 : 3000); yes(theirs); } else if (s === "failed") { if (live) waits?.(true); if (way && TURNS) { clearTimeout(due); detour(); } else apart(); } else if (s === "disconnected") { if (live) waits?.(true); away = setTimeout(lost, 20000); if (way && TURNS) detour(); }  // a phone that changes from Wi-Fi to mobile data may come back
  };
  let ran = "", sdps = []; const look = async () => {  // how the line does, in numbers and never in addresses
    if (round) { ran = far.how(); return; } const s = [...(await pc.getStats()).values()], by = (t, k) => s.find(x => x.type === t && (!k || k(x))), p = by("candidate-pair", x => x.nominated && x.state === "succeeded") || by("candidate-pair", x => x.state === "succeeded"), i = by("inbound-rtp", x => x.kind === "audio"), o = by("outbound-rtp", x => x.kind === "audio"), at = id => s.find(x => x.id === id), n = x => Math.round(x || 0);
    if (i) ran = `route ${at(p?.localCandidateId)?.candidateType}-${at(p?.remoteCandidateId)?.candidateType}, there and back ${n(p?.currentRoundTripTime * 1000)} ms, lost ${n(i.packetsLost)} of ${n(i.packetsReceived + i.packetsLost)}, made up ${n(100 * i.concealedSamples / i.totalSamplesReceived)}%, held ${n(1000 * i.jitterBufferDelay / i.jitterBufferEmittedCount)} ms, in ${n(i.bytesReceived / 125 / (i.totalSamplesDuration || 1))} out ${n(o?.bytesSent / 125 / (i.totalSamplesDuration || 1))} kbps, ${at(i.codecId)?.mimeType || ""}`;
  }, tick = setInterval(() => live && !done && look().catch(() => {}), 2000);
  const ways = s => ["host", "srflx", "prflx", "relay"].map(k => [k, s.split("\n").filter(l => l.includes(` typ ${k}`)).length]).filter(x => x[1]).map(x => x.join(" ")).join(" ") + (/\.local /.test(s) ? " hidden" : ""), how = () => ran || `never met, ${pc.iceConnectionState}, ways here: ${ways(sdps[0] || "") || "none"}, there: ${ways(sdps[1] || "") || "none"}`;
  const whole = async () => {  // every way to reach this device goes along at once, so one message each way is enough
    if (pc.iceGatheringState !== "complete") await Promise.race([new Promise(r => pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && r())), new Promise(r => setTimeout(r, 3000))]);
    return sdps[0] = pc.localDescription.sdp;
  };
  const take = (type, sdp) => { sdps[1] = sdp; return pc.setRemoteDescription({ type, sdp: full(sdp) }); };
  /** How loud the two sides are just now, from 0 to 1: this one and the other. */
  const level = async () => { const s = round ? await far.stats() : [...(await pc.getStats()).values()], of = t => s.find(x => x.type === t && x.kind === "audio")?.audioLevel || 0; return [of("media-source"), of("inbound-rtp")]; };
  return { open, end, how, level, mute: on => mine.getAudioTracks().forEach(t => { t.enabled = !on; }), offer: async () => { twice(pc); await pc.setLocalDescription(await pc.createOffer()); return whole(); },
    take: sdp => { soon(); return take("answer", sdp); }, answer: async sdp => { await take("offer", sdp); twice(pc); await pc.setLocalDescription(await pc.createAnswer()); const s = await whole(); soon(); return s; } };
}

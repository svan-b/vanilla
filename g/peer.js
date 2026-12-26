// The line between two devices: they talk to each other, and nobody carries the sound. Shared by the app and by the page a guest opens.
// Each has to learn how the internet sees it, which it asks a public server that hears nothing else.
const SEEN = [{ urls: "stun:stun.cloudflare.com:3478" }];
export const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }, APART = "Your two networks don't let a direct call through. Try again with one of you on another Wi-Fi or on mobile data";
/** What the other side asks of this one's sound. Left to itself, a browser that isn't sure of the line sends a voice like an old telephone's. A call has no picture to
 *  make room for, so it is told to send the whole voice at a steady rate, every packet twice where both know how, and to leave no holes where somebody is quiet. */
const full = sdp => { const o = /^a=rtpmap:(\d+) opus\/48000/m.exec(sdp)?.[1]; return !o ? sdp : sdp.replace(/^a=(rtcp-fb:\d+ transport-cc|extmap:\d+ \S*transport-wide-cc\S*)\r?\n/gm, "").replace(new RegExp(`^a=fmtp:${o} .*\r?\n`, "m"), "").replace(new RegExp(`^(a=rtpmap:${o} .*\r?\n)`, "m"), `$1a=fmtp:${o} minptime=10;useinbandfec=1;usedtx=0;stereo=0;maxplaybackrate=48000;maxaveragebitrate=48000\r\n`); };
const twice = pc => { try { const c = RTCRtpReceiver.getCapabilities("audio").codecs, red = c.filter(x => /\/red$/i.test(x.mimeType)); if (red.length) pc.getTransceivers().forEach(t => t.receiver.track.kind === "audio" && t.setCodecPreferences([...red, ...c.filter(x => !red.includes(x))])); } catch {} };
/** `over()` is called once when the other side hangs up or is gone. `open` settles when they can hear each other, and gives the other one's sound. */
export function line(mine, over) {
  const pc = new RTCPeerConnection({ iceServers: SEEN }), talk = pc.createDataChannel("talk", { negotiated: true, id: 0 }), sound = new Audio(); sound.autoplay = true; let done = false, live = false, away, yes, no, theirs;
  const open = new Promise((a, b) => { yes = a; no = b; }); open.catch(() => {});
  const end = (gone = false) => { if (done) return; done = true; clearTimeout(away); clearInterval(tick); try { if (!gone) talk.send("bye"); } catch {} mine.getTracks().forEach(t => t.stop()); setTimeout(() => { sound.srcObject = null; pc.close(); }, 250); if (!live) no(new Error("The call ended")); };
  const lost = () => { if (done) return; const was = live; end(true); if (was) over(); };
  mine.getTracks().forEach(t => pc.addTrack(t, mine)); talk.onmessage = e => { if (e.data === "bye") lost(); };
  pc.ontrack = e => { theirs = e.streams[0] || new MediaStream([e.track]); sound.srcObject = theirs; sound.play().catch(() => {}); };
  pc.onconnectionstatechange = () => {
    const s = pc.connectionState; clearTimeout(away);
    if (s === "connected") { live = true; yes(theirs); } else if (s === "failed") { if (!live) no(new Error(APART)); lost(); } else if (s === "disconnected") away = setTimeout(lost, 12000);  // a phone that changes from Wi-Fi to mobile data may come back
  };
  let ran = "", sdps = []; const look = async () => {  // how the line does, in numbers and never in addresses
    const s = [...(await pc.getStats()).values()], by = (t, k) => s.find(x => x.type === t && (!k || k(x))), p = by("candidate-pair", x => x.nominated && x.state === "succeeded") || by("candidate-pair", x => x.state === "succeeded"), i = by("inbound-rtp", x => x.kind === "audio"), o = by("outbound-rtp", x => x.kind === "audio"), at = id => s.find(x => x.id === id), n = x => Math.round(x || 0);
    if (i) ran = `route ${at(p?.localCandidateId)?.candidateType}-${at(p?.remoteCandidateId)?.candidateType}, there and back ${n(p?.currentRoundTripTime * 1000)} ms, lost ${n(i.packetsLost)} of ${n(i.packetsReceived + i.packetsLost)}, made up ${n(100 * i.concealedSamples / i.totalSamplesReceived)}%, held ${n(1000 * i.jitterBufferDelay / i.jitterBufferEmittedCount)} ms, in ${n(i.bytesReceived / 125 / (i.totalSamplesDuration || 1))} out ${n(o?.bytesSent / 125 / (i.totalSamplesDuration || 1))} kbps, ${at(i.codecId)?.mimeType || ""}`;
  }, tick = setInterval(() => live && !done && look().catch(() => {}), 2000);
  const ways = s => ["host", "srflx", "prflx", "relay"].map(k => [k, s.split("\n").filter(l => l.includes(` typ ${k}`)).length]).filter(x => x[1]).map(x => x.join(" ")).join(" ") + (/\.local /.test(s) ? " hidden" : ""), how = () => ran || `never met, ${pc.iceConnectionState}, ways here: ${ways(sdps[0] || "") || "none"}, there: ${ways(sdps[1] || "") || "none"}`;
  const whole = async () => {  // every way to reach this device goes along at once, so one message each way is enough
    if (pc.iceGatheringState !== "complete") await Promise.race([new Promise(r => pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && r())), new Promise(r => setTimeout(r, 3000))]);
    return sdps[0] = pc.localDescription.sdp;
  };
  const take = (type, sdp) => { sdps[1] = sdp; return pc.setRemoteDescription({ type, sdp: full(sdp) }); };
  return { open, end, how, mute: on => mine.getAudioTracks().forEach(t => { t.enabled = !on; }), offer: async () => { twice(pc); await pc.setLocalDescription(await pc.createOffer()); return whole(); },
    take: sdp => take("answer", sdp), answer: async sdp => { await take("offer", sdp); twice(pc); await pc.setLocalDescription(await pc.createAnswer()); return whole(); } };
}

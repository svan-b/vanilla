// Settings, the manual, and linking a device for the first time.
import { h } from "./page.js";
import { everything } from "./share.js";
import { $, say, button, sheet, close, ask, choice, back, go, day, date, hm, here, AWAY } from "./ui.js";
import { book, meets, change, hear, tell } from "./book.js";
import { call, link, Offline, Unlinked } from "./link.js";
import { host, phone } from "./record.js";
import { give } from "./give.js";
import { discreet, askDiscreet, leaking, keeps } from "./discreet.js";

const UA = navigator.userAgent, has = (...ps) => ps.find(([k]) => UA.includes(k))?.[1], ios = phone && !/Android/.test(UA);
const device = () => /iPad/.test(UA) || (navigator.platform === "MacIntel" && phone) ? "iPad" : has(["iPhone", "iPhone"], ["Android", "Android"]) || `${has(["Edg/", "Edge"], ["Firefox/", "Firefox"], ["Chrome/", "Chrome"], ["Safari/", "Safari"]) || "Browser"} on ${has(["Windows", "Windows"], ["Macintosh", "Mac"], ["CrOS", "Chromebook"], ["Linux", "Linux"]) || "a computer"}`;
const app = () => !!(host || navigator.standalone || matchMedia("(display-mode: standalone)").matches);
let install; addEventListener("beforeinstallprompt", e => { e.preventDefault(); install = e; });
const putHere = async () => { const i = install; install = null; await i?.prompt(); };
const inDock = !phone && /Macintosh.*Version\/.*Safari/.test(UA);  // Safari on a Mac has no button for it, only its menu
const wrong = e => say(e instanceof Offline ? `${AWAY}, so that wasn't saved` : e.message);

// ---- a new device
// The square on the laptop's screen opens the app with the code after the #. On an iPhone it opens in Safari, and the app on the home screen
// is a separate place that gets nothing but the cookies there were when it was added. So the code travels in one of those, for ten minutes.
const jar = v => { document.cookie = `code=${v}; Secure; SameSite=Strict; Max-Age=${v ? 600 : 0}; Path=${location.pathname}`; };
export function codeHere() {
  const c = location.hash.match(/^#c=([0-9A-Z-]{16,19})$/i)?.[1]; if (c) history.replaceState(null, "", "#");
  if (c && ios && !app()) { jar(c); return ""; }
  return c || document.cookie.match(/(?:^|; )code=([0-9A-Z-]+)/i)?.[1] || "";
}
export function linkPage(done, code = "") {
  if (ios && !app()) return [h("div", { className: "mid" }, h("h1", {}, "Put Vanilla on this device"), h("ol", {}, h("li", {}, "Tap Share, then Add to Home Screen"), h("li", {}, "Open Vanilla from your home screen"), h("li", {}, document.cookie.includes("code=") ? "It links itself to your home laptop" : "Enter your code there")))];
  const box = h("input", { id: "code", value: code, placeholder: "XXXX-XXXX-XXXX-XXXX", autocapitalize: "characters", autocomplete: "off", spellcheck: false, "aria-label": "Code" }), msg = h("p", { role: "alert" });
  const send = async () => {
    msg.textContent = "Linking";
    try { await link(box.value, device()); jar(""); done(); if (phone) go("#hear"); else if (install && !app()) say("Vanilla can open like any other app", button("Install", putHere)); }
    catch (x) { msg.textContent = x instanceof Unlinked ? "That code didn't work. Check every letter, or make a new one on your home laptop under Settings, Add a device. A code works once, for ten minutes" : x instanceof Offline ? AWAY : x.message; if (x instanceof Unlinked) jar(""); }
  };
  if (code) setTimeout(send);
  return [h("form", { className: "mid", onsubmit: e => { e.preventDefault(); send(); } }, h("h1", {}, "Link this device"), h("p", {}, "Enter the code from Vanilla on your home laptop"), box, h("button", { className: "main" }, "Link"), msg, /Windows/.test(UA) && !host && !here && h("p", {}, h("a", { href: "Vanilla.exe", download: "Vanilla.exe" }, "Or get the Windows app"), ", which also hears calls"))];
}
/** Asks for the microphone at a calm moment, and shows that it works. Nothing is kept. */
export function hearPage(page) {
  const bar = h("i"), word = h("p", { role: "status" }, "This device is linked. Vanilla needs its microphone, so try it now. Nothing is recorded yet"), box = h("div", { className: "row" }); let stream, ctx, end = false;
  const stop = () => { end = true; stream?.getTracks().forEach(t => t.stop()); if (ctx && ctx.state !== "closed") ctx.close(); };
  const listen = async () => {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const an = ctx.createAnalyser(), x = new Float32Array(an.fftSize); ctx.createMediaStreamSource(stream).connect(an); word.textContent = "Say something"; box.replaceChildren(); let loud = 0;
      while (!end && bar.isConnected) { an.getFloatTimeDomainData(x); const v = Math.sqrt(x.reduce((s, y) => s + y * y, 0) / x.length); bar.style.transform = `scaleX(${Math.min(1, Math.sqrt(v) * 2.2)})`; if (v > .01 && ++loud === 5) { word.textContent = "I can hear you. That's all, you're ready"; box.replaceChildren(button("Done", () => go("#"), { className: "main" })); } await new Promise(r => setTimeout(r, 100)); }
      stop();
    } catch { word.textContent = "Vanilla can't use the microphone. Allow it for this site in the settings of the browser or the phone, then try again"; box.replaceChildren(button("Try again", listen, { className: "main" }), button("Later", () => go("#"))); }
  };
  box.append(button("Try the microphone", listen, { className: "main" }), button("Later", () => go("#")));
  page.replaceChildren(h("div", { className: "mid" }, h("h1", {}, "One more thing"), word, h("div", { className: "bar" }, bar), box)); return stop;
}

// ---- settings
let quiet; const switched = () => quiet?.replaceChildren(...[leaking() && h("p", { className: "warn" }, leaking()), h("div", { className: "row" }, button(discreet ? "Turn Discreet off" : "Turn Discreet on", askDiscreet), button("What it can't hide", () => askDiscreet(true)))].filter(Boolean)); hear("state", switched);
export function setPage(page) {
  let had = book.words; const names = h("textarea", { value: had.join("\n"), rows: 6, placeholder: "One name or term a line", "aria-label": "Words to get right", onchange: async () => {  // only what he put in and took out goes over, since another device may have added some meanwhile
    const now = names.value.split("\n").map(x => x.trim()).filter(Boolean), typed = names.value;
    try { had = book.words = (await call("words", { add: now.filter(w => !had.includes(w)), drop: had.filter(w => !now.includes(w)) })).words; if (names.value === typed) names.value = had.join("\n"); say("Saved"); } catch (e) { wrong(e); }
  } });
  const exe = /Windows/.test(UA) && !here && !(host && window.vanilla >= 4), store = h("div"), dev = h("ul", { className: "dev" }), code = h("div", { role: "status" }), sound = h("div"), bin = h("div");
  quiet = h("div", { className: "row" }); switched();
  const devices = drop => call("devices", drop ? { drop } : {}).then(r => {
    keep(sound, r.sound); dev.replaceChildren(...r.devices.map(d => h("li", {}, h("span", {}, d.name, h("small", {}, d.you ? "This device" : "Last used " + day(d.seen).toLowerCase(), d.added && r.devices.filter(x => x.name === d.name).length > 1 && `. Linked ${date(d.added)}, ${hm(d.added)}`)), !d.you && button("Remove", () => sheet(h("h2", {}, `Remove ${d.name}?`), h("p", {}, "It can't record to your home laptop or get new meetings until it is linked again. The notes it has stay on it"), h("div", { className: "row end" }, button("Cancel", close), button("Remove", () => { close(); devices(d.id); }, { className: "main" })))))));
  }).catch(() => dev.replaceChildren(h("li", {}, AWAY)));
  const calls = h("div"); phoneBox(calls); devices(); storeBox(store); deleted(bin);
  page.replaceChildren(h("div", { className: "head" }, back()), h("article", { className: "set" }, h("h1", {}, "Settings"), h("div", { className: "row" }, button("How to use Vanilla", () => go("#help"))),
    (!app() && (install || inDock) || exe) && [h("h2", {}, "This device"), exe ? h("p", {}, h("a", { href: "Vanilla.exe", download: "Vanilla.exe" }, host ? "Get the new Windows app" : "Get the Windows app"), host ? ". This one is from before" : ", which also hears calls and stays out of shared screens") : null,
      app() ? null : install ? button("Install Vanilla as an app", e => { e.target.remove(); putHere(); }) : inDock && h("p", {}, "To keep Vanilla in the Dock, choose File, then Add to Dock")],
    h("h2", {}, "Discreet"), h("p", {}, keeps ? "Keeps Vanilla out of shared screens, and quiet. It counts for this computer only" : "Keeps Vanilla quiet, and the screen dark while it records. It counts for this device only"), quiet,
    h("h2", {}, "Words to get right"), h("p", {}, "Names and terms your meetings use, so they are spelled right"), names,
    h("h2", {}, "Keep the sound"), h("p", {}, "So you can hear any line again. The notes and the transcript always stay. An hour takes about 14 MB"), sound,
    h("h2", {}, "Phone calls"), calls,
    h("h2", {}, "Your meetings"), store,
    h("h2", {}, "Devices"), dev, !here ? h("p", {}, "A new device is added from Vanilla on your home laptop") : button("Add a device", () => invite(code, devices)), code, bin));
}
async function phoneBox(box, r) {
  if (!r) try { r = await call("phone", {}); } catch { return box.replaceChildren(h("p", {}, AWAY)); }
  if (book.phone !== r.ready) { book.phone = r.ready; tell("phone"); }
  const send = async (args, done) => { try { const r = await call("phone", args, null, 60000); say(done); phoneBox(box, r); } catch (e) { wrong(e); } };
  if (r.ready) return box.replaceChildren(h("p", {}, `Ready. Press the phone beside Record to call someone. They see ${r.mine}`), h("div", { className: "row" }, button("Remove the account", () => send({ drop: true }, "Removed. Its key can be deleted at Twilio too"))));
  const box2 = (label, more) => h("input", { placeholder: label, "aria-label": label, autocomplete: "off", spellcheck: false, ...more }), sid = box2("Account SID"), token = box2("Auth token", { type: "password" });
  box.replaceChildren(h("p", {}, "Calls by link are free and need nothing here: press the phone beside Record. To ring ordinary numbers as well, open a paid account of your own at Twilio, confirm your number there, and copy these two from it. They see your number"),
    h("form", { className: "stack", onsubmit: e => { e.preventDefault(); send({ account: sid.value, token: token.value }, "Ready to call"); } }, sid, token, h("button", {}, "Save")), h("p", {}, "They go straight to your home laptop, which makes a key of its own and forgets the token"));
}
const KEEP = [[0, "Only until the notes are written"], [7, "For a week"], [30, "For 30 days"], [null, "For good"]];
function keep(box, days) {
  const set = async v => { try { await call("sound", { days: v }); days = v; say("Saved"); } catch (e) { wrong(e); } keep(box, days); };
  box.replaceChildren(choice("Keep the sound", KEEP, days ?? null, async v => {
    let n = 0; try { n = (await call("sound", { days: v, count: true })).count; } catch (e) { wrong(e); return keep(box, days); }
    if (!n) return set(v); keep(box, days);
    sheet(h("h2", {}, `Clear the sound of ${n} ${n === 1 ? "meeting" : "meetings"}?`), h("p", {}, "The notes and the transcripts stay, but you can't hear those lines again"), h("div", { className: "row end" }, button("Cancel", close), button("Clear it", () => { close(); set(v); }, { className: "main" })));
  }));
}
// What he deleted lately, with a way back.
async function deleted(box) {
  const ms = await call("bin").then(r => r.meetings).catch(() => []); if (!ms.length) return box.replaceChildren();
  box.replaceChildren(h("h2", {}, "Recently deleted"), h("ul", { className: "dev" }, ms.map(m => h("li", {}, h("span", {}, m.title, h("small", {}, `${date(m.started, m.off)}, ${hm(m.started, m.off)}`)), button("Put back", e => { change(m.id, "gone", null); e.target.closest("li").remove(); say(`"${m.title}" is back`); })))));
}

/** The square, drawn from its rows of ones and zeros. */
const square = rows => { const n = rows.length + 8, t = document.createElement("template"); t.innerHTML = `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="A square to point the phone's camera at"><path d="${rows.map((r, y) => [...r].map((c, x) => c === "1" ? `M${x + 4} ${y + 4}h1v1h-1z` : "").join("")).join("")}"/></svg>`; return t.content; };
// A code for a new device, and where to type it. Then it watches, so that he sees the device arrive.
async function invite(box, drawn) {
  try {
    const old = new Set((await call("devices")).devices.map(d => d.id)), r = await call("code"), mine = h("p", { className: "code" }, r.code), end = Date.now() + 6e5;
    box.replaceChildren(...r.site ? [r.square ? [h("p", {}, "For a phone or an iPad, point its camera at this square"), square(r.square), h("p", {}, "For a computer, open ", h("b", {}, r.site.replace(/^https:\/\/|\/$/g, "")), " there and enter this code")] : h("p", {}, "On the other device open ", h("b", {}, r.site.replace(/^https:\/\/|\/$/g, "")), ", then enter this code"), mine, h("p", {}, "It works once, for ten minutes")].flat() : [mine, h("p", {}, "It works once, for ten minutes, in another browser on this laptop. Phones and other computers can't reach Vanilla yet: it has to be published once, with bin/publish")]);
    while (mine.isConnected && Date.now() < end) {
      await new Promise(r => setTimeout(r, 3000)); if (!mine.isConnected) break; const it = (await call("devices").catch(() => null))?.devices.find(d => !old.has(d.id));
      if (it && mine.isConnected) { box.replaceChildren(h("p", {}, `${it.name} is linked. Not yours? Remove it from the list`)); drawn(); }
    }
    if (mine.isConnected) box.replaceChildren(h("p", {}, "That code has run out"));
  } catch { say(AWAY); }
}
export async function helpPage(page) {  // manual.html is a page of its own as well, so it is read here, not kept twice
  const box = h("article", { className: "set help" }); page.replaceChildren(h("div", { className: "head" }, back("#settings")), box);
  try { box.replaceChildren(...new DOMParser().parseFromString(await (await fetch("manual.html")).text(), "text/html").querySelector("main").childNodes); } catch { box.replaceChildren(h("p", {}, "This needs a connection the first time")); }
}

// Where everything is kept. The folder and the second copy are the home laptop's business, so only it is offered them; any device can take the lot away as one file.
async function storeBox(box, args = {}) {
  if (!box.firstChild) box.replaceChildren(stored(box, null));
  if (here) try { const was = box.copy, r = await call("store", args), s = r.copy; box.replaceChildren(stored(box, r)); box.copy = s?.to; if ("to" in args && was && was !== s?.to) say(`What was copied to ${was} stays there`); if (s && !s.at && !s.trouble) setTimeout(() => box.isConnected && storeBox(box), 1500); } catch (e) { if ("to" in args) { wrong(e); storeBox(box); } }
}
function stored(box, r) {
  const all = button("Download everything", async () => { const ms = [...meets.values()].sort((a, b) => a.started - b.started); if (!ms.length) return say("There are no meetings yet"); say("Putting them together"); await give(new File([await everything(ms, book.words)], `Vanilla ${new Date().toISOString().slice(0, 10)}.zip`, { type: "application/zip" })); });
  const s = r?.copy, pick = r && choice("A second copy", [["", "None"], ...r.offers.map(o => [o.path, o.name]), ...(s && !r.offers.some(o => o.path === s.to) ? [[s.to, s.to]] : []), ["other", "Another folder"]], s?.to || "", async v => { const to = v === "other" ? await folder(s?.to || "") : v; to === undefined || v === "other" && !to ? storeBox(box) : storeBox(box, { to: to || null }); });
  const some = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return h("div", {}, h("p", {}, r ? ["Kept on this laptop in ", h("b", {}, r.path), ". "] : `Kept on ${here ? "this" : "your home"} laptop. `, "Every device has all the notes and transcripts too, so they open with no connection"),
    r?.hurt?.length > 0 && h("p", { className: "warn" }, `${some(r.hurt.length, "folder")} there can't be read: ${r.hurt.slice(0, 5).join(", ")}${r.hurt.length > 5 ? " and more" : ""}. Nothing in ${r.hurt.length === 1 ? "it" : "them"} has been changed`),
    h("div", { className: "row" }, r && host && /^[A-Z]:\\/.test(r.path) && button("Open the folder", () => host.postMessage({ type: "open", path: r.path })), all),
    h("p", {}, "The file holds every note and transcript. Add it here with + to bring them back"),
    r && [h("h3", {}, "A second copy"), h("p", {}, "Notes and transcripts, without the sound, in another folder. One that syncs, like OneDrive, keeps them safe if this laptop breaks"), pick, s && h("p", { role: "status" }, s.trouble || (s.at ? `Up to date, checked ${day(s.at).toLowerCase()} at ${hm(s.at)}` : "Copying")),
      s?.lost > 0 && h("div", { className: "notice" }, h("p", {}, `${some(s.lost, "meeting")} ${s.lost === 1 ? "is" : "are"} in the copy and not here`), button(s.lost === 1 ? "Bring it back" : "Bring them back", async () => { try { await call("store", { back: true }); say("Bringing them back. Their sound isn't in the copy"); setTimeout(() => box.isConnected && storeBox(box), 3000); } catch (e) { wrong(e); } }))]);
}
const folder = was => host && !discreet ? new Promise(ok => { const f = ({ data: m }) => { if (m.type === "picked") { host.removeEventListener("message", f); ok(m.path); } }; host.addEventListener("message", f); host.postMessage({ type: "pick", path: was }); })
  : new Promise(ok => { ask({ title: "Which folder?", value: was, placeholder: "D:\\Meetings", yes: "Use it", done: ok, none: () => ok("") }); $("#ask").addEventListener("close", () => setTimeout(() => ok("")), { once: true }); });

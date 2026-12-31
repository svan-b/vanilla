// Puts the pieces together: which page is open, starting a recording, files brought in, and what the app around the page says (shell.js).
import { h } from "./page.js";
import { $, wide, AWAY, hm, say, button, sheet, close, go, about, same, listed, calm, popup, came, tone } from "./ui.js";
import { db, linked, link, call, back, Offline } from "./link.js";
import { book, meets, load, sync, nudge, gone, hear, tell, change, unsent, flush } from "./book.js";
import { now, start, stop, carryOn, mute, addFile, pump, tidy, loose, host, hears, phoning } from "./record.js";
import { meetPage, leaveMeet } from "./meet.js";
import { recPage, leaveRec, setup, watch, finish, heardNow, look, jotDown, sending, thisOne } from "./rec.js";
import { bringDiary, which, following, rang, eventOf, blank } from "./next.js"; import { draw, onCall, todoPage, leaveTodo } from "./home.js"; import { weeksPage, leaveWeeks } from "./weeks.js"; import { projectsPage, leaveProjects } from "./projects.js";
import { setPage, helpPage, linkPage, hearPage, codeHere } from "./set.js"; import { helloPage, invitedPage } from "./who.js";
import { loadDiscreet, discreet, buzz, report, aloud, offer, taken, askedOf } from "./discreet.js";
import { shell, mac, toApp, fromApp, appFile, canSend, send } from "./shell.js"; import { chained, keychain } from "./pass.js";
import { hush } from "./play.js"; import { dial, pickUp } from "./call.js";

const home = host && location.hostname === "localhost";  // the engine is next door, so this one links itself, and again if it ever has to
let refused = false, leave = null, code = "", waitFor;  // refused: the laptop doesn't know this device. The key is kept and tried again, since a stranger could say so too. waitFor: a file he added, opened when its notes are there

// ---- pages
/** On a phone an open page lies over the list, which nobody can then reach by touch, by key or by ear. */
const covered = () => { $("#side").inert = document.body.dataset.at === "page" && !wide.matches; };
const leads = at => /^(todo|weeks|projects(\/.*)?)?$/.test(at ?? "-"), places = {};  // the pages that lead to a meeting, and how far down he was on them
const plain = s => { try { return decodeURIComponent(s); } catch { return s; } };
async function show() {
  const [at, id, tab] = location.hash.slice(1).split("/"), page = $("#page"), was = page.dataset.at; if (leads(was)) places[was] = page.scrollTop;
  leaveRec(); leaveMeet(); leaveTodo(); leaveWeeks(); leaveProjects(); leave?.(); leave = null;
  const on = to => { document.body.dataset.at = to ? "page" : "list"; page.dataset.at = to; covered(); tone(to === "rec" ? "#1a1b1d" : undefined); };
  if (/^pass=/.test(at) && !home) { on("link"); return invitedPage(page, location.href); }
  if ((refused || !await linked()) && !(at === "rec" && now)) { on("link"); page.replaceChildren(...home ? [h("p", { className: "none" }, "Starting")] : linkPage(begin, code, refused)); code = ""; return; }
  if ((home || shell?.home) && book.at && !book.owner && at !== "rec") { on("hello"); return page.querySelector("#name") || helloPage(page); }
  const known = at === "rec" ? id && (now?.meet === id || look(id).s || look(id).m || sending().some(w => w.t.meet === id) || Date.now() - stopped < 10000) : at === "m" ? meets.has(id) && !gone(id) : ["settings", "help", "weeks", "projects", "hear"].includes(at) || at === "todo" && !wide.matches;
  if (!known) {  // the first screen. Where there is room beside the list, everything that is open stands next to it
    if (at) history.replaceState(null, "", "#"); on(""); if (wide.matches) { todoPage(page, true); page.scrollTop = places[""] || 0; } else page.replaceChildren(); return draw();
  }
  const to = at === "m" || at === "projects" && id ? `${at}/${id}` : at; if (was !== to) { page.scrollTop = 0; if (leads(was)) came("#" + was); } on(to);
  if (at === "rec") recPage(page, id); else if (at === "m") { meetPage(page, id, tab); if (!tab) page.scrollTop = was === to ? page.scrollTop : 0; }
  else if (at === "settings") setPage(page); else if (at === "help") helpPage(page); else if (at === "todo") todoPage(page, false); else if (at === "weeks") weeksPage(page); else if (at === "projects") projectsPage(page, id ? plain(id) : null); else leave = hearPage(page);
  if (was !== to && leads(to)) page.scrollTop = places[to] || 0; draw();
}
let stopped = 0;

// ---- recording
/** Starts this device's microphone at once. `meet`: as part of that meeting. `fresh`: as a meeting of its own, whatever else is being heard. `debrief`: he tells what came of one that is over, which is one of its own too. */
async function record({ call = false, debrief = false, hint = !debrief && calling?.title || "", pick, meet, fresh, spare } = {}) {
  if (!now) buzz();  // before the microphone opens: an iPhone gives no touch while it listens
  if (now && !now.paused) return go(`#rec/${now.meet}`);
  if (now) stop(false);  // it paused itself a while ago, so this is another meeting. What it heard before that is sent on
  $("#toast")?.remove(); const near = !meet && !fresh && !debrief && heardNow(), sure = !!(meet || fresh || debrief);
  const other = near && pick && which(near.started, near.hint, near.pick);
  if (near && !(hint && near.hint && about({ hint }) !== about(near)) && !(other && other.id !== pick)) meet = near.id;  // another device hears a meeting at this very moment: this is most likely the same one
  const wait = () => say("Waiting for the microphone. Allow it if you're asked"), slow = call ? [] : [setTimeout(wait, 1500), setInterval(wait, 7500)];
  try { busy++; const t = await start({ call, hint, pick, meet, spare, debrief }); t.sure = sure; if (calling && !debrief) { t.call = true; t.callAt ||= Date.now(); } hush(); watch(t); go(`#rec/${t.meet}`); }
  catch (e) { if (phoning && !e.denied) { hangs = Date.now(); say(`An ${thisOne} lets no app hear a phone call. When you hang up, say here what came of it`, null, 12000); } else if (e.denied && mac) offer(e.message, "Settings", () => toApp("settings")); else if (e.denied && shell) say(e.message, button("Settings", () => toApp("settings")), 20000); else aloud(e.name === "NotAllowedError" ? "Nothing was shared, so nothing is recording" : e.message); }
  finally { busy--; slow.forEach(clearInterval); if (now && /^Waiting/.test($("#toast")?.textContent)) $("#toast").remove(); }
}
setup(record); hear("record", record); hear("debrief", ({ pick, meet } = {}) => record({ debrief: true, pick: pick || eventOf(meets.get(meet))?.id, meet: meet || pick && blank(pick) }));
$("#debrief").onclick = () => now && !now.paused ? go(`#rec/${now.meet}`) : record({ debrief: true });
// Record was pressed during a phone call. Once he hangs up he says here what came of it, without another press where this has been open all along
let hangs = 0, awake = 0; setInterval(() => { awake = Date.now(); }, 1000);
hear("state", () => {
  if (!hangs || phoning) return; const here = !document.hidden && Date.now() - awake < 3000, late = Date.now() - hangs > 3 * 3600e3, tellIt = () => record({ debrief: true }); hangs = 0;
  if (!late && !now) here ? tellIt() : offer("The call wasn't recorded. Say what came of it", "Debrief", tellIt);
});
/** Record is pressed. `pick`: on that meeting of his calendar. */
function press({ pick } = {}) {
  if (now) return go(`#rec/${now.meet}`); if (host || !hears) return record({ pick });
  sheet(h("h2", {}, "What are you recording?"), h("div", { className: "stack" }, button("A call on this computer", () => { close(); record({ call: true, pick }); }, { className: "main" }), button("People in the room", () => { close(); record({ pick }); })), h("p", {}, "For a call, pick its tab and turn on its sound"));
}
$("#rec").onclick = () => press(); hear("press", press);
// ---- calling somebody from here, the way to have both sides of a phone call on a device whose microphone goes to the call
/** Calls that number from here and records both sides. `e`: a meeting of his calendar, joined by its own number. */
async function place(n, name, e) {
  let quit; const test = n === "test", how = h("p", { role: "status" }, "Connecting. Allow the microphone if you're asked"), left = new Promise((_, no) => { quit = () => { close(); no(new Error("")); }; }); left.catch(() => {});
  const ask = sheet(h("h2", {}, e ? `Joining ${e.title}` : test ? "Test call" : `Calling ${name || n}`), how, h("div", { className: "row end" }, button("Cancel", quit))); ask.oncancel = quit;
  try {
    busy++; const t = await dial(n, e ? "" : test ? "Test call" : name ? `Call with ${name}` : "Phone call", left, () => finish("call", "Stopped when the call ended"), e?.id); t.sure = true; hush(); watch(t); go(`#rec/${t.meet}`); close();
    if (!test && !e) { const last = await db.get("kv", "dialled").catch(() => null) || []; db.put("kv", [{ to: n, name }, ...last.filter(x => x.to !== n)].slice(0, 5), "dialled").catch(() => {}); }
  } catch (x) { close(); if (x.message) aloud(x instanceof Offline ? AWAY : x.message); } finally { busy--; ask.oncancel = null; }
}
hear("join", e => { if (!now) place(e.dial, "", e); });
$("#dial").onclick = $("#call").onclick = async () => {
  if (now) return go(`#rec/${now.meet}`); if (!book.phone) return byLink(); const last = await db.get("kv", "dialled").catch(() => null) || [];
  const to = h("input", { type: "tel", placeholder: "Phone number", "aria-label": "Phone number", autocomplete: "off" }), who = h("input", { placeholder: "Who is it? You can leave this out", "aria-label": "Who is it?", autocomplete: "off" });
  sheet(h("h2", {}, "Call someone"), book.links && h("div", { className: "stack" }, button("Call by link, free", byLink)), h("form", { className: "stack", onsubmit: e => { e.preventDefault(); if (to.value.trim()) place(to.value.trim(), who.value.trim()); } }, to, who, h("button", { className: "main" }, "Call")),
    last.length > 0 && h("div", { className: "stack" }, last.map(x => button(x.name ? `${x.name}, ${x.to}` : x.to, () => place(x.to, x.name)))),
    h("p", {}, "Both sides are recorded. They see your own number. Keep Vanilla open until you hang up. To join a meeting by phone, put its code after the number, with a comma between them"), h("div", { className: "row end" }, button("Cancel", close), button("Test call", () => place("test"))));
};
/** Free, anywhere: the other one taps a link and talks in their browser. */
/** The call link that is out. It stays open, whatever he does meanwhile, until they use it, he ends it, or its hour is over. */
let out = null;
async function byLink() {
  if (out) return out.show(); sheet(h("h2", {}, "Call by link"), h("p", { role: "status" }, "Making a link"), h("div", { className: "row end" }, button("Close", close)));
  try { const r = { ...await call("ring", { new: true }), at: Date.now() }; await db.put("kv", r, "link").catch(() => {}); attend(r).show(); } catch (e) { close(); aloud(e instanceof Offline ? AWAY : e.message); }
}
function attend(r) {
  let end, name = "", seen = false, offer = null, taken = false, how; const left = new Promise((_, no) => { end = no; }); left.catch(() => {});
  const mine = () => how?.isConnected && $("#ask").open, stop = () => { over(); call("ring", { id: r.id, end: true }).catch(() => {}); end(new Error("")); }, ask = have => Promise.race([back(), call("ring", { id: r.id, have, wait: 25, seen }), left]).catch(async e => { if (!(e instanceof Offline)) throw e; await new Promise(r => setTimeout(r, 3000)); return {}; });
  const over = () => { if (out === w) out = null; if (mine()) close(); db.get("kv", "link").then(k => k?.id === r.id && db.del("kv", "link")).catch(() => {}); waits(); };
  const w = { show() {
    how = h("p", { role: "status" });
    if (offer) { how.textContent = `${name.trim() || offer.name || "Somebody"} is waiting for you`; return sheet(h("h2", {}, "Call by link"), how, h("div", { className: "row end" }, button("Not now", stop), button("Answer", answer, { className: "main" }))); }
    how.textContent = seen ? "They opened the link. Wait until they press Join" : "Send this link. They tap it and talk, with nothing to install";
    const copy = button("Copy", async () => { try { await navigator.clipboard.writeText(r.link); copy.textContent = "Copied"; } catch { say("Press the link and hold to copy it"); } });
    sheet(h("h2", {}, "Call by link"), how, h("input", { value: name, oninput: e => { name = e.target.value; }, placeholder: "Who is it? You can leave this out", "aria-label": "Who is it?", autocomplete: "off" }), h("p", { className: "link" }, r.link),
      h("p", {}, "The link stays open for an hour, also when you close this. Be in Vanilla when they join. To try it by yourself, open it on another phone or computer"),
      h("div", { className: "row end" }, button("End this link", stop), button("Close", close), copy, canSend && button("Send", () => send({ url: r.link })?.catch(() => {}), { className: "main" })));
  } };
  async function answer() {
    if (taken) return; taken = true; busy++; how.textContent = "Connecting. Allow the microphone if you're asked"; how.parentNode.querySelector(".row").replaceChildren(button("Cancel", stop));
    try { const n = name.trim() || offer.name, t = await pickUp(r.id, offer, Uint8Array.from(atob(r.link.split(/[#.]/).find(x => /^[\w-]{54}$/.test(x)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)).slice(8), n ? `Call with ${n}` : "Call by link", left, () => finish("call", "Stopped when the call ended")); t.sure = true; over(); hush(); watch(t); go(`#rec/${t.meet}`); close(); }
    catch (e) { over(); call("ring", { id: r.id, end: true }).catch(() => {}); if (e.message) aloud(e instanceof Offline ? AWAY : e.message); } finally { busy--; }
  }
  out = w; waits();
  (async () => {
    try {
      while (out === w && !taken) {
        const x = await ask(offer?.try || ""); if (taken || out !== w) return; const was = seen; seen ||= !!x.seen;
        if (x.offer && x.offer.try !== offer?.try) { const first = !offer; if (first) offer = x.offer; else Object.assign(offer, x.offer); while (now || busy) await new Promise(r => setTimeout(r, 500)); if (out === w && (first || mine())) { w.show(); navigator.vibrate?.([300, 200, 300]); } }  // they may have closed the page and opened it again before he answered
        else if (seen && !was && mine() && !offer) how.textContent = "They opened the link. Wait until they press Join";
      }
    } catch { if (!taken) over(); }  // it was ended, answered on another screen, or its hour is over
  })();
  return w;
}
const waits = () => { const text = out ? "Your call link is open" : "Call someone"; for (const b of [$("#dial"), $("#more")]) b.classList.toggle("on", !!out); $("#dial").ariaLabel = $("#call span").textContent = text; };
const canCall = () => { $("#dial").hidden = $("#call").hidden = !(book.phone || book.links) || !!host && !(window.vanilla >= 4); }; hear("synced", canCall); hear("phone", canCall);

hear("state", () => { if (!now) stopped = Date.now(); report(); }); hear("waiting changed meet", calm(() => report()));
hear("trouble", text => aloud(text));

// ---- files brought in
const ours = f => /^(audio|video|text)\//.test(f.type) || /\.(m4a|mp3|wav|ogg|opus|aac|flac|amr|mp4|mov|webm|mkv|vtt|srt|txt|md|docx|zip)$/i.test(f.name);
const added = new Set(); db.get("kv", "added").then(ids => ids?.forEach(id => added.add(id)), () => {});  // files whose news he hasn't seen yet
async function bring(fs) {
  const ok = [], no = []; let why = ""; busy++; for (const f of fs) if (ours(f)) try { waitFor = await addFile(f); added.add(waitFor); ok.push(f.name); } catch (e) { why = e.message; } else no.push(f.name); busy--;
  db.put("kv", [...added].slice(-50), "added").catch(() => {}); if (ok.length || no.length || why) say([why, ok.length > 0 && `Added ${ok.length < 3 ? listed(ok) : `${ok.length} files`}`, no.length > 0 && `${no.length < 4 ? listed(no) : `${no.length} others`} ${no.length > 1 ? "aren't recordings or transcripts" : "isn't a recording or a transcript"}`].filter(Boolean).join(". "));
}
hear("synced", ({ told: news }) => { for (const [id, text] of Object.entries(news || {})) if (added.delete(id)) { say(text); db.put("kv", [...added], "added").catch(() => {}); } });
const pickFile = h("input", { type: "file", multiple: true, accept: "audio/*,video/*,text/plain,.m4a,.vtt,.srt,.txt,.md,.docx,.zip", hidden: true, onchange: async () => { await bring([...pickFile.files]); pickFile.value = ""; } });
document.body.append(pickFile); $("#add").onclick = () => !((host || mac) && discreet) ? pickFile.click()
  : sheet(h("h2", {}, "Add a file"), h("p", {}, `${mac ? "The Mac's" : "Windows'"} own file window can be seen in a shared screen. Drop the file on this window instead`), h("div", { className: "row end" }, button("Cancel", close), button("Open it anyway", () => { close(); pickFile.click(); })));
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); bring(e.dataTransfer.files); });
window.launchQueue?.setConsumer(async p => { if (p.files?.length) bring(await Promise.all(p.files.map(f => f.getFile()))); });  // opened with Vanilla from the desktop
async function sharedIn() {  // shared to Vanilla from another app: sw.js has put it by. A web page could send something here as well, so nothing is added until he says so
  const c = await window.caches?.open("vanilla in").catch(() => null), ks = await c?.keys() || []; if (!ks.length) return;
  const fs = await Promise.all(ks.map(async k => { const r = await c.match(k); return new File([await r.blob()], decodeURIComponent(r.headers.get("x-name")), { lastModified: +r.headers.get("x-when") }); })), done = () => { close(); return Promise.all(ks.map(k => c.delete(k))); };
  sheet(h("h2", {}, fs.length > 1 ? `Add these ${fs.length} files?` : "Add this to Vanilla?"), h("p", {}, fs.map(f => f.name).join(", ")), h("div", { className: "row end" }, button("Cancel", done), button("Add", async () => { await bring(fs); done(); }, { className: "main" })));
}
hear("meet", id => { const m = id === waitFor && meets.get(id); if (m && /^(ready|empty|failed|waiting)$/.test(m.status)) { waitFor = null; if (location.hash.length < 2 && !now) go("#m/" + id); } });

// ---- the app around the page: the one on Windows, and on a Mac the same questions
let calling = null, off = null, ended, asked = 0, over = null;  // off: the call app has let go of the microphone, {at, app, open, shut}. over: the recording that ended with its call, for a while
const relink = () => { if (Date.now() - asked > 12000) { asked = Date.now(); host.postMessage({ type: "code?" }); } };
const told = c => c ? `${c.app} is on a call${about({ hint: c.title }) ? `: ${c.title.replace(/ [|–—-] (Microsoft Teams|Zoom|Webex|Google Meet|Slack)\b.*$/i, "")}` : ""}` : "";
host?.addEventListener("message", ({ data }) => { askedOf(data); bidden(data); });
async function bidden(m) {
  if (m.type === "toggle") now?.line ? toApp("front") : now && !now.paused ? finish() : record(); if (m.type === "take") taken() || record();  // the button in its small window
  // Its small window
  if (m.type === "jot" && m.text) jotDown(m.text); if (m.type === "mute" && now) mute(!now.mute); if (m.type === "stop" && now) finish(); if (m.type === "on" && now?.paused) carryOn();
  if (m.type === "again") {  // this page crashed while it was recording, and the app opened it again at once: the microphone goes on where it was
    const cut = await opened; if (cut && !now && Date.now() - cut.last < 600e3) { await record({ meet: cut.meet, hint: cut.hint }); if (now) aloud(`Vanilla had to start again and is recording again. ${now.started * 1000 - cut.last < 1500 ? "A second is" : `About ${Math.round((now.started * 1000 - cut.last) / 1000)} seconds are`} missing`); }
  }
  if (m.type === "code" && m.code && host) try { await link(m.code, m.name || "Windows"); begin(); } catch { asked = 0; }
  if (m.type === "call") {
    const was = calling, t = now, gap = off; clearInterval(ended);
    if (m.on) {
      calling = { ...m, at: Date.now() }; off = null; onCall(told(calling)); const like = t ? same(m.title, t.hint) : null, left = over; over = null;
      // The next call has begun before the last one was given up. By another name it is another meeting. By the same one he was only gone for a moment
      if (t?.call && like === false) await finish("call", "Stopped when the call ended");
      if (now && !now.paused) {
        now.hint ||= m.title || ""; now.call ||= Date.now() - now.started * 1000 < 60000; now.callAt ||= Date.now();
        // Its sound had gone too, so that wasn't just him muting himself, and its name doesn't tell
        if (now === t && t.call && like == null && gap && (gap.open === false || gap.open == null && Date.now() - Math.max(gap.at, t.loud || 0) > 4000)) offer("Still the same call? It goes on in one recording", "It's another call", () => { finish("call"); record({ fresh: true }); });
      } else if (left && Date.now() - left.at < 600e3 && left.app === m.app && (same(m.title, left.hint) ?? !about({ hint: m.title }))) offer(`${m.app} is on a call again. The recording of the last one stopped at ${hm(left.at / 1000)}`, "Carry on with it", () => { change(left.meet, "stop", null); record({ meet: left.meet, hint: left.hint }); });
      else if (!discreet) say(told(calling), button("Record", () => record()));
    } else {
      const at = was ? Date.now() : gap?.at || Date.now(), on = was ? at - was.at : 0; calling = null; onCall(""); off = { at, app: m.app, open: m.open, shut: m.open === false ? Date.now() : 0 };
      if (t) t.callAt = 0; if (t && on > 60000 && on > (at - t.started * 1000) / 2) t.call = true;  // it began before the call did, but it is mostly that call
      // Only a recording of a call ends with one. Some apps let go of the microphone when he mutes himself. `open`: that app still has a sound of its own
      // open, so he is most likely only muted. Without one it is over, whatever else is playing. An app from before doesn't say, and then twenty silent seconds have to do
      const o = off; let asked = false; if (t?.call) ended = setInterval(() => {
        if (now !== t) return clearInterval(ended); const quiet = Date.now() - Math.max(o.at, t.loud || 0);
        if (o.open === false ? Date.now() - o.shut > 8000 : quiet > (o.open ? 90000 : 20000)) { clearInterval(ended); over = { at: Date.now(), app: o.app, hint: t.hint, meet: t.meet }; finish("call", "Stopped when the call ended"); }
        else if (!asked && Date.now() - o.at > 120e3) { asked = true; offer("The call seems to be over, and this is still recording", "Stop", () => finish(), 60000); }
      }, 1000);
    }
  }
}
// ---- the Apple app. What it says while the page is still opening waits until it is there
let newest = false;  // it has fetched a newer version of these pages
if (shell) {
  fromApp(async m => {
    if (/^(tape|phone)$/.test(m.type)) return; await opened;
    if (m.type === "record") { const pick = m.at && rang(m); now && !now.paused ? pick && following()?.id === pick ? tell("another", { pick }) : go(`#rec/${now.meet}`) : record({ pick, debrief: !!m.debrief }); } else if (m.type === "files") fetchIn(await toApp("files"));
    else if (m.type === "code") { if (await linked() && !refused) say("This device is linked already"); else { code = m.code; show(); } }
    else if (m.type === "newer") { newest = true; renew(); } else if (m.type === "diary") tell("diary"); else if (m.type === "settings") go("#settings"); else { askedOf(m); bidden(m); }
  });
  document.addEventListener("visibilitychange", () => renew());
}
const renew = () => { if (newest && document.hidden && still()) toApp("renew"); };
/** What lies with the app for this page: his side of a phone call, which the iPhone records itself, or a file he opened with Vanilla. The app lets go of it once the laptop has all of it. */
const coming = new Set(), spot = a => `${a.from}/${a.name}`;
async function fetchIn(list) {
  if (!list?.length || refused || !await linked()) return; for (const t of await db.all("takes").catch(() => [])) if (t.app) coming.add(spot(t.app));
  for (const f of list) if (!coming.has(spot(f))) try { coming.add(spot(f)); const id = await addFile(appFile(f), { app: { from: f.from, name: f.name } }); added.add(id); waitFor = id; say(f.from === "call" ? "Your side of the phone call is on its way to your home computer" : `Added ${f.name}`); } catch (e) { coming.delete(spot(f)); say(e.message); }
  db.put("kv", [...added].slice(-50), "added").catch(() => {});
}
hear("across", t => { if (t.app) { toApp("took", t.app); coming.delete(spot(t.app)); } });

// With the window closed nothing else sends what he changed while there was no connection
if (host) setInterval(() => { if (document.hidden && unsent()) flush(); }, 30000);

// ---- a newer version of the app. It comes whole (sw.js), and is put in place as the app is opened or left, never while anything is going on
let busy = 0;  // a recording is being started, or files are being added
const still = () => !loose() && !now && !busy && !calling && !$("dialog[open], :popover-open, #play:not([hidden], .idle), #page[data-at=rec], .said:not(:empty)") && ![...document.querySelectorAll("textarea, input:not([type=file], [type=checkbox], [type=range])")].some(e => e.value !== e.defaultValue && e.getClientRects().length);
async function newer() {
  const sw = navigator.serviceWorker; let has = !!sw.controller, old = false, asked = Date.now(); const r = await sw.register("sw.js").catch(() => sw.getRegistration()); if (!r) return;
  let mine = false; const use = () => { if (!still()) return; if (!old) { if (has && r.waiting) { mine = true; r.waiting.postMessage("go"); } return; } try { sessionStorage.setItem("place", JSON.stringify([location.hash, $("#page").scrollTop, $("#list").scrollTop])); } catch {} location.reload(); };
  sw.addEventListener("controllerchange", () => { old = has; has = true; if (mine || document.hidden) use(); });  // another window of his may have asked for it, and then this one waits until he leaves it
  document.addEventListener("visibilitychange", () => { if (document.hidden) use(); else if (Date.now() - asked > 3600e3) { asked = Date.now(); r.update().catch(() => {}); } }); use();
}

// ---- the start
let ready; const opened = new Promise(r => { ready = r; });  // gives the recording that was cut short, if there was one
addEventListener("hashchange", () => { if ($("#ask").open && !$("#ask input")) close(); code = codeHere() || code; show(); });  // a list or a question belongs to the page it came from. What he is typing in stays
wide.addEventListener("change", () => { covered(); if ($("#page").dataset.at !== "rec") tone(); if (["", "todo"].includes($("#page").dataset.at)) show(); });  // turned, or made wider
$("#set").onclick = () => go("#settings"); $("#eye").onclick = () => tell("dim"); $("#more").onclick = () => popup($("#menu"), $("#more")); $("#menu").addEventListener("click", () => $("#menu").hidePopover(), true);
const outside = e => { const r = $("#ask").getBoundingClientRect(); return e.target === $("#ask") && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }; let from = false;
$("#ask").addEventListener("pointerdown", e => { from = outside(e); }); $("#ask").addEventListener("click", e => { if (from && outside(e)) close(); });  // selecting text and letting go outside isn't a press outside
addEventListener("contextmenu", e => { if (discreet) e.preventDefault(); });  // the browser draws that menu in a window of its own
hear("unlinked", async () => { if (home) relink(); else if (await linked() && !refused) { refused = true; say("This device isn't linked any more"); if (!now) show(); } });
hear("synced", () => { if (refused || !book.owner && (home || shell?.home) && $("#page").dataset.at !== "hello") { refused = false; show(); } });
hear("list", () => { const [at, id] = location.hash.slice(1).split("/"); if (at === "m" && !meets.has(id)) show(); });  // deleted on another device
function begin() { refused = false; const there = show(); pump(); sync(); nudge(); sharedIn(); if (shell) { if (keychain) chained().catch(() => {}); toApp("files").then(fetchIn).catch(() => {}); bringDiary().catch(() => {}); if (mac) toApp("linked"); } return there; }
(async () => {
  code = codeHere(); if (/^#rec/.test(location.hash)) history.replaceState(null, "", "#"); let known;
  try { await load(); await loadDiscreet(); known = await linked(); }
  catch { document.body.dataset.at = "page"; return $("#page").replaceChildren(h("div", { className: "mid" }, h("p", {}, "This device's storage isn't answering, so Vanilla can't open yet. Nothing is lost. If this stays, restart the device"), button("Try again", () => location.reload(), { className: "main" }))); }
  const app = shell && await toApp("hello").catch(() => null); if (app?.phone) shell.hear({ type: "phone", on: true });
  const cut = await tidy(app || {}); tell("sent"); ready(cut); if (now) { watch(now); history.replaceState(null, "", "#rec/" + now.meet); } await (home || known ? begin() : show());  // the Apple app's recorder went on while the page was away
  if (app?.cut && cut && !now) { if (document.hidden) await new Promise(r => document.addEventListener("visibilitychange", r, { once: true })); return bidden({ type: "again" }); }  // iOS closed the page while it was recording
  try { const [at, page, list] = JSON.parse(sessionStorage.getItem("place")) || []; sessionStorage.removeItem("place"); if (at === location.hash) { $("#page").scrollTop = page; $("#list").scrollTop = list; } } catch {}  // where he was reading when a new version was put in place
  if (cut && Date.now() - cut.last < 3600e3) say(`Your ${hm(cut.started)} recording was cut short when Vanilla closed`, button("Carry on", () => { change(cut.meet, "stop", null); record({ meet: cut.meet, hint: cut.hint, call: hears && "sys" in cut.counts }); }), 30000);
  const kept = await db.get("kv", "link").catch(() => null); if (kept && known) { if (Date.now() - kept.at < 3500e3) attend(kept); else db.del("kv", "link").catch(() => {}); }  // the phone closed Vanilla after the link was sent
  if ("serviceWorker" in navigator && !home && !shell) newer().catch(() => {});
})();

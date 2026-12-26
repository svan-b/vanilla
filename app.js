// Puts the pieces together: which page is open, starting a recording, files brought in, and the Windows app.
import { h } from "./page.js";
import { $, AWAY, hm, say, button, sheet, close, go, about, same, listed, calm } from "./ui.js";
import { db, linked, link, call, back, Offline } from "./link.js";
import { book, meets, load, sync, nudge, gone, hear, tell, change, unsent, flush } from "./book.js";
import { now, start, stop, carryOn, mute, addFile, pump, tidy, loose, host, hears } from "./record.js";
import { meetPage, leaveMeet } from "./meet.js";
import { recPage, leaveRec, setup, watch, finish, heardNow, look, jotDown, sending } from "./rec.js";
import { draw, onCall, todoPage, leaveTodo } from "./home.js";
import { setPage, helpPage, linkPage, hearPage, codeHere } from "./set.js";
import { loadDiscreet, discreet, report, aloud, offer, taken } from "./discreet.js";
import { hush } from "./play.js"; import { dial, pickUp } from "./call.js";

const home = host && location.hostname === "localhost";  // the engine is next door, so this one links itself, and again if it ever has to
const wide = matchMedia("(min-width: 900px)");
let refused = false, leave = null, code = "", waitFor;  // refused: the laptop doesn't know this device. The key is kept and tried again, since a stranger could say so too. waitFor: a file he added, opened when its notes are there

// ---- pages
async function show() {
  leaveRec(); leaveMeet(); leaveTodo(); leave?.(); leave = null;
  const [at, id, tab] = location.hash.slice(1).split("/"), page = $("#page"), was = page.dataset.at, on = to => { document.body.dataset.at = to ? "page" : "list"; page.dataset.at = to; };
  if ((refused || !await linked()) && !(at === "rec" && now)) { on("link"); page.replaceChildren(...home ? [h("p", { className: "none" }, "Starting")] : linkPage(begin, code)); code = ""; return; }
  const known = at === "rec" ? id && (now?.meet === id || look(id).s || look(id).m || sending().some(w => w.t.meet === id) || Date.now() - stopped < 10000) : at === "m" ? meets.has(id) && !gone(id) : ["settings", "help", "todo", "hear"].includes(at);
  if (!known) {  // the first screen. Where there is room beside the list, the newest meeting is open next to it
    if (at) history.replaceState(null, "", "#"); on(""); const m = wide.matches && [...meets.values()].filter(m => m.notes && !gone(m.id)).sort((a, b) => b.started - a.started)[0];
    if (m) meetPage(page, m.id); else page.replaceChildren(); return draw();
  }
  const to = at === "m" ? `m/${id}` : at; if (was !== to) page.scrollTop = 0; on(to);
  if (at === "rec") recPage(page, id); else if (at === "m") { meetPage(page, id, tab); if (!tab) page.scrollTop = was === to ? page.scrollTop : 0; }
  else if (at === "settings") setPage(page); else if (at === "help") helpPage(page); else if (at === "todo") todoPage(page); else leave = hearPage(page);
  draw();
}
let stopped = 0;

// ---- recording
/** Starts this device's microphone at once. `meet`: as part of that meeting. `fresh`: as a meeting of its own, whatever else is being heard. */
async function record({ call = false, hint = calling?.title || "", meet, fresh } = {}) {
  if (now && !now.paused) return go(`#rec/${now.meet}`);
  if (now) await stop(false);  // it paused itself a while ago, so this is another meeting. What it heard before that is sent on
  $("#toast")?.remove(); const near = !meet && !fresh && heardNow(), sure = !!(meet || fresh);
  if (near && !(hint && near.hint && about({ hint }) !== about(near))) meet = near.id;  // another device hears a meeting at this very moment: this is most likely the same one
  const wait = () => say("Waiting for the microphone. Allow it if the browser asks"), slow = call ? [] : [setTimeout(wait, 1500), setInterval(wait, 7500)];
  try { busy++; const t = await start({ call, hint, meet }); t.sure = sure; if (calling) { t.call = true; t.callAt ||= Date.now(); } hush(); watch(t); go(`#rec/${t.meet}`); }
  catch (e) { aloud(e.name === "NotAllowedError" ? "Nothing was shared, so nothing is recording" : e.message); }
  finally { busy--; slow.forEach(clearInterval); if (now && /^Waiting/.test($("#toast")?.textContent)) $("#toast").remove(); }
}
setup(record); hear("record", record);
$("#rec").onclick = () => {
  if (now) return go(`#rec/${now.meet}`); if (host || !hears) return record();
  sheet(h("h2", {}, "What are you recording?"), h("div", { className: "stack" }, button("A call on this computer", () => { close(); record({ call: true }); }, { className: "main" }), button("People in the room", () => { close(); record(); })), h("p", {}, "For a call, pick its tab and turn on its sound"));
};
// ---- calling somebody from here, the way to have both sides of a phone call on a device whose microphone goes to the call
$("#dial").onclick = async () => {
  if (now) return go(`#rec/${now.meet}`); if (!book.phone) return byLink(); const last = await db.get("kv", "dialled").catch(() => null) || [];
  const to = h("input", { type: "tel", placeholder: "Phone number", "aria-label": "Phone number", autocomplete: "off" }), who = h("input", { placeholder: "Who is it? You can leave this out", "aria-label": "Who is it?", autocomplete: "off" });
  const place = async (n, name) => {
    let quit; const how = h("p", { role: "status" }, "Connecting. Allow the microphone if you're asked"), left = new Promise((_, no) => { quit = () => { close(); no(new Error("")); }; }); left.catch(() => {});
    const ask = sheet(h("h2", {}, n === "test" ? "Test call" : `Calling ${name || n}`), how, h("div", { className: "row end" }, button("Cancel", quit))); ask.oncancel = quit;
    try {
      busy++; const t = await dial(n, n === "test" ? "Test call" : name ? `Call with ${name}` : "Phone call", left, () => finish("call", "Stopped when the call ended")); t.sure = true; hush(); watch(t); go(`#rec/${t.meet}`); close();
      if (n !== "test") db.put("kv", [{ to: n, name }, ...last.filter(x => x.to !== n)].slice(0, 5), "dialled").catch(() => {});
    } catch (e) { close(); if (e.message) aloud(e instanceof Offline ? AWAY : e.message); } finally { busy--; ask.oncancel = null; }
  };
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
      h("div", { className: "row end" }, button("End this link", stop), button("Close", close), copy, navigator.share && button("Send", () => navigator.share({ url: r.link }).catch(() => {}), { className: "main" })));
  } };
  async function answer() {
    if (taken) return; taken = true; busy++; how.textContent = "Connecting. Allow the microphone if you're asked"; how.parentNode.querySelector(".row").replaceChildren(button("Cancel", stop));
    try { const n = name.trim() || offer.name, t = await pickUp(r.id, offer, n ? `Call with ${n}` : "Call by link", left, () => finish("call", "Stopped when the call ended")); t.sure = true; over(); hush(); watch(t); go(`#rec/${t.meet}`); close(); }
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
const waits = () => { $("#dial").classList.toggle("on", !!out); $("#dial").setAttribute("aria-label", out ? "Your call link is open" : "Call someone"); };
const canCall = () => { $("#dial").hidden = !(book.phone || book.links) || !!host && !(window.vanilla >= 4); }; hear("synced", canCall); hear("phone", canCall);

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
document.body.append(pickFile); $("#add").onclick = () => !(host && discreet) ? pickFile.click()
  : sheet(h("h2", {}, "Add a file"), h("p", {}, "Windows' own file window can be seen in a shared screen. Drop the file on this window instead"), h("div", { className: "row end" }, button("Cancel", close), button("Open it anyway", () => { close(); pickFile.click(); })));
addEventListener("dragover", e => e.preventDefault());
addEventListener("drop", e => { e.preventDefault(); bring(e.dataTransfer.files); });
window.launchQueue?.setConsumer(async p => { if (p.files?.length) bring(await Promise.all(p.files.map(f => f.getFile()))); });  // opened with Vanilla from the desktop
async function sharedIn() {  // shared to Vanilla from another app: sw.js has put it by. A web page could send something here as well, so nothing is added until he says so
  const c = await window.caches?.open("vanilla in").catch(() => null), ks = await c?.keys() || []; if (!ks.length) return;
  const fs = await Promise.all(ks.map(async k => { const r = await c.match(k); return new File([await r.blob()], decodeURIComponent(r.headers.get("x-name")), { lastModified: +r.headers.get("x-when") }); })), done = () => { close(); return Promise.all(ks.map(k => c.delete(k))); };
  sheet(h("h2", {}, fs.length > 1 ? `Add these ${fs.length} files?` : "Add this to Vanilla?"), h("p", {}, fs.map(f => f.name).join(", ")), h("div", { className: "row end" }, button("Cancel", done), button("Add", async () => { await bring(fs); done(); }, { className: "main" })));
}
hear("meet", id => { const m = id === waitFor && meets.get(id); if (m && /^(ready|empty|failed|waiting)$/.test(m.status)) { waitFor = null; if (location.hash.length < 2 && !now) go("#m/" + id); } });

// ---- the Windows app
let calling = null, off = null, ended, asked = 0, over = null;  // off: the call app has let go of the microphone, {at, app, open, shut}. over: the recording that ended with its call, for a while
const relink = () => { if (Date.now() - asked > 12000) { asked = Date.now(); host.postMessage({ type: "code?" }); } };
const told = c => c ? `${c.app} is on a call${about({ hint: c.title }) ? `: ${c.title.replace(/ [|–—-] (Microsoft Teams|Zoom|Webex|Google Meet|Slack)\b.*$/i, "")}` : ""}` : "";
host?.addEventListener("message", async ({ data: m }) => {
  if (m.type === "toggle") now?.line ? host.postMessage({ type: "front" }) : now && !now.paused ? finish() : record(); if (m.type === "take") taken() || record();  // the button in its small window
  // Its small window
  if (m.type === "jot" && m.text) jotDown(m.text); if (m.type === "mute" && now) mute(!now.mute); if (m.type === "stop" && now) finish(); if (m.type === "on" && now?.paused) carryOn();
  if (m.type === "again") {  // this page crashed while it was recording, and the app opened it again at once: the microphone goes on where it was
    const cut = await opened; if (cut && !now && Date.now() - cut.last < 600e3) { await record({ meet: cut.meet, hint: cut.hint }); if (now) aloud(`Vanilla had to start again and is recording again. ${now.started * 1000 - cut.last < 1500 ? "A second is" : `About ${Math.round((now.started * 1000 - cut.last) / 1000)} seconds are`} missing`); }
  }
  if (m.type === "code" && m.code) try { await link(m.code, m.name || "Windows"); begin(); } catch { asked = 0; }
  if (m.type === "call") {
    const was = calling, t = now, gap = off; clearInterval(ended);
    if (m.on) {
      calling = { ...m, at: Date.now() }; off = null; onCall(told(calling)); const like = t ? same(m.title, t.hint) : null, left = over; over = null;
      // The next call has begun before the last one was given up. By another name it is another meeting. By the same one he was only gone for a moment
      if (t?.call && like === false) await finish("call", "Stopped when the call ended");
      if (now && !now.paused) {
        now.hint ||= m.title || ""; now.call ||= Date.now() - now.started * 1000 < 60000; now.callAt ||= Date.now();
        // Its sound had gone too, so that wasn't just him muting himself, and its name doesn't tell
        if (now === t && t.call && like == null && gap && (gap.open === false || gap.open == null && Date.now() - Math.max(gap.at, t.loud || 0) > 4000)) offer("Still the same call? It goes on in one recording", "It's another call", async () => { await finish("call"); record({ fresh: true }); });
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
});

// With the window closed nothing else sends what he changed while there was no connection
if (host) setInterval(() => { if (document.hidden && unsent()) flush(); }, 30000);

// ---- a newer version of the app. It comes whole (sw.js), and is put in place as the app is opened or left, never while anything is going on
let busy = 0;  // a recording is being started, or files are being added
const still = () => !loose() && !now && !busy && !calling && !$("dialog[open], :popover-open, #play:not([hidden]), #page[data-at=rec], .said:not(:empty)") && ![...document.querySelectorAll("textarea, input:not([type=file], [type=checkbox])")].some(e => e.value !== e.defaultValue && e.getClientRects().length);
async function newer() {
  const sw = navigator.serviceWorker; let has = !!sw.controller, old = false, asked = Date.now(); const r = await sw.register("sw.js").catch(() => sw.getRegistration()); if (!r) return;
  let mine = false; const use = () => { if (!still()) return; if (!old) { if (has && r.waiting) { mine = true; r.waiting.postMessage("go"); } return; } try { sessionStorage.setItem("place", JSON.stringify([location.hash, $("#page").scrollTop, $("#list").scrollTop])); } catch {} location.reload(); };
  sw.addEventListener("controllerchange", () => { old = has; has = true; if (mine || document.hidden) use(); });  // another window of his may have asked for it, and then this one waits until he leaves it
  document.addEventListener("visibilitychange", () => { if (document.hidden) use(); else if (Date.now() - asked > 3600e3) { asked = Date.now(); r.update().catch(() => {}); } }); use();
}

// ---- the start
let ready; const opened = new Promise(r => { ready = r; });  // gives the recording that was cut short, if there was one
addEventListener("hashchange", () => { if ($("#ask").open && !$("#ask input")) close(); code = codeHere() || code; show(); });  // a list or a question belongs to the page it came from. What he is typing in stays
wide.addEventListener("change", () => { if (document.body.dataset.at !== "page") show(); });
$("#set").onclick = () => go("#settings");
const outside = e => { const r = $("#ask").getBoundingClientRect(); return e.target === $("#ask") && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }; let from = false;
$("#ask").addEventListener("pointerdown", e => { from = outside(e); }); $("#ask").addEventListener("click", e => { if (from && outside(e)) close(); });  // selecting text and letting go outside isn't a press outside
addEventListener("contextmenu", e => { if (discreet) e.preventDefault(); });  // the browser draws that menu in a window of its own
hear("unlinked", async () => { if (home) relink(); else if (await linked() && !refused) { refused = true; say("This device isn't linked any more"); if (!now) show(); } });
hear("synced", () => { if (refused) { refused = false; show(); } });
hear("list", () => { const [at, id] = location.hash.slice(1).split("/"); if (at === "m" ? !meets.has(id) : !at && wide.matches && !refused && !$("#page").firstChild && [...meets.values()].some(m => m.notes)) show(); });  // deleted on another device, or the first meetings to arrive here
function begin() { refused = false; const there = show(); pump(); sync(); nudge(); sharedIn(); return there; }
(async () => {
  code = codeHere(); if (/^#rec/.test(location.hash)) history.replaceState(null, "", "#"); let known;
  try { await load(); await loadDiscreet(); known = await linked(); }
  catch { document.body.dataset.at = "page"; return $("#page").replaceChildren(h("div", { className: "mid" }, h("p", {}, "This device's storage isn't answering, so Vanilla can't open yet. Nothing is lost. If this stays, restart the device"), button("Try again", () => location.reload(), { className: "main" }))); }
  const cut = await tidy(); tell("sent"); ready(cut); await (home || known ? begin() : show());
  try { const [at, page, list] = JSON.parse(sessionStorage.getItem("place")) || []; sessionStorage.removeItem("place"); if (at === location.hash) { $("#page").scrollTop = page; $("#list").scrollTop = list; } } catch {}  // where he was reading when a new version was put in place
  if (cut && Date.now() - cut.last < 3600e3) say(`Your ${hm(cut.started)} recording was cut short when Vanilla closed`, button("Carry on", () => { change(cut.meet, "stop", null); record({ meet: cut.meet, hint: cut.hint, call: hears && "sys" in cut.counts }); }), 30000);
  const kept = await db.get("kv", "link").catch(() => null); if (kept && known) { if (Date.now() - kept.at < 3500e3) attend(kept); else db.del("kv", "link").catch(() => {}); }  // the phone closed Vanilla after the link was sent
  if ("serviceWorker" in navigator && !home) newer().catch(() => {});
})();

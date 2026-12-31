// Settings, the manual, and linking a device for the first time.
import { h } from "./page.js";
import { everything, zip } from "./share.js";
import { $, say, button, sheet, close, ask, choice, head, go, day, date, hm, here, AWAY } from "./ui.js";
import { book, meets, change, hear, tell } from "./book.js";
import { db, call, link, Offline, Unlinked } from "./link.js";
import { host, phone, trial } from "./record.js";
import { shell, mac, handheld, toApp, LEAVE } from "./shell.js";
import { give } from "./give.js";
import { discreet, askDiscreet, leaking, keeps } from "./discreet.js";
import { able, save, signIn, stopped, chain, keychain } from "./pass.js"; import { field, askCard } from "./who.js"; import { bringDiary, reads, tells } from "./next.js";

const UA = navigator.userAgent, has = (...ps) => ps.find(([k]) => UA.includes(k))?.[1], ios = phone && !/Android/.test(UA);
const device = () => shell?.kind === "mac" ? "Mac" : /iPad/.test(UA) || (navigator.platform === "MacIntel" && phone) ? "iPad" : has(["iPhone", "iPhone"], ["Android", "Android"]) || `${has(["Edg/", "Edge"], ["Firefox/", "Firefox"], ["Chrome/", "Chrome"], ["Safari/", "Safari"]) || "Browser"} on ${has(["Windows", "Windows"], ["Macintosh", "Mac"], ["CrOS", "Chromebook"], ["Linux", "Linux"]) || "a computer"}`;
const app = () => !!(host || shell || navigator.standalone || matchMedia("(display-mode: standalone)").matches);
let install; addEventListener("beforeinstallprompt", e => { e.preventDefault(); install = e; });
const putHere = async () => { const i = install; install = null; await i?.prompt(); };
const inDock = !phone && /Macintosh.*Version\/.*Safari/.test(UA);  // Safari on a Mac has no button for it, only its menu
const wrong = e => say(e instanceof Offline ? `${AWAY}, so that wasn't saved` : e.message);

// ---- a new device
// The square on the laptop's screen opens the app with the code after the #. On an iPhone it opens in Safari, where he can use it as it is. An icon on the
// home screen is a separate place that gets nothing but the cookies there were when it was added. So the code travels in one of those too, for ten minutes.
const jar = v => { document.cookie = `code=${v}; Secure; SameSite=Strict; Max-Age=${v ? 600 : 0}; Path=${location.pathname}`; };
export function codeHere() {
  const c = location.hash.match(/^#c=([0-9A-Z-]{16,19})$/i)?.[1]; if (c) history.replaceState(null, "", "#");
  if (c && ios && !app()) jar(c);
  return c || document.cookie.match(/(?:^|; )code=([0-9A-Z-]+)/i)?.[1] || "";
}
/** `again`: the laptop has taken this device off its list, so it doesn't come back by itself. */
export function linkPage(done, code = "", again = false) {
  const safari = ios && !app();
  const box = h("input", { id: "code", value: code, placeholder: "XXXX-XXXX-XXXX-XXXX", autocapitalize: "characters", autocomplete: "off", spellcheck: false, "aria-label": "Code" }), msg = h("p", { role: "alert" });
  const send = async () => {
    msg.textContent = "Linking";
    try { await link(box.value, device()); jar(""); done(); if (phone || mac) go("#hear"); else if (install && !app()) say("Vanilla can open like any other app", button("Install", putHere)); }
    catch (x) { msg.textContent = x instanceof Unlinked ? "That code didn't work. Check every letter, or make a new one on your home computer under Settings, Add a device. A code works once, for ten minutes" : x instanceof Offline ? AWAY : x.message; if (x instanceof Unlinked) jar(""); }
  };
  const pass = able && button("Sign in with a passkey", async () => { msg.textContent = ""; try { await signIn(device()); done(); if (phone || mac) go("#hear"); } catch (x) { msg.textContent = stopped(x) ? "" : x instanceof Unlinked ? "That passkey isn't Vanilla's any more. Use a code instead" : x instanceof Offline ? AWAY : x.message; } });
  if (code && !safari) setTimeout(send);
  // In the Apple app his iCloud Keychain signs him in. On a new device it can take a minute to bring what it holds
  const hello = async s => { msg.textContent = "Signing in with your iCloud Keychain"; await chain(s, device()); done(); if (phone || mac) go("#hear"); };
  if (shell && !again) setTimeout(async () => { for (let bad; box.isConnected; await new Promise(r => setTimeout(r, 4000))) { const s = await toApp("secret").catch(() => null); if (s && s !== bad && !box.value) try { return await hello(s); } catch (x) { if (x instanceof Unlinked) bad = s; msg.textContent = x instanceof Unlinked ? "" : AWAY; } } });
  const back = keychain && again && button("Sign in with iCloud Keychain", async () => { const s = await toApp("secret").catch(() => null); try { if (!s) throw new Unlinked(); await hello(s); } catch (x) { msg.textContent = x instanceof Unlinked ? "That doesn't sign you in any more. Use a code instead" : AWAY; } });
  return [h("form", { className: "mid", onsubmit: e => { e.preventDefault(); send(); } }, h("h1", {}, "Link this device"), h("p", {}, "Enter the code from Vanilla on your home computer"), box, h("button", { className: "main" }, "Link"), pass, back, msg, safari && h("p", {}, "To have it among your apps, tap Share, then Add to Home Screen", code ? ". It links itself there" : "", code && [". ", h("a", { href: `vanillanotes://link/${code}` }, "Or open it in the Vanilla app")]), /Windows/.test(UA) && !host && !here && h("p", {}, h("a", { href: "Vanilla.exe", download: "Vanilla.exe" }, "Or get the Windows app"), ", which also hears calls"))];
}
/** Asks for the microphone at a calm moment, and shows that it works. Nothing is kept, and it listens no longer than it takes to hear him: never behind a locked screen. */
export function hearPage(page) {
  const bar = h("i"), word = h("p", { role: "status" }), box = h("div", { className: "row" }), later = () => button("Later", () => go("#")); let quit, turn = 0, on = false;
  const hush = () => { turn++; on = false; quit?.(); quit = null; bar.style.transform = ""; }, ready = text => { word.textContent = text; box.replaceChildren(button("Try the microphone", listen, { className: "main" }), later()); };
  const away = () => { if (document.hidden && on) { hush(); ready("Nothing is listening now. Try the microphone when you're back"); } };
  async function listen() {
    hush(); const mine = turn; let loud = 0; on = true; word.textContent = "Say something"; box.replaceChildren();
    try {
      const q = await trial(v => { if (mine !== turn) return; bar.style.transform = `scaleX(${Math.min(1, Math.sqrt(v) * 2.2)})`; if (v > .01 && ++loud === 5) { hush(); word.textContent = "I can hear you. That's all, you're ready"; box.replaceChildren(button("Done", () => go("#"), { className: "main" })); } }); if (mine === turn) quit = q; else q();
    } catch { if (mine !== turn) return; hush(); word.textContent = `Vanilla can't use the microphone. ${LEAVE}, then try again`; box.replaceChildren(button("Try again", listen, { className: "main" }), shell && button("Settings", () => toApp("settings")) || "", later()); }
  }
  ready(mac ? "This Mac is linked. Try the microphone now. macOS asks twice, for the microphone and for the sound of your calls. Press Allow both times" : "This device is linked. Vanilla needs its microphone, so try it now. Nothing is recorded yet"); document.addEventListener("visibilitychange", away);
  page.replaceChildren(h("div", { className: "mid" }, h("h1", {}, "One more thing"), word, h("div", { className: "bar" }, bar), box)); return () => { document.removeEventListener("visibilitychange", away); hush(); };
}

// ---- settings
const some = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`, says = (box, text) => { if (box.says) box.says.textContent = text; };
/** A row of a card: its name, what it stands at, and what opens under it. `box` is the part that is drawn again, and says what the row stands at. */
const row = (name, box, ...inner) => h("details", {}, h("summary", {}, name, box.says = h("small")), h("div", { className: "inner" }, inner.length ? inner : box));
let quiet; const switched = () => { if (!quiet) return; says(quiet, discreet ? "On" : "Off"); quiet.replaceChildren(...[leaking() && h("p", { className: "warn" }, leaking()), h("div", { className: "row" }, button(discreet ? "Turn Discreet off" : "Turn Discreet on", askDiscreet), button("What it can't hide", () => askDiscreet(true)))].filter(Boolean)); }; hear("state", switched);
export function setPage(page) {
  let had = book.words; const count = () => says(names, had.length || ""), names = h("textarea", { value: had.join("\n"), rows: 6, placeholder: "One name or term a line", "aria-label": "Words to get right", onchange: async () => {  // only what he put in and took out goes over, since another device may have added some meanwhile
    const now = names.value.split("\n").map(x => x.trim()).filter(Boolean), typed = names.value;
    try { had = book.words = (await call("words", { add: now.filter(w => !had.includes(w)), drop: had.filter(w => !now.includes(w)) })).words; if (names.value === typed) names.value = had.join("\n"); count(); say("Saved"); } catch (e) { wrong(e); }
  } });
  const exe = /Windows/.test(UA) && !here && !(host && window.vanilla >= 5), store = h("div"), dev = h("ul", { className: "dev" }), code = h("div", { className: "inner", role: "status" }), sound = h("div"), bin = h("ul", { className: "dev" });
  quiet = h("div"); const mine = h("div"), name = field("name", "Your name", { value: book.owner || "", onchange: async () => { try { says(called, book.owner = (await call("me", { name: name.value })).owner); name.value = book.owner; say("Saved"); } catch (e) { wrong(e); } } }), called = h("div", {}, h("p", {}, "What your notes call you, and what others read when you share them"), name), paid = row("Subscription", mine);
  paid.hidden = true; const drawMe = () => meBox(mine, name, paid);
  const devices = (drop, lost) => call("devices", drop ? { drop, lost } : {}).then(r => {
    if (lost) passBox(keys);
    const off = d => {
      const gone = r.passes > 0 && d.kind !== "claude" && h("input", { type: "checkbox" });
      sheet(h("h2", {}, `Remove ${d.name}?`), h("p", {}, d.kind === "claude" ? "It can't read your meetings any more, until you connect it again" : "It can't record to your home computer or get new meetings until it is linked again. The notes it has stay on it"),
        gone && h("label", { className: "tick" }, gone, "It is lost or stolen. Remove the passkeys too, so nobody signs in with it"), h("div", { className: "row end" }, button("Cancel", close), button("Remove", () => { close(); devices(d.id, !!gone && gone.checked); }, { className: "main" })));
    };
    keep(sound, r.sound); says(dev, r.devices.length); const on = r.devices.some(d => d.kind === "claude"); says(claude, here ? `${on ? "Connected. " : ""}${told}` : on ? "Connected" : ""); dev.replaceChildren(...r.devices.map(d => h("li", {}, h("span", {}, d.name, h("small", {}, d.you ? "This device" : "Last used " + day(d.seen).toLowerCase(), d.added && r.devices.filter(x => x.name === d.name).length > 1 && `. Linked ${date(d.added)}, ${hm(d.added)}`)), !d.you && button("Remove", () => off(d)))));
  }).catch(() => dev.replaceChildren(h("li", {}, AWAY)));
  const calls = h("div"), claude = h("div", { className: "inner", role: "status" }), keys = h("div"), dates = h("div"), card = (...rows) => rows.some(Boolean) && h("div", { className: "card" }, rows), told = "Ask about any meeting, even during it";
  const off = row("Recently deleted", bin); off.hidden = true;
  page.replaceChildren(head(), h("article", { className: "set" }, h("h1", {}, "Settings"),
    card(button("How to use Vanilla", () => go("#help")),
      exe && h("a", { href: "Vanilla.exe", download: "Vanilla.exe" }, h("span", {}, host ? "Get the new Windows app" : "Get the Windows app"), h("small", {}, host ? "This one is from before" : "It hears calls too, and stays out of shared screens")),
      !app() && (install ? button("Install Vanilla as an app", e => { e.target.closest("button").remove(); putHere(); }) : inDock && row("Keep Vanilla in the Dock", {}, h("p", {}, "Choose File, then Add to Dock")))),
    card(row("Discreet", quiet, h("p", {}, keeps ? "Quiet, and out of shared screens. For this computer only" : "Quiet, and the screen goes dark while it records. For this device only"), quiet),
      row("Your name", called), row("Words to get right", names, h("p", {}, "Names and terms, one a line"), names), row("Calendar", dates), sound, row("Phone calls", calls)),
    card(paid, row("Your meetings", store), off, here ? button([h("span", {}, "Connect Claude"), claude.says = h("small", {}, told)], () => connect(claude, devices)) : row("Claude", claude, h("p", {}, `${told}. It is connected from Vanilla on your home computer`)), here && claude),
    card(row("Devices", dev, dev, !here && h("p", {}, "A new device is added from Vanilla on your home computer")), here && button("Add a device", () => invite(code, devices)), here && code, row("Sign in", keys))));
  switched(); count(); says(called, book.owner); meAgain = drawMe; drawMe(); phoneBox(calls); diaryBox(dates); passBox(keys); devices(); storeBox(store); deleted(bin, off);
}
// Who he is, and how it stands with whoever writes the notes. Both rows are his own computer's to change, but for the name.
let meAgain; hear("card", () => meAgain?.());
async function meBox(box, name, paid) {
  let r; try { r = await call("me"); } catch { return box.replaceChildren(h("p", {}, AWAY)); }
  const s = r.service, over = s && s.until * 1000 < Date.now(); if (document.activeElement !== name) name.value = r.owner; paid.hidden = !s && r.lacks == null; if (paid.hidden) return;
  says(box, !s ? "None" : over ? `Ended ${date(s.until)}` : `Until ${date(s.until)}`);
  box.replaceChildren(h("p", {}, !s ? "The notes wait for your invitation. Recording and transcripts work without one" : over ? "Recording and transcripts go on. The notes wait for a new invitation" : s.trouble || `${Math.round(s.used * 100)}% of this month's notes used`), here || shell?.home ? button(s ? "Use a new invitation" : "Paste your invitation", askCard, over || !s ? { className: "main" } : {}) : h("p", {}, "An invitation is pasted in Vanilla on your home computer"));
}

// The passkeys that link a new device without a code from the laptop.
async function passBox(box, r) {
  if (!r) try { r = await call("passkey"); } catch { return box.replaceChildren(h("p", {}, AWAY)); }
  const make = async e => { const b = e.target; b.disabled = true; try { r = await save(device()); say("Saved. On a new device open Vanilla and press Sign in with a passkey"); } catch (x) { if (!stopped(x)) wrong(x); } passBox(box, r); };
  const out = p => sheet(h("h2", {}, "Remove this passkey?"), h("p", {}, "Nobody can sign in with it any more. The devices that are linked stay linked. You can delete it from your passwords too"), h("div", { className: "row end" }, button("Cancel", close), button("Remove", async () => { close(); try { passBox(box, await call("passkey", { drop: p.id })); } catch (e) { wrong(e); } }, { className: "main" })));
  says(box, r.passkeys.length ? some(r.passkeys.length, "passkey") : keychain ? "iCloud Keychain" : "No passkey");
  box.replaceChildren(h("p", {}, keychain ? "Your Apple devices sign in by themselves, with your iCloud Keychain. Any other takes a code or a passkey" : "With a passkey, a new device needs only your face or your finger, and no code"), r.passkeys.length > 0 && h("ul", { className: "dev" }, r.passkeys.map(p => h("li", {}, h("span", {}, p.name === "iCloud Keychain" ? p.name : `Passkey from ${p.name}`, h("small", {}, `Saved ${date(p.added)}`)), button("Remove", () => out(p))))) || "",
    keychain ? "" : able ? button(r.passkeys.length ? "Save another passkey" : "Save a passkey", make) : h("p", {}, here || shell ? "Save it from your phone, or from any other device you have linked" : "This browser has no passkeys"));
}
// His calendars: this device's own one where the app can read it, and otherwise any by its address.
async function diaryBox(box, r) {
  if (!r) try { r = await call("diary"); } catch { return box.replaceChildren(h("p", {}, AWAY)); }
  const own = r.from.some(x => x.you), it = shell && device(), send = async (args, done) => { try { const a = await call("diary", args, null, 60000); say(done); diaryBox(box, a); return true; } catch (e) { wrong(e); } };
  const on = async e => { e.target.disabled = true; try { const why = await bringDiary(true); if (why) say(`Vanilla may not read this ${it}'s calendar. Allow it in Settings`, button("Settings", () => toApp("settings", { what: "diary" })), 15000); else if (tells.can && !tells.on) say("Added. Shall it tell you when one starts?", button("Yes", () => turn(true)), 15000); else say("Added"); } catch (e) { wrong(e); } diaryBox(box); };
  const turn = async want => { if (!await tells.turn(want)) say("Vanilla may not show anything on the lock screen. Allow its notifications in Settings", button("Settings", () => toApp("settings")), 15000); diaryBox(box); };
  const add = () => {
    const url = h("input", { placeholder: "Secret address", "aria-label": "The calendar's secret address", autocomplete: "off", spellcheck: false, inputMode: "url" }), go = h("button", { className: "main" }, "Add");
    sheet(h("h2", {}, "Add a calendar"), h("form", { className: "stack", onsubmit: async e => { e.preventDefault(); if (!url.value.trim()) return url.focus(); go.disabled = true; if (await send({ add: url.value }, "Added")) close(); go.disabled = false; } }, url, go, button("Cancel", close)),
      h("p", {}, h("b", {}, "Google Calendar "), "On a computer: Settings, your calendar, Secret address in iCal format"), h("p", {}, h("b", {}, "Outlook "), "Settings, Calendar, Shared calendars, Publish a calendar, ICS link"));
  };
  says(box, r.from.length ? r.from.some(x => x.trouble) ? "Needs a look" : "On" : "Off");
  box.replaceChildren(h("p", {}, "Shows what comes next, and gives a recording its title and the right names"),
    r.from.length > 0 && h("ul", { className: "dev" }, r.from.map(x => h("li", {}, h("span", {}, x.name, h("small", {}, x.trouble || some(x.n, "meeting"))), button("Remove", async () => { if (await send({ drop: x.id }, "Removed") && x.you) db.del("kv", "diary"); })))) || "",
    r.from.length > 0 && tells.can && h("label", { className: "tick" }, h("input", { type: "checkbox", checked: tells.on, onchange: e => turn(e.target.checked) }), "Tell me when one starts") || "",
    reads ? own ? "" : button(`Use this ${it}'s calendar`, on, { className: "main" }) : button("Add a calendar", add, r.from.length ? {} : { className: "main" }));
}
async function phoneBox(box, r) {
  if (!r) try { r = await call("phone", {}); } catch { return box.replaceChildren(h("p", {}, AWAY)); }
  if (book.phone !== r.ready) { book.phone = r.ready; tell("phone"); }
  const send = async (args, done) => { try { const r = await call("phone", args, null, 60000); say(done); phoneBox(box, r); } catch (e) { wrong(e); } };
  says(box, r.ready ? "Any number" : "By link");
  if (r.ready) return box.replaceChildren(h("p", {}, `Ready. They see ${r.mine}`), h("div", { className: "row" }, button("Remove the account", () => send({ drop: true }, "Removed. Its key can be deleted at Twilio too"))));
  const box2 = (label, more) => h("input", { placeholder: label, "aria-label": label, autocomplete: "off", spellcheck: false, ...more }), sid = box2("Account SID"), token = box2("Auth token", { type: "password" });
  box.replaceChildren(h("p", {}, "Calls by link are free and need nothing here. To ring any number, open a paid account at Twilio, confirm your number there, and copy these two from it. People see your number"),
    h("form", { className: "stack", onsubmit: e => { e.preventDefault(); send({ account: sid.value, token: token.value }, "Ready to call"); } }, sid, token, h("button", {}, "Save")), h("p", {}, "Your home computer makes a key of its own from them and forgets the token"));
}
const KEEP = [[0, "Only for the notes"], [7, "For a week"], [30, "For 30 days"], [null, "For good"]];
function keep(box, days) {
  const set = async v => { try { await call("sound", { days: v }); days = v; say("Saved"); } catch (e) { wrong(e); } keep(box, days); };
  box.replaceChildren(choice("Keep the sound", KEEP, days ?? null, async v => {
    let n = 0; try { n = (await call("sound", { days: v, count: true })).count; } catch (e) { wrong(e); return keep(box, days); }
    if (!n) return set(v); keep(box, days);
    sheet(h("h2", {}, `Clear the sound of ${n} ${n === 1 ? "meeting" : "meetings"}?`), h("p", {}, "Notes and transcripts stay, but you can't hear those lines again"), h("div", { className: "row end" }, button("Cancel", close), button("Clear it", () => { close(); set(v); }, { className: "main" })));
  }, "About 14 MB an hour"));
}
// What he deleted lately, with a way back.
async function deleted(box, row) {
  let ms = await call("bin").then(r => r.meetings).catch(() => []); const left = () => { row.hidden = !ms.length; says(box, ms.length); }; left();
  box.replaceChildren(...ms.map(m => h("li", {}, h("span", {}, m.title, h("small", {}, `${date(m.started, m.off)}, ${hm(m.started, m.off)}`)), button("Put back", e => { change(m.id, "gone", null); e.target.closest("li").remove(); ms = ms.filter(x => x !== m); left(); say(`"${m.title}" is back`); }))));
}

/** The square, drawn from its rows of ones and zeros. */
const square = rows => { const n = rows.length + 8, t = document.createElement("template"); t.innerHTML = `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="A square to point the phone's camera at"><path d="${rows.map((r, y) => [...r].map((c, x) => c === "1" ? `M${x + 4} ${y + 4}h1v1h-1z` : "").join("")).join("")}"/></svg>`; return t.content; };
/** Watches the list while a code is on the page, so that he sees the new device arrive. */
async function arrives(box, mine, old, drawn) {
  const end = Date.now() + 6e5;
  while (mine.isConnected && Date.now() < end) {
    await new Promise(r => setTimeout(r, 3000)); if (!mine.isConnected) break; const it = (await call("devices").catch(() => null))?.devices.find(d => !old.has(d.id));
    if (it && mine.isConnected) { box.replaceChildren(h("p", {}, `${it.name} is linked. Not yours? Remove it from the list`)); drawn(); }
  }
  if (mine.isConnected) box.replaceChildren(h("p", {}, "That code has run out"));
}
const fresh = async () => { const old = new Set((await call("devices")).devices.map(d => d.id)), r = await call("code"); return [old, r, h("p", { className: "code" }, r.code)]; };
// Claude is one more device, with a key that opens nothing but its own questions (vanilla/claude.py). For the Claude app it is one file with the code already in it.
const MANIFEST = { manifest_version: "0.3", name: "vanilla", display_name: "Vanilla", version: "1.0.0", description: "Your meetings in Claude: what was said, decided and promised, also while a meeting is still going on", author: { name: "Vanilla" }, icon: "icon.png",
  server: { type: "node", entry_point: "server.mjs", mcp_config: { command: "node", args: ["${__dirname}/server.mjs"] } }, tools_generated: true, prompts_generated: true, compatibility: { platforms: ["win32", "darwin"], runtimes: { node: ">=18" } } };
async function connect(box, drawn) {
  try {
    const [old, r, mine] = await fresh(), bytes = async f => { const a = await fetch(f); if (!a.ok) throw new Offline(); return new Uint8Array(await a.arrayBuffer()); }, [, who, name] = r.site?.match(/^https:\/\/([^./]+)\.github\.io\/([^/]+)\//) || [], run = `claude plugin install vanilla --marketplace ${who}/${name}`;
    const file = new File([await zip([["manifest.json", JSON.stringify(MANIFEST, null, 1)], ["server.mjs", await bytes("mcp.js")], ["link.json", JSON.stringify({ site: r.site, code: r.code })], ["icon.png", await bytes("icon-512.png")]])], "Vanilla.mcpb", { type: "application/octet-stream" });
    box.replaceChildren(h("h3", {}, "In the Claude app"), h("p", {}, "Save this file, open it, and press Install. That is all"), button("Save the file", () => give(file), { className: "main" }),
      ...who ? [h("h3", {}, "In Claude Code"), h("p", {}, "Run this once in a terminal. On this computer it links itself"), h("p", { className: "run" }, run), button("Copy", async () => { await navigator.clipboard.writeText(run); say("Copied"); })] : [],
      h("p", { className: "then" }, "If Claude asks for a code, give it this one"), mine, h("p", {}, "The file and the code work once, for ten minutes"));
    arrives(box, mine, old, drawn);
  } catch (e) { say(e instanceof Offline ? AWAY : e.message); }
}
// A code for a new device, and where to type it. It lives for ten minutes, so it is made once the other device can use it: after a start the way in from outside takes a while.
async function invite(box, drawn) {
  try {
    if ((await call("devices")).open === false) {
      const wait = h("p", {}, "Your other devices can't reach this computer yet. That takes a few minutes after it starts, and sometimes twenty. The code comes here by itself as soon as they can"); box.replaceChildren(wait);
      for (let open; !open;) { await new Promise(r => setTimeout(r, 5000)); if (!wait.isConnected) return; open = (await call("devices").catch(() => ({}))).open; }
    }
    const [old, r, mine] = await fresh();
    box.replaceChildren(...r.site ? [r.square ? [h("p", {}, "For a phone or an iPad, point its camera at this square"), square(r.square), h("p", {}, "For a computer, open ", h("b", {}, r.site.replace(/^https:\/\/|\/$/g, "")), " there and enter this code")] : h("p", {}, "On the other device open ", h("b", {}, r.site.replace(/^https:\/\/|\/$/g, "")), ", then enter this code"), mine, h("p", {}, "It works once, for ten minutes")].flat() : [mine, h("p", {}, "It works once, for ten minutes, in another browser on this computer. Phones and other computers can't reach Vanilla yet: it has to be published once, with bin/publish")]);
    arrives(box, mine, old, drawn);
  } catch { say(AWAY); }
}
export async function helpPage(page) {  // manual.html is a page of its own as well, so it is read here, not kept twice. Each part of it is a row that opens
  const box = h("article", { className: "set help" }); page.replaceChildren(head("#settings"), box);
  try {
    const all = new DOMParser().parseFromString(await (await fetch("manual.html")).text(), "text/html").querySelector("main"), card = h("div", { className: "card" }); let into = box; for (const x of all.querySelectorAll(`[data-for="${handheld ? "browser" : "app"}"]`)) x.remove();
    for (const x of [...all.children]) if (x.tagName === "H2") card.append(h("details", {}, h("summary", {}, x), into = h("div", { className: "inner" }))); else into.append(x);
    box.append(card);
  } catch { box.replaceChildren(h("p", {}, "This needs a connection the first time")); }
}

// Where everything is kept. The folder and the second copy are the home computer's business, so only it is offered them; any device can take the lot away as one file.
async function storeBox(box, args = {}) {
  if (!box.firstChild) box.replaceChildren(stored(box, null));
  if (here) try { const was = box.copy, r = await call("store", args), s = r.copy; box.replaceChildren(stored(box, r)); box.copy = s?.to; if ("to" in args && was && was !== s?.to) say(`What was copied to ${was} stays there`); if (s && !s.at && !s.trouble) setTimeout(() => box.isConnected && storeBox(box), 1500); } catch (e) { if ("to" in args) { wrong(e); storeBox(box); } }
}
function stored(box, r) {
  const all = button("Download everything", async () => { const ms = [...meets.values()].sort((a, b) => a.started - b.started); if (!ms.length) return say("There are no meetings yet"); say("Putting them together"); await give(new File([await everything(ms, book.words)], `Vanilla ${new Date().toISOString().slice(0, 10)}.zip`, { type: "application/zip" })); });
  const s = r?.copy, pick = r && choice("A second copy", [["", "None"], ...r.offers.map(o => [o.path, o.name]), ...(s && !r.offers.some(o => o.path === s.to) ? [[s.to, s.to]] : []), ["other", "Another folder"]], s?.to || "", async v => { const to = v === "other" ? await folder(s?.to || "") : v; to === undefined || v === "other" && !to ? storeBox(box) : storeBox(box, { to: to || null }); });
  says(box, meets.size || "");
  return h("div", {}, h("p", {}, r ? ["Kept on this computer in ", h("b", {}, r.path), ". "] : `Kept on ${here ? "this" : "your home"} computer. `, "Every device has the notes and transcripts too"),
    r?.hurt?.length > 0 && h("p", { className: "warn" }, `${some(r.hurt.length, "folder")} there can't be read: ${r.hurt.slice(0, 5).join(", ")}${r.hurt.length > 5 ? " and more" : ""}. Nothing in ${r.hurt.length === 1 ? "it" : "them"} has been changed`),
    h("div", { className: "row" }, r && host && /^[A-Z]:\\/.test(r.path) && button("Open the folder", () => host.postMessage({ type: "open", path: r.path })), all),
    h("p", {}, "One file with every note and transcript. Add it on a new computer, and they are back"),
    r && [h("h3", {}, "A second copy"), h("p", {}, "Notes and transcripts in another folder too. One that syncs, like OneDrive, is there if this computer breaks"), pick, s && h("p", { role: "status" }, s.trouble || (s.at ? `Up to date, checked ${day(s.at).toLowerCase()} at ${hm(s.at)}` : "Copying")),
      s?.lost > 0 && h("div", { className: "notice" }, h("p", {}, `${some(s.lost, "meeting")} ${s.lost === 1 ? "is" : "are"} in the copy and not here`), button(s.lost === 1 ? "Bring it back" : "Bring them back", async () => { try { await call("store", { back: true }); say("Bringing them back. Their sound isn't in the copy"); setTimeout(() => box.isConnected && storeBox(box), 3000); } catch (e) { wrong(e); } }))]);
}
const folder = was => host && !discreet ? new Promise(ok => { const f = ({ data: m }) => { if (m.type === "picked") { host.removeEventListener("message", f); ok(m.path); } }; host.addEventListener("message", f); host.postMessage({ type: "pick", path: was }); })
  : new Promise(ok => { ask({ title: "Which folder?", value: was, placeholder: "D:\\Meetings", yes: "Use it", done: ok, none: () => ok("") }); $("#ask").addEventListener("close", () => setTimeout(() => ok("")), { once: true }); });

// Sharing a meeting: what, then how. A phone hands a file to its other apps, a computer saves it.
import { h, dated, pieces, paper, hidden, OPEN } from "./page.js";
import { text, webPage, word, fileName } from "./share.js";
import { $, say, button, sheet, close, AWAY } from "./ui.js";
import { book, meets, take } from "./book.js";
import { call, db, Offline } from "./link.js";
import { phone, host } from "./record.js";
import { discreet } from "./discreet.js";
import { shell, mac, toApp, canSend, send } from "./shell.js";

export async function give(file) {
  if (shell) return void await toApp("share", { name: file.name, data: await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(file); }) });
  if (phone && navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; if (e.name === "NotAllowedError") return void sheet(h("h2", {}, "Ready to send"), h("p", {}, file.name), h("div", { className: "row end" }, button("Cancel", close), button("Send", () => { close(); give(file); }, { className: "main" }))); }  // making it took longer than a phone lets a tap count for
  const u = URL.createObjectURL(file); h("a", { href: u, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
async function copy(ps) {
  const plain = text(ps);
  try { await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([plain], { type: "text/plain" }), "text/html": new Blob([paper(ps).innerHTML], { type: "text/html" }) })]); } catch { await navigator.clipboard.writeText(plain); }
}
function print(ps, name) {
  const was = document.title; $("#paper").replaceChildren(paper(ps)); document.title = name;  // the name a PDF is saved under
  if (mac) return void toApp("print", { name }).then(() => { document.title = was; }, () => {});  // a web view has no print of its own there
  addEventListener("afterprint", () => { document.title = was; }, { once: true }); window.print();
}
async function sound(m) {
  const ps = []; for (let at = 0, size = 1; at < size;) { const r = await call("audio", { id: m.id, at }); size = r.size; ps.push(r.data); at += r.data.length; say(`Getting the sound, ${Math.round(at / size * 100)}%`); }
  $("#toast")?.remove(); return new File(ps, fileName(m) + ".m4a", { type: "audio/mp4" });
}

// What left the app while the notes were still being checked. If the check then puts one of those points right, the meeting's page says so.
export const left = async m => { if (m.check === "on" || m.check === "wait") await db.put("kv", text(pieces(m, "notes")), "gave/" + m.id).catch(() => {}); };
/** How many of the points he copied or sent have been put right since. */
export async function stale(m) {
  const was = !m.check && await db.get("kv", "gave/" + m.id, 5000).catch(() => null); if (!was) return 0;
  return (m.notes?.checked?.changes || []).filter(c => was.includes(c.id === "sum" ? c.was : c.was.replace(/^[^:]*: /, "").slice(0, 60))).length;
}
export const fresh = m => db.del("kv", "gave/" + m.id).catch(() => {});
const early = m => !m.notes;  // nobody has looked yet for what had to stay out
/** Whether a link still shows the meeting as it reads now. */
const old = (m, at = m.link.at || m.link.until - 30 * 86400) => Math.max(m.notes?.written || 0, m.notes?.checked?.changes?.length || m.notes?.checked?.added ? m.notes.checked.at : 0, ...Object.entries(m.mine || {}).filter(([k]) => /^(title|sum|text|who|due|out|voice|line|word|todo)\b/.test(k)).map(([, e]) => e[0])) > at + 1;

/** One way to hand something on. It closes the box first, unless it has more to say there. */
const row = (label, f, stay) => button(label, async () => { if (!stay) close(); try { await f(); } catch (e) { if (e.name !== "AbortError") say(e instanceof Offline ? AWAY : e.message); } });
/** The ways everything can go: `ps()` puts it together at that moment, `leaves()` notes that it went. */
function ways(title, name, ps, leaves) {
  const file = (make, end, type) => async () => { await leaves(); await give(new File([await make(ps())], name + end, { type })); };
  return [(phone || shell) && canSend && row("Send", async () => { await leaves(); await send({ title, text: text(ps()) }); }),
    row("Copy", async () => { await copy(ps()); await leaves(); say("Copied"); }),
    row("Word document", file(word, ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")),
    row("Web page", file(webPage, ".html", "text/html")),
    (mac || !phone && !shell) && !((host || mac) && discreet) && row("Print or save as PDF", async () => { await leaves(); print(ps(), name); })];
}
/** A project, put together from its meetings. */
export function shareAll(title, ps, ms) {
  const size = text(ps()).split(/\s+/).length, open = ps().filter(([, text]) => text.includes(OPEN)).length, name = fileName({ title, started: ms[0].started, off: ms[0].off });
  sheet(h("h2", {}, "Share"), h("p", {}, `About ${(size < 100 ? size : Math.round(size / 50) * 50).toLocaleString()} words, from ${ms.length === 1 ? "one meeting" : `${ms.length} meetings`}`), open > 0 && h("p", {}, `${open === 1 ? "One point says" : `${open} points say`} "to be confirmed"`), h("div", { className: "stack" }, ways(title, name, ps, () => Promise.all(ms.map(left)))));
}

let what = "notes";
export function shareBox(id, words) { if (!meets.get(id).notes || words) what = "words"; else if (what === "words") what = "notes"; box(id); }
function box(id, trouble) {
  const draw = () => {
    const m = meets.get(id), ps = () => pieces(m, what, true), open = what === "words" ? 0 : ps().filter(([, text]) => text.includes(OPEN)).length, name = fileName(m) + (what === "words" ? " transcript" : ""), l = m.link, size = text(ps()).split(/\s+/).length;
    const turn = args => async () => {
      close(); say(args.on ? "Making the link" : "Turning it off", null, 90000); await left(m); let r;
      try { r = await call("link", { id, ...args }, null, 90000); } catch (e) { const why = e instanceof Offline ? AWAY : e.message; $("#toast")?.remove(); return box(id, args.on ? `There's no link yet. ${why}` : `The link still opens. ${why}`); }
      await take(r.meeting); $("#toast")?.remove(); if (args.on) box(id); else say("The link no longer opens");
    };
    sheet(h("h2", {}, "Share"), trouble && h("p", { className: "warn", role: "alert" }, trouble),
      h("div", { className: "tabs", role: "tablist" }, [["short", "Short"], ["notes", "Notes"], ["words", "Transcript"], ["both", "All"]].map(([k, v]) => button(v, () => { what = k; draw(); }, { role: "tab", ariaSelected: String(k === what), disabled: k !== "words" && !m.notes || !/^(short|notes)$/.test(k) && !m.lines.length }))),
      h("p", {}, `About ${(size < 100 ? size : Math.round(size / 50) * 50).toLocaleString()} words`),
      what !== "words" && m.check === "on" && h("p", {}, "Still being checked, about a minute"),
      open > 0 && h("p", {}, `${open === 1 ? "One point says" : `${open} points say`} "to be confirmed". You can hear ${open === 1 ? "it" : "them"} for yourself first`),
      /^(words|both)$/.test(what) && early(m) && h("p", { className: "warn" }, "Vanilla hasn't looked yet for what somebody asked to keep out. That comes with the notes"),
      hidden(m.notes).size > 0 && h("p", {}, "What somebody asked to keep out of the notes isn't in here" + (m.lines.length ? ". It is in the sound" : "")),
      h("div", { className: "stack" }, ways(m.title, name, ps, () => left(m)),
        m.lines.length > 0 && row("The sound", async () => give(await sound(m))),
        (book.links || l) && [h("hr"), l ? [h("p", {}, `Anyone with the link can open ${{ short: "the short version", notes: "the notes", words: "the transcript", both: "the notes and the transcript" }[l.what]} until ${dated(l.until, book.off)}${old(m) ? ". It shows them as they were before the last change" : ""}`), old(m) && row("Make a new link", turn({ on: true, what: l.what }), true), row(old(m) ? "Copy the old link" : "Copy the link", async () => { await navigator.clipboard.writeText(l.url); say("Copied"); }), (phone || shell) && canSend && row("Send the link", () => send({ title: m.title, url: l.url })), row("Turn the link off", turn({ on: false }), true)]
          : early(m) && m.status !== "failed" ? h("p", {}, "You can make a link once the notes are written") : [row("Make a link", turn({ on: true, what }), true), h("p", {}, "Opens in any browser for 30 days, as it reads now")]]));
  };
  draw();
}

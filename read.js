// One meeting, opened from its link. The link's own end (#file.key) never leaves this browser: what is fetched is sealed, and is opened here.
import { pieces, paper, h } from "./page.js";
const say = t => document.querySelector(".paper").replaceWith(h("article", { className: "paper" }, h("p", { className: "meta" }, t)));
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function open() {
  const [id, key] = location.hash.slice(1).split(".");
  if (!/^[0-9a-f]{20,64}$/.test(id) || !/^[\w-]{43}$/.test(key || "")) return say("This link is not complete. Ask for it again.");
  try {
    const { pointer = "", url } = await (await fetch("where.json", { cache: "no-store" })).json(), who = pointer.match(/^https:\/\/gist\.githubusercontent\.com\/([\w-]+)\//);  // it lies in a gist, or with Vanilla's own service (cloud/pages.py)
    const at = url ? `${url}/page/${id}` : who && `https://gist.githubusercontent.com/${who[1]}/${id}/raw/m?${Math.floor(Date.now() / 60000)}`;
    if (!at) return say("This link doesn't work any more.");
    const r = await fetch(at, { cache: "no-store", referrerPolicy: "no-referrer" });
    if (!r.ok) return say(r.status === 404 ? "This link has been turned off." : "This couldn't be opened just now. Try again in a minute.");
    const b = bytes((await r.text()).trim()), k = await crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, ["decrypt"]);
    const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12), additionalData: new TextEncoder().encode("vanilla link") }, k, b.subarray(12)).catch(() => { throw new SyntaxError(); })));
    if (m.until * 1000 < Date.now()) return say("This link has run out. Ask for a new one.");
    document.title = m.title; document.querySelector(".paper").replaceWith(paper(pieces(m)));
  } catch (e) { say(e instanceof SyntaxError || e.name === "InvalidCharacterError" ? "This link is not complete. Ask for it again." : "This couldn't be opened just now. Check your connection and try again."); }
}
addEventListener("hashchange", open); open();

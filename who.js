// Who uses this Vanilla, and who writes the notes where there is no Claude on the computer: the first start, and the invitation to Vanilla's own service.
import { h } from "./page.js";
import { say, button, sheet, close, go, AWAY } from "./ui.js";
import { book, tell } from "./book.js";
import { call, Offline } from "./link.js";

const join = async card => { const r = await call("card", { card }); book.lacks = r.lacks; tell("list"); return r; };
export const field = (id, label, more) => h("input", { id, "aria-label": label, placeholder: label, autocomplete: "off", spellcheck: false, ...more });
/** The first time on somebody's own computer: what the notes call them, and their invitation, where the download hasn't brought one. */
export function helloPage(page) {
  const name = field("name", "Your name", { autocomplete: "name" }), card = field("card", "The link you were sent", { inputMode: "url" }), msg = h("p", { role: "alert" }), go_ = h("button", { className: "main" }, "Start"), more = h("div", { className: "mid2" });
  const start = async e => {
    e.preventDefault(); if (!name.value.trim()) return name.focus(); go_.disabled = true; msg.textContent = "";
    try { if (card.isConnected && card.value.trim()) await join(card.value); book.owner = (await call("me", { name: name.value })).owner; go("#hear"); } catch (x) { msg.textContent = x instanceof Offline ? AWAY : x.message; } go_.disabled = false;
  };
  page.replaceChildren(h("form", { className: "mid", onsubmit: start }, h("h1", {}, "Welcome to Vanilla"), h("p", {}, "What should your notes call you?"), name, more, go_, msg));
  call("me").then(r => { if (!name.value && document.activeElement !== name) name.value = r.maybe; if (r.lacks != null) more.replaceChildren(h("p", {}, "Paste your invitation here. Without one Vanilla records and writes down what is said, and the notes wait"), card); }).catch(() => {});
}
/** An invitation opened in a browser: it belongs in Vanilla itself. */
export function invitedPage(page, link) {
  page.replaceChildren(h("div", { className: "mid" }, h("h1", {}, "Your invitation"), h("p", {}, "Open Vanilla on your computer and paste this link there. It is yours alone"), button("Copy the link", async () => { await navigator.clipboard.writeText(link); say("Copied"); }, { className: "main" })));
}
/** Asks for a new invitation, from wherever it is missed. */
export function askCard() {
  const card = field("card", "The link you were sent", { inputMode: "url" }), msg = h("p", { role: "alert" }), ok = h("button", { className: "main" }, "Use it");
  sheet(h("h2", {}, "Your invitation"), h("form", { className: "stack", onsubmit: async e => { e.preventDefault(); if (!card.value.trim()) return card.focus(); ok.disabled = true; try { await join(card.value); close(); say("That works. Your notes are being written"); tell("card"); } catch (x) { msg.textContent = x instanceof Offline ? AWAY : x.message; } ok.disabled = false; } }, card, ok, button("Cancel", close)), msg);
}

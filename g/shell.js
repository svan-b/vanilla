// The app around these pages, where there is one. On an iPhone, an iPad and a Mac it carries them inside and gives them what a page can't have there
// (apple/): the microphone behind the lock screen, the sound of a call on the Mac, his side of a phone call, and one sign-in for all his Apple devices.
// On Windows it hears the computer's own sound (win/). In a browser there is none.
export const host = window.chrome?.webview;  // the Windows app
const port = window.webkit?.messageHandlers?.vanilla, ears = [];
export const shell = !host && port && window.vanillaApp || null;  // the Apple one: {version, build, kind: "phone", "tablet" or "mac"}, and on a Mac {top, keeps, chain}
export const mac = shell?.kind === "mac", handheld = !!shell && !mac;
/** Where he lets Vanilla use the microphone, which depends on what it runs in. */
export const LEAVE = `Allow it ${mac ? "in System Settings, under Privacy & Security, Microphone" : shell ? "in this device's settings, under Vanilla" : host ? "in Windows' settings, under Privacy & security, Microphone" : "in the browser's settings for this site"}`;
if (shell?.top) document.documentElement.style.setProperty("--top", `${shell.top}px`);  // the bar with the window's three buttons lies over the page
if (handheld) document.documentElement.classList.add("pad");

/** Tells the app something. The Apple one answers, and may refuse; whoever doesn't wait for that needn't care. */
export function toApp(type, more) { const m = { type, ...more }; if (host) return void host.postMessage(m); const said = shell && port.postMessage(m); said?.catch?.(() => {}); return said; }
/** `f` gets everything the Apple app says, until what this gives is called. */
export const fromApp = f => { ears.push(f); return () => { ears.splice(ears.indexOf(f), 1); }; };
if (shell) shell.hear = m => { for (const f of [...ears]) f(m); };

/** Some bytes of a file that lies with the app. */
export async function piece(path, from, to) { const r = await fetch(`files/${path}?from=${from}&to=${to}`); if (!r.ok) throw new Error("That file is no longer there"); return r.arrayBuffer(); }
/** Such a file, looking enough like a File to be added. It is read a piece at a time, so an hour of sound is never in memory whole. */
export const appFile = ({ from, name, size, at }) => ({ name, size, lastModified: at, slice: (a, b) => ({ arrayBuffer: () => piece(`${from}/${encodeURIComponent(name)}`, a, Math.min(b, size)) }) });

/** Hands a text or a link to another app of his. */
export const canSend = !!(shell || navigator.share), send = x => shell ? toApp("share", x) : navigator.share(x);

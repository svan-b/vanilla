// Signing in with a passkey. His face, his finger or the lock of his phone opens a secret that nobody else can get at, the same one on every device
// his passkeys are on (WebAuthn's PRF). To the laptop it is a linking code that never runs out. The secret itself never leaves the device.
import { call, admit } from "./link.js";
import { shell, toApp } from "./shell.js";

const te = new TextEncoder(), sha = b => crypto.subtle.digest("SHA-256", b).then(x => new Uint8Array(x)), b64 = b => btoa(String.fromCharCode(...b)), phone = /iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent);
export const able = !!window.PublicKeyCredential && !!navigator.credentials?.get && isSecureContext && location.hostname !== "localhost";  // a passkey belongs to an address, and localhost is every laptop's own
const ONE = te.encode("Vanilla passkey 1"), two = () => sha(new Uint8Array([...te.encode("WebAuthn PRF"), 0, ...ONE]));  // with a phone scanned by its square, some hash the question once more. So both answers are left with the laptop
const lock = phone ? "preferred" : "required";  // Apple asks for the face anyway, and one password app there fails on "required"
class None extends Error {}
const NONE = "This device's passkeys can't open anything. It needs an iPhone or iPad with iOS 18, a Mac, an Android phone, or Windows 11 with a phone at hand";

/** What a passkey said: its two secrets, as far as it gave them. */
async function said(c) {
  const p = c.getClientExtensionResults().prf, flags = new Uint8Array(c.response.authenticatorData || c.response.getAuthenticatorData?.() || [])[32];
  if (!p?.results?.first) { if (p?.enabled) return null; throw new None(NONE); }
  if (flags !== undefined && !(flags & 4)) throw new None("The passkey has to ask for your face, your finger or your code first");  // without that it gives another secret
  return Promise.all([p.results.first, p.results.second].filter(Boolean).map(async x => {
    const k = await crypto.subtle.importKey("raw", x, "HKDF", false, ["deriveBits"]), b = new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: te.encode("vanilla"), info: te.encode("passkey") }, k, 320)); return [b.slice(0, 8), b.slice(8)];
  }));
}
const ask = async (ids, second) => { try { return await said(await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: ids.map(id => ({ type: "public-key", id })), userVerification: lock, extensions: { prf: { eval: { first: ONE, ...second && { second: await two() } } } } } })); } catch (e) { if (e.name === "NotAllowedError") throw new None(""); throw e; } };

/** Saves a passkey on this device, or in the password app he uses, and tells the laptop what it will bring. */
export async function save(name) {
  const { user } = await call("passkey"), raw = Uint8Array.from(atob(user.id), c => c.charCodeAt(0)); let c;
  try {
    c = await navigator.credentials.create({ publicKey: { rp: { name: "Vanilla" }, user: { id: raw, name: user.name || "Vanilla", displayName: user.name || "Vanilla" }, challenge: crypto.getRandomValues(new Uint8Array(32)), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: lock }, extensions: { prf: { eval: { first: ONE, second: await two() } } } } });
  } catch (e) { if (e.name === "NotAllowedError") throw new None(""); throw e; }
  let ks = await said(c); if (!ks || ks.length < 2) ks = await ask([new Uint8Array(c.rawId)], true); if (!ks) throw new None(NONE);  // some only answer when they are asked, not while they are made
  return call("passkey", { add: { name, keys: ks.map(([kid, key]) => [b64(kid), b64(key)]) } });
}
export async function signIn(name) { const ks = await ask([], false); if (!ks) throw new None(NONE); await admit(...ks[0], name, b64(ks[0][0])); }
export const stopped = e => e instanceof None && !e.message;  // he closed the question himself

// In the Apple app his iCloud Keychain does the same by itself: the app keeps such a secret there, which Apple can't read, and every device of his
// that has the app is signed in with it.
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), CHAIN = "iCloud Keychain";
export const keychain = !!shell && shell.chain !== false;  // a Mac app that was built on that very Mac isn't let near it
export const chain = (s, name) => { const b = bytes(s); return admit(b.slice(0, 8), b.slice(8), name, s); };
/** Makes sure there is one that the laptop knows. An old one it doesn't know was taken back, so it is never told of that again: a new one takes its place. */
export async function chained() {
  const s = await toApp("secret"); if (s && (await call("passkey", { has: b64(bytes(s).slice(0, 8)) })).known) return;
  const b = crypto.getRandomValues(new Uint8Array(40)); if (await toApp("keep", { secret: b64(b) }) !== false) await call("passkey", { add: { name: CHAIN, keys: [[b64(b.slice(0, 8)), b64(b.slice(8))]] } });
}

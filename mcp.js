// Vanilla for Claude. Claude starts this program on the computer it runs on and talks to it over its input and output (MCP, modelcontextprotocol.io).
// It carries each message to the home computer over the same sealed line the app uses, and the answer back. What Claude can do there is settled in
// vanilla/claude.py, so this file holds no tools and hardly ever changes. It needs Node 18 or later and nothing else.
import { webcrypto } from "node:crypto"; import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from "node:fs"; import { homedir, hostname, platform } from "node:os"; import { dirname, join } from "node:path"; import { createInterface } from "node:readline"; import { fileURLToPath } from "node:url";

const { subtle } = webcrypto, env = process.env, here = dirname(fileURLToPath(import.meta.url)), rand = n => Buffer.from(webcrypto.getRandomValues(new Uint8Array(n))), now = () => Date.now() / 1000, sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; } };
const write = (f, o) => { mkdirSync(dirname(f), { recursive: true, mode: 0o700 }); const t = `${f}.${process.pid}`; writeFileSync(t, JSON.stringify(o), { mode: 0o600 }); renameSync(t, f); };
const OWN = platform() === "win32" ? join(env.LOCALAPPDATA || homedir(), "Vanilla") : platform() === "darwin" ? join(homedir(), "Library/Application Support/Vanilla") : join(env.XDG_DATA_HOME || join(homedir(), ".local/share"), "vanilla-claude");
const kept = join(env.VANILLA_KEEP || OWN, "claude.json"), made = read(join(here, "link.json"));  // link.json came with this file: where the app is, and perhaps a code
const site = (env.VANILLA_SITE || made.site || "").replace(/\/*$/, "/"), NEAR = `http://127.0.0.1:${env.VANILLA_PORT || 4747}/s`;
let me = read(kept), client = "Claude"; const keep = o => { me = { ...me, ...read(kept), ...o }; try { write(kept, me); } catch (e) { console.error(`Vanilla can't keep its key: ${e.message}`); } };  // several of these may run at once, and what one of them has written down counts for all

// ---- the sealed line, as in web/link.js
class Unlinked extends Error {} class Away extends Error {}
const pack = o => { const j = Buffer.from(JSON.stringify(o)), n = Buffer.alloc(4); n.writeUInt32BE(j.length); return Buffer.concat([n, j]); }, unpack = b => JSON.parse(b.subarray(4, 4 + b.readUInt32BE(0)).toString());
const aes = (how, key, iv, more, x) => subtle.importKey("raw", key, "AES-GCM", false, [how]).then(k => subtle[how]({ name: "AES-GCM", iv, additionalData: more }, k, x)).then(b => Buffer.from(b));
let skew = me.skew || 0;
/** Where the laptop may be: beside this program, where it was last, and where its page says it is now. */
async function* places() {
  const seen = new Set(), fresh = p => p && !seen.has(p) && seen.add(p);
  for (const p of me.near === false ? [me.where, NEAR] : [NEAR, me.where]) if (fresh(p)) yield p;
  const at = site.length > 1 && await fetch(site + "where.json", { cache: "no-store", signal: AbortSignal.timeout(10000) }).then(r => r.json()).catch(() => null);
  const a = at?.url || at?.pointer && (await fetch(`${at.pointer}?${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(10000) }).then(r => r.ok ? r.text() : "").catch(() => "")).trim();
  if (/^https:\/\/[a-z0-9.-]+$/.test(a) && fresh(a + "/s")) yield a + "/s";
}
async function send(who, op, args, wait) {
  let refused = false;
  for await (const at of places()) for (let go = 0; go < 2; go++) {
    const iv = rand(12), body = Buffer.concat([who.kid, iv, await aes("encrypt", who.key, iv, Buffer.concat([Buffer.from("q"), who.kid]), pack({ op, ts: now() + skew, ...args }))]); let r, got;
    try {
      r = await fetch(at, { method: "POST", body, headers: { "content-type": "text/plain" }, signal: AbortSignal.timeout(at === NEAR && me.near !== true ? Math.min(wait, 30000) : wait) });
      const b = Buffer.from(await r.arrayBuffer()); if (r.ok || r.status === 425) got = unpack(await aes("decrypt", who.key, b.subarray(0, 12), Buffer.concat([Buffer.from("a"), iv]), b.subarray(12)));
    } catch { break; }  // nobody there, or somebody else
    if (r.status === 425) { skew = got.now - now(); continue; }
    if (!r.ok) { refused ||= r.status === 401 || op === "pair" && r.status === 404; break; }  // 404: Vanilla's own service knows no such code
    if (at !== me.where || skew !== me.skew) keep({ where: at, near: at === NEAR, skew });
    if (got.error) throw new Error(got.error); return got;
  }
  throw refused ? new Unlinked() : new Away();
}
async function ask(args, wait = 100000) {
  const kid = me.kid; if (!kid) throw new Unlinked();
  try { return await send({ kid: Buffer.from(kid, "base64"), key: Buffer.from(me.key, "base64") }, "claude", args, wait); } catch (e) {
    if (!(e instanceof Unlinked)) throw e;
    const f = read(kept); if (f.kid && f.kid !== kid) { me = f; return ask(args, wait); }  // linked again meanwhile, by another one of these
    if (me.kid === kid) { keep({ kid: null, key: null, card: null, off: true }); tell(); } throw e;  // the owner has removed it from the devices, so it doesn't link itself again
  }
}

// ---- linking. A code comes with this program, or Claude is told one, or this is the home computer itself, where it can make its own
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const from = async c => { const k = await subtle.importKey("raw", Buffer.from(c), "HKDF", false, ["deriveBits"]), b = Buffer.from(await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: Buffer.from("vanilla"), info: Buffer.from("pair") }, k, 320)); return { kid: b.subarray(0, 8), key: b.subarray(8) }; };
async function link(code, mine) {
  const c = code.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-HJKMNP-TV-Z]/g, ""); if (c.length !== 16) throw new Error("A code has 16 letters and numbers");
  const a = await send(await from(c), "pair", { name: `${client} on ${hostname()}`, try: Buffer.from(await subtle.digest("SHA-256", Buffer.from((mine ? kept : c) + hostname()))).toString("hex").slice(0, 24), kind: "claude" }, 20000);  // two of these that start at once get the same key
  keep({ kid: a.kid, key: a.key, used: c.slice(0, 4), off: false });
}
async function own() {
  const home = env.VANILLA_CONFIG || join(homedir(), ".config/vanilla"); if (!existsSync(join(home, "config.json"))) return false;  // Vanilla doesn't run here
  const c = [...rand(16)].map(b => ABC[b & 31]).join(""), { kid, key } = await from(c); write(join(home, `code-${process.pid}.json`), { kid: kid.toString("hex"), key: key.toString("hex"), until: now() + 600 }); await link(c, true); return true;
}
let linking; const linked = () => me.kid || (me = read(kept)).kid ? Promise.resolve() : linking ||= (async () => { if (!me.off && await own()) return; const c = env.VANILLA_CODE || made.code; if (c && me.used !== c.slice(0, 4) + "x") await link(c); })().catch(e => { if (e instanceof Unlinked && made.code) keep({ used: made.code.slice(0, 4) + "x" }); }).finally(() => { linking = null; });

// ---- what Claude is told before the laptop has answered, and when it can't
const LINK = { name: "link", title: "Link Vanilla", description: "Links Claude to the owner's Vanilla, once. They get the code in Vanilla on their home computer, under Settings, Connect Claude. It works for ten minutes.", inputSchema: { type: "object", properties: { code: { type: "string", description: "The 16 letters and numbers" } }, required: ["code"], additionalProperties: false }, annotations: { title: "Link Vanilla", readOnlyHint: false, destructiveHint: false, openWorldHint: false } };
const NOT = "Vanilla isn't linked to this Claude. In Vanilla on the home computer open Settings, press Connect Claude, and tell me the code it shows", AWAY = "Vanilla's home computer can't be reached just now. It has to be on, with Vanilla open. Nothing is lost, try again later";
const card = () => me.kid && me.card || { instructions: "Vanilla keeps the owner's meetings: checked notes and full transcripts.", tools: [], prompts: [] };
let looking; const look = () => looking ||= (async () => { await linked(); if (!me.kid) return; const was = JSON.stringify(me.card), c = await ask({ card: true }, 15000); if (JSON.stringify(c.card) !== was) { keep({ card: c.card }); tell(); } })().catch(() => {}).finally(() => { looking = null; });
let old = false; const tell = () => { if (old) for (const x of ["tools", "prompts"]) put({ jsonrpc: "2.0", method: `notifications/${x}/list_changed` }); };

const put = o => process.stdout.write(JSON.stringify(o) + "\n"), KEPT = { ttlMs: 60000, cacheScope: "private" }, OLD = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"], text = (t, bad) => ({ content: [{ type: "text", text: t }], isError: !!bad });
const ABLE = { tools: { listChanged: true }, prompts: { listChanged: true }, resources: {} }, WHO = { name: "vanilla", title: "Vanilla", version: "1.0.0" };
async function answer(m) {
  const p = m.params || {}, named = p.clientInfo?.name || p._meta?.["io.modelcontextprotocol/clientInfo"]?.name; if (named) client = /code/i.test(named) ? "Claude Code" : "Claude";
  switch (m.method) {
    case "initialize": old = true; look(); return { protocolVersion: OLD.includes(p.protocolVersion) ? p.protocolVersion : OLD[0], capabilities: ABLE, serverInfo: WHO, instructions: card().instructions };
    case "server/discover": look(); return { supportedVersions: ["2026-07-28", ...OLD], capabilities: ABLE, instructions: card().instructions, _meta: { "io.modelcontextprotocol/serverInfo": WHO }, ...KEPT };
    case "ping": return {};
    case "tools/list": case "prompts/list": { const k = m.method.split("/")[0]; await Promise.race([look(), sleep(card()[k].length ? 1500 : 12000)]); return { [k]: k === "tools" && !card().tools.length ? [LINK] : card()[k], ...KEPT }; }  // what was here the last time will do, unless there was nothing
    case "resources/templates/list": return { resourceTemplates: [], ...KEPT };
  }
  if (m.method === "tools/call" && p.name === "link") {
    if (!me.kid) await link(String(p.arguments?.code || "")); await look(); return text("Linked. Vanilla's tools are here now. If they don't show, start a new chat");
  }
  await linked(); const key = rand(9).toString("hex");
  for (let go = 0; ; go++) try { return { pass: (await ask({ msg: m, key })).answer }; } catch (e) { if (!(e instanceof Away) || go) throw e; await sleep(1500); }  // the same key again, so that nothing is done twice
}
createInterface({ input: process.stdin }).on("line", async l => {
  let m; try { m = JSON.parse(l); } catch { return put({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Not JSON" } }); }
  if (m?.id == null || !m.method) return;
  try { const a = await answer(m); put(a.pass || { jsonrpc: "2.0", id: m.id, result: { resultType: "complete", ...a } }); } catch (e) {
    const say = e instanceof Unlinked ? NOT : e instanceof Away ? AWAY : e.message;
    put(m.method === "tools/call" ? { jsonrpc: "2.0", id: m.id, result: { resultType: "complete", ...text(say, true) } } : { jsonrpc: "2.0", id: m.id, ...m.method === "resources/list" ? { result: { resultType: "complete", resources: [], ...KEPT } } : { error: { code: -32603, message: say } } });
  }
}).on("close", () => process.exit(0));

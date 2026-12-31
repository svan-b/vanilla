// A meeting on its way out of the app: text to paste, a web page, a Word file, or everything in one zip. All of it is made on the device, so it works with no connection.
import { h, when, pieces, paper } from "./page.js";

const stamp = (m, time) => { const d = new Date((m.started + (m.off || 0) * 60) * 1000).toISOString(); return d.slice(0, 10) + (time ? ` ${d.slice(11, 13)}.${d.slice(14, 16)}` : ""); };
export const fileName = (m, time) => `${stamp(m, time)} ${m.title.replace(/[^\p{L}\p{N}\p{M} '&,-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim() || "Meeting"}`;

export function text(ps, md) {
  const lead = md ? { title: "# ", h: "## " } : {}; let out = "";
  for (const [k, t, x] of ps) out += (!out ? "" : /^(meta|li|do|say)$/.test(k) ? "\n" : "\n\n") + (k === "do" ? `- ${md ? `[${x.done ? "x" : " "}] ` : ""}${x.who}: ${t}` : k === "li" ? `- ${t}` : k === "who" ? (md ? `**${t}** ${x}` : x ? `${t} (${x})` : t).trim() : (lead[k] || "") + t);
  return out + "\n";
}

export async function webPage(ps) {  // one file with everything in it, the typeface as well
  const font = new Uint8Array(await (await fetch("sans.woff2")).arrayBuffer()), css = (await (await fetch("paper.css")).text()).replace("url(sans.woff2)", `url(data:font/woff2;base64,${btoa(Array.from(font, c => String.fromCharCode(c)).join(""))})`);
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:">\n${h("title", {}, ps[0][1]).outerHTML}\n<style>\n${css}</style>\n</head>\n<body>\n${paper(ps).outerHTML}\n</body>\n</html>\n`;
}

// ---- Word: the least a file needs to open cleanly, with real headings and lists
const x = s => (s.toWellFormed?.() ?? s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NS = "http://schemas.openxmlformats.org/", W = `xmlns:w="${NS}wordprocessingml/2006/main"`, XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', KIND = "application/vnd.openxmlformats-officedocument.wordprocessingml.";
const run = (t, b, dim) => `<w:r>${b ? "<w:rPr><w:b/></w:rPr>" : dim ? '<w:rPr><w:color w:val="6A6A68"/></w:rPr>' : ""}<w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
const STYLE = { title: "Title", meta: "Subtitle", h: "Heading1", li: "ListBullet", do: "ListBullet", who: "Speaker" };
const style = (id, name, ppr, rpr, more = "") => `<w:style w:type="paragraph" w:styleId="${id}"${more}><w:name w:val="${name}"/>${id === "Normal" ? "" : '<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>'}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
export function word(ps) {
  const body = ps.map(([k, t, e]) => `<w:p>${STYLE[k] ? `<w:pPr><w:pStyle w:val="${STYLE[k]}"/></w:pPr>` : ""}${k === "do" ? run(e.who + ": ", true) + run(t + (e.done ? " (done)" : "")) : k === "who" ? run(t, true) + (e ? run("  " + e) : "") : run(t, false, e?.over)}</w:p>`).join("");
  return zip([
    ["[Content_Types].xml", `${XML}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${KIND}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${KIND}styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${KIND}numbering+xml"/><Override PartName="/word/settings.xml" ContentType="${KIND}settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ["_rels/.rels", `${XML}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${NS}package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ["docProps/core.xml", `${XML}<cp:coreProperties xmlns:cp="${NS}package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${x(ps[0][1])}</dc:title></cp:coreProperties>`],
    ["word/_rels/document.xml.rels", `${XML}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${NS}officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="${NS}officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>`],
    ["word/settings.xml", `${XML}<w:settings ${W}><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],  // or Word opens it as a file from 2007
    ["word/document.xml", `${XML}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ["word/styles.xml", `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${style("Normal", "Normal", "", "", ' w:default="1"')}${style("Title", "Title", '<w:keepNext/><w:spacing w:after="40"/>', '<w:b/><w:sz w:val="34"/><w:szCs w:val="34"/>')}${style("Subtitle", "Subtitle", '<w:spacing w:after="200"/>', '<w:color w:val="6A6A68"/>')}${style("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="280" w:after="80"/><w:outlineLvl w:val="0"/>', '<w:b/><w:sz w:val="25"/><w:szCs w:val="25"/>')}${style("ListBullet", "List Bullet", '<w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="60"/>', "")}${style("Speaker", "Speaker", '<w:keepNext/><w:spacing w:before="160" w:after="20"/>', "", ' w:customStyle="1"')}</w:styles>`],
    ["word/numbering.xml", `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
  ], KIND + "document");
}

// ---- zip
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = b => { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
const squeeze = async b => { try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); } catch { return b; } };
const row = (sign, ...fields) => { const v = new DataView(new ArrayBuffer(4 + fields.reduce((n, f) => n + f[0], 0))); v.setUint32(0, sign, true); let at = 4; for (const [n, x] of fields) { n === 2 ? v.setUint16(at, x, true) : v.setUint32(at, x, true); at += n; } return v.buffer; };
export async function zip(files, type = "application/zip") {
  const te = new TextEncoder(), d = new Date(), day = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, out = [], list = []; let at = 0, size = 0;
  for (const [name, data] of files) {
    const n = te.encode(name), raw = typeof data === "string" ? te.encode(data) : data, small = await squeeze(raw), b = small.length < raw.length ? small : raw;
    const facts = [[2, 20], [2, 0x800], [2, b === raw ? 0 : 8], [2, time], [2, day], [4, crc(raw)], [4, b.length], [4, raw.length], [2, n.length], [2, 0]];
    const head = row(0x04034b50, ...facts); out.push(head, n, b);
    const entry = row(0x02014b50, [2, 20], ...facts, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]); list.push(entry, n);
    at += head.byteLength + n.length + b.length; size += entry.byteLength + n.length;
  }
  return new Blob([...out, ...list, row(0x06054b50, [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0])], { type });
}

// Every meeting in the same folders as on the home computer. The + button takes the file back.
export function everything(ms, words) {
  const files = words.length ? [["words.txt", words.join("\n") + "\n"]] : [], used = new Set();
  for (const { link, ...m } of ms) {
    const name = fileName(m, true); let n = name; for (let k = 2; used.has(n.toLowerCase()); k++) n = `${name} (${k})`; used.add(n.toLowerCase());
    if (m.notes) files.push([`meetings/${n}/notes.md`, text(pieces(m, "notes"), true) + (m.jot?.trim() ? `\n## Your jottings\n${m.jot.trim()}\n` : "")]);
    if (m.lines.length) files.push([`meetings/${n}/transcript.md`, text(pieces(m, "words"), true)]);
    files.push([`meetings/${n}/meeting.json`, JSON.stringify(m)]);
  }
  return zip(files);
}

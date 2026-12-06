// liveposter.js — the QR code that takes the runners to a competition's live results (owner, 2026-12-06: « Orga › Direct »):
// shown on the page, and as a poster to print — a PDF or a Word file — with the competition's name, « Résultats en direct »
// and the code, all very large. Everything is made in the browser; nothing is sent.

import { html, raw, fmtDate } from "./util.js";
import { t } from "./i18n.js";
import { QRCODE, PDFLIB, FONTKIT, FONTSOURCE, FFLATE } from "./vendor.js";

let qrP = null;
const qrLib = () => (qrP ||= import(QRCODE).then((m) => m.qrcode || m.default).catch((e) => { qrP = null; throw e; }));
const script = (src, global) => new Promise((res, rej) => {
  if (window[global]) return res(window[global]);
  const s = document.createElement("script");
  s.src = src; s.onload = () => res(window[global]); s.onerror = () => rej(new Error(global));
  document.head.appendChild(s);
});
const bytesOf = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return new Uint8Array(await r.arrayBuffer()); };
const CARLITO = `${FONTSOURCE}/carlito@5.3.0/files`;
const ORANGE = [238 / 255, 119 / 255, 35 / 255];

/** The address the code holds (a visitor without an account may open it: app.js): an event's — which finds its live results
 * wherever they are sent, pages/live.js `byEvent` —, else a broadcast's own live page. */
export const liveUrl = (x) => `${location.origin}/#/direct/${x.ev ? `e/${x.ev}` : x.id}`;

/** The QR code's modules: { n, dark(r, c) }, with level M (a poster may be stained or creased). */
async function modules(text) {
  const q = (await qrLib())(0, "M");
  q.addData(text, "Byte");
  q.make();
  return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
}

/** The QR code as an SVG, black on white whatever the theme. */
export async function qrSvg(text) {
  const { n, dark } = await modules(text), m = 4, s = n + 2 * m;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="${t("od.qr.alt")}">`
    + `<rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** The QR code as a PNG (for the Word file), `px` pixels a module, its quiet zone included. */
async function qrPng(text, px = 16) {
  const { n, dark } = await modules(text), m = 4, s = (n + 2 * m) * px;
  const cv = document.createElement("canvas");
  cv.width = cv.height = s;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, s, s); g.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) g.fillRect((c + m) * px, (r + m) * px, px, px);
  const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

/** What the poster says: { title, sub (day · organiser), url }. */
const lines = (b) => ({ title: b.name || "", sub: [b.date ? fmtDate(b.date) : "", b.organizer || ""].filter(Boolean).join(" · "), url: liveUrl(b) });
const fileName = (b, ext) => `${t("od.qr.file")}-${String(b.name || b.ev || b.id).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)}.${ext}`;

// ---- PDF: A4 portrait, in points ------------------------------------------------------------------------------------------
const PW = 595.28, PH = 841.89, M = 42;
export async function pdfBlob(b) {
  const L = lines(b);
  const [{ PDFDocument, StandardFonts, rgb }, fontkit] = await Promise.all([script(PDFLIB, "PDFLib"), script(FONTKIT, "fontkit")]);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${t("od.qr.head")} — ${L.title}`);
  // Carlito (its Latin and extended Latin parts), Helvetica where it cannot be read
  const fonts = {};
  for (const w of [700, 400]) {
    try {
      fonts[w] = await Promise.all(["latin", "latin-ext"].map(async (sub) => pdf.embedFont(await bytesOf(`${CARLITO}/carlito-${sub}-${w}-normal.woff`), { subset: true })));
    } catch (e) { fonts[w] = []; }
    fonts[w].push(await pdf.embedFont(w === 700 ? StandardFonts.HelveticaBold : StandardFonts.Helvetica));
  }
  const pieces = (s, w) => {
    const out = [];
    for (const ch of String(s)) {
      const cp = ch.codePointAt(0);
      let font = fonts[w].find((f) => f.embedder?.font?.hasGlyphForCodePoint?.(cp)), c = ch;
      if (!font) { font = fonts[w][fonts[w].length - 1]; try { font.encodeText(ch); } catch (e) { c = "?"; } }
      if (out.length && out[out.length - 1].font === font) out[out.length - 1].text += c; else out.push({ text: c, font });
    }
    return out;
  };
  const width = (s, size, w) => pieces(s, w).reduce((x, p) => x + p.font.widthOfTextAtSize(p.text, size), 0);
  const page = pdf.addPage([PW, PH]);
  const centre = (s, top, size, w, color = rgb(0, 0, 0)) => {
    let x = (PW - width(s, size, w)) / 2;
    for (const p of pieces(s, w)) { page.drawText(p.text, { x, y: PH - top, size, font: p.font, color }); x += p.font.widthOfTextAtSize(p.text, size); }
  };
  // a text cut into lines no wider than the page's text, at the largest size (≤ max) that holds it in `rows` lines
  const wrap = (s, max, rows, w) => {
    const words = String(s).split(/\s+/).filter(Boolean), room = PW - 2 * M;
    for (let size = max; size >= 14; size -= 2) {
      const out = [];
      for (const word of words) {
        const last = out[out.length - 1];
        if (last && width(`${last} ${word}`, size, w) <= room) out[out.length - 1] = `${last} ${word}`; else out.push(word);
      }
      if (out.length <= rows && out.every((l) => width(l, size, w) <= room)) return { size, out };
    }
    return { size: 14, out: words.length ? [words.join(" ")] : [] };
  };
  const orange = rgb(...ORANGE);
  // the head: « Résultats en direct » on the flag's orange band
  page.drawRectangle({ x: 0, y: PH - 128, width: PW, height: 128, color: orange });
  const head = t("od.qr.head").toUpperCase(), hs = Math.min(56, (PW - 2 * M) / Math.max(1, width(head, 1, 700)));
  centre(head, 64 + hs * 0.35, hs, 700, rgb(1, 1, 1));
  // the competition's name, then its day and organiser
  let y = 128 + 30;
  const T = wrap(L.title, 46, 3, 700);
  for (const l of T.out) { y += T.size; centre(l, y, T.size, 700); y += T.size * 0.18; }
  if (L.sub) { y += 30; centre(L.sub, y, Math.min(24, (PW - 2 * M) / Math.max(1, width(L.sub, 1, 400))), 400, rgb(0.3, 0.3, 0.3)); }
  // the code, as large as the room left allows (vector squares: sharp at any size)
  const foot = 92, room = Math.min(PW - 2 * M - 40, PH - foot - (y + 28));
  const { n, dark } = await modules(L.url), cell = room / (n + 8), size = cell * (n + 8);
  const x0 = (PW - size) / 2, top = y + 28 + (PH - foot - (y + 28) - size) / 2;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) {
    page.drawRectangle({ x: x0 + (c + 4) * cell, y: PH - top - (r + 5) * cell, width: cell + 0.05, height: cell + 0.05, color: rgb(0, 0, 0) });
  }
  // how to use it, and the address for those without a camera
  centre(t("od.qr.scan"), PH - 52, Math.min(22, (PW - 2 * M) / Math.max(1, width(t("od.qr.scan"), 1, 700))), 700);
  centre(L.url, PH - 26, Math.min(14, (PW - 2 * M) / Math.max(1, width(L.url, 1, 400))), 400, rgb(0.3, 0.3, 0.3));
  return new Blob([await pdf.save()], { type: "application/pdf" });
}

// ---- Word: the same, one page, Calibri --------------------------------------------------------------------------------------
const X = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export async function docxBlob(b) {
  const L = lines(b);
  const { zipSync, strToU8 } = await script(FFLATE, "fflate");
  const png = await qrPng(L.url);
  const run = (s, { sz, b: bold, c } = {}) => `<w:r><w:rPr>${bold ? "<w:b/><w:bCs/>" : ""}${c ? `<w:color w:val="${c}"/>` : ""}<w:sz w:val="${sz * 2}"/><w:szCs w:val="${sz * 2}"/></w:rPr><w:t xml:space="preserve">${X(s)}</w:t></w:r>`;
  const para = (body, { before = 0, after = 0, fill } = {}) => `<w:p><w:pPr>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}<w:spacing w:before="${before}" w:after="${after}"/><w:jc w:val="center"/></w:pPr>${body}</w:p>`;
  const titleSz = L.title.length > 60 ? 30 : L.title.length > 30 ? 38 : 46;
  const cm = Math.round(15 * 360000);                                    // the code 15 cm wide
  const pic = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cm}" cy="${cm}"/><wp:docPr id="1" name="QR"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="qr.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId10"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cm}" cy="${cm}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  const body = [
    para(run(t("od.qr.head").toUpperCase(), { sz: 48, b: true, c: "FFFFFF" }), { before: 240, after: 240, fill: "EE7723" }),
    para(run(L.title, { sz: titleSz, b: true }), { before: 360 }),
    L.sub ? para(run(L.sub, { sz: 22, c: "4D4D4D" }), { before: 160 }) : "",
    para(pic, { before: 360 }),
    para(run(t("od.qr.scan"), { sz: 22, b: true }), { before: 240 }),
    para(run(L.url, { sz: 13, c: "4D4D4D" }), { before: 80 }),
  ].join("");
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="851" w:bottom="567" w:left="851" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>';
  const files = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId10" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/qr.png"/></Relationships>`,
    "word/document.xml": `${HEAD}<w:document ${NS}><w:body>${body}${sect}</w:body></w:document>`,
    "word/styles.xml": `${HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
  };
  const zip = zipSync({ ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), "word/media/qr.png": png });
  return new Blob([zip], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/** The file saved on the device (an `<a download>` clicked: the app's share sheet catches it as every export). */
function save(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** The card's body for `b` ({ ev | id, name, date, organizer }): the code, its address, the two downloads. */
export async function cardHtml(b) {
  const url = liveUrl(b);
  return html`<div class="od-qr">
    <div class="od-qr-code">${raw(await qrSvg(url))}</div>
    <div class="od-qr-side">
      <p style="margin:0 0 8px">${t("od.qr.lede")}</p>
      <p style="margin:0 0 12px"><a href="${url}" target="_blank" rel="noopener">${url}</a></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-primary" data-qr="pdf">${t("od.qr.pdf")}</button>
        <button type="button" class="btn btn-primary" data-qr="docx">${t("od.qr.docx")}</button>
        <button type="button" class="btn" data-qr="copy">${t("od.qr.copy")}</button>
      </div>
      <div class="muted od-qr-msg" style="font-size:12.5px;margin-top:6px"></div>
    </div></div>`;
}

/** The card's buttons, in `root`, for `b`. */
export function bindCard(root, b) {
  root.querySelectorAll("[data-qr]").forEach((btn) => btn.addEventListener("click", async () => {
    const kind = btn.dataset.qr, msg = root.querySelector(".od-qr-msg");
    if (kind === "copy") {
      try { await navigator.clipboard.writeText(liveUrl(b)); msg.textContent = t("od.qr.copied"); } catch (e) { msg.textContent = liveUrl(b); }
      return;
    }
    btn.disabled = true; msg.textContent = t("od.qr.making");
    try {
      save(kind === "pdf" ? await pdfBlob(b) : await docxBlob(b), fileName(b, kind));
      msg.textContent = "";
    } catch (e) { msg.textContent = t("od.qr.failed"); }
    btn.disabled = false;
  }));
}

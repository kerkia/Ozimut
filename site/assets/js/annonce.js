// A race announcement (« annonce de course », owner 2026-12-05): what the organisers type in Orga's « Annonce » tab, laid out
// once (`layout`) and drawn three ways — the page's preview (HTML), a Word file (.docx, written here: a zip of a few XML parts,
// fflate vendored, no library) and a PDF (pdf-lib, vendored). The sections follow the announcements French organisers publish
// (general information, map, access, times, courses, prices, entries, results, services, contact, rules), each left out when
// empty. Its words are the site's language (t()); its logos are the organisers' own (theirs to add: no federation's logo is
// shipped with Ozimut).
import { html, raw, dateFormat } from "./util.js";
import { t, locale } from "./i18n.js";
import { FFLATE, PDFLIB } from "./vendor.js";

/** An empty announcement. */
export function empty() {
  return { v: 1, level: "", title: "", date: "", place: "", cn: "",
    org: "", roles: ["director", "referee", "controller", "setter", "gec"].map((k) => ({ label: t(`ann.role.${k}`), name: "" })),
    map: { name: "", scale: "", survey: "", mapper: "", equi: "", terrain: "" },
    access: { signs: "", gps: "", parkings: "", toStart: "", fromFinish: "" },
    times: { reception: "", start: "", close: "" },
    circuits: { comp: "", disc: "", rows: [], note: "" },
    prices: "", entries: "", results: "", services: "", contact: { name: "", email: "", phone: "" },
    rules: "", extra: "", logos: { org: null, partners: [] } };
}

const strip = (s) => String(s || "").replace(/\s*\(\d+\)\s*$/, "").trim();              // « MAREIGNER Franz (1247) » → the name
/** What Ozimut already knows of the race: the event, and in France its calendar entry (`e`: the agenda's row) and the map
 *  analysis's circuits (`courses`: [{ name, controls }]). */
export function prefill(ev, e = null, courses = []) {
  const a = empty();
  a.title = e?.manif || ev.name || "";
  a.date = ev.date || "";
  a.place = ev.place || e?.place || "";
  a.org = ev.club || e?.org || "";
  a.cn = e ? (e.cn ? "yes" : "no") : "";
  // the level: the race's own name says it first (« Régionale LD »), else the calendar's group (A championships … D district)
  const n = `${e?.manif || ""} ${ev.name || ""}`.toLowerCase(), g = String(e?.groupe || "").toLowerCase();
  const LV = [["champ", /championnat/, /groupe a\b/], ["national", /nationale/, /groupe b\b/], ["regional", /r[ée]gionale/, /groupe c\b/], ["dept", /d[ée]partementale/, /groupe d\b/]];
  const lv = LV.find(([, re]) => re.test(n)) || LV.find(([, , re]) => re.test(g));
  a.level = lv ? t(`ann.level.${lv[0]}`) : "";
  const role = (k, name) => { const r = a.roles[["director", "referee", "controller", "setter", "gec"].indexOf(k)]; if (r && name) r.name = strip(name); };
  role("referee", e?.referee || e?.delegate);
  role("controller", e?.controller);
  a.access.signs = e?.flechage || "";
  a.contact = { name: e?.contact || "", email: e?.email || "", phone: e?.phone || "" };
  a.results = ev.site || e?.site || "";
  if (e?.reg?.url) a.entries = t("ann.pre.entries", { url: e.reg.url, d: e.reg.close ? longDate(e.reg.close) : "" }).trim();
  const names = courses.length ? courses : (e?.reg?.circuits || []).map(([name]) => ({ name }));
  a.circuits.rows = names.filter((c) => c.name).map((c) => ({ name: c.name, length: "", climb: "", controls: c.controls ? String(c.controls) : "" }));
  if (a.circuits.rows.length) a.circuits.comp = String(a.circuits.rows.length);
  return a;
}

export const longDate = (iso) => (iso ? dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00`)) : "");
const lines = (s) => String(s || "").split(/\r?\n/).map((x) => x.replace(/\s+$/, "")).filter((x, i, L) => x || (i && L[i - 1]));
/** « 48.32, 2.57 » as [lat, lon], else null. */
const latLon = (s) => { const m = /(-?\d{1,2}(?:[.,]\d+))\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+))/.exec(String(s || "")); return m ? [Number(m[1].replace(",", ".")), Number(m[2].replace(",", "."))] : null; };

/** The document as blocks: { k: "head" } then sections { k: "sec", title, items: [{ label?, text, strong? }], table? }, then the
 *  partners' logos. Empty fields and sections are left out. */
export function layout(a) {
  const S = [], kv = (label, text, strong) => (String(text || "").trim() ? { label, text: String(text).trim(), strong } : null);
  const sec = (key, items, extra = {}) => { const it = items.filter(Boolean); if (it.length || extra.table || extra.box) S.push({ k: "sec", key, title: t(`ann.s.${key}`), items: it, ...extra }); };
  sec("general", [kv(t("ann.l.org"), a.org, true), ...a.roles.map((r) => kv(r.label, r.name, true))],
    a.cn ? { box: t(a.cn === "yes" ? "ann.cn.yes" : "ann.cn.no") } : {});
  const m = a.map;
  sec("map", [kv(t("ann.l.mapName"), m.name), kv(t("ann.l.scale"), m.scale), kv(t("ann.l.survey"), m.survey), kv(t("ann.l.mapper"), m.mapper),
    kv(t("ann.l.equi"), m.equi), kv(t("ann.l.terrain"), m.terrain)]);
  const x = a.access, ll = latLon(x.gps);
  sec("access", [kv(t("ann.l.signs"), x.signs), x.gps ? { label: t("ann.l.gps"), text: x.gps.trim(), href: ll ? `https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=16/${ll[0]}/${ll[1]}` : "" } : null,
    ...lines(x.parkings).map((p) => (p ? { text: p } : null)), kv(t("ann.l.toStart"), x.toStart), kv(t("ann.l.fromFinish"), x.fromFinish)]);
  const h = a.times;
  sec("times", [kv(t("ann.l.reception"), h.reception), kv(t("ann.l.start"), h.start), kv(t("ann.l.close"), h.close)]);
  const c = a.circuits, rows = (c.rows || []).filter((r) => r.name);
  sec("circuits", [kv(t("ann.l.comp"), c.comp), kv(t("ann.l.disc"), c.disc), ...lines(c.note).map((p) => (p ? { text: p } : null))],
    rows.length ? { table: { head: [t("ann.c.name"), t("ann.c.length"), t("ann.c.climb"), t("ann.c.controls")], rows: rows.map((r) => [r.name, r.length, r.climb, r.controls]) } } : {});
  const text = (key, s) => sec(key, lines(s).map((p) => (p ? { text: p } : { text: "" })));
  text("prices", a.prices);
  text("entries", a.entries);
  text("results", a.results);
  text("services", a.services);
  const k = a.contact;
  sec("contact", [k.name || k.email || k.phone ? { text: [k.name, k.email, k.phone].filter(Boolean).join("   ") } : null]);
  text("rules", a.rules);
  text("extra", a.extra);
  return S;
}
/** The heading's lines: the level band, the title, the day, the place. */
const headOf = (a) => ({ band: [t("ann.d.head"), a.level].filter(Boolean).join(" * ").toUpperCase(), title: a.title, date: longDate(a.date), place: a.place });
const URL_RE = /(https?:\/\/[^\s]+)/g;

// ---- the page's preview ---------------------------------------------------------------------------------------------------
export function previewHtml(a) {
  const hd = headOf(a), linkify = (s) => raw(String(s).split(URL_RE).map((p, i) => (i % 2 ? html`<a href="${p}" target="_blank" rel="noopener">${p}</a>` : html`${p}`)).join(""));
  return html`<article class="ann-doc">
    <header class="ann-head">${a.logos?.org ? html`<img class="ann-logo" src="${a.logos.org.data}" alt="">` : html`<span></span>`}
      <div><div class="ann-band">${hd.band}</div><h2>${hd.title}</h2><div>${hd.date}</div><div>${hd.place}</div></div></header>
    ${layout(a).map((s) => html`<section class="ann-sec ann-${s.key}"><h3>${s.title}</h3>
      ${s.box ? html`<div class="ann-box">${s.box}</div>` : ""}
      ${s.items.map((it) => (it.text === "" ? html`<div class="ann-gap"></div>` : html`<p>${it.label ? html`<b>${t("ui.colon", { a: it.label })}</b> ` : ""}${it.href ? html`<a href="${it.href}" target="_blank" rel="noopener">${it.text}</a>` : it.strong ? html`<b class="ann-val">${it.text}</b>` : linkify(it.text)}</p>`))}
      ${s.table ? html`<table class="ann-table"><thead><tr>${s.table.head.map((x) => html`<th>${x}</th>`)}</tr></thead>
        <tbody>${s.table.rows.map((r) => html`<tr>${r.map((x) => html`<td>${x}</td>`)}</tr>`)}</tbody></table>` : ""}</section>`)}
    ${a.logos?.partners?.length ? html`<footer class="ann-partners">${a.logos.partners.map((l) => html`<img src="${l.data}" alt="">`)}</footer>` : ""}
  </article>`;
}

// ---- Word ----------------------------------------------------------------------------------------------------------------
let zipP = null;
const zipLib = () => (zipP ||= new Promise((res, rej) => {
  if (window.fflate) return res(window.fflate);
  const s = document.createElement("script");
  s.src = FFLATE; s.onload = () => res(window.fflate); s.onerror = () => { zipP = null; rej(new Error("fflate")); };
  document.head.appendChild(s);
}));
const X = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ORANGE = "E8641B", INK = "222222", HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const b64 = (dataUrl) => Uint8Array.from(atob(dataUrl.split(",")[1] || ""), (c) => c.charCodeAt(0));
const extOf = (dataUrl) => (/^data:image\/jpe?g/.test(dataUrl) ? "jpeg" : "png");

export async function docxBlob(a) {
  const { zipSync, strToU8 } = await zipLib();
  const media = [], links = [];
  const rel = () => `rId${10 + media.length + links.length}`;
  const run = (text, { b, color, size, i } = {}) => `<w:r><w:rPr>${b ? "<w:b/>" : ""}${i ? "<w:i/>" : ""}${color ? `<w:color w:val="${color}"/>` : ""}${size ? `<w:sz w:val="${size}"/>` : ""}</w:rPr><w:t xml:space="preserve">${X(text)}</w:t></w:r>`;
  const link = (url, text) => { const id = rel(); links.push({ id, url }); return `<w:hyperlink r:id="${id}"><w:r><w:rPr><w:color w:val="1F5FAD"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${X(text)}</w:t></w:r></w:hyperlink>`; };
  const linked = (s, o) => String(s).split(URL_RE).map((p, i) => (i % 2 ? link(p, p) : p ? run(p, o) : "")).join("");
  const para = (body, { align, before = 0, after = 60, shade, keep } = {}) => `<w:p><w:pPr>${keep ? "<w:keepNext/>" : ""}<w:spacing w:before="${before}" w:after="${after}"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}${align ? `<w:jc w:val="${align}"/>` : ""}</w:pPr>${body}</w:p>`;
  // an image, `h` its height in cm
  const image = (l, hCm) => {
    if (!l?.data) return "";
    const id = rel(), n = media.length + 1, ext = extOf(l.data), cy = Math.round(hCm * 360000), cx = Math.round(cy * (l.w || 1) / (l.h || 1));
    media.push({ id, name: `image${n}.${ext}`, bytes: b64(l.data) });
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Image ${n}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const noBorders = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="nil"/>`).join("")}</w:tblBorders>`;
  const cell = (w, body, { shade, borders } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ""}<w:vAlign w:val="center"/></w:tcPr>${body || "<w:p/>"}</w:tc>`;
  const W = 10204;                                                     // the text's width, A4 less 2 × 1.5 cm, in twentieths of a point
  const hd = headOf(a);
  let body = `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/>${noBorders}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="2200"/><w:gridCol w:w="${W - 2200}"/></w:tblGrid><w:tr>`
    + cell(2200, para(image(a.logos?.org, 2.6)))
    + cell(W - 2200, para(run(hd.band, { b: true, color: ORANGE, size: 36 }), { align: "center", after: 80 }) + para(run(hd.title, { b: true, size: 28 }), { align: "center", after: 20 })
      + (hd.date ? para(run(hd.date, { b: true, size: 22 }), { align: "center", after: 20 }) : "") + (hd.place ? para(run(hd.place, { b: true, size: 22 }), { align: "center" }) : ""))
    + "</w:tr></w:tbl>";
  for (const s of layout(a)) {
    body += para(run(` ${s.title.toUpperCase()} `, { b: true, color: "FFFFFF", size: 22 }), { before: 240, after: 80, shade: ORANGE, keep: true });
    if (s.box) body += para(run(s.box, { b: true, color: ORANGE, size: 22 }), { after: 80 });
    for (const it of s.items) {
      if (it.text === "") { body += para("", { after: 0 }); continue; }
      const label = it.label ? run(t("ui.colon", { a: it.label }) + " ", { b: true }) : "";
      body += para(label + (it.href ? link(it.href, it.text) : it.strong ? run(it.text, { b: true, color: "1F5FAD" }) : linked(it.text)), { after: 40 });
    }
    if (s.table) {
      const n = s.table.head.length, cw = Math.floor(W / n), bd = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((x) => `<w:${x} w:val="single" w:sz="4" w:color="888888"/>`).join("")}</w:tblBorders>`;
      body += `<w:tbl><w:tblPr><w:tblW w:w="${cw * n}" w:type="dxa"/>${bd}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${s.table.head.map(() => `<w:gridCol w:w="${cw}"/>`).join("")}</w:tblGrid>`
        + `<w:tr><w:trPr><w:tblHeader/></w:trPr>${s.table.head.map((x) => cell(cw, para(run(x, { b: true }), { align: "center", after: 0 }), { shade: "F3D3BF" })).join("")}</w:tr>`
        + s.table.rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((x) => cell(cw, para(run(x || ""), { align: "center", after: 0 }))).join("")}</w:tr>`).join("") + "</w:tbl>";
    }
  }
  if (a.logos?.partners?.length) body += para(a.logos.partners.map((l) => image(l, 1.4) + run("   ")).join(""), { before: 360, align: "center" });
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const doc = `${HEAD}<w:document ${ns}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="850" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `${HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="21"/><w:color w:val="${INK}"/><w:lang w:val="${X(locale())}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const files = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${media.map((m) => `<Relationship Id="${m.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join("")}${links.map((l) => `<Relationship Id="${l.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${X(l.url)}" TargetMode="External"/>`).join("")}</Relationships>`,
    "word/document.xml": doc,
    "word/styles.xml": styles,
  };
  const zip = zipSync({ ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), ...Object.fromEntries(media.map((m) => [`word/media/${m.name}`, m.bytes])) });
  return new Blob([zip], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// ---- PDF -----------------------------------------------------------------------------------------------------------------
let pdfP = null;
const pdfLib = () => (pdfP ||= new Promise((res, rej) => {
  if (window.PDFLib) return res(window.PDFLib);
  const s = document.createElement("script");
  s.src = PDFLIB; s.onload = () => res(window.PDFLib); s.onerror = () => { pdfP = null; rej(new Error("pdf-lib")); };
  document.head.appendChild(s);
}));

export async function pdfBlob(a) {
  const { PDFDocument, StandardFonts, rgb, PDFName, PDFString } = await pdfLib();
  const pdf = await PDFDocument.create();
  const F = await pdf.embedFont(StandardFonts.Helvetica), B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const orange = rgb(0.91, 0.39, 0.106), ink = rgb(0.13, 0.13, 0.13), blue = rgb(0.12, 0.37, 0.68), white = rgb(1, 1, 1);
  // the standard fonts write WinAnsi: anything else becomes its nearest or « ? »
  const ok = new Map();
  const safe = (s) => String(s ?? "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...")
    .replace(/[   ]/g, " ").replace(/\t/g, "    ").split("").map((ch) => {
      if (!ok.has(ch)) { try { F.encodeText(ch); ok.set(ch, true); } catch (e) { ok.set(ch, false); } }
      return ok.get(ch) ? ch : "?";
    }).join("");
  const PW = 595.28, PH = 841.89, M = 42, TW = PW - 2 * M;
  let page = null, y = 0;
  const newPage = () => { page = pdf.addPage([PW, PH]); y = PH - M; };
  const need = (h) => { if (!page || y - h < M) newPage(); };
  const linkAt = (x, yy, w, h, url) => {
    const annot = pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x, yy, x + w, yy + h], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(url) } });
    const ref = pdf.context.register(annot);
    const arr = page.node.lookup(PDFName.of("Annots"));
    if (arr) arr.push(ref); else page.node.set(PDFName.of("Annots"), pdf.context.obj([ref]));
  };
  // runs [{ text, font, color, url }] laid out word by word over lines of `width`
  const flow = (runs, { size = 10, x = M, width = TW, lead = 1.32, align = "left" } = {}) => {
    const words = [];
    for (const r of runs) for (const [k, w] of safe(r.text).split(/( +)/).entries()) if (w) words.push({ ...r, text: w, space: k % 2 === 1 });
    let line = [], lw = 0;
    const flush = () => {
      while (line.length && line[line.length - 1].space) { lw -= line.pop().w; }
      need(size * lead);
      let cx = x + (align === "center" ? (width - lw) / 2 : 0);
      y -= size * lead;
      for (const w of line) {
        page.drawText(w.text, { x: cx, y: y + size * 0.25, size, font: w.font || F, color: w.color || ink });
        if (w.url && !w.space) linkAt(cx, y + size * 0.1, w.w, size, w.url);
        cx += w.w;
      }
      line = []; lw = 0;
    };
    for (const w of words) {
      w.w = (w.font || F).widthOfTextAtSize(w.text, size);
      if (!line.length && w.space) continue;
      if (lw + w.w > width && line.length) flush();
      if (!line.length && w.space) continue;
      line.push(w); lw += w.w;
    }
    if (line.length) flush();
  };
  const linkRuns = (s, o = {}) => String(s).split(URL_RE).map((p, i) => (i % 2 ? { text: p, color: blue, url: p } : { text: p, ...o })).filter((r) => r.text);
  const imageOf = async (l) => { try { return extOf(l.data) === "jpeg" ? await pdf.embedJpg(b64(l.data)) : await pdf.embedPng(b64(l.data)); } catch (e) { return null; } };

  newPage();
  const hd = headOf(a), logo = a.logos?.org ? await imageOf(a.logos.org) : null;
  const top = y;
  if (logo) { const k = Math.min(110 / logo.width, 74 / logo.height), w = logo.width * k, h = logo.height * k; page.drawImage(logo, { x: M, y: top - h, width: w, height: h }); }
  const hx = M + (logo ? 120 : 0), hw = TW - (logo ? 120 : 0);
  flow([{ text: hd.band, font: B, color: orange }], { size: 18, x: hx, width: hw, align: "center" });
  y -= 4;
  if (hd.title) flow([{ text: hd.title, font: B }], { size: 14, x: hx, width: hw, align: "center" });
  if (hd.date) flow([{ text: hd.date, font: B }], { size: 11, x: hx, width: hw, align: "center" });
  if (hd.place) flow([{ text: hd.place, font: B }], { size: 11, x: hx, width: hw, align: "center" });
  y = Math.min(y, top - (logo ? 80 : 0)) - 8;

  for (const s of layout(a)) {
    need(60);
    y -= 12;
    const title = safe(s.title.toUpperCase()), tw = B.widthOfTextAtSize(title, 11);
    page.drawRectangle({ x: M, y: y - 18, width: tw + 16, height: 18, color: orange });
    page.drawText(title, { x: M + 8, y: y - 13, size: 11, font: B, color: white });
    y -= 24;
    if (s.box) flow([{ text: s.box, font: B, color: orange }], { size: 11 });
    for (const it of s.items) {
      if (it.text === "") { y -= 6; continue; }
      const label = it.label ? [{ text: t("ui.colon", { a: it.label }) + " ", font: B }] : [];
      flow([...label, ...(it.href ? [{ text: it.text, color: blue, url: it.href }] : it.strong ? [{ text: it.text, font: B, color: blue }] : linkRuns(it.text))], { size: 10 });
    }
    if (s.table) {
      const n = s.table.head.length, cw = TW / n, rh = 16;
      const row = (cells, head) => {
        need(rh);
        if (head) page.drawRectangle({ x: M, y: y - rh, width: TW, height: rh, color: rgb(0.953, 0.827, 0.749) });
        cells.forEach((c, i) => {
          const txt = safe(c || ""), f = head ? B : F, size = 9.5;
          let w = f.widthOfTextAtSize(txt, size), shown = txt;
          while (w > cw - 6 && shown.length > 1) { shown = shown.slice(0, -1); w = f.widthOfTextAtSize(shown + "...", size); }
          if (shown !== txt) shown += "...";
          page.drawText(shown, { x: M + i * cw + (cw - f.widthOfTextAtSize(shown, size)) / 2, y: y - rh + 5, size, font: f, color: ink });
          page.drawRectangle({ x: M + i * cw, y: y - rh, width: cw, height: rh, borderColor: rgb(0.55, 0.55, 0.55), borderWidth: 0.5 });
        });
        y -= rh;
      };
      y -= 4;
      row(s.table.head, true);
      for (const r of s.table.rows) row(r, false);
    }
  }
  const partners = [];
  for (const l of a.logos?.partners || []) { const im = await imageOf(l); if (im) partners.push(im); }
  if (partners.length) {
    const h = 36, gap = 14;
    need(h + 24);
    y -= 20;
    // in rows, each centred
    const sized = partners.map((im) => { const k = Math.min(140 / im.width, h / im.height); return { im, w: im.width * k, ih: im.height * k }; });
    const rows = [[]];
    let rw = 0;
    for (const s of sized) { if (rw + s.w > TW && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push(s); rw += s.w + gap; }
    rows.forEach((row, r) => {
      if (r) { y -= h + gap; need(h); }
      let x = M + (TW - (row.reduce((n, s) => n + s.w, 0) + gap * (row.length - 1))) / 2;
      for (const s of row) { page.drawImage(s.im, { x, y: y - h + (h - s.ih) / 2, width: s.w, height: s.ih }); x += s.w + gap; }
    });
    y -= h;
  }
  return new Blob([await pdf.save()], { type: "application/pdf" });
}

/** The file saved on the device (an `<a download>` clicked: the app's share sheet catches it as every export). */
export function save(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

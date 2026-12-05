// A small rich-text field (owner, 2026-12-05: the race announcement's long texts need bold, italic, underline, a colour, a size,
// as organisers write them in Word): a toolbar over a contenteditable box, read back as paragraphs
// [{ al, ind, box, r: [{ t, b, i, u, c, s }] }] (../annonce.js draws them in the PDF and the Word file). Nothing else is kept:
// what is pasted keeps its bold, italic, underline, colour and size, the rest is dropped.
import { html, raw, $, $$ } from "./util.js";
import { t } from "./i18n.js";

const X = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const hex = (css) => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(css || "");
  if (m) return m[4] === "0" ? "" : [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const h = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(css || "");
  return h ? (h[1].length === 3 ? h[1].split("").map((c) => c + c).join("") : h[1]).toUpperCase() : "";
};
const pt = (css) => { const m = /^([\d.]+)(pt|px)$/.exec(css || ""); return m ? Math.round((m[2] === "px" ? +m[1] * 0.75 : +m[1]) * 2) / 2 : 0; };

/** Paragraphs as the box's HTML. */
function toHtml(paras) {
  const P = paras?.length ? paras : [{ r: [] }];
  return P.map((p) => {
    if (p.img?.data) return `<div data-img="1" style="text-align:${{ center: "center", right: "right" }[p.al] || "left"}${p.ind ? `;margin-left:${p.ind}pt` : ""}"><img src="${X(p.img.data)}" data-w="${p.img.w || 0}" data-h="${p.img.h || 0}" style="height:${p.img.ht || 54}pt" alt=""></div>`;
    const st = `${p.al && p.al !== "left" ? `text-align:${p.al === "both" ? "justify" : p.al};` : ""}${p.ind ? `margin-left:${p.ind}pt;` : ""}`;
    const inner = (p.r || []).map((r) => {
      const s = `${r.b ? "font-weight:700;" : ""}${r.i ? "font-style:italic;" : ""}${r.u ? "text-decoration:underline;" : ""}${r.c && r.c !== "000000" ? `color:#${r.c};` : ""}${r.s ? `font-size:${r.s}pt;` : ""}`;
      const txt = X(r.t).replace(/ {2}/g, "  ");
      return s ? `<span style="${s}">${txt}</span>` : txt;
    }).join("") || "<br>";
    return `<div${st ? ` style="${st}"` : ""}${p.box ? ' data-box="1"' : ""}>${inner}</div>`;
  }).join("");
}

/** The box's content as paragraphs. */
function read(box) {
  const out = [];
  let cur = null;
  const start = (el) => {
    const s = el?.style || {};
    const al = { center: "center", right: "right", justify: "both" }[s.textAlign] || "left";
    cur = { al, ind: pt(s.marginLeft) || 0, box: el?.dataset?.box === "1", r: [] };
    out.push(cur);
  };
  const add = (text, st) => {
    if (!cur) start(null);
    const r = { t: text.replace(/ /g, " ") };
    if (st.b) r.b = true; if (st.i) r.i = true; if (st.u) r.u = true; if (st.c && st.c !== "000000") r.c = st.c; if (st.s && st.s !== 10) r.s = st.s;
    const last = cur.r[cur.r.length - 1];
    if (last && ["b", "i", "u", "c", "s"].every((k) => last[k] === r[k])) last.t += r.t; else cur.r.push(r);
  };
  const walk = (node, st, blockEl) => {
    for (const n of node.childNodes) {
      if (n.nodeType === 3) { if (n.nodeValue) add(n.nodeValue.replace(/[\r\n]+/g, " "), st); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === "BR") { if (n.nextSibling) start(blockEl); continue; }   // a block's last <br> only keeps an empty line open
      if (tag === "IMG") {
        const src = n.getAttribute("src") || "";
        if (/^data:image\//.test(src)) {
          const s = blockEl?.style || {};
          if (cur && !cur.r.length && out[out.length - 1] === cur) out.pop();   // the block opened for the picture
          out.push({ al: { center: "center", right: "right" }[s.textAlign] || "left", ind: pt(s.marginLeft) || 0, r: [],
            img: { data: src, w: +n.dataset.w || n.naturalWidth || 1, h: +n.dataset.h || n.naturalHeight || 1, ht: pt(n.style.height) || 54 } });
          cur = null;
        }
        continue;
      }
      const block = /^(DIV|P|LI|H\d|BLOCKQUOTE|UL|OL|TABLE|TR)$/.test(tag);
      const s = n.style, c = { ...st };
      if (/^(B|STRONG)$/.test(tag) || +s.fontWeight >= 600 || s.fontWeight === "bold") c.b = true;
      if (s.fontWeight === "normal" || +s.fontWeight && +s.fontWeight < 600) c.b = false;
      if (/^(I|EM)$/.test(tag) || s.fontStyle === "italic") c.i = true;
      if (s.fontStyle === "normal") c.i = false;
      if (tag === "U" || /underline/.test(s.textDecoration || s.textDecorationLine || "")) c.u = true;
      if (tag === "FONT" && n.getAttribute("color")) c.c = hex(n.getAttribute("color")) || c.c;
      if (s.color) c.c = hex(s.color) || c.c;
      if (s.fontSize) c.s = pt(s.fontSize) || c.s;
      if (block) { start(n); walk(n, c, n); cur = null; }
      else walk(n, c, blockEl);
    }
  };
  walk(box, { b: false, i: false, u: false, c: "", s: 0 }, null);
  // the empty paragraph a box always keeps
  while (out.length && !out[out.length - 1].img && !out[out.length - 1].r.some((r) => r.t.trim())) out.pop();
  return out.map((p) => ({ ...p, r: p.r.filter((r) => r.t) }));
}

/** A rich field in `host`: { get() → paragraphs }. */
export function richField(host, paras, { colors, sizes, rows = 5, onImage }) {
  const sw = (c) => html`<button type="button" class="rt-sw" data-color="${c}" style="background:#${c}" title="#${c}"></button>`;
  host.innerHTML = html`<div class="rt">
    <div class="rt-bar" role="toolbar">
      <button type="button" class="btn btn-sm" data-cmd="bold" title="${t("rt.bold")}"><b>${t("rt.boldKey")}</b></button>
      <button type="button" class="btn btn-sm" data-cmd="italic" title="${t("rt.italic")}"><i>${t("rt.italicKey")}</i></button>
      <button type="button" class="btn btn-sm" data-cmd="underline" title="${t("rt.underline")}"><u>${t("rt.underlineKey")}</u></button>
      <span class="rt-sws" title="${t("rt.color")}">${colors.map(sw)}</span>
      <select class="rt-size" title="${t("rt.size")}"><option value="">${t("rt.size")}</option>${sizes.map((s) => html`<option value="${s}">${s} pt</option>`)}</select>
      <span class="rt-sep"></span>
      <button type="button" class="btn btn-sm" data-al="left" title="${t("rt.left")}">⇐</button>
      <button type="button" class="btn btn-sm" data-al="center" title="${t("rt.center")}">≡</button>
      <button type="button" class="btn btn-sm" data-al="both" title="${t("rt.justify")}">☰</button>
      <button type="button" class="btn btn-sm" data-ind="-1" title="${t("rt.outdent")}">⇤</button>
      <button type="button" class="btn btn-sm" data-ind="1" title="${t("rt.indent")}">⇥</button>
      <button type="button" class="btn btn-sm" data-boxp title="${t("rt.box")}">▭</button>
      <button type="button" class="btn btn-sm" data-clear title="${t("rt.clear")}">✕</button>
      ${onImage ? html`<span class="rt-sep"></span><label class="btn btn-sm" title="${t("rt.image")}">🖼<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-imgfile hidden></label>
        <button type="button" class="btn btn-sm" data-imgsz="-1" title="${t("rt.smaller")}" hidden>−</button><button type="button" class="btn btn-sm" data-imgsz="1" title="${t("rt.bigger")}" hidden>+</button>` : ""}
    </div>
    <div class="rt-box" contenteditable="true" spellcheck="true" style="min-height:${rows * 1.4}em">${raw(toHtml(paras))}</div></div>`;
  const box = $(".rt-box", host);
  let saved = null;
  const keepSel = () => { const s = getSelection(); if (s.rangeCount && box.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
  const back = () => { box.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
  box.addEventListener("keyup", keepSel); box.addEventListener("mouseup", keepSel); box.addEventListener("blur", keepSel);
  box.addEventListener("focus", () => { try { document.execCommand("defaultParagraphSeparator", false, "div"); } catch (e) { /* older browsers */ } });
  // every line in a block of its own, so that its alignment, indent and frame hold
  const wrapLoose = () => {
    const loose = [...box.childNodes].filter((n) => n.nodeType === 3 ? n.nodeValue.trim() : n.nodeType === 1 && !/^(DIV|P)$/.test(n.tagName) && n.tagName !== "BR");
    if (!loose.length) return;
    const d = document.createElement("div");
    loose[0].before(d);
    for (const n of loose) d.appendChild(n);
  };
  const blocks = () => {
    wrapLoose();
    const s = getSelection();
    const all = $$(":scope > div, :scope > p", box);
    if (!s.rangeCount) return [];
    const r = s.getRangeAt(0);
    return all.filter((d) => r.intersectsNode(d));
  };
  const cmd = (c, v) => { back(); document.execCommand("styleWithCSS", false, true); document.execCommand(c, false, v); keepSel(); };
  $$("[data-cmd]", host).forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); cmd(b.dataset.cmd); }));
  $$("[data-color]", host).forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); cmd("foreColor", `#${b.dataset.color}`); }));
  $(".rt-size", host).addEventListener("change", (e) => {
    const v = e.target.value;
    e.target.value = "";
    if (!v) return;
    back();
    document.execCommand("styleWithCSS", false, false);
    document.execCommand("fontSize", false, "7");
    for (const f of $$('font[size="7"]', box)) { const sp = document.createElement("span"); sp.style.fontSize = `${v}pt`; while (f.firstChild) sp.appendChild(f.firstChild); f.replaceWith(sp); }
    for (const s of $$("span", box)) if (/xxx-large/.test(s.style.fontSize)) s.style.fontSize = `${v}pt`;
    keepSel();
  });
  $$("[data-al]", host).forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); back(); for (const d of blocks()) d.style.textAlign = { left: "", center: "center", both: "justify" }[b.dataset.al]; }));
  $$("[data-ind]", host).forEach((b) => b.addEventListener("mousedown", (e) => { e.preventDefault(); back(); for (const d of blocks()) { const v = Math.max(0, Math.min(240, (pt(d.style.marginLeft) || 0) + 18 * +b.dataset.ind)); d.style.marginLeft = v ? `${v}pt` : ""; } }));
  $("[data-boxp]", host).addEventListener("mousedown", (e) => { e.preventDefault(); back(); const B = blocks(), on = !B.every((d) => d.dataset.box === "1"); for (const d of B) { if (on) d.dataset.box = "1"; else delete d.dataset.box; } });
  $("[data-clear]", host).addEventListener("mousedown", (e) => { e.preventDefault(); cmd("removeFormat"); });
  // a picture: inserted in a paragraph of its own (right-aligned, as a label's logo), chosen by a click, made larger or smaller
  let selImg = null;
  const pick = (im) => {
    for (const x of $$("img.sel", box)) x.classList.toggle("sel", false);
    selImg = im;
    if (im) { im.classList.add("sel"); const r = document.createRange(); r.selectNodeContents(im.parentElement); const s = getSelection(); s.removeAllRanges(); s.addRange(r); saved = r.cloneRange(); }
    for (const b of $$("[data-imgsz]", host)) b.hidden = !im;
  };
  box.addEventListener("click", (e) => pick(e.target.tagName === "IMG" ? e.target : null));
  $$("[data-imgsz]", host).forEach((b) => b.addEventListener("mousedown", (e) => {
    e.preventDefault();
    if (!selImg?.isConnected) return pick(null);
    selImg.style.height = `${Math.max(16, Math.min(200, (pt(selImg.style.height) || 54) + 10 * +b.dataset.imgsz))}pt`;
  }));
  $("[data-imgfile]", host)?.addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const l = await onImage(f).catch(() => null);
    if (!l) return;
    back();
    const d = document.createElement("div");
    d.dataset.img = "1"; d.style.textAlign = "right";
    const im = document.createElement("img");
    im.src = l.data; im.dataset.w = l.w; im.dataset.h = l.h; im.style.height = "54pt"; im.alt = "";
    d.appendChild(im);
    const at = blocks()[0];
    if (at) at.after(d); else box.appendChild(d);
    pick(im);
  });
  // what is pasted: its text and simple marks only
  box.addEventListener("paste", (e) => {
    const h = e.clipboardData?.getData("text/html"), txt = e.clipboardData?.getData("text/plain");
    e.preventDefault();
    if (h) {
      const tmp = document.createElement("div");
      tmp.innerHTML = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "");
      document.execCommand("insertHTML", false, toHtml(read(tmp)));
    } else if (txt) document.execCommand("insertText", false, txt);
  });
  return { get: () => read(box), el: box };
}

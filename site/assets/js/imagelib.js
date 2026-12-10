// « Mes images » (owner, 2026-12-10): the account's library of images it places on its maps — partners' and sponsors' logos
// above all —, kept by /api/images (functions/api/images/[[path]].js; contract docs/images/design.md). One module for every
// tool: `pick` (the picker: a file from the computer or images of the library) for Compoz's « Image », the announcement's
// partners and Carto's layout logos; `manage` (the library's own page) for Réglages › « Mes images ».
// The library keeps PNG and JPEG only: WebP, GIF, BMP and SVG are turned into PNG here before they are sent (an SVG at 600 dpi).
import { esc, fileAccept } from "./util.js";
import { t, loadArea } from "./i18n.js";
import { confirmBox, alertBox } from "./askbox.js";

const API = "/api/images";
const MAX_BYTES = 2 * 1024 * 1024;
export const ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg";
const ready = () => loadArea("imagelib");

let cache = null;                              // the list, for the visit (dropped by every change)
export async function list(force = false) {
  if (cache && !force) return cache;
  const r = await fetch(API, { headers: { Accept: "application/json" } });
  if (!r.ok) throw Object.assign(new Error("load"), { status: r.status });
  cache = (await r.json()).items || [];
  return cache;
}
export const fileUrl = (it) => `${API}/${encodeURIComponent(it.id)}?v=${it.v || 1}`;
/** The printed width's resolution: dots per inch at its default width. */
export const dpiOf = (w, mm) => (mm > 0 ? Math.round(w / (mm / 25.4)) : 0);

/** A file read for the library: { blob (PNG or JPEG), type, w, h, name } — other formats drawn into a PNG. */
export async function prepare(file) {
  const name = String(file.name || "image").replace(/\.[a-z0-9]{2,4}$/i, "").slice(0, 120);
  const isSvg = /svg/i.test(file.type) || /\.svg$/i.test(file.name || "");
  const keep = /^image\/(png|jpeg)$/i.test(file.type) || /\.(png|jpe?g)$/i.test(file.name || "");
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    let w = img.naturalWidth, h = img.naturalHeight;
    if (isSvg) {
      // drawn at 600 dpi from the drawing's own width in mm, cm or inches; else its size as 96 dpi pixels
      const text = await file.text();
      const sz = svgSize(text) || { w: w || 300, h: h || 300, unit: "px" };
      const k = sz.unit === "mm" ? 600 / 25.4 : sz.unit === "cm" ? 6000 / 25.4 : sz.unit === "in" ? 600 : 600 / 96;
      let W = sz.w * k, H = sz.h * k;
      const cap = 4000 / Math.max(W, H);
      if (cap < 1) { W *= cap; H *= cap; }
      w = Math.max(1, Math.round(W)); h = Math.max(1, Math.round(H));
      return { blob: await toPng(img, w, h), type: "image/png", w, h, name };
    }
    if (!w || !h) throw new Error("read");
    if (keep && file.size <= MAX_BYTES) return { blob: file, type: /png/i.test(file.type) || /\.png$/i.test(file.name) ? "image/png" : "image/jpeg", w, h, name };
    // another format, or a file over 2 MB: a PNG (a JPEG stays a JPEG), made smaller until it fits
    const jpeg = /jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name || "");
    for (let s = 1; s > 0.05; s *= 0.75) {
      const W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
      const blob = jpeg ? await toBlob(img, W, H, "image/jpeg", 0.9) : await toPng(img, W, H);
      if (blob.size <= MAX_BYTES) return { blob, type: jpeg ? "image/jpeg" : "image/png", w: W, h: H, name };
    }
    throw new Error("size");
  } finally { URL.revokeObjectURL(url); }
}
function svgSize(text) {
  const m = /<svg\b[^>]*>/i.exec(text);
  if (!m) return null;
  const at = (k) => new RegExp(`\\s${k}\\s*=\\s*["']\\s*([\\d.]+)\\s*(mm|cm|in|px|pt)?`, "i").exec(m[0]);
  const W = at("width"), H = at("height");
  if (W && H) {
    let u = (W[2] || "px").toLowerCase(), w = Number(W[1]), h = Number(H[1]);
    if (u === "pt") { w /= 72; h /= 72; u = "in"; }
    return { w, h, unit: u };
  }
  const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(m[0]);
  return vb ? { w: Number(vb[1]), h: Number(vb[2]), unit: "px" } : null;
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("read")); i.src = src; });
const toPng = (img, w, h) => toBlob(img, w, h, "image/png");
function toBlob(img, w, h, type, q) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); }
  g.drawImage(img, 0, 0, w, h);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("read"))), type, q));
}

async function send(method, path, p, extra = {}) {
  const r = await fetch(path, { method, body: p.blob, headers: { "Content-Type": p.type, "X-Name": encodeURIComponent(p.name || ""),
    "X-Width": String(p.w), "X-Height": String(p.h), ...extra } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "server"), { status: r.status });
  cache = null;
  return j.item;
}
/** A file added to the library -> its item. */
export async function add(file, { mm } = {}) { const p = await prepare(file); return send("POST", API, p, mm ? { "X-Mm": String(mm) } : {}); }
/** Another file for an image (its name and default width kept). */
export async function replace(id, file) { const p = await prepare(file); return send("PUT", `${API}/${encodeURIComponent(id)}`, { ...p, name: "" }); }
async function jsonCall(method, path, body) {
  const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "server"), { status: r.status });
  cache = null;
  return j;
}
export const update = (id, patch) => jsonCall("PATCH", `${API}/${encodeURIComponent(id)}`, patch).then((j) => j.item);
export const remove = (id) => jsonCall("DELETE", `${API}/${encodeURIComponent(id)}`);
export const reorder = (ids) => jsonCall("PUT", `${API}/order`, { ids }).then((j) => j.items);

/** An image's bytes, for the tool that places it: { name, type, format ("png" | "jpeg"), w, h, mm, bytes, data (base64), lib }. */
export async function load(it) {
  const r = await fetch(fileUrl(it));
  if (!r.ok) throw new Error("load");
  const bytes = new Uint8Array(await r.arrayBuffer());
  return { name: it.name, type: it.type, format: it.type === "image/png" ? "png" : "jpeg", w: it.w, h: it.h, mm: it.mm, bytes, data: b64(bytes), lib: { id: it.id, v: it.v || 1 } };
}
async function fromPrepared(p, mm = 25) {
  const bytes = new Uint8Array(await p.blob.arrayBuffer());
  return { name: p.name, type: p.type, format: p.type === "image/png" ? "png" : "jpeg", w: p.w, h: p.h, mm, bytes, data: b64(bytes), lib: null };
}
export function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const errText = (e) => (e?.message === "size" || e?.status === 413 ? t("il.err.size") : e?.message === "read" || e?.status === 415 ? t("il.err.read")
  : e?.status === 409 && e?.message === "full" ? t("il.err.full") : e?.status === 429 ? t("il.err.rate") : t("il.err.server"));

// ---- the picker ---------------------------------------------------------------------------------------------------------------
/**
 * The picker: « Parcourir… » or a file dropped, and the library's images. Resolves with the images chosen, loaded (see `load`),
 * in the order clicked, or null when given up. opts: { multiple (true), ok (the confirming button's words), title }.
 */
export async function pick(opts = {}) {
  await ready();
  const multiple = opts.multiple !== false;
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "il-dlg";
    d.innerHTML = `<form method="dialog" class="il-form">
      <h2 class="il-title">${esc(opts.title || t("il.pick.title"))}</h2>
      <div class="il-drop" tabindex="-1">
        <button type="button" class="btn btn-primary il-browse">${esc(t("il.pick.browse"))}</button>
        <span class="il-drop-hint">${esc(t("il.pick.drop"))}</span>
        <label class="il-keep"><input type="checkbox" class="il-keep-box" checked> ${esc(t("il.pick.keep"))}</label>
        <input type="file" class="il-file" hidden ${multiple ? "multiple" : ""} accept="${esc(fileAccept(ACCEPT))}">
      </div>
      <p class="il-status muted" aria-live="polite"></p>
      <h3 class="il-sub">${esc(t("il.pick.library"))}</h3>
      <div class="il-grid" role="listbox" ${multiple ? 'aria-multiselectable="true"' : ""}><p class="muted">${esc(t("il.loading"))}</p></div>
      <div class="il-foot">
        <a class="il-manage" href="#/reglages?onglet=images" target="_blank" rel="noopener">${esc(t("il.pick.manage"))}</a>
        <span class="il-count muted"></span>
        <button type="button" class="btn il-cancel">${esc(t("dlg.cancel"))}</button>
        <button type="button" class="btn btn-primary il-ok" disabled>${esc(opts.ok || t("il.pick.ok"))}</button>
      </div></form>`;
    const $ = (s) => d.querySelector(s);
    const grid = $(".il-grid"), status = $(".il-status"), okBtn = $(".il-ok");
    let items = [], temp = [], chosen = [], busy = false, done = false;
    const finish = (v) => { if (done) return; done = true; try { d.close(); } catch (e) { /* closed */ } d.remove(); resolve(v); };
    const key = (x) => (x.temp ? `t${x.tid}` : x.id);
    const draw = () => {
      const all = [...temp, ...items];
      grid.innerHTML = all.length ? all.map((x) => {
        const k = key(x), n = chosen.indexOf(k);
        const src = x.temp ? x.url : fileUrl(x);
        return `<button type="button" class="il-card${n >= 0 ? " on" : ""}" role="option" aria-selected="${n >= 0}" data-k="${esc(k)}" title="${esc(x.name)}">
          <span class="il-thumb"><img src="${esc(src)}" alt="" loading="lazy"></span>
          <span class="il-name">${esc(x.name)}</span>
          <span class="il-meta">${x.temp ? esc(t("il.pick.notKept")) : esc(t("il.mm", { mm: x.mm }))}</span>
          ${multiple && n >= 0 ? `<span class="il-n">${n + 1}</span>` : ""}</button>`;
      }).join("") : `<p class="muted">${esc(t("il.empty"))}</p>`;
      okBtn.disabled = !chosen.length || busy;
      $(".il-count").textContent = multiple && chosen.length ? t("il.pick.chosen", { n: chosen.length }) : "";
    };
    const toggle = (k) => {
      const i = chosen.indexOf(k);
      if (multiple) { if (i >= 0) chosen.splice(i, 1); else chosen.push(k); }
      else chosen = i >= 0 ? [] : [k];
      draw();
    };
    grid.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) toggle(b.dataset.k); });
    grid.addEventListener("dblclick", (e) => { const b = e.target.closest("[data-k]"); if (b && !busy) { if (!chosen.includes(b.dataset.k)) toggle(b.dataset.k); confirm(); } });
    let tid = 0;
    const takeFiles = async (files) => {
      files = [...files].filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name));
      if (!files.length) return;
      busy = true; draw();
      const keep = $(".il-keep-box").checked;
      let n = 0;
      for (const f of files) {
        status.textContent = t("il.pick.reading", { name: f.name });
        try {
          if (keep) { const it = await add(f); items.push(it); chosen = multiple ? [...chosen, it.id] : [it.id]; }
          else { const p = await prepare(f); const x = { temp: true, tid: ++tid, name: p.name, p, url: URL.createObjectURL(p.blob) }; temp.unshift(x); chosen = multiple ? [...chosen, key(x)] : [key(x)]; }
          n++;
        } catch (e) { await alertBox(t("il.err.file", { name: f.name, err: errText(e) })); }
      }
      busy = false;
      status.textContent = n ? (keep ? t("il.pick.added", { n }) : "") : "";
      draw();
    };
    const fileIn = $(".il-file");
    $(".il-browse").addEventListener("click", () => fileIn.click());
    fileIn.addEventListener("change", () => { takeFiles(fileIn.files); fileIn.value = ""; });
    const drop = $(".il-drop");
    d.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
    d.addEventListener("dragleave", (e) => { if (e.target === d) drop.classList.remove("over"); });
    d.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); takeFiles(e.dataTransfer?.files || []); });
    $(".il-cancel").addEventListener("click", () => finish(null));
    d.addEventListener("cancel", (e) => { e.preventDefault(); finish(null); });
    const confirm = async () => {
      if (!chosen.length || busy) return;
      busy = true; draw(); status.textContent = t("il.loading");
      try {
        const out = [];
        for (const k of chosen) {
          const x = [...temp, ...items].find((y) => key(y) === k);
          if (!x) continue;
          out.push(x.temp ? await fromPrepared(x.p) : await load(x));
        }
        temp.forEach((x) => URL.revokeObjectURL(x.url));
        finish(out);
      } catch (e) { busy = false; status.textContent = errText(e); draw(); }
    };
    okBtn.addEventListener("click", confirm);
    document.body.append(d);
    try { d.showModal(); } catch (e) { d.setAttribute("open", ""); }
    list(true).then((l) => { items = [...l]; draw(); })
      .catch((e) => { grid.innerHTML = `<p class="muted">${esc(e.status === 401 ? t("il.err.login") : t("il.err.load"))}</p>`; });
  });
}

// ---- the library's own page (Réglages › « Mes images ») --------------------------------------------------------------------------
/** Draws the library in `host`: add, rename, default width, replace, delete, order by dragging. */
export async function manage(host) {
  await ready();
  host.innerHTML = `<div class="il-man">
    <div class="il-drop il-man-add" tabindex="-1">
      <button type="button" class="btn btn-primary il-browse">${esc(t("il.man.add"))}</button>
      <span class="il-drop-hint">${esc(t("il.pick.drop"))}</span>
      <input type="file" class="il-file" hidden multiple accept="${esc(fileAccept(ACCEPT))}">
      <input type="file" class="il-repl" hidden accept="${esc(fileAccept(ACCEPT))}">
    </div>
    <p class="il-status muted" aria-live="polite"></p>
    <div class="il-list"><p class="muted">${esc(t("il.loading"))}</p></div></div>`;
  const $ = (s) => host.querySelector(s);
  const box = $(".il-list"), status = $(".il-status");
  let items = [];
  const draw = () => {
    box.innerHTML = items.length ? items.map((x, i) => {
      const dpi = dpiOf(x.w, x.mm);
      return `<div class="il-row" draggable="true" data-id="${esc(x.id)}">
        <span class="il-grip" title="${esc(t("il.man.drag"))}" aria-hidden="true">⋮⋮</span>
        <span class="il-thumb"><img src="${esc(fileUrl(x))}" alt="" loading="lazy"></span>
        <label class="il-field il-fname"><span>${esc(t("il.man.name"))}</span><input type="text" maxlength="120" data-f="name" value="${esc(x.name)}"></label>
        <label class="il-field il-fmm"><span>${esc(t("il.man.mm"))}</span><input type="number" min="2" max="400" step="0.5" data-f="mm" value="${esc(x.mm)}"></label>
        <span class="il-info muted">${esc(t("il.man.px", { w: x.w, h: x.h }))}<br><span class="${dpi < 200 ? "il-low" : ""}">${esc(t("il.man.dpi", { dpi }))}</span></span>
        <span class="il-acts">
          <button type="button" class="btn btn-sm" data-a="up" ${i ? "" : "disabled"} title="${esc(t("il.man.up"))}" aria-label="${esc(t("il.man.up"))}">▲</button>
          <button type="button" class="btn btn-sm" data-a="down" ${i < items.length - 1 ? "" : "disabled"} title="${esc(t("il.man.down"))}" aria-label="${esc(t("il.man.down"))}">▼</button>
          <button type="button" class="btn btn-sm" data-a="replace">${esc(t("il.man.replace"))}</button>
          <button type="button" class="btn btn-sm il-del" data-a="del">${esc(t("il.man.del"))}</button></span></div>`;
    }).join("") : `<p class="muted">${esc(t("il.empty"))}</p>`;
  };
  const reload = async () => { items = [...(await list(true))]; draw(); };
  const fail = (e) => { status.textContent = errText(e); };
  const fileIn = $(".il-file"), repl = $(".il-repl");
  let replId = null;
  const takeFiles = async (files) => {
    files = [...files].filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name));
    let n = 0;
    for (const f of files) {
      status.textContent = t("il.pick.reading", { name: f.name });
      try { items.push(await add(f)); n++; draw(); } catch (e) { await alertBox(t("il.err.file", { name: f.name, err: errText(e) })); }
    }
    status.textContent = n ? t("il.pick.added", { n }) : "";
  };
  $(".il-browse").addEventListener("click", () => fileIn.click());
  fileIn.addEventListener("change", () => { takeFiles(fileIn.files); fileIn.value = ""; });
  const drop = $(".il-man-add");
  host.addEventListener("dragover", (e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); drop.classList.add("over"); } });
  host.addEventListener("dragleave", (e) => { if (!host.contains(e.relatedTarget)) drop.classList.remove("over"); });
  host.addEventListener("drop", (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); drop.classList.remove("over"); takeFiles(e.dataTransfer.files); });
  repl.addEventListener("change", async () => {
    const f = repl.files[0]; repl.value = "";
    if (!f || !replId) return;
    status.textContent = t("il.pick.reading", { name: f.name });
    try { const it = await replace(replId, f); items = items.map((x) => (x.id === it.id ? it : x)); draw(); status.textContent = t("il.man.replaced"); } catch (e) { fail(e); }
  });
  box.addEventListener("change", async (e) => {
    const inp = e.target.closest("[data-f]"), row = e.target.closest("[data-id]");
    if (!inp || !row) return;
    const patch = inp.dataset.f === "mm" ? { mm: Number(inp.value) } : { name: inp.value };
    try { const it = await update(row.dataset.id, patch); items = items.map((x) => (x.id === it.id ? it : x)); draw(); status.textContent = t("il.man.saved"); } catch (err) { fail(err); }
  });
  const move = async (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    const [x] = items.splice(from, 1); items.splice(to, 0, x); draw();
    try { items = [...(await reorder(items.map((y) => y.id)))]; draw(); } catch (e) { fail(e); }
  };
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"), row = e.target.closest("[data-id]");
    if (!b || !row) return;
    const id = row.dataset.id, i = items.findIndex((x) => x.id === id), it = items[i];
    if (b.dataset.a === "up") move(i, i - 1);
    else if (b.dataset.a === "down") move(i, i + 1);
    else if (b.dataset.a === "replace") { replId = id; repl.click(); }
    else if (b.dataset.a === "del") {
      if (!(await confirmBox(t("il.man.delAsk", { name: it.name }), { ok: t("il.man.del") }))) return;
      try { await remove(id); items = items.filter((x) => x.id !== id); draw(); } catch (err) { fail(err); }
    }
  });
  let dragId = null;
  box.addEventListener("dragstart", (e) => { const r = e.target.closest?.("[data-id]"); if (!r || e.target.closest("input")) return; dragId = r.dataset.id; r.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
  box.addEventListener("dragend", () => { dragId = null; box.querySelectorAll(".dragging, .drop-before").forEach((x) => x.classList.remove("dragging", "drop-before")); });
  box.addEventListener("dragover", (e) => {
    if (!dragId) return;
    e.preventDefault();
    box.querySelectorAll(".drop-before").forEach((x) => x.classList.remove("drop-before"));
    e.target.closest?.("[data-id]")?.classList.add("drop-before");
  });
  box.addEventListener("drop", (e) => {
    if (!dragId) return;
    e.preventDefault(); e.stopPropagation();
    const over = e.target.closest?.("[data-id]");
    const from = items.findIndex((x) => x.id === dragId), to = over ? items.findIndex((x) => x.id === over.dataset.id) : items.length - 1;
    dragId = null;
    move(from, to > from ? to - 1 : to);
  });
  try { await reload(); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.status === 401 ? t("il.err.login") : t("il.err.load"))}</p>`; }
}

// Club sites' builder: an image sent to the site's library (docs/sites/design.md « Storage »: ≤ 8 MB, made ≤ 2 400 px here,
// its thumbnail made here too). The image picker the forms use (a block's image, an article's cover, a logo).

import { html, raw } from "../util.js";
import { t } from "../i18n.js";
import { sites, errText, imgUrl } from "./api.js";
import { dialog, toast, ic, mb } from "./ui.js";
import { bar } from "../waitbar.js";
import { ART } from "../sitekit/schema.js";

export const MAX_PX = 2400, MAX_BYTES = 8 * 1048576;
export const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("canvas"))), type, q));

async function decode(file) {
  if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (e) { /* below */ } }
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

/** The file made ready: ≤ 2 400 px on its longer side (WebP, else JPEG; transparency kept in WebP or PNG), its thumbnail. */
export async function prepare(file) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw Object.assign(new Error("type"), { code: "type" });
  const { sha256, thumbnail } = await import("../trace/mymaps.js");      // (« Mes cartes »' helpers, loaded when an image comes)
  const im = await decode(file);
  const w = im.width, h = im.height, k = Math.min(1, MAX_PX / Math.max(w, h));
  let blob = file;
  if (k < 1 || file.type === "image/gif" || file.size > MAX_BYTES) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(im, 0, 0, c.width, c.height);
    const webp = await toBlob(c, "image/webp", 0.86).catch(() => null);
    blob = webp && webp.type === "image/webp" ? webp : file.type === "image/png" ? await toBlob(c, "image/png") : await toBlob(c, "image/jpeg", 0.86);
  }
  if (blob.size > MAX_BYTES) throw Object.assign(new Error("big"), { code: "too_big" });
  const thumb = await thumbnail(im);
  return { blob, thumb, w: Math.round(w * k), h: Math.round(h * k), sha: await sha256(blob) };
}

/** One image sent: { sha, ref, w, h, … } (the server's answer, the ref "img:<sha>"). */
export async function uploadImage(S, file, meta = {}) {
  const p = await prepare(file);
  const j = await sites.upload(S.key, p.blob, p.thumb, { w: p.w, h: p.h, ...meta });
  const sha = j.img?.sha || p.sha;
  const item = { sha, w: p.w, h: p.h, size: p.blob.size, alt: meta.alt || "", credit: meta.credit || "", minors: !!meta.minors, at: new Date().toISOString(), ...(j.img || {}) };
  if (S.media) S.media = [item, ...S.media.filter((m) => m.sha !== sha)];
  if (j.quota) S.quota = j.quota;
  S.emit("media", item);
  return { ...item, ref: `img:${sha}` };
}

/** Files sent one after the other, the box showing how far: the items sent. */
export async function uploadFiles(S, files, box) {
  const done = [];
  let i = 0;
  for (const f of files) {
    i++;
    if (box) box.innerHTML = html`<div class="cs-wait">${raw(bar(i / (files.length + 1)))}<span>${t("cs.up.sending", { i, n: files.length, name: f.name })}</span></div>`.s;
    try { done.push(await uploadImage(S, f)); }
    catch (e) { toast(`${f.name} : ${e.code === "type" || e.code === "too_big" ? t(`cs.up.${e.code}`) : errText(e)}`); }
  }
  if (box) box.innerHTML = "";
  return done;
}
export async function loadMedia(S) {
  if (S.media) return S.media;
  try { const j = await sites.media(S.key); S.media = j.images || j.items || []; if (j.quota) S.quota = j.quota; }
  catch (e) { S.media = []; }
  return S.media;
}

/** Choose an image of the library, or send a new one: the ref chosen ("" for none), null when given up. */
export function pickImage(S, current = "") {
  return new Promise((resolve) => {
    let chosen = current, settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    const grid = () => html`<div class="cs-imgs">${(S.media || []).map((m) => html`<button type="button" class="cs-img" data-ref="img:${m.sha}" aria-pressed="${chosen === `img:${m.sha}`}" title="${m.alt || m.name || ""}">
        <img loading="lazy" alt="${m.alt || ""}" src="${imgUrl(`img:${m.sha}`, S.base, true)}">${!m.alt ? html`<span class="cs-img-warn" title="${t("cs.media.noAlt")}">${ic("alert", 12)}</span>` : ""}</button>`)}
      ${!(S.media || []).length ? html`<p class="empty">${t("cs.media.none")}</p>` : ""}</div>
      <h3 class="cs-pick-h">${t("cs.pick.art")}</h3><p class="muted">${t("cs.pick.artHint")}</p>
      <div class="cs-imgs big">${ART.map((n) => html`<button type="button" class="cs-img cs-art" data-ref="art:${n}" aria-pressed="${chosen === `art:${n}`}" title="${t(`cs.art.${n}`)}">
        <img loading="lazy" alt="${t(`cs.art.${n}`)}" src="${imgUrl(`art:${n}`, S.base)}"><span class="cs-img-un">${t(`cs.art.${n}`)}</span></button>`)}</div>`;
    dialog({
      title: t("cs.pick.title"), cls: "wide",
      body: html`<h3 class="cs-pick-h">${t("cs.pick.mine")}</h3><div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="muted">${t("cs.pick.hint")}</span>
          <label class="btn btn-sm btn-primary">${ic("upload", 15)} ${t("cs.media.add")}<input type="file" accept="${ACCEPT}" multiple hidden data-up></label></div>
        <div data-wait></div><div data-grid>${raw(`<div class="boot"><div class="spinner"></div></div>`)}</div>`.s,
      foot: html`<button type="button" class="btn" data-none>${t("cs.pick.none")}</button><span class="cs-sp"></span><button type="button" class="btn" data-close>${t("cs.cancel")}</button><button type="button" class="btn btn-primary" data-ok>${t("cs.pick.ok")}</button>`.s,
      onMount: async (d, close) => {
        const g = d.querySelector("[data-grid]");
        await loadMedia(S);
        g.innerHTML = grid().s;
        g.addEventListener("click", (e) => {
          const b = e.target.closest("[data-ref]"); if (!b) return;
          chosen = b.dataset.ref;
          g.querySelectorAll("[data-ref]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        });
        g.addEventListener("dblclick", (e) => { const b = e.target.closest("[data-ref]"); if (b) { done(b.dataset.ref); close(); } });
        d.querySelector("[data-up]").addEventListener("change", async (e) => {
          const items = await uploadFiles(S, [...e.target.files], d.querySelector("[data-wait]"));
          if (items.length) chosen = items[0].ref;
          g.innerHTML = grid().s;
        });
        d.querySelector("[data-ok]").addEventListener("click", () => { done(chosen); close(); });
        d.querySelector("[data-none]").addEventListener("click", () => { done(""); close(); });
      },
      onClose: () => done(null),
    });
  });
}

/** The quota as a meter's HTML. */
export const quotaHtml = (q) => (q && q.limit ? html`<div class="cs-quota"><progress max="${q.limit}" value="${q.used || 0}"></progress>
  <span class="muted">${t("cs.media.quota", { used: mb(q.used), limit: mb(q.limit) })}</span></div>` : "");

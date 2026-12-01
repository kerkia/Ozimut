// Club sites' builder › Médias: the site's pictures — sent (made ≤ 2 400 px and given a thumbnail in the browser), described
// (the alternative text the screen readers say, the credit, « minors: permission checked »), where each is used, deleted when
// nothing published shows it; the quota.

import { html, raw, $, $$, fmt } from "../util.js";
import { t, tn } from "../i18n.js";
import { sites, errText, imgUrl } from "./api.js";
import { ic, toast, when, mb, blockName } from "./ui.js";
import { loadMedia, uploadFiles, quotaHtml, ACCEPT } from "./upload.js";
import { imageUses } from "./model.js";
import { confirmBox } from "../askbox.js";

let chosen = null, only = "";

export async function render(el, S, { go }) {
  el.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  await loadMedia(S);
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.medias")}</h2><p class="muted">${t("cs.media.lede")}</p></div>
      <label class="btn btn-primary">${ic("upload", 15)} ${t("cs.media.add")}<input type="file" accept="${ACCEPT}" multiple hidden data-up></label></div>
    <div data-quota></div><div data-wait></div>
    <div class="cs-media"><div class="card"><div class="card-body">
        <div class="cs-seg" role="group">${["", "noalt", "unused"].map((k) => html`<button type="button" data-only="${k}" aria-pressed="${only === k}">${t(`cs.media.f.${k || "all"}`)}</button>`)}</div>
        <div class="cs-drop" data-drop><div data-grid></div><p class="hint">${t("cs.media.drop")}</p></div></div></div>
      <aside class="card cs-media-side" data-side></aside></div>`;
  const grid = $("[data-grid]", el), side = $("[data-side]", el);
  const uses = () => imageUses(S.doc, S.posts || []);
  function drawGrid() {
    $("[data-quota]", el).innerHTML = quotaHtml(S.quota).s || "";
    const U = uses();
    const L = (S.media || []).filter((m) => !only || (only === "noalt" ? !m.alt : !U.has(m.sha)));
    grid.innerHTML = L.length ? html`<div class="cs-imgs big">${L.map((m) => html`<button type="button" class="cs-img" data-sha="${m.sha}" aria-pressed="${chosen === m.sha}" title="${m.alt || ""}">
        <img loading="lazy" alt="${m.alt || ""}" src="${imgUrl(`img:${m.sha}`, S.base, true)}">
        ${!m.alt ? html`<span class="cs-img-warn" title="${t("cs.media.noAlt")}">${ic("alert", 12)}</span>` : ""}
        ${m.minors ? html`<span class="cs-img-tag" title="${t("cs.media.minors")}">${ic("users", 12)}</span>` : ""}
        ${!U.has(m.sha) ? html`<span class="cs-img-un">${t("cs.media.unused")}</span>` : ""}</button>`)}</div>`
      : html`<p class="empty">${t((S.media || []).length ? "cs.media.noneHere" : "cs.media.none")}</p>`;
  }
  function drawSide() {
    const m = (S.media || []).find((x) => x.sha === chosen);
    if (!m) { side.innerHTML = html`<div class="card-body"><p class="muted">${t("cs.media.pickOne")}</p></div>`; return; }
    const where = uses().get(m.sha) || [];
    side.innerHTML = html`<div class="card-body stack" style="gap:10px">
      <img class="cs-media-big" alt="${m.alt || ""}" src="${imgUrl(`img:${m.sha}`, S.base)}">
      <p class="muted">${[m.w && m.h ? `${m.w} × ${m.h} px` : "", m.size ? mb(m.size) : "", m.at ? when(m.at) : ""].filter(Boolean).join(" · ")}</p>
      <label class="field"><span>${t("cs.media.alt")}</span><textarea rows="2" data-m="alt" placeholder="${t("cs.media.altHint")}">${m.alt || ""}</textarea></label>
      <label class="field"><span>${t("cs.media.credit")}</span><input type="text" data-m="credit" value="${m.credit || ""}"></label>
      <label class="cs-tog"><input type="checkbox" data-m="minors" ${m.minors ? "checked" : ""}><span>${t("cs.media.minorsOk")}<small>${t("cs.media.minorsHint")}</small></span></label>
      <div class="row"><button type="button" class="btn btn-sm btn-primary" data-msave>${t("cs.save")}</button><span class="muted" data-mst></span></div>
      <h3 class="cs-h3">${t("cs.media.where")}</h3>
      ${where.length ? html`<ul class="cs-where">${where.map((w) => html`<li>${w.kind === "block" ? html`<a href="#" data-goto="${JSON.stringify({ page: w.page, block: w.block })}">${w.title} › ${blockName(w.type)}</a>`
        : w.kind === "post" ? html`${t("cs.media.inPost", { title: w.title || "" })}` : t("cs.media.inIdentity")}</li>`)}</ul>` : html`<p class="muted">${t("cs.media.nowhere")}</p>`}
      <div class="row"><button type="button" class="btn btn-sm" data-mcopy>${ic("link", 14)} ${t("cs.media.copyRef")}</button>
        ${S.rights.site ? html`<button type="button" class="btn btn-sm btn-ghost cs-danger" data-mdel>${ic("trash", 14)} ${t("cs.del")}</button>` : ""}</div></div>`;
    const val = () => ({ alt: $("[data-m=alt]", side).value.trim(), credit: $("[data-m=credit]", side).value.trim(), minors: $("[data-m=minors]", side).checked });
    $("[data-msave]", side).addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { const j = await sites.setMedia(S.key, m.sha, val()); Object.assign(m, j.img || val()); $("[data-mst]", side).textContent = t("cs.save.saved"); drawGrid(); S.emit("change", {}); }
      catch (err) { toast(errText(err)); }
      e.target.disabled = false;
    });
    $("[data-mcopy]", side).addEventListener("click", async () => { try { await navigator.clipboard.writeText(`${location.origin}${imgUrl(`img:${m.sha}`, S.base)}`); toast(t("cs.copied")); } catch (e) { /* none */ } });
    $$("[data-goto]", side).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const g = JSON.parse(a.dataset.goto); go("pages", g); }));
    $("[data-mdel]", side)?.addEventListener("click", async () => {
      if (!(await confirmBox(where.length ? t("cs.media.delUsed", { n: where.length }) : t("cs.media.delAsk"), { ok: t("cs.del") }))) return;
      try {
        await sites.delMedia(S.key, m.sha);
        S.media = S.media.filter((x) => x.sha !== m.sha); chosen = null;
        drawGrid(); drawSide(); toast(t("cs.media.deleted"));
      } catch (err) { toast(err.code === "in use" ? t("cs.media.inUse") : errText(err)); }
    });
  }
  grid.addEventListener("click", (e) => { const b = e.target.closest("[data-sha]"); if (!b) return; chosen = b.dataset.sha; $$("[data-sha]", grid).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawSide(); });
  $$("[data-only]", el).forEach((b) => b.addEventListener("click", () => { only = b.dataset.only; $$("[data-only]", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawGrid(); }));
  const send = async (files) => {
    const items = await uploadFiles(S, files.filter((f) => f.type.startsWith("image/")), $("[data-wait]", el));
    if (items.length) { chosen = items[0].sha; toast(tn("cs.media.sent", items.length)); }
    drawGrid(); drawSide();
  };
  $("[data-up]", el).addEventListener("change", (e) => send([...e.target.files]));
  const drop = $("[data-drop]", el);
  drop.addEventListener("dragover", (e) => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); drop.classList.add("over"); } });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); send([...(e.dataTransfer?.files || [])]); });
  if (!S.posts) sites.posts(S.key).then((j) => { S.posts = j.posts || []; drawGrid(); }).catch(() => {});
  drawGrid(); drawSide();
  return {};
}

export { raw, fmt };

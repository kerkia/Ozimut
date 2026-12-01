// The admin page's tab « Sites des clubs » (docs/sites/design.md « Private previews », owner 2026-12-01): the clubs' published
// sites, and the administrators' private previews — a site prepared for an association, shown to its president at a secret
// address, without anyone becoming a member of that association. Calls functions/api/sites/[[path]].js (all, previews, relink,
// publish, unpublish, DELETE) through clubsite/api.js; « Importer un site » is the builder's dialog (clubsite/importsite.js) on
// the preview's key, which publishes it at once. Texts: area clubsite (cs.pv.*).

import { html, $, $$ } from "../util.js";
import { t, loadArea } from "../i18n.js";
import { sites, errText } from "../clubsite/api.js";
import { copy, ic, when } from "../clubsite/ui.js";
import { confirmBox, alertBox } from "../askbox.js";

function css() {
  if (document.getElementById("clubsite-css")) return Promise.resolve();
  return new Promise((res) => {
    const l = document.createElement("link");
    l.id = "clubsite-css"; l.rel = "stylesheet"; l.href = new URL("../../clubsite.css", import.meta.url).href;
    l.onload = l.onerror = () => res();
    document.head.append(l);
  });
}
const full = (url) => `${location.origin}${url}`;
const stateText = (s) => t(`cs.state.site.${["draft", "published", "suspended"].includes(s) ? s : "draft"}`);

/** Draws the tab in `box`. */
export async function draw(box) {
  await Promise.all([loadArea("clubsite"), css()]);
  box.innerHTML = html`<div class="empty">${t("misc.loading")}</div>`;
  let d;
  try { d = await sites.all(); }
  catch (e) { box.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; }
  const previews = d.previews || [], club = (d.sites || []).filter((s) => !s.preview);

  const previewRow = (p) => {
    const on = p.state === "published";
    return html`<tr data-key="${p.key}">
      <td><b>${p.name || p.slug}</b>${p.ref ? html`<br><span class="muted">${t("cs.pv.refShort", { code: p.ref })}</span>` : ""}</td>
      <td><input class="pv-link" readonly value="${full(p.url || `/${p.slug}`)}" style="width:100%;min-width:220px;font-size:12.5px"
        aria-label="${t("cs.pv.link")}"></td>
      <td>${stateText(p.state)}${p.pubAt ? html`<br><span class="muted">${when(p.pubAt)}</span>` : ""}</td>
      <td class="r" style="white-space:nowrap">
        <button type="button" class="btn btn-sm" data-act="copy">${ic("copy", 14)} ${t("cs.pv.copy")}</button>
        <button type="button" class="btn btn-sm btn-primary" data-act="import">${ic("upload", 14)} ${t("cs.imp.title")}</button>
        ${on ? html`<a class="btn btn-sm" href="${p.url || `/${p.slug}`}" target="_blank" rel="noopener noreferrer">${t("cs.pv.open")}</a>` : ""}
        <button type="button" class="btn btn-sm" data-act="${on ? "unpublish" : "publish"}">${t(on ? "cs.pv.unpublish" : "cs.pv.publish")}</button>
        <button type="button" class="btn btn-sm" data-act="relink">${t("cs.pv.relink")}</button>
        <button type="button" class="btn btn-sm" data-act="delete">${t("cs.pv.delete")}</button></td></tr>`;
  };

  box.innerHTML = html`
    <section class="card"><div class="card-head"><div><h2>${t("cs.pv.title")}</h2><div class="hint">${t("cs.pv.hint")}</div></div></div>
      <div class="card-body">
        <form id="pv-form" class="filters" style="margin:0 0 10px;padding:0;border:0;background:none;align-items:flex-end">
          <label class="field"><span>${t("cs.pv.name")}</span><input id="pv-name" required maxlength="120" style="width:240px"></label>
          <label class="field"><span>${t("cs.pv.ref")}</span><input id="pv-ref" maxlength="12" pattern="[A-Za-z0-9]{1,12}" style="width:120px"></label>
          <button class="btn btn-primary" type="submit">${t("cs.pv.new")}</button>
        </form>
        <p class="muted" style="font-size:12.5px;margin:0 0 10px">${t("cs.pv.refHint")}</p>
      </div>
      ${previews.length ? html`<div class="table-wrap"><table class="data compact"><thead><tr><th>${t("cs.pv.col.name")}</th><th>${t("cs.pv.link")}</th>
        <th>${t("cs.pv.col.state")}</th><th></th></tr></thead><tbody>${previews.map(previewRow)}</tbody></table></div>`
        : html`<div class="empty">${t("cs.pv.none")}</div>`}</section>
    <section class="card"><div class="card-head"><div><h2>${t("cs.pv.clubs")}</h2><div class="hint">${t("cs.pv.clubs.hint")}</div></div></div>
      ${club.length ? html`<div class="table-wrap"><table class="data compact"><thead><tr><th>${t("cs.pv.col.name")}</th><th>${t("cs.pv.col.address")}</th>
        <th>${t("cs.pv.col.state")}</th><th>${t("cs.pv.col.pub")}</th></tr></thead><tbody>${club.map((s) => {
          const url = s.sub ? "" : `/${s.slug}`;
          return html`<tr><td><b>${s.name || s.slug || s.key}</b>${s.sub ? html`<br><span class="muted">${t("cs.pv.sub", { sub: s.sub })}</span>` : ""}</td>
            <td>${url && s.state === "published" ? html`<a href="${url}" target="_blank" rel="noopener">${url}</a>` : html`<span class="muted">${url || "—"}</span>`}</td>
            <td>${stateText(s.state)}</td><td class="num">${s.pubAt ? when(s.pubAt) : "—"}</td></tr>`;
        })}</tbody></table></div>`
        : html`<div class="empty">${t("cs.pv.clubs.none")}</div>`}</section>`;

  // a new preview
  $("#pv-form", box).addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("#pv-name", box).value.trim(), ref = $("#pv-ref", box).value.trim().toUpperCase();
    if (!name) return;
    const btn = $("#pv-form button[type=submit]", box);
    btn.disabled = true;
    try {
      await sites.addPreview({ name, ref });
      await draw(box);
    } catch (err) { btn.disabled = false; alertBox(errText(err)); }
  });

  // each preview's actions
  $$("tr[data-key]", box).forEach((tr) => {
    const key = tr.dataset.key, p = previews.find((x) => x.key === key) || {};
    const input = $(".pv-link", tr);
    input.addEventListener("focus", () => input.select());
    tr.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.dataset.act;
      if (act === "copy") { copy(input.value, input); return; }
      if (act === "import") {
        const { openImport } = await import("../clubsite/importsite.js");
        openImport({ key, ref: p.ref || "", publish: true, onDone: () => draw(box) });
        return;
      }
      try {
        if (act === "relink") {
          if (!(await confirmBox(t("cs.pv.relinkAsk"), { ok: t("cs.pv.relink") }))) return;
          await sites.relink(key);
        } else if (act === "delete") {
          if (!(await confirmBox(t("cs.pv.deleteAsk", { name: p.name || p.slug || "" }), { ok: t("cs.pv.delete") }))) return;
          await sites.remove(key);
        } else if (act === "publish") await sites.publish(key, "");
        else if (act === "unpublish") {
          if (!(await confirmBox(t("cs.pv.unpublishAsk"), { ok: t("cs.pv.unpublish") }))) return;
          await sites.unpublish(key);
        }
        await draw(box);
      } catch (err) { alertBox(errText(err)); }
    });
  });
}

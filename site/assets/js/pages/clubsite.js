// « Mon club › Site web » (docs/sites/design.md; drawn by pages/monclub.js: render(panel, org, me)): the builder of the club's
// public website at ozimut.com/<name>. No site yet: the first-run assistant (clubsite/wizard.js). Else the site's sections —
// Tableau de bord, Pages (the blocks and the live preview), Apparence, Actualités, Médias, Équipe du site, Réglages,
// Publication — in a rail, the address, the state, saving, undo and « Publier » above them. The administrators' only for now
// (SITES_OPEN). The server: functions/api/sites/[[path]].js. Texts: area « clubsite » (cs.*); styles: assets/clubsite.css.
// Address: #/monclub?org=<id>&onglet=site[&ss=<site key>][&sw=<section>].

import { html, raw, $, $$ } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import { sites, errText } from "../clubsite/api.js";
import { createStore } from "../clubsite/state.js";
import { ic, toast } from "../clubsite/ui.js";
import { diffs } from "../clubsite/model.js";

const SECTIONS = [["tableau", "dash"], ["pages", "pages"], ["apparence", "palette"], ["actualites", "news"], ["medias", "media"],
  ["lettre", "mail"], ["equipe", "team"], ["reglages", "gear"], ["publication", "publish"]];
const LOAD = {
  tableau: () => import("../clubsite/dash.js"), pages: () => import("../clubsite/pages.js"), apparence: () => import("../clubsite/appearance.js"),
  actualites: () => import("../clubsite/posts.js"), lettre: () => import("../clubsite/newsletter.js"), medias: () => import("../clubsite/media.js"), equipe: () => import("../clubsite/team.js"),
  reglages: () => import("../clubsite/settings.js"), publication: () => import("../clubsite/publish.js"),
};
/** Sections a writer (an editor without the « site » right) may open. */
const WRITER = new Set(["tableau", "actualites", "medias"]);

function css() {
  if (document.getElementById("clubsite-css")) return Promise.resolve();
  return new Promise((res) => {
    const l = document.createElement("link");
    l.id = "clubsite-css"; l.rel = "stylesheet"; l.href = new URL("../../clubsite.css", import.meta.url).href;
    l.onload = l.onerror = () => res();
    document.head.append(l);
  });
}
const query = () => new URLSearchParams(location.hash.split("?")[1] || "");
function setQuery(changes) {
  const [path] = location.hash.split("?");
  const q = query();
  for (const [k, v] of Object.entries(changes)) { if (v == null || v === "") q.delete(k); else q.set(k, v); }
  const next = `${path}${q.toString() ? `?${q}` : ""}`;
  if (next !== location.hash) history.replaceState(null, "", next);
}

let current = null;     // the store of the site open (one at a time)

export async function render(panel, org, me) {
  await Promise.all([loadArea("clubsite"), css()]);
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let L;
  try { L = await sites.list(); }
  catch (e) { panel.innerHTML = html`<div class="notice">${e.status === 503 ? t("cs.err.not_ready") : errText(e)}</div>`; return; }
  const entry = (L.orgs || []).find((o) => String(o.org.id) === String(org.id));
  if (!entry) { panel.innerHTML = html`<div class="notice info">${t("cs.noRights")}</div>`; return; }
  const all = entry.sites || [];
  const main = all.find((s) => !s.sub);
  if (!main) {
    if (!entry.rights.site) { panel.innerHTML = html`<div class="notice info">${t("cs.noSiteYet")}</div>`; return; }
    const { wizard } = await import("../clubsite/wizard.js");
    return wizard(panel, { org, entry, onDone: (key, sec) => { setQuery({ ss: key === String(org.id) ? "" : key, sw: sec || "pages" }); render(panel, org, me); } });
  }
  const want = query().get("ss");
  const pick = all.find((s) => s.key === want) || main;
  return openSite(panel, { org, entry, all, key: pick.key, me });
}

async function openSite(panel, ctx) {
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let D;
  try { D = await sites.get(ctx.key); }
  catch (e) { panel.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; }
  current?.dispose?.();
  const S = current = createStore({ ...D, key: ctx.key });
  S.org = ctx.org; S.subsMeta = ctx.all;
  // what the preview and the health need, in the background
  sites.posts(S.key).then((j) => { S.posts = j.posts || []; S.emit("posts"); }).catch(() => { S.posts = []; });
  // the live blocks of the preview: the club's own data (a demo document carries its demoData instead)
  if (!S.doc.demoData) sites.sample(S.key).then((j) => { S.sample = j.data || {}; S.emit("change", { whole: true }); }).catch(() => {});
  let section = SECTIONS.some(([k]) => k === query().get("sw")) ? query().get("sw") : "tableau";
  if (!S.rights.site && !WRITER.has(section)) section = "tableau";

  panel.innerHTML = html`<div class="cs-app">
    <div class="cs-strip"></div>
    <div class="cs-sw"><nav class="cs-rail" aria-label="${t("cs.title")}"></nav><div class="cs-sec"></div></div></div>`;
  const strip = $(".cs-strip", panel), rail = $(".cs-rail", panel), sec = $(".cs-sec", panel);

  function drawStrip() {
    const n = changes();
    const sel = ctx.all.length > 1 ? html`<label class="cs-subpick"><span class="sr-only">${t("cs.strip.which")}</span><select data-site>${ctx.all.map((s) => html`<option value="${s.key}" ${s.key === S.key ? "selected" : ""}>${s.sub ? t("cs.strip.sub", { name: s.name || s.sub }) : t("cs.strip.main")}</option>`)}</select></label>` : "";
    strip.innerHTML = html`
      <span class="cs-addr"><span class="cs-dot ${S.meta.state || "draft"}" title="${t(`cs.state.site.${S.meta.state || "draft"}`)}"></span>
        <a href="${S.base}" target="_blank" rel="noopener">${S.host()}${S.base}</a></span>
      ${sel}
      <span class="cs-state">${stateText(n)}</span>
      <span class="cs-save" data-save></span>
      <span class="cs-seg"><button type="button" data-undo title="${t("cs.undo")} (Ctrl+Z)" aria-label="${t("cs.undo")}" ${S.canUndo() ? "" : "disabled"}>${ic("undo", 16)}</button><button type="button" data-redo title="${t("cs.redo")} (Ctrl+Y)" aria-label="${t("cs.redo")}" ${S.canRedo() ? "" : "disabled"}>${ic("redo", 16)}</button></span>
      <span class="cs-sp"></span>
      <a class="btn btn-sm" href="${S.base}?apercu=1" target="_blank" rel="noopener">${ic("ext", 15)} <span class="cs-lbl">${t("cs.strip.view")}</span></a>
      ${S.rights.site ? html`<button type="button" class="btn btn-sm" data-wiz title="${t("cs.strip.wizard")}">${ic("wand", 15)} <span class="cs-lbl">${t("cs.strip.wizard")}</span></button>
        <button type="button" class="btn btn-sm btn-primary" data-go="publication">${ic("publish", 15)} ${n ? t("cs.strip.publishN", { n }) : t("cs.strip.publish")}</button>` : ""}`;
    drawSave();
    $("[data-site]", strip)?.addEventListener("change", async (e) => { await S.flush(); setQuery({ ss: e.target.value === String(ctx.org.id) ? "" : e.target.value }); openSite(panel, { ...ctx, key: e.target.value }); });
    $("[data-undo]", strip).addEventListener("click", () => S.undo());
    $("[data-redo]", strip).addEventListener("click", () => S.redo());
    $("[data-wiz]", strip)?.addEventListener("click", async () => (await import("../clubsite/wizard.js")).redo(S, () => show(section, {}, true)));
    $("[data-go]", strip)?.addEventListener("click", () => show("publication"));
  }
  const changes = () => (S.pub ? diffs(S.doc, S.pub).length : S.meta.pubRev ? null : 0);
  function stateText(n) {
    const st = S.meta.state || "draft";
    if (st === "suspended") return t("cs.state.site.suspended");
    if (!S.meta.pubRev) return t("cs.state.never");
    if (n == null) return t("cs.state.pubUnknown");
    return n ? t("cs.state.pubChanges", { n }) : t("cs.state.pubUpToDate");
  }
  function drawSave() {
    const el = $("[data-save]", strip); if (!el) return;
    el.dataset.st = S.status;
    el.textContent = t(`cs.save.${S.status}`);
    $("[data-undo]", strip)?.toggleAttribute("disabled", !S.canUndo());
    $("[data-redo]", strip)?.toggleAttribute("disabled", !S.canRedo());
  }
  function drawRail() {
    rail.innerHTML = html`${SECTIONS.filter(([k]) => S.rights.site || WRITER.has(k)).map(([k, i]) => html`<a href="#" data-sec="${k}" ${k === section ? raw('aria-current="page"') : ""}>${ic(i, 19)}<span class="cs-lbl">${t(`cs.sec.${k}`)}</span>
      ${k === "publication" && changes() ? html`<span class="cs-cnt">${changes()}</span>` : ""}</a>`)}`;
  }
  rail.addEventListener("click", (e) => { const a = e.target.closest("[data-sec]"); if (!a) return; e.preventDefault(); show(a.dataset.sec); });

  let gen = 0;
  async function show(k, opts = {}, force = false) {
    if (k === section && !force && sec.childElementCount && !opts.page && !opts.block) return;
    section = k;
    setQuery({ sw: k === "tableau" ? "" : k });
    drawRail();
    const my = ++gen;
    sec.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
    sec.dataset.sec = k;
    sec.onkeydown = null;
    rail.closest(".cs-sw").dataset.sec = k;
    try {
      const mod = await LOAD[k]();
      if (my !== gen) return;
      sec.innerHTML = "";
      const api = await mod.render(sec, S, { go: show, org: ctx.org, redrawStrip: drawStrip, reopen: () => openSite(panel, ctx), restart: () => render(panel, ctx.org, ctx.me) });
      if (opts.page || opts.block) api?.select?.(opts.page, opts.block);
    } catch (e) { console.error(e); if (my === gen) sec.innerHTML = html`<div class="notice">${errText(e)}</div>`; }
  }
  S.go = show;
  S.on("status", drawSave);
  S.on("change", () => { drawSave(); refreshCounts(); });
  S.on("saved", () => drawSave());
  S.on("published", () => { drawStrip(); drawRail(); });
  let countT = 0;
  function refreshCounts() { clearTimeout(countT); countT = setTimeout(() => { drawStrip(); drawRail(); }, 400); }

  // undo and redo by the keyboard, outside the fields
  const keys = (e) => {
    if (!panel.isConnected) { document.removeEventListener("keydown", keys); return; }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable=true]")) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); S.undo(); }
    else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); S.redo(); }
  };
  document.addEventListener("keydown", keys);
  drawStrip(); drawRail();
  show(section, {}, true);
}

export { tn, toast };

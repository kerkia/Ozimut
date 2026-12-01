// Club sites' builder › Pages (the core): the pages and the menu (added from the page models, renamed, their address, moved
// by dragging or by buttons, hidden from the menu, kept for members, duplicated, deleted with undo), the chosen page's blocks
// (added from the catalogue, moved, duplicated, hidden, deleted with undo), the chosen block's form, and the live preview.
// On a phone the three are steps: Pages, Blocs, Aperçu.

import { html, raw, $, $$ } from "../util.js";
import { t, tn } from "../i18n.js";
import { BLOCKS, PAGE_MODELS, PAGE_RESERVED, blockDef, isLive } from "../sitekit/schema.js";
import { slugify, uid } from "../sitekit/util.js";
import { ic, dialog, toast, blockName, tt } from "./ui.js";
import { blockForm } from "./blockform.js";
import { mountPreview } from "./preview.js";
import { newBlock, pageFromModel, syncNav, inMenu, setInMenu, renameSlug, fixHome, uniqueSlug } from "./model.js";
import { siteTexts } from "./texts.js";
import { confirmBox } from "../askbox.js";

const FAMS = { club: ["ed", "live", "com", "ev"], small: ["ed", "live", "com", "ev"], committee: ["ed", "com", "live", "ev"], event: ["ed", "ev", "live", "com"] };
const MODEL_GROUPS = [
  ["club", ["home", "club", "join", "school", "trainings", "agenda", "results", "maps", "events", "news", "partners", "contact"]],
  ["committee", ["comHome", "comClubs", "comCalendar", "comCourses", "comSchools", "comChallenge", "comFormations", "comGear", "comMaps"]],
  ["event", ["evHome", "evProgramme", "evInfo", "evEntries", "evCome", "evLive", "evHelp"]],
];
let step = "pages";                         // the phone's step

/** A short line about a block: its title or first words, else what it shows. */
function summary(b) {
  const p = b.props || {};
  const s = p.title || p.text || p.kicker || p.label || (typeof p.body === "string" ? p.body.replace(/<[^>]+>/g, " ") : "") || "";
  return String(s).replace(/\s+/g, " ").trim().slice(0, 70) || tt(`cs.b.${b.type}.d`, "");
}

export async function render(el, S) {
  const doc = () => S.doc;
  if (!S.page(S.sel.page)) S.sel.page = doc().pages?.[0]?.id || null;
  const TEXTS = await siteTexts(doc().lang || "fr");
  el.innerHTML = html`
    <div class="cs-seg cs-mobseg" role="group" aria-label="${t("cs.pg.steps")}">${["pages", "blocs", "apercu"].map((k) => html`<button type="button" data-mt="${k}" aria-pressed="${step === k}">${t(`cs.pg.step.${k}`)}</button>`)}</div>
    <div class="cs-pg" data-mt="${step}">
      <section class="cs-col cs-col-pages" aria-label="${t("cs.pg.pages")}">
        <div class="cs-col-h"><h3>${t("cs.pg.pages")}</h3><button type="button" class="btn btn-sm" data-add-page>${ic("plus", 15)} ${t("cs.pg.addPage")}</button></div>
        <ul class="cs-tree" role="list"></ul>
        <div class="cs-pp"></div>
      </section>
      <section class="cs-col cs-col-blocks" aria-label="${t("cs.pg.blocks")}">
        <div class="cs-col-h"><h3 class="cs-bl-title"></h3><span class="muted cs-bl-count"></span></div>
        <ul class="cs-blist" role="list"></ul>
        <button type="button" class="btn cs-add-blk" data-add-block>${ic("plus", 15)} ${t("cs.pg.addBlock")}</button>
        <div class="cs-setp" hidden></div>
      </section>
      <section class="cs-col cs-col-pv" aria-label="${t("cs.pv.title")}"></section>
    </div>`;
  const work = $(".cs-pg", el), tree = $(".cs-tree", el), pp = $(".cs-pp", el), blist = $(".cs-blist", el), setp = $(".cs-setp", el);
  let form = null;
  const pv = mountPreview($(".cs-col-pv", el), S, {
    path: () => S.curPage()?.slug || "",
    selected: () => S.sel.block,
    onPick: (id) => selectBlock(id, false),
    onPage: (slug) => { const p = (doc().pages || []).find((x) => x.slug === slug); if (p) selectPage(p.id); },
  });

  // ---- the page tree -------------------------------------------------------------------------------------------------------
  function drawTree() {
    const pages = doc().pages || [];
    tree.innerHTML = html`${pages.map((p, i) => html`<li class="cs-tree-it ${p.id === S.sel.page ? "sel" : ""} ${inMenu(doc(), p) ? "" : "off"}" data-pid="${p.id}" draggable="true">
      <span class="cs-grip" title="${t("cs.dragHint")}">${ic("grip", 14)}</span>
      <button type="button" class="cs-tree-b" data-sel-page="${p.id}"><span class="nm">${p.title || t("cs.pg.untitled")}</span>${i === 0 ? html`<span class="tag">${t("cs.pg.home")}</span>` : ""}${p.members ? html`<span class="cs-lk" title="${t("cs.pg.membersOnly")}">${ic("lock", 13)}</span>` : ""}</button>
      <span class="cs-tools"><button type="button" class="cs-icon-btn" data-menu="${p.id}" aria-pressed="${!inMenu(doc(), p)}" title="${inMenu(doc(), p) ? t("cs.pg.menuOff") : t("cs.pg.menuOn")}" aria-label="${inMenu(doc(), p) ? t("cs.pg.menuOff") : t("cs.pg.menuOn")}">${ic(inMenu(doc(), p) ? "eye" : "eyeoff", 15)}</button></span></li>`)}`;
  }
  function drawProps() {
    const p = S.curPage(), pages = doc().pages || [], i = pages.indexOf(p);
    if (!p) { pp.innerHTML = ""; return; }
    const navIt = (doc().nav || []).find((n) => n.page === p.slug) || {};
    pp.innerHTML = html`
      <label class="field"><span>${t("cs.pg.title")}</span><input type="text" data-pt value="${p.title || ""}"></label>
      <label class="field"><span>${t("cs.pg.slug")}</span><span class="cs-addr-in"><span>${S.base}/</span><input type="text" data-ps value="${p.slug || ""}" ${i === 0 ? "disabled" : ""} placeholder="${i === 0 ? t("cs.pg.homeSlug") : ""}"></span><small class="cs-err" data-ps-err hidden></small></label>
      <label class="field"><span>${t("cs.pg.desc")}</span><textarea data-pd rows="2" placeholder="${t("cs.pg.descHint")}">${p.description || ""}</textarea></label>
      <label class="field"><span>${t("cs.pg.menuLabel")}</span><input type="text" data-pl value="${navIt.label || ""}" placeholder="${p.title || ""}"></label>
      <label class="cs-tog"><input type="checkbox" data-pin ${inMenu(doc(), p) ? "checked" : ""}><span>${t("cs.pg.inMenu")}</span></label>
      <label class="cs-tog"><input type="checkbox" data-pm ${p.members ? "checked" : ""}><span>${t("cs.pg.membersOnly")}<small>${t("cs.pg.membersHint")}</small></span></label>
      <div class="row cs-pp-tools"><span class="muted">${p.model ? t("cs.pg.model", { model: tt(`cs.pm.${p.model}`, p.model) }) : ""}</span><span class="cs-sp"></span>
        <button type="button" class="cs-icon-btn" data-pmove="-1" ${i <= 0 ? "disabled" : ""} title="${t("cs.up")}" aria-label="${t("cs.up")}">${ic("up", 16)}</button>
        <button type="button" class="cs-icon-btn" data-pmove="1" ${i >= pages.length - 1 ? "disabled" : ""} title="${t("cs.down")}" aria-label="${t("cs.down")}">${ic("down", 16)}</button>
        <button type="button" class="cs-icon-btn" data-pdup title="${t("cs.pg.dup")}" aria-label="${t("cs.pg.dup")}">${ic("copy", 16)}</button>
        <button type="button" class="cs-icon-btn" data-pdel ${pages.length <= 1 ? "disabled" : ""} title="${t("cs.pg.del")}" aria-label="${t("cs.pg.del")}">${ic("trash", 16)}</button></div>`;
    const id = p.id;
    const edit = (fn, tag) => S.change(() => { const q = S.page(id); if (q) fn(q); }, { tag });
    $("[data-pt]", pp).addEventListener("input", (e) => edit((q) => { q.title = e.target.value; }, `pt|${id}`));
    $("[data-pd]", pp).addEventListener("input", (e) => edit((q) => { q.description = e.target.value || undefined; if (!q.description) delete q.description; }, `pd|${id}`));
    $("[data-pl]", pp).addEventListener("input", (e) => edit((q) => { const n = (doc().nav || []).find((x) => x.page === q.slug); if (n) { if (e.target.value) n.label = e.target.value; else delete n.label; } }, `pl|${id}`));
    $("[data-pin]", pp).addEventListener("change", (e) => edit((q) => setInMenu(doc(), q, e.target.checked)));
    $("[data-pm]", pp).addEventListener("change", (e) => edit((q) => { if (e.target.checked) q.members = true; else delete q.members; }));
    const ps = $("[data-ps]", pp), err = $("[data-ps-err]", pp);
    ps?.addEventListener("change", () => {
      const v = slugify(ps.value);
      const taken = (doc().pages || []).filter((x) => x.id !== id).map((x) => x.slug);
      const bad = !v ? "empty" : PAGE_RESERVED.includes(v) ? "reserved" : taken.includes(v) ? "taken" : "";
      err.hidden = !bad; err.textContent = bad ? t(`cs.pg.slugErr.${bad}`) : "";
      if (bad) { ps.value = S.page(id).slug; return; }
      ps.value = v;
      edit((q) => renameSlug(doc(), q, v));
    });
    $$("[data-pmove]", pp).forEach((b) => b.addEventListener("click", () => movePage(id, +b.dataset.pmove)));
    $("[data-pdup]", pp).addEventListener("click", () => {
      const copy = structuredClone(S.page(id));
      copy.id = uid("p"); copy.title = t("cs.pg.copyOf", { title: copy.title });
      copy.slug = uniqueSlug(`${copy.slug || slugify(copy.title) || "page"}-2`, new Set((doc().pages || []).map((x) => x.slug)));
      copy.blocks.forEach((b) => { b.id = uid("b"); });
      S.change(() => { const at = doc().pages.findIndex((x) => x.id === id); doc().pages.splice(at + 1, 0, copy); syncNav(doc()); });
      selectPage(copy.id);
      toast(t("cs.pg.duplicated"));
    });
    $("[data-pdel]", pp).addEventListener("click", async () => {
      const q = S.page(id);
      if (!(await confirmBox(t("cs.pg.delAsk", { title: q.title, n: (q.blocks || []).length }), { ok: t("cs.pg.del") }))) return;
      S.change(() => { doc().pages = doc().pages.filter((x) => x.id !== id); fixHome(doc()); syncNav(doc()); });
      S.sel.page = doc().pages[0]?.id; S.sel.block = null;
      redrawAll();
      toast(t("cs.pg.deleted", { title: q.title }), { label: t("cs.undo"), fn: () => S.undo() });
    });
  }
  function movePage(id, d) {
    S.change(() => {
      const ps = doc().pages, i = ps.findIndex((x) => x.id === id), j = i + d;
      if (j < 0 || j >= ps.length) return;
      const [p] = ps.splice(i, 1); ps.splice(j, 0, p);
      home(); syncNav(doc());
    });
    drawProps();
  }
  /** The first page is the home page: its slug is the site's address; one coming first gives up its own. */
  function home() {
    const ps = doc().pages;
    ps.forEach((p, i) => {
      if (i === 0 && p.slug) { for (const n of doc().nav || []) if (n.page === p.slug) n.page = ""; p.slug = ""; }
    });
    fixHome(doc());
  }

  // ---- the blocks ----------------------------------------------------------------------------------------------------------
  function drawBlocks() {
    const p = S.curPage();
    $(".cs-bl-title", el).textContent = p ? t("cs.pg.blocksOf", { page: p.title || t("cs.pg.untitled") }) : t("cs.pg.blocks");
    const bs = p?.blocks || [];
    $(".cs-bl-count", el).textContent = bs.length ? `${tn("cs.pg.nBlocks", bs.length)} · ${bs.filter((b) => isLive(b.type)).length} ⚡` : "";
    blist.innerHTML = bs.length ? html`${bs.map((b, i) => {
      const live = isLive(b.type);
      return html`<li class="cs-brow ${b.id === S.sel.block ? "sel" : ""} ${b.hidden ? "hid" : ""}" data-bid="${b.id}" draggable="true" tabindex="0">
        <span class="cs-grip" title="${t("cs.dragHint")}">${ic("grip", 14)}</span>
        <span class="cs-badge ${live ? "live" : "ed"}" title="${live ? t("cs.fam.live.tip") : t("cs.fam.ed.tip")}">${live ? "⚡" : "✎"}</span>
        <span class="cs-bt"><span class="cs-bn">${blockName(b.type)}${b.hidden ? html` <span class="tag">${t("cs.pg.hidden")}</span>` : ""}${b.members ? html` ${ic("lock", 12)}` : ""}${b.when ? html` <span class="tag">${b.when.map((w) => t(`cs.state.${w}`)).join(", ")}</span>` : ""}</span><span class="cs-bs">${summary(b)}</span></span>
        <span class="cs-tools"><button type="button" class="cs-icon-btn" data-bmove="-1" ${i === 0 ? "disabled" : ""} aria-label="${t("cs.up")}" title="${t("cs.up")}">${ic("up", 14)}</button>
        <button type="button" class="cs-icon-btn" data-bmove="1" ${i === bs.length - 1 ? "disabled" : ""} aria-label="${t("cs.down")}" title="${t("cs.down")}">${ic("down", 14)}</button>
        <button type="button" class="cs-icon-btn" data-bdup aria-label="${t("cs.dup")}" title="${t("cs.dup")}">${ic("copy", 14)}</button>
        <button type="button" class="cs-icon-btn" data-bhide aria-pressed="${!!b.hidden}" aria-label="${b.hidden ? t("cs.pg.show") : t("cs.pg.hide")}" title="${b.hidden ? t("cs.pg.show") : t("cs.pg.hide")}">${ic(b.hidden ? "eyeoff" : "eye", 14)}</button>
        <button type="button" class="cs-icon-btn" data-bdel aria-label="${t("cs.del")}" title="${t("cs.del")}">${ic("trash", 14)}</button></span></li>`;
    })}` : html`<li class="cs-empty">${t("cs.pg.emptyPage")}</li>`;
  }
  function drawForm() {
    if (!S.sel.block || !S.findBlock(S.sel.block)) { form = null; setp.hidden = true; setp.innerHTML = ""; return; }
    form = blockForm(setp, S, S.sel.block, { onClose: () => { S.sel.block = null; drawBlocks(); drawForm(); pv.mark(); } });
  }
  function selectPage(id) {
    S.sel.page = id; S.sel.block = null;
    drawTree(); drawProps(); drawBlocks(); drawForm();
    pv.bar(); pv.update(true, true);
  }
  function selectBlock(id, scroll) {
    const f = S.findBlock(id); if (!f) return;
    const other = f.page.id !== S.sel.page;
    S.sel.page = f.page.id; S.sel.block = id;
    if (other) { drawTree(); drawProps(); pv.bar(); pv.update(true, true); }
    drawBlocks(); drawForm(); pv.mark();
    if (scroll) requestAnimationFrame(() => pv.scrollTo(id));
    if (matchMedia("(max-width: 900px)").matches && step !== "blocs") setStep("blocs");
    setp.scrollIntoView?.({ block: "nearest" });
  }
  function addBlock(type) {
    const p = S.curPage(); if (!p) return;
    const b = newBlock(type, TEXTS, { name: doc().name, tagline: doc().tagline });
    S.change(() => {
      const q = S.page(p.id);
      let i = q.blocks.findIndex((x) => x.id === S.sel.block);
      q.blocks.splice(i < 0 ? q.blocks.length : i + 1, 0, b);
    });
    selectBlock(b.id, true);
    toast(t("cs.pg.blockAdded", { block: blockName(type), page: p.title }));
  }

  // ---- events --------------------------------------------------------------------------------------------------------------
  tree.addEventListener("click", (e) => {
    const s = e.target.closest("[data-sel-page]"); if (s) { selectPage(s.dataset.selPage); return; }
    const m = e.target.closest("[data-menu]");
    if (m) { const id = m.dataset.menu; S.change(() => { const q = S.page(id); setInMenu(doc(), q, !inMenu(doc(), q)); }); if (id === S.sel.page) drawProps(); }
  });
  dragList(tree, "[data-pid]", "pid", (from, to) => {
    S.change(() => { const ps = doc().pages; const i = ps.findIndex((x) => x.id === from); const [p] = ps.splice(i, 1); let j = ps.findIndex((x) => x.id === to); if (j < 0) j = ps.length; ps.splice(j, 0, p); home(); syncNav(doc()); });
    drawProps();
  });
  blist.addEventListener("click", (e) => {
    const row = e.target.closest(".cs-brow"); if (!row) return;
    const p = S.curPage(), id = row.dataset.bid, i = p.blocks.findIndex((b) => b.id === id), b = p.blocks[i];
    const at = (fn) => S.change(() => { const q = S.page(p.id); fn(q.blocks, q.blocks.findIndex((x) => x.id === id)); });
    if (e.target.closest("[data-bmove]")) { const d = +e.target.closest("[data-bmove]").dataset.bmove; at((bs, k) => { const [x] = bs.splice(k, 1); bs.splice(k + d, 0, x); }); requestAnimationFrame(() => pv.scrollTo(id)); return; }
    if (e.target.closest("[data-bdup]")) { const c = structuredClone(b); c.id = uid("b"); at((bs, k) => bs.splice(k + 1, 0, c)); selectBlock(c.id, true); toast(t("cs.pg.blockDup", { block: blockName(b.type) })); return; }
    if (e.target.closest("[data-bhide]")) { at((bs, k) => { if (bs[k].hidden) delete bs[k].hidden; else bs[k].hidden = true; }); toast(b.hidden ? t("cs.pg.hiddenToast") : t("cs.pg.shownToast")); return; }
    if (e.target.closest("[data-bdel]")) {
      at((bs, k) => bs.splice(k, 1));
      if (S.sel.block === id) { S.sel.block = null; drawForm(); }
      toast(t("cs.pg.blockDeleted", { block: blockName(b.type) }), { label: t("cs.undo"), fn: () => S.undo() });
      return;
    }
    selectBlock(id, true);
  });
  blist.addEventListener("keydown", (e) => { const row = e.target.closest(".cs-brow"); if (row && e.target === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); selectBlock(row.dataset.bid, true); } });
  dragList(blist, ".cs-brow", "bid", (from, to) => S.change(() => {
    const bs = S.curPage().blocks; const i = bs.findIndex((x) => x.id === from); const [b] = bs.splice(i, 1); let j = bs.findIndex((x) => x.id === to); if (j < 0) j = bs.length; bs.splice(j, 0, b);
  }));
  $("[data-add-block]", el).addEventListener("click", () => openCatalogue(S, addBlock));
  $("[data-add-page]", el).addEventListener("click", () => openPageModels(S, (model) => {
    const taken = new Set((doc().pages || []).map((p) => p.slug));
    const p = model === "blank"
      ? { id: uid("p"), slug: uniqueSlug(TEXTS["pm.blank"] || "page", taken), title: TEXTS["pm.blank"] || "", blocks: [newBlock("text", TEXTS, {})] }
      : pageFromModel(model, TEXTS, { name: doc().name, tagline: doc().tagline }, taken);
    S.change(() => { const i = doc().pages.findIndex((x) => x.id === S.sel.page); doc().pages.splice(i + 1, 0, p); syncNav(doc()); });
    selectPage(p.id);
    toast(t("cs.pg.pageAdded", { title: p.title }));
  }));
  $(".cs-mobseg", el).addEventListener("click", (e) => { const b = e.target.closest("[data-mt]"); if (b) setStep(b.dataset.mt); });
  function setStep(k) { step = k; work.dataset.mt = k; $$(".cs-mobseg [data-mt]", el).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mt === k))); if (k === "apercu") pv.update(true); }

  // the document changed (here, in a form, or undone)
  const off = S.on("change", (c) => {
    if (!el.isConnected) { off(); pv.destroy(); return; }
    if (c?.whole) { if (!S.page(S.sel.page)) S.sel.page = doc().pages?.[0]?.id; if (S.sel.block && !S.findBlock(S.sel.block)) S.sel.block = null; redrawAll(); return; }
    drawTree(); drawBlocks(); pv.update();
  });
  function redrawAll() { drawTree(); drawProps(); drawBlocks(); drawForm(); pv.bar(); pv.update(true); }
  drawTree(); drawProps(); drawBlocks(); drawForm();
  if (S.sel.block) requestAnimationFrame(() => pv.scrollTo(S.sel.block));
  return { select: (pageId, blockId) => (blockId ? selectBlock(blockId, true) : pageId ? selectPage(pageId) : null) };
}

/** Drag a list's items onto one another: done(fromId, toId) (the item dropped before the one it is dropped on). */
function dragList(ul, sel, key, done) {
  let drag = null;
  ul.addEventListener("dragstart", (e) => { const li = e.target.closest?.(sel); if (!li) return; drag = li.dataset[key]; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", drag); } catch (er) { /* none */ } });
  ul.addEventListener("dragover", (e) => { const li = e.target.closest?.(sel); if (!li || !drag) return; e.preventDefault(); $$(sel, ul).forEach((x) => x.classList.toggle("drop-before", x === li)); });
  ul.addEventListener("dragleave", (e) => { if (!ul.contains(e.relatedTarget)) $$(sel, ul).forEach((x) => x.classList.remove("drop-before")); });
  ul.addEventListener("drop", (e) => { e.preventDefault(); const li = e.target.closest?.(sel); if (!li || !drag || li.dataset[key] === drag) { drag = null; return; } const f = drag; drag = null; done(f, li.dataset[key]); });
  ul.addEventListener("dragend", () => { drag = null; $$(sel, ul).forEach((x) => x.classList.remove("drop-before")); });
}

// ---- the catalogue of blocks ---------------------------------------------------------------------------------------------------
export function openCatalogue(S, onAdd) {
  const fams = FAMS[S.doc.kind] || FAMS.club;
  const kindFam = { committee: "com", event: "ev" }[S.doc.kind];
  const groups = fams.map((f) => [f, Object.keys(BLOCKS).filter((k) => BLOCKS[k].family === f)]);
  dialog({
    title: t("cs.cat.title", { page: S.curPage()?.title || "" }), cls: "wide",
    body: html`<label class="field"><span class="sr-only">${t("cs.cat.search")}</span><input type="search" data-q placeholder="${t("cs.cat.search")}"></label>
      ${groups.map(([f, types]) => html`<div class="cs-cat-g" data-fam="${f}"><h3><span class="cs-badge ${f === "ed" ? "ed" : "live"}">${f === "ed" ? "✎" : "⚡"}</span>${t(`cs.fam.${f}`)}
          <span class="muted">${t(`cs.fam.${f}.d`)}</span>${(f === "com" || f === "ev") && f !== kindFam ? html`<span class="tag">${t(`cs.fam.${f}.for`)}</span>` : ""}</h3>
        <div class="cs-cat-grid">${types.map((k) => html`<button type="button" class="cs-cat-it" data-add="${k}" data-q="${`${blockName(k)} ${tt(`cs.b.${k}.d`, "")} ${k}`.toLowerCase()}"><b>${blockName(k)}</b><small>${tt(`cs.b.${k}.d`, "")}</small></button>`)}</div></div>`)}
      <p class="empty" data-none hidden>${t("cs.cat.none")}</p>`.s,
    onMount: (d, close) => {
      d.addEventListener("click", (e) => { const b = e.target.closest("[data-add]"); if (b) { close(); onAdd(b.dataset.add); } });
      d.querySelector("[data-q]").addEventListener("input", (e) => {
        const q = e.target.value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
        let any = false;
        $$(".cs-cat-it", d).forEach((it) => { it.hidden = !!q && !it.dataset.q.normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q); any ||= !it.hidden; });
        $$(".cs-cat-g", d).forEach((g) => { g.hidden = !$$(".cs-cat-it", g).some((it) => !it.hidden); });
        d.querySelector("[data-none]").hidden = any;
      });
    },
  });
}

// ---- the page models -----------------------------------------------------------------------------------------------------------
export function openPageModels(S, onPick) {
  const kind = S.doc.kind || "club";
  const order = kind === "committee" ? [1, 0, 2] : kind === "event" ? [2, 0, 1] : [0, 1, 2];
  const card = (m, blocks) => html`<button type="button" class="cs-wz-card" data-model="${m}"><b>${tt(`cs.pm.${m}`, m)}</b><small>${tt(`cs.pmd.${m}`, "")}</small>
    <span class="cs-badges">${blocks.map((b) => html`<span class="cs-badge ${isLive(b) ? "live" : "ed"}" title="${blockName(b)}">${isLive(b) ? "⚡" : "✎"}</span>`)}</span></button>`;
  dialog({
    title: t("cs.models.title"), cls: "wide",
    body: html`<p class="muted" style="margin-bottom:12px">${t("cs.models.lede")}</p>
      <div class="cs-wz-grid">${card("blank", ["text"])}</div>
      ${order.map((i) => MODEL_GROUPS[i]).map(([g, models]) => html`<h3 class="cs-h3">${t(`cs.models.g.${g}`)}</h3><div class="cs-wz-grid">${models.map((m) => card(m, PAGE_MODELS[m] || []))}</div>`)}`.s,
    onMount: (d, close) => d.addEventListener("click", (e) => { const b = e.target.closest("[data-model]"); if (b) { close(); onPick(b.dataset.model); } }),
  });
}

export { blockDef, raw };

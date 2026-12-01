// Club sites' builder: a block's settings, a form made from its fields in the catalogue (sitekit/schema.js BLOCKS[type].fields):
// every field type — text, long, rich, image, link, bool, number, date, time, color, page, select — and lists of rows (added,
// moved, duplicated, removed). Then the block's own switches: hidden, members only, the event's states it shows in, and its
// translations (a site in several languages: each text written again in the other language, empty = the main one).

import { html, raw, $, $$ } from "../util.js";
import { t } from "../i18n.js";
import { blockDef } from "../sitekit/schema.js";
import { ICON_NAMES } from "../sitekit/util.js";
import { ic, blockName, tt, toast } from "./ui.js";
import { richEditor } from "./rich.js";
import { pickImage } from "./upload.js";
import { imgUrl } from "./api.js";

const TEXTY = new Set(["text", "long", "rich", "link"]);
const SEMI = new Set(["columns", "cells", "facts"]);
const label = (name) => tt(`cs.f.${name}`, name);
const optLabel = (name, v) => tt(`cs.o.${name}.${v}`, String(v));
const get = (o, path) => path.reduce((x, k) => (x == null ? undefined : x[k]), o);
function set(o, path, v) {
  let x = o;
  for (let i = 0; i < path.length - 1; i++) { if (x[path[i]] == null) x[path[i]] = typeof path[i + 1] === "number" ? [] : {}; x = x[path[i]]; }
  if (v === undefined) delete x[path[path.length - 1]]; else x[path[path.length - 1]] = v;
}

/**
 * The form of block `id` in host. S: the store. onClose() when its ✕ is pressed. Returns { redraw() }.
 * Each edit goes through S.change (an undo step per field and moment) and the preview follows.
 */
export function blockForm(host, S, id, { onClose } = {}) {
  let lang = "";                              // "" the site's main language, else a translation
  const open = new Set();                     // the list rows shown open, by path
  const found = () => S.findBlock(id);
  const editors = [];

  function draw() {
    const f = found();
    if (!f) { host.innerHTML = ""; host.hidden = true; return; }
    host.hidden = false;
    const b = f.block, def = blockDef(b.type), live = def && def.family !== "ed";
    const langs = (S.doc.langs || []).filter((l) => l !== (S.doc.lang || "fr"));
    if (lang && !langs.includes(lang)) lang = "";
    const isEvent = S.doc.kind === "event" || !!S.doc.event;
    host.innerHTML = html`
      <div class="cs-set-h"><span class="cs-badge ${live ? "live" : "ed"}">${live ? "⚡" : "✎"}</span>
        <div class="grow"><h3>${blockName(b.type)}</h3><div class="hint">${tt(`cs.b.${b.type}.d`, "")}</div></div>
        <button type="button" class="cs-icon-btn" data-close-form aria-label="${t("cs.close")}" title="${t("cs.close")}">${ic("x")}</button></div>
      ${live ? html`<p class="cs-note live">${ic("bolt", 14)}<span>${t("cs.form.live")}</span></p>` : ""}
      ${langs.length ? html`<div class="cs-seg cs-langs" role="group" aria-label="${t("cs.form.lang")}">${[S.doc.lang || "fr", ...langs].map((l) => html`<button type="button" data-lang="${l === (S.doc.lang || "fr") ? "" : l}" aria-pressed="${(l === (S.doc.lang || "fr") ? "" : l) === lang}">${l.toUpperCase()}</button>`)}</div>
        ${lang ? html`<p class="hint">${t("cs.form.trHint", { lang: lang.toUpperCase() })}</p>` : ""}` : ""}
      <div class="cs-fields">${(def?.fields || []).map((fd) => field(b, fd, [fd[0]]))}</div>
      <div class="cs-set-opts">
        <label class="cs-tog"><input type="checkbox" data-opt="hidden" ${b.hidden ? "checked" : ""}><span>${t("cs.form.hidden")}<small>${t("cs.form.hidden.h")}</small></span></label>
        <label class="cs-tog"><input type="checkbox" data-opt="members" ${b.members ? "checked" : ""}><span>${t("cs.form.members")}<small>${t("cs.form.members.h")}</small></span></label>
        ${isEvent ? html`<div class="field"><span>${t("cs.form.when")}</span><div class="cs-chips">${["before", "during", "after"].map((w) => html`<label class="cs-chipbox"><input type="checkbox" data-when="${w}" ${!b.when || b.when.includes(w) ? "checked" : ""}>${t(`cs.state.${w}`)}</label>`)}</div><small class="hint">${t("cs.form.when.h")}</small></div>` : ""}
      </div>`;
    bind(b);
  }

  // the value shown for a path, and where an edit goes, in the language edited
  const trRoot = (b) => (lang ? (b.tr && b.tr[lang]) || {} : null);
  function valueOf(b, path) {
    if (!lang) return get(b.props, path);
    const own = get(trRoot(b), path);
    return own;
  }
  const mainOf = (b, path) => get(b.props, path);
  /** In a translation, a list is translated whole: its copy in tr exists or not. */
  const listTranslated = (b, name) => lang && Array.isArray(get(trRoot(b), [name]));
  function write(path, v, { tag = true, redraw = false } = {}) {
    S.change((doc) => {
      const f = S.findBlock(id); if (!f) return;
      const b = f.block;
      if (!lang) set(b.props, path, v);
      else {
        b.tr ||= {}; b.tr[lang] ||= {};
        set(b.tr[lang], path, v === "" ? undefined : v);
        if (!Object.keys(b.tr[lang]).length) delete b.tr[lang];
        if (!Object.keys(b.tr).length) delete b.tr;
      }
    }, { tag: tag ? `${id}|${lang}|${path.join(".")}` : "" });
    if (redraw) draw();
  }

  // ---- one field ------------------------------------------------------------------------------------------------------------
  function field(b, [name, kind, opt], path) {
    const p = path.join(".");
    if (lang && !TEXTY.has(kind) && kind !== "list") return "";                 // a translation: words only
    const v = valueOf(b, path), main = lang ? mainOf(b, path) : undefined;
    const ph = lang && typeof main === "string" ? main.replace(/<[^>]+>/g, " ").slice(0, 120) : "";
    const lab = html`<span>${label(name)}${SEMI.has(name) ? html` <small class="muted">${t("cs.form.semi")}</small>` : ""}</span>`;
    switch (kind) {
      case "text":
        if (name === "map") {
          const keys = Object.keys(S.doc.maps || {});
          if (keys.length) return html`<label class="field">${lab}<select data-p="${p}"><option value="">—</option>${keys.map((k) => html`<option value="${k}" ${k === v ? "selected" : ""}>${k}</option>`)}</select></label>`;
        }
        if (name === "icon") return html`<label class="field">${lab}<select data-p="${p}"><option value="">—</option>${ICON_NAMES.map((k) => html`<option value="${k}" ${k === v ? "selected" : ""}>${k}</option>`)}</select></label>`;
        if (name === "category") {
          const cats = [...new Set((S.posts || []).flatMap((x) => x.cats || []))];
          return html`<label class="field">${lab}<input type="text" data-p="${p}" value="${v ?? ""}" list="cs-cats-${id}"><datalist id="cs-cats-${id}">${cats.map((c) => html`<option value="${c}">`)}</datalist></label>`;
        }
        return html`<label class="field">${lab}<input type="text" data-p="${p}" value="${v ?? ""}" placeholder="${ph}"></label>`;
      case "long": return html`<label class="field">${lab}<textarea data-p="${p}" rows="3" placeholder="${ph}">${v ?? ""}</textarea></label>`;
      case "rich": return html`<div class="field"><span class="flabel">${label(name)}</span>${lang && !v ? html`<small class="hint">${t("cs.form.trEmpty")}</small>` : ""}<div data-rich="${p}"></div></div>`;
      case "image": {
        const url = imgUrl(v || "", S.base, true);
        return html`<div class="field"><span class="flabel">${label(name)}</span><div class="cs-imgfield">
          <button type="button" class="cs-imgthumb" data-img="${p}" title="${t("cs.form.imgPick")}">${url ? html`<img alt="" src="${url}">` : html`<span>${ic("media", 22)}</span>`}</button>
          <span class="stack" style="gap:4px"><button type="button" class="btn btn-sm" data-img="${p}">${v ? t("cs.form.imgChange") : t("cs.form.imgPick")}</button>
          ${v ? html`<button type="button" class="btn btn-sm btn-ghost" data-img-clear="${p}">${t("cs.form.imgClear")}</button>` : ""}</span></div></div>`;
      }
      case "link": return linkField(b, name, path, v || {}, lang ? main || {} : null);
      case "bool": return html`<label class="cs-tog"><input type="checkbox" data-p="${p}" data-bool ${v ? "checked" : ""}><span>${label(name)}</span></label>`;
      case "number": return html`<label class="field">${lab}<input type="number" data-p="${p}" data-num value="${v ?? ""}" step="${["lat", "lon"].includes(name) ? "any" : ["x", "y"].includes(name) ? "0.01" : "1"}"></label>`;
      case "date": return html`<label class="field">${lab}<input type="date" data-p="${p}" value="${v ?? ""}"></label>`;
      case "time": return html`<label class="field">${lab}<input type="time" data-p="${p}" value="${v ?? ""}"></label>`;
      case "color": return html`<label class="field">${lab}<span class="row" style="gap:6px"><input type="color" data-p="${p}" value="${/^#[0-9a-f]{6}$/i.test(v || "") ? v : "#000000"}"><code>${v || ""}</code></span></label>`;
      case "page": return html`<label class="field">${lab}<select data-p="${p}"><option value="">—</option>${(S.doc.pages || []).map((pg) => html`<option value="${pg.slug}" ${pg.slug === v ? "selected" : ""}>${pg.title}</option>`)}</select></label>`;
      case "select": return html`<label class="field">${lab}<select data-p="${p}">${opt.options.map((o) => html`<option value="${o}" ${String(o) === String(v ?? opt.options[0]) ? "selected" : ""}>${optLabel(name, o)}</option>`)}</select></label>`;
      case "list": return listField(b, name, opt.of, path);
      default: return html`<label class="field">${lab}<input type="text" data-p="${p}" value="${v ?? ""}"></label>`;
    }
  }

  function linkField(b, name, path, v, main) {
    const p = path.join("."), h = v.href || "";
    const kind = !h ? "none" : h.startsWith("ozimut:") ? "ozimut" : /^(https?:|mailto:|tel:)/i.test(h) ? "url" : h.startsWith("#") ? "url" : "page";
    const oz = h.startsWith("ozimut:") ? h.split(":") : ["ozimut", "join", ""];
    return html`<fieldset class="cs-link" data-link="${p}"><legend>${label(name)}</legend>
      <label class="field"><span>${t("cs.link.label")}</span><input type="text" data-lp="${p}.label" value="${v.label || ""}" placeholder="${main?.label || ""}"></label>
      ${lang ? "" : html`<div class="row" style="gap:6px;align-items:flex-end">
        <label class="field"><span>${t("cs.link.to")}</span><select data-lkind>${["none", "page", "url", "ozimut"].map((k) => html`<option value="${k}" ${k === kind ? "selected" : ""}>${t(`cs.link.${k}`)}</option>`)}</select></label>
        ${kind === "page" ? html`<label class="field grow"><span>${t("cs.link.page")}</span><select data-lhref>${(S.doc.pages || []).map((pg) => html`<option value="${pg.slug}" ${pg.slug === h ? "selected" : ""}>${pg.title}</option>`)}
            ${(S.posts || []).filter((x) => x.slug).map((x) => html`<option value="a/${x.slug}" ${`a/${x.slug}` === h ? "selected" : ""}>${t("cs.link.post", { title: x.title })}</option>`)}</select></label>` : ""}
        ${kind === "url" ? html`<label class="field grow"><span>${t("cs.link.url")}</span><input type="text" data-lhref value="${h}" placeholder="https://"></label>` : ""}
        ${kind === "ozimut" ? html`<label class="field"><span>${t("cs.link.oz")}</span><select data-loz>${["join", "entry", "training", "results", "analysis"].map((k) => html`<option value="${k}" ${k === oz[1] ? "selected" : ""}>${t(`cs.link.oz.${k}`)}</option>`)}</select></label>
          ${oz[1] !== "join" ? html`<label class="field"><span>${t("cs.link.ozId")}</span><input type="text" data-lozid value="${oz[2] || ""}" style="width:9em"></label>` : ""}` : ""}
      </div>`}</fieldset>`;
  }

  function listField(b, name, sub, path) {
    const p = path.join(".");
    if (lang && !listTranslated(b, name) && path.length === 1) {
      return html`<div class="field cs-list"><span class="flabel">${label(name)}</span><p class="hint">${t("cs.form.trList")}</p>
        <button type="button" class="btn btn-sm" data-tr-list="${name}">${t("cs.form.trListDo")}</button></div>`;
    }
    const rows = valueOf(b, path) || [];
    const titleOf = (r, i) => { const k = sub.find(([n, k2]) => (k2 === "text" || k2 === "long") && r && r[n]); return k ? String(r[k[0]]).slice(0, 60) : t("cs.form.row", { n: i + 1 }); };
    return html`<div class="field cs-list" data-list="${p}"><span class="flabel">${label(name)} <span class="muted">(${rows.length})</span></span>
      <ol class="cs-rows">${rows.map((r, i) => {
        const rp = `${p}.${i}`, isOpen = open.has(rp);
        return html`<li class="cs-row" data-row="${rp}" draggable="true"><div class="cs-row-h"><span class="cs-grip" aria-hidden="true">${ic("grip", 14)}</span>
          <button type="button" class="cs-row-t" data-toggle="${rp}" aria-expanded="${isOpen}">${titleOf(r, i)}</button>
          <span class="cs-tools"><button type="button" class="cs-icon-btn" data-rmove="${rp}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="${t("cs.up")}" title="${t("cs.up")}">${ic("up", 14)}</button>
          <button type="button" class="cs-icon-btn" data-rmove="${rp}" data-d="1" ${i === rows.length - 1 ? "disabled" : ""} aria-label="${t("cs.down")}" title="${t("cs.down")}">${ic("down", 14)}</button>
          <button type="button" class="cs-icon-btn" data-rdup="${rp}" aria-label="${t("cs.dup")}" title="${t("cs.dup")}">${ic("copy", 14)}</button>
          <button type="button" class="cs-icon-btn" data-rdel="${rp}" aria-label="${t("cs.del")}" title="${t("cs.del")}">${ic("trash", 14)}</button></span></div>
          ${isOpen ? html`<div class="cs-row-b">${sub.map((sf) => field(b, sf, [...path, i, sf[0]]))}</div>` : ""}</li>`;
      })}</ol>
      <button type="button" class="btn btn-sm" data-radd="${p}">${ic("plus", 14)} ${t("cs.form.addRow")}</button></div>`;
  }

  // ---- events --------------------------------------------------------------------------------------------------------------
  const pathOf = (s) => s.split(".").map((x) => (/^\d+$/.test(x) ? +x : x));
  const listPath = (rp) => { const a = pathOf(rp); return { list: a.slice(0, -1), i: a[a.length - 1] }; };
  const editList = (lp, fn) => { const arr = [...(valueOf(found().block, lp) || [])]; fn(arr); write(lp, arr, { tag: false, redraw: true }); };
  function bind(b) {
    $("[data-close-form]", host).addEventListener("click", () => onClose?.());
    $$("[data-lang]", host).forEach((x) => x.addEventListener("click", () => { lang = x.dataset.lang; draw(); }));
    // plain inputs
    $$("[data-p]", host).forEach((el) => {
      const path = pathOf(el.dataset.p);
      const ev = el.matches("select, [data-bool], [type=date], [type=time], [type=color]") ? "change" : "input";
      el.addEventListener(ev, () => {
        let v = el.matches("[data-bool]") ? el.checked : el.value;
        if (el.matches("[data-num]")) v = el.value === "" ? null : Number(el.value);
        write(path, v);
        if (el.type === "color") el.nextElementSibling.textContent = el.value;
        // a row's title follows its first text
        const row = el.closest(".cs-row"); if (row && el.matches("input[type=text], textarea")) { const tb = $(".cs-row-t", row); if (tb && row.querySelector("input[type=text], textarea") === el) tb.textContent = el.value.slice(0, 60) || tb.textContent; }
      });
    });
    // rich fields
    $$("[data-rich]", host).forEach((el) => {
      const path = pathOf(el.dataset.rich);
      editors.push(richEditor(el, valueOf(found().block, path) || "", (v) => write(path, v), { S, rows: 5, label: label(path[path.length - 1]) }));
    });
    // images
    $$("[data-img]", host).forEach((el) => el.addEventListener("click", async () => {
      const path = pathOf(el.dataset.img);
      const ref = await pickImage(S, valueOf(found().block, path) || "");
      if (ref == null) return;
      write(path, ref || "", { tag: false, redraw: true });
    }));
    $$("[data-img-clear]", host).forEach((el) => el.addEventListener("click", () => write(pathOf(el.dataset.imgClear), "", { tag: false, redraw: true })));
    // links
    $$("[data-link]", host).forEach((fs) => {
      const path = pathOf(fs.dataset.link);
      const cur = () => ({ ...(valueOf(found().block, path) || {}) });
      $("[data-lp]", fs)?.addEventListener("input", (e) => { const v = cur(); v.label = e.target.value; write(path, v.label || v.href ? v : (lang ? "" : undefined)); });
      $("[data-lkind]", fs)?.addEventListener("change", (e) => {
        const v = cur(), k = e.target.value;
        v.href = k === "none" ? "" : k === "page" ? (S.doc.pages?.[0]?.slug ?? "") : k === "ozimut" ? "ozimut:join" : "https://";
        write(path, v, { tag: false, redraw: true });
      });
      $("[data-lhref]", fs)?.addEventListener(fs.querySelector("select[data-lhref]") ? "change" : "input", (e) => { const v = cur(); v.href = e.target.value.trim(); write(path, v); });
      const oz = () => { const v = cur(); const w = $("[data-loz]", fs).value, i = $("[data-lozid]", fs)?.value.trim() || ""; v.href = w === "join" ? "ozimut:join" : `ozimut:${w}:${i}`; return v; };
      $("[data-loz]", fs)?.addEventListener("change", () => write(path, oz(), { tag: false, redraw: true }));
      $("[data-lozid]", fs)?.addEventListener("input", () => write(path, oz()));
    });
    // lists
    $$("[data-toggle]", host).forEach((x) => x.addEventListener("click", () => { const k = x.dataset.toggle; if (open.has(k)) open.delete(k); else open.add(k); draw(); }));
    $$("[data-rmove]", host).forEach((x) => x.addEventListener("click", () => {
      const { list, i } = listPath(x.dataset.rmove), d = +x.dataset.d;
      editList(list, (a) => { const [r] = a.splice(i, 1); a.splice(i + d, 0, r); });
    }));
    $$("[data-rdup]", host).forEach((x) => x.addEventListener("click", () => {
      const { list, i } = listPath(x.dataset.rdup);
      editList(list, (a) => a.splice(i + 1, 0, structuredClone(a[i])));
    }));
    $$("[data-rdel]", host).forEach((x) => x.addEventListener("click", () => {
      const { list, i } = listPath(x.dataset.rdel);
      editList(list, (a) => a.splice(i, 1));
      toast(t("cs.form.rowDeleted"), { label: t("cs.undo"), fn: () => S.undo() });
    }));
    $$("[data-radd]", host).forEach((x) => x.addEventListener("click", () => {
      const lp = pathOf(x.dataset.radd);
      const n = (valueOf(found().block, lp) || []).length;
      open.add(`${x.dataset.radd}.${n}`);
      editList(lp, (a) => a.push({}));
    }));
    $$("[data-tr-list]", host).forEach((x) => x.addEventListener("click", () => {
      const name = x.dataset.trList;
      write([name], structuredClone(mainOf(found().block, [name]) || []), { tag: false, redraw: true });
    }));
    // the block's switches
    $$("[data-opt]", host).forEach((x) => x.addEventListener("change", () => {
      S.change((doc) => { const f = S.findBlock(id); if (!f) return; if (x.checked) f.block[x.dataset.opt] = true; else delete f.block[x.dataset.opt]; });
    }));
    $$("[data-when]", host).forEach((x) => x.addEventListener("change", () => {
      const ws = $$("[data-when]", host).filter((y) => y.checked).map((y) => y.dataset.when);
      S.change(() => { const f = S.findBlock(id); if (!f) return; if (ws.length === 3) delete f.block.when; else f.block.when = ws; });
    }));
  }
  // a row dragged onto another
  let drag = null;
  host.addEventListener("dragstart", (e) => { const r = e.target.closest?.(".cs-row"); if (!r) return; drag = r.dataset.row; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", drag); } catch (er) { /* none */ } });
  host.addEventListener("dragover", (e) => { const r = e.target.closest?.(".cs-row"); if (!r || !drag) return; const a = listPath(drag), z = listPath(r.dataset.row); if (a.list.join() !== z.list.join()) return; e.preventDefault(); $$(".cs-row", host).forEach((x) => x.classList.toggle("drop-before", x === r)); });
  host.addEventListener("drop", (e) => {
    const r = e.target.closest?.(".cs-row"); if (!r || !drag) return;
    e.preventDefault();
    const a = listPath(drag), z = listPath(r.dataset.row); drag = null;
    if (a.list.join() !== z.list.join() || a.i === z.i) return;
    editList(a.list, (arr) => { const [x] = arr.splice(a.i, 1); arr.splice(z.i > a.i ? z.i - 1 : z.i, 0, x); });
  });
  host.addEventListener("dragend", () => { drag = null; $$(".cs-row", host).forEach((x) => x.classList.remove("drop-before")); });
  draw();
  return { redraw: draw, block: () => id };
}

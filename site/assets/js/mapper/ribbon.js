// Cartographier's ribbon, in the Tracer's look (app.css .tr-ribbon…): tabs in the order of a mapper's work, a contextual tab
// that comes with the selection (Ligne, Surface, Point, Texte) and holds what applies to it, big and small buttons, a group's
// name under it. Every button runs one of the editor's actions (editor.js `act`) or chooses a tool; `on` says when a toggle
// is pressed, `ok` when a command can run (else it is greyed, its tooltip saying why). A search (Alt+Q) finds any command.

import { svg } from "../tracer/icons.js";
import { t } from "./lang.js";
import { popupMenu, modal } from "../tracer/dialogs.js";
import * as FW from "../fullwin.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const B = (act, icon, big = false, extra = {}) => ({ act, icon, big, ...extra });

/** The tabs: [{ id, groups: [{ id, items: [item | { stack: [items] }] }] }]; labels from `map.rib.<act>`, groups `map.grp.<id>`. */
export const TABS = [
  { id: "draw", groups: [
    { id: "tools", items: [B("tool:select", "select", true), B("tool:vertex", "vertex", true), B("tool:pan", "move", true)] },
    { id: "draw", items: [B("tool:draw", "pencil", true), { stack: [B("mode:straight", "line"), B("mode:curve", "route"), B("mode:free", "string")] },
      { stack: [B("mode:rect", "rect"), B("mode:circle", "ellipse"), B("tool:fill", "water")] }] },
    { id: "snap", items: [{ stack: [B("snap", "target"), B("pipette", "palette"), B("tool:measure", "ruler")] }] },
    { id: "history", items: [{ stack: [B("undo", "undo"), B("redo", "redo")] }] },
  ] },
  { id: "edit", groups: [
    { id: "pick", items: [B("tool:select", "select", true), B("tool:vertex", "vertex", true), B("tool:pan", "move", true)] },
    { id: "cut", items: [B("tool:cut", "scan", true), { stack: [B("tool:hole", "removecircle"), B("join", "link"), B("reverse", "swap")] }] },
    { id: "combine", items: [{ stack: [B("union", "plus"), B("difference", "minus"), B("intersection", "box")] }] },
    { id: "shape", items: [{ stack: [B("smooth", "route"), B("simplify", "line"), B("toggleCurves", "bend")] }] },
    { id: "symbol", items: [B("changeSymbol", "symbol", true), { stack: [B("rotate", "rotate"), B("duplicate", "copy"), B("delete", "trash")] }] },
    { id: "order", items: [{ stack: [B("toFront", "layers"), B("toBack", "layers"), B("toPart", "parts")] }] },
  ] },
  { id: "backgrounds", groups: [
    { id: "bgAdd", items: [B("bg-add", "image", true), B("bg-online", "globe", true)] },
    { id: "bgPlace", items: [{ stack: [B("bg-calage", "move"), B("bg-georef", "map")] }] },
    { id: "bgView", items: [{ stack: [B("bg-toggle", "view"), B("map-fade", "sliders")] }] },
  ] },
  { id: "data", groups: [
    { id: "area", items: [B("data-area", "frame", true)] },
    { id: "sources", items: [B("data-lidar", "mountain", true), B("data-contours", "routes", true), B("data-national", "layers", true), B("data-osm", "map", true), B("data-town", "boundary", true)] },
    { id: "draft", items: [{ stack: [B("draft-accept", "check"), B("draft-acceptKind", "check"), B("draft-reject", "close")] }] },
  ] },
  { id: "field", groups: [
    { id: "gps", items: [B("gps", "target", true), { stack: [B("gps-follow", "nearest"), B("gps-track", "route"), B("gps-north", "angle")] }] },
    { id: "notes", items: [B("photo", "image", true), B("comment", "comment", true)] },
    { id: "offline", items: [B("offline", "offline", true)] },
  ] },
  { id: "check", groups: [
    { id: "checks", items: [B("check-run", "shield", true), { stack: [B("check-next", "nearest"), B("check-legibility", "ruler")] }] },
    { id: "stats", items: [B("stats", "chart", true)] },
    { id: "generalise", items: [B("generalise", "sliders", true)] },
  ] },
  { id: "layout", groups: [
    { id: "frame", items: [B("print-area", "frame", true)] },
    { id: "furniture", items: [{ stack: [B("north-lines", "angle"), B("scale-bar", "ruler"), B("legend", "list")] }, { stack: [B("logo", "image"), B("credits", "text"), B("qr", "hash")] }] },
    { id: "symbols", items: [B("symbol-edit", "symbol", true), { stack: [B("symbol-new", "plus"), B("symbol-delete", "trash"), B("symbol-set", "palette")] }, B("colors", "colors", true)] },
  ] },
  { id: "print", groups: [
    { id: "pdf", items: [B("export-pdf", "printer", true), B("export-sep", "colors", true), B("export-png", "image", true)] },
    { id: "files", items: [{ stack: [B("export-ocd", "export"), B("export-omap", "export"), B("export-ozmap", "save")] }, { stack: [B("export-kmz", "globe"), B("export-geotiff", "map")] }] },
    { id: "send", items: [B("to-tracer", "flag", true), B("to-mymaps", "folder", true)] },
  ] },
  { id: "team", groups: [
    { id: "share", items: [B("invite", "team", true), B("members", "team", true), B("sector", "frame", true)] },
    { id: "history2", items: [B("version-save", "bookmark", true), B("versions", "history", true)] },
    { id: "comments", items: [B("comments", "comment", true)] },
  ] },
];
/** The contextual tab for the selection's kind. */
export const CONTEXT = {
  line: [{ id: "ctxShape", items: [B("reverse", "swap", true), B("join", "link", true), { stack: [B("smooth", "route"), B("simplify", "line"), B("toggleCurves", "bend")] }] },
    { id: "ctxSymbol", items: [B("changeSymbol", "symbol", true), { stack: [B("duplicate", "copy"), B("delete", "trash")] }] }],
  area: [{ id: "ctxShape", items: [B("tool:hole", "removecircle", true), { stack: [B("union", "plus"), B("difference", "minus"), B("intersection", "box")] }, { stack: [B("smooth", "route"), B("simplify", "line")] }] },
    { id: "ctxSymbol", items: [B("changeSymbol", "symbol", true), { stack: [B("rotatePattern", "rotate"), B("duplicate", "copy"), B("delete", "trash")] }] }],
  point: [{ id: "ctxSymbol", items: [B("changeSymbol", "symbol", true), B("rotate", "rotate", true), { stack: [B("duplicate", "copy"), B("delete", "trash")] }] }],
  text: [{ id: "ctxText", items: [B("editText", "text", true), B("rotate", "rotate", true), { stack: [B("changeSymbol", "symbol"), B("delete", "trash")] }] }],
  draft: [{ id: "ctxDraft", items: [B("draft-accept", "check", true), B("draft-reject", "close", true)] }],
};
export const FILE = ["new", "open", "import", "save-now", "version-save", "versions", "export", "props", "close"];
/** The quick-access bar of the top line (owner, 2026-12-09: « inspired by the Tracer's »): its commands at first, and those its ▾
 *  offers; any ribbon button is added by a right-click. Kept in this browser (`ocn.map.prefs` qat). */
export const QAT_DEFAULT = ["export-pdf", "check-run", "file:props"];
export const QAT_CHOICES = ["export-pdf", "export-sep", "export-png", "file:export", "check-run", "check-legibility", "stats", "generalise", "file:props",
  "print-area", "symbol-edit", "colors", "data-area", "data-lidar", "data-osm", "bg-add", "gps", "offline", "invite", "comments", "file:version-save", "file:versions"];
const FILE_ICON = { new: "file", open: "folder", import: "import", "save-now": "save", "version-save": "bookmark", versions: "history", export: "export", props: "sliders", close: "close" };
/** The guide of Cartographier (the documentation's Carto module), in a tab of its own: the editor stays. */
const GUIDE = "#/documentation?module=carto";
const loadPref = (k, d) => { try { const v = JSON.parse(localStorage.getItem("ocn.map.prefs") || "{}")[k]; return v ?? d; } catch (e) { return d; } };
const savePref = (k, v) => { try { const o = JSON.parse(localStorage.getItem("ocn.map.prefs") || "{}"); if (v == null) delete o[k]; else o[k] = v; localStorage.setItem("ocn.map.prefs", JSON.stringify(o)); } catch (e) { /* this visit */ } };

export function mountRibbon(E, host) {
  // on a phone or a tablet « Terrain » comes first and opens: what one does out there (owner, 2026-11-17)
  const R = { tab: E.touch ? "field" : "draw" };
  const tabList = () => (E.touch ? [TABS.find((x) => x.id === "field"), ...TABS.filter((x) => x.id !== "field")] : TABS);
  const label = (act) => t(`map.rib.${act.replace(/[:]/g, "_")}`);
  // the ribbon's display (as the Tracer's): full, one line, the tabs alone (a tab clicked opens its row over the map), or automatic —
  // one line out of full window in a window under 800 px high, else full; a finger's device keeps its own (« touch »)
  const chosen = () => loadPref("ribbon", null);
  let lastWanted = null;
  const wanted = () => (E.touch ? "touch" : chosen() || (!FW.isFull() && window.innerHeight < 800 ? "line" : "full"));
  const tip = (it) => { const why = E.why?.(it.act); return label(it.act) + (E.keyOf?.(it.act) ? ` (${E.keyOf(it.act)})` : "") + (why ? ` — ${why}` : ""); };
  const btn = (it, small) => {
    const on = E.isOn?.(it.act), why = E.why?.(it.act);
    return `<button type="button" class="${small ? "tr-rsmall" : "tr-rbig"}" data-act="${esc(it.act)}" title="${esc(tip(it))}"${on != null ? ` aria-pressed="${on}"` : ""}${why ? ' aria-disabled="true"' : ""}>${svg(it.icon, small ? 16 : 24)}<span class="tr-rl">${esc(label(it.act))}</span></button>`;
  };
  const groupHtml = (g) => (wanted() === "line"
    ? `<div class="tr-rgrp"><div class="tr-rgrp-body">${g.items.flatMap((it) => it.stack || [it]).map((x) => btn(x, true)).join("")}</div></div>`
    : `<div class="tr-rgrp"><div class="tr-rgrp-body">${g.items.map((it) => (it.stack ? `<div class="tr-rstack">${it.stack.map((x) => btn(x, true)).join("")}</div>` : btn(it, !it.big))).join("")}</div><div class="tr-rgrp-t">${esc(t(`map.grp.${g.id}`))}</div></div>`);
  function draw() {
    const kind = E.selKind?.();
    const ctxGroups = kind ? CONTEXT[kind] : null;
    if (R.tab === "ctx" && !ctxGroups) R.tab = R.prev || "draw";
    const tabs = tabList().map((x) => `<button type="button" class="tr-rtab" role="tab" data-tab="${x.id}" aria-selected="${R.tab === x.id}">${esc(t(`map.tab.${x.id}`))}</button>`).join("");
    const ctx = ctxGroups ? `<div class="tr-rctx${R.pulse ? " new" : ""}"><span class="tr-rctx-h">${esc(t(`map.ctx.${kind}`))}</span><button type="button" class="tr-rtab" role="tab" data-tab="ctx" aria-selected="${R.tab === "ctx"}">${esc(t("map.ctx.tab"))}</button></div>` : "";
    const groups = R.tab === "ctx" ? ctxGroups : TABS.find((x) => x.id === R.tab)?.groups || [];
    // a row that scrolls sideways (a phone) stays where it was when its tab is drawn again, and the tab opened stays in sight
    const wasTab = host.dataset.open, keepBody = host.querySelector(".tr-rbody")?.scrollLeft || 0, keepTabs = host.querySelector(".tr-rtabs")?.scrollLeft || 0;
    host.innerHTML = `<div class="tr-rtabs" role="tablist"><button type="button" class="tr-rtab file" data-file>${esc(t("map.tab.file"))}</button>${tabs}${ctx}</div>
      <div class="tr-rbody">${groups.map(groupHtml).join("")}</div>`;
    host.dataset.display = E.ribbonDisplay = wanted();
    host.classList.toggle("floating", wanted() === "folded" && !!R.floating);
    lastWanted = wanted();
    host.dataset.open = R.tab;      // (not « data-tab »: a click looks for its tab's)
    const tabsEl = host.querySelector(".tr-rtabs"), cur = tabsEl.querySelector('[aria-selected="true"]');
    tabsEl.scrollLeft = keepTabs;
    if (wasTab === R.tab) host.querySelector(".tr-rbody").scrollLeft = keepBody;
    if (cur && tabsEl.scrollWidth > tabsEl.clientWidth) {
      const box = tabsEl.getBoundingClientRect(), b = cur.getBoundingClientRect();
      if (b.left < box.left) tabsEl.scrollLeft += b.left - box.left - 8; else if (b.right > box.right) tabsEl.scrollLeft += b.right - box.right + 8;
    }
    renderQat();                                            // (the bar's commands greyed as the ribbon's)
  }
  host.addEventListener("click", (ev) => {
    const tb = ev.target.closest("[data-tab]");
    if (tb) { if (wanted() === "folded") R.floating = !(R.floating && R.tab === tb.dataset.tab); if (R.tab !== "ctx") R.prev = R.tab; R.tab = tb.dataset.tab; R.pulse = false; draw(); return; }
    if (ev.target.closest("[data-file]")) { E.fileMenu(ev.target.closest("[data-file]")); return; }
    const b = ev.target.closest("[data-act]");
    if (!b) return;
    if (b.getAttribute("aria-disabled") === "true") { E.say(E.why(b.dataset.act)); return; }
    if (R.floating) { R.floating = false; draw(); }
    E.act(b.dataset.act);
  });
  // a right-click on a button: into the quick-access bar, or out of it
  host.addEventListener("contextmenu", (ev) => {
    ev.preventDefault();
    const b = ev.target.closest("[data-act]");
    if (!b || E.touch) return;
    const k = b.dataset.act, inBar = qatList().includes(k);
    popupMenu(E, ev.clientX, ev.clientY, [[inBar ? "qat-remove" : "qat-add", inBar ? t("map.qat.remove") : t("map.qat.add"), inBar ? "minus" : "plus"], ["qat-menu", t("map.qat.customise"), "sliders"]], (a) => {
      if (a === "qat-menu") qatMenu(); else setQat(inBar ? qatList().filter((x) => x !== k) : [...qatList(), k]);
    });
  });
  // the row of the tabs alone goes when one clicks elsewhere, or Escape
  document.addEventListener("pointerdown", function off(ev) { if (!host.isConnected) { document.removeEventListener("pointerdown", off, true); return; } if (R.floating && !host.contains(ev.target) && !ev.target.closest(".tr-pop, .tr-modal")) { R.floating = false; draw(); } }, true);

  // ---- the quick-access bar (the top line's): the user's commands, ▾ to change them ------------------------------------------------
  const qatEl = E.$("#mp-qatx"), qatMore = E.$("#mp-qatmore");
  const qatList = () => { const l = loadPref("qat", null); return Array.isArray(l) ? l : QAT_DEFAULT; };
  function setQat(list) { savePref("qat", list); renderQat(); }
  /** A command of the bar: its name said in full (the bar has no tab around it), its icon, its key. */
  function qatInfo(k) {
    let icon = null;
    const walk = (items) => { for (const it of items) { if (it.stack) walk(it.stack); else if (it.act === k) icon = icon || it.icon; } };
    for (const tab of TABS) for (const g of tab.groups) walk(g.items);
    if (k.startsWith("file:")) icon = FILE_ICON[k.slice(5)] || "file";
    const full = { "export-pdf": t("map.qat.pdf"), "export-png": t("map.qat.png"), "export-sep": t("map.qat.sep"), "file:export": t("map.qat.export") }[k];
    return { act: k, label: full || label(k), icon: icon || "dots", key: E.keyOf?.(k) || "" };
  }
  function renderQat() {
    if (!qatEl) return;
    qatEl.innerHTML = qatList().map((k) => {
      const it = qatInfo(k), w = E.why?.(k);
      return `<button type="button" class="tr-icon" data-qk="${esc(k)}" title="${esc(`${it.label}${it.key ? ` (${it.key})` : ""}${w ? ` — ${w}` : ""}`)}" aria-label="${esc(it.label)}"${w ? ' aria-disabled="true"' : ""}>${svg(it.icon, 18)}</button>`;
    }).join("");
  }
  qatEl?.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-qk]"); if (!b) return;
    if (b.getAttribute("aria-disabled") === "true") { E.say(E.why(b.dataset.qk)); return; }
    E.act(b.dataset.qk);
  });
  qatEl?.addEventListener("contextmenu", (ev) => {
    const b = ev.target.closest("[data-qk]"); if (!b) return;
    ev.preventDefault();
    popupMenu(E, ev.clientX, ev.clientY, [["qat-remove", t("map.qat.remove"), "minus"], ["qat-menu", t("map.qat.customise"), "sliders"]], (a) => {
      if (a === "qat-menu") qatMenu(); else setQat(qatList().filter((x) => x !== b.dataset.qk));
    });
  });
  /** ▾: the commands one may want there, ticked when in the bar; a click adds or removes one. */
  function qatMenu() {
    const list = qatList(), r = (qatMore || qatEl).getBoundingClientRect();
    const items = [...QAT_CHOICES, ...list.filter((k) => !QAT_CHOICES.includes(k))].map((k) => { const it = qatInfo(k); return [k, `${it.label}${list.includes(k) ? "  ✓" : ""}`, it.icon]; });
    popupMenu(E, Math.max(8, r.left - 120), r.bottom + 4, [...items, "-", ["qat-reset", t("map.qat.defaults"), "undo"], ["qat-help", t("map.qat.other"), "list"]], (k) => {
      if (k === "qat-reset") { setQat(null); return; }
      if (k === "qat-help") { E.say(t("map.qat.help")); return; }
      setQat(list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
    });
  }
  qatMore?.addEventListener("click", (ev) => { ev.stopPropagation(); qatMenu(); });
  R.renderQat = renderQat;

  // ---- the display menu (the top line's right): how the ribbon shows, the keyboard's shortcuts, the guide --------------------------
  function setDisplay(v) { savePref("ribbon", v === "auto" ? null : v); R.floating = false; draw(); window.dispatchEvent(new Event("resize")); }
  R.setDisplay = setDisplay;
  const dispBtn = E.$("#mp-rdisplay");
  dispBtn?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const r = dispBtn.getBoundingClientRect(), c = chosen() || "auto", on = (k) => (c === k ? "  ✓" : "");
    popupMenu(E, r.right - 290, r.bottom + 4, [["auto", `${t("map.disp.auto", { how: t(FW.isFull() ? "map.disp.autoFw" : "map.disp.autoPage") })}${on("auto")}`, "ribbon"],
      ["full", `${t("map.disp.full")}${on("full")}`, "ribbon"], ["line", `${t("map.disp.line")}${on("line")}`, "minus"], ["folded", `${t("map.disp.folded")}${on("folded")}`, "fit"], "-",
      ["keys", t("map.disp.keys"), "hash"], ["guide", t("map.disp.guide"), "list"]], (a) => {
      if (a === "keys") shortcuts(); else if (a === "guide") window.open(GUIDE, "_blank"); else setDisplay(a);
    });
  });
  /** Every key the editor knows, in a window. */
  function shortcuts() {
    const rows = [...Object.entries(E.keys || {}).map(([act, key]) => [key, label(act)]),
      ["Ctrl+S", t("map.keys.save")], ["Alt+Q", t("map.keys.search")], [t("map.keys.spaceKey"), t("map.keys.space")], [t("map.keys.wheel"), t("map.keys.zoom")],
      ["+ / −", t("map.keys.zoom")], [t("map.keys.esc"), t("map.keys.escWhat")], ["Ctrl+F1", t("map.disp.foldedShort")], ["F1", t("map.disp.guide")]];
    modal(E, { title: t("map.disp.keys"), ok: t("map.keys.close"), cancel: "", body: `<table class="mp-keys"><tbody>${rows.map(([k, l]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(l)}</td></tr>`).join("")}</tbody></table>` });
  }
  // Ctrl+F1 the tabs alone or back, F1 the guide (as the Tracer); full window on or off may change what « automatic » shows
  document.addEventListener("keydown", function onKey(ev) {
    if (!host.isConnected) { document.removeEventListener("keydown", onKey); return; }
    if (document.querySelector(".tr-modal, .tr-start")) return;
    if (ev.key === "F1" && ev.ctrlKey) { ev.preventDefault(); setDisplay(wanted() === "folded" ? "full" : "folded"); return; }
    if (ev.key === "F1") { ev.preventDefault(); window.open(GUIDE, "_blank"); return; }
    if (ev.key === "Escape" && R.floating) { R.floating = false; draw(); }
  });
  window.addEventListener("resize", function onSize() { if (!host.isConnected) { window.removeEventListener("resize", onSize); return; } if (wanted() !== lastWanted) { lastWanted = wanted(); R.floating = false; draw(); } });
  R.draw = draw;
  // (owner, 2026-11-17: each object just drawn took the ribbon to its own tab, and the drawing modes went out of reach in the
  // middle of a drawing session; as in the Tracer, the tab then only shows itself, with a pulse)
  R.showContext = () => {
    const kind = E.selKind?.(), choosing = ["select", "vertex"].includes(E.toolName);
    R.pulse = false;
    if (kind && R.tab !== "ctx") { if (choosing) { R.prev = R.tab; R.tab = "ctx"; } else R.pulse = true; }
    draw();
  };
  /** Every command, for the search. */
  R.commands = () => {
    const out = new Map();
    const walk = (items) => { for (const it of items) { if (it.stack) walk(it.stack); else out.set(it.act, it); } };
    for (const tab of TABS) for (const g of tab.groups) walk(g.items);
    for (const a of FILE) out.set(`file:${a}`, { act: `file:${a}`, icon: "file" });
    return [...out.values()].map((it) => ({ ...it, label: label(it.act) }));
  };
  E.ribbon = R;
  draw();
  return R;
}

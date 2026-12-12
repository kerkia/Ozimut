// Ozimut Carto (#/carto; « Orga › Cartographier » from 2026-11-06): drawing and updating orienteering maps in the browser, as
// OCAD and OpenOrienteering Mapper do, with the Tracer's ribbon. Since 2026-12-09 (owner) the module lands on the list of one's
// maps (those one created or whose team one joined: worklist.js) — each with its picture, its facts and what can be done with it
// (open, rename, team, « Vers Mes cartes », delete or leave) —, « Nouvelle carte » and « Importer » on top, a map's file dropped
// anywhere on it. A map opened (?id=) is the editor (mapper/editor.js), in full window; its ✕ comes back to the list, the map left
// marked (?sel=). The browser's Back and Forward go between the two (the router's onQuery). With ?invite= the account joins the
// map's team first; ?nouveau=1 and ?importer=1 open the list on that action (the editor's Fichier › Nouvelle / Importer). The
// document is mapper/doc.js (docs/mapper/model.md).

import { html } from "../util.js";
import * as S from "../mapper/store.js";
import { bindFull, leaveFull, inOwnTab, setFull } from "../fullwin.js";
import { betaNotice } from "../beta.js";
import { t, tn, locale } from "../mapper/lang.js";
import { alertBox, confirmBox } from "../askbox.js";
import { mountList, toast } from "../worklist.js";

let pageMain = null, leaving = false, reopening = false, switching = false, mode = null, notice = null, chain = Promise.resolve();
let pendingFiles = null;                 // files dropped on the editor, to import from the list
const when = (s) => (s ? new Date(s).toLocaleDateString(locale(), { dateStyle: "medium" }) : "");
/** The page's address: the list (sel: a map marked; nouveau / importer: an action), or a map (id). */
const hashOf = (q = {}) => { const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== "")); if (inOwnTab()) p.set("fen", "1"); const s = p.toString(); return `#/carto${s ? `?${s}` : ""}`; };
const isMapFile = (f) => /\.(ocd|omap|xmap|ozmap)$/i.test(f?.name || "");
const MAP_ICON = `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M18 7v29M30 12v29" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;

export async function render(main, r) {
  pageMain = main; leaving = false; mode = null; chain = Promise.resolve();
  bindFull();
  notice = betaNotice("mapper");
  await show(r.query);
  return { title: t("map.page.title"), onQuery: (q) => { show(q); },
    cleanup: () => { leaving = true; window.__mapper?.close?.(); leaveFull(); } };
}
function toastErr(e) {
  const E = window.__mapper;
  if (E?.say) { E.say(e?.message || String(e), "bad"); return; }
  alertBox(e?.message || String(e));
}

// ---- the two views: the list, a map in the editor; one change at a time (a map's close saves it first) -----------------------
function show(q) {
  chain = chain.then(() => view(q)).catch((e) => toastErr(e));
  return chain;
}
async function view(q) {
  if (leaving) return;
  if (q.id) {
    if (mode === "editor" && window.__mapper?.id === q.id) return;
    toEditor();
    await notice;
    if (q.invite) { try { await S.join(q.id, q.invite); } catch (e) { toastErr(e); } history.replaceState(null, "", hashOf({ id: q.id })); }
    await openMap(q.id);
    return;
  }
  await toList(q.sel || null);
  await notice;
  if (leaving || mode !== "list") return;
  if (q.nouveau) { history.replaceState(null, "", hashOf({ sel: q.sel })); newMap(); }
  else if (q.importer) { history.replaceState(null, "", hashOf({ sel: q.sel })); const f = pendingFiles; pendingFiles = null; importDialog(f); }
}
/** The editor's place: the whole window (as the analyses), the list gone. */
function toEditor() {
  mode = "editor";
  setFull(true);
  pageMain.innerHTML = html`<div class="boot"><div class="spinner"></div><p>${t("map.start.loading")}</p></div>`;
}
/** A map opened from the list (a card, a new map, an import): its address, then the editor. */
function goEditor(id) {
  history.pushState(null, "", hashOf({ id }));
  toEditor();
}
async function closeEditor() {
  const E = window.__mapper;
  if (!E) return;
  switching = true;
  try { await E.close(); } finally { switching = false; }
}
let list = null;
async function toList(sel) {
  await closeEditor();
  if (leaving) return;
  mode = "list";
  if (!inOwnTab()) leaveFull();
  pageMain.innerHTML = "";
  list = mountList(pageMain, {
    cls: "wl-carto", title: t("map.list.title"), lede: t("map.list.lede"), note: t("map.list.note"),
    newLabel: t("map.start.newBtn"), importLabel: t("map.list.import"), importAccept: ".ocd,.omap,.xmap,.ozmap",
    dropHint: t("map.list.drop"), searchPh: t("map.list.search"), loading: t("map.start.loading"), empty: html`${t("map.list.empty")}`,
    noMatch: t("map.list.noMatch"), offline: t("map.list.offline"), placeholder: MAP_ICON, selected: sel,
    load: async () => {
      try { return { items: (await S.list()).maps }; }
      catch (e) {
        // without the network: the maps kept on this device (field.js)
        const F = await import("../mapper/field.js");
        const kept = await F.keptMaps().catch(() => []);
        if (!kept.length) throw e;
        return { items: kept.map((m) => ({ ...m, offline: true })), offline: true };
      }
    },
    errText: (e) => t("map.list.err", { error: e?.message || String(e) }),
    thumb: (m) => (m.thumb && !m.offline ? `api/mapper/${encodeURIComponent(m.id)}/thumb?v=${encodeURIComponent(m.thumb)}` : ""),
    name: (m) => m.title || t("map.untitled"),
    facts: (m) => [
      [m.scale ? `1:${new Intl.NumberFormat(locale()).format(m.scale)}` : "", m.standard, m.objects ? tn("map.start.objects", m.objects) : ""].filter(Boolean).join(" · "),
      m.mine === false ? t("map.start.shared", { name: m.ownerName || "" }) : m.team > 1 ? tn("map.list.team", m.team) : t("map.list.alone"),
      m.updated ? (m.updatedBy ? t("map.list.changedBy", { date: when(m.updated), name: m.updatedBy }) : t("map.list.changed", { date: when(m.updated) })) : "",
    ],
    tags: (m) => (m.offline ? [{ text: t("map.start.offline") }] : []),
    actions: (m) => [
      { k: "open", label: t("map.list.open"), primary: true },
      ...(m.offline ? [] : [
        { k: "rename", label: t("map.list.rename") },
        { k: "team", label: t("map.list.teamBtn"), tip: t("map.list.teamTip") },
        { k: "mymaps", label: t("map.list.toMyMaps"), tip: t("map.list.toMyMapsTip") },
        m.mine ? { k: "delete", label: t("map.start.delete"), danger: true } : { k: "leave", label: t("map.list.leave"), danger: true },
      ]),
    ],
    onNew: () => newMap(),
    onImport: (files) => { const f = files.find(isMapFile); if (f) importFile(f); else alertBox(t("map.list.notMap", { name: files[0]?.name || "" })); },
    onAction: (k, m) => action(k, m),
  });
}
/** What a card's buttons do. */
async function action(k, m) {
  if (k === "open") { goEditor(m.id); return show({ id: m.id }); }
  if (k === "rename") {
    const { modal, field } = await import("../tracer/dialogs.js");
    const v = await modal(null, { title: t("map.list.rename"), ok: t("map.list.renameOk"), body: field(t("map.new.name"), `<input name="title" required maxlength="140" value="${String(m.title || "").replace(/"/g, "&quot;")}">`),
      validate: (o) => (o.title.trim().length < 2 ? t("map.list.nameShort") : null) });
    if (!v) return;
    try { await S.setCard(m.id, { title: v.title.trim() }); } catch (e) { alertBox(e.status === 403 ? t("map.list.notEditor") : t("map.list.err", { error: e.message })); return; }
    return list?.refresh(m.id);
  }
  if (k === "team") {
    // the team's dialogs, given what they need of an editor: the map and a way to say a word
    const T = await import("../mapper/team.js");
    await T.act({ id: m.id, say: (msg) => toast(msg) }, "members");
    return list?.refresh(m.id);
  }
  if (k === "mymaps") {
    const IO = await import("../mapper/io.js");
    try { await IO.toMyMaps(m.id, m.title); } catch (e) { alertBox(t("map.list.err", { error: e.message })); }
    return;
  }
  if (k === "delete") {
    if (!(await confirmBox(t("map.list.deleteQ", { name: m.title || t("map.untitled") }), { ok: t("map.start.delete") }))) return;
    try { await S.remove(m.id); } catch (e) { toastErr(e); return; }
    return list?.refresh(null);
  }
  if (k === "leave") {
    if (!(await confirmBox(t("map.list.leaveQ", { name: m.title || t("map.untitled") }), { ok: t("map.list.leave") }))) return;
    try { await S.leaveTeam(m.id); } catch (e) { alertBox(e.code === "group" ? t("map.list.leaveGroup") : t("map.list.err", { error: e.message })); return; }
    return list?.refresh(null);
  }
}
/** Files to import when the list was opened from the editor's Fichier › Importer (no click to open the file picker with). */
async function importDialog(files) {
  if (files?.length) { const f = files.find(isMapFile); if (f) return importFile(f); }
  const { modal, dropHtml, dropZone } = await import("../tracer/dialogs.js");
  let got = null;
  await modal(null, { title: t("map.start.import"), ok: null, cancel: t("map.dlg.cancel"), body: `<p>${t("map.start.importDesc")}</p>${dropHtml("mp-imp-drop", t("map.list.drop"), ".ocd,.omap,.xmap,.ozmap", false)}`,
    onOpen: (f, done) => dropZone(f.querySelector("#mp-imp-drop"), (list2) => { got = list2.find(isMapFile) || null; if (got) done(null); else alertBox(t("map.list.notMap", { name: list2[0]?.name || "" })); }) });
  if (got) importFile(got);
}

// ---- the editor's own ways out -------------------------------------------------------------------------------------------------
/** ✕ in the editor: saved and closed, back to the list with this map marked. */
function onExit() {
  const id = window.__mapper?.id || null;
  history.pushState(null, "", hashOf({ sel: id }));
  show({ sel: id });
}
/** The editor closed by itself (Fichier › Fermer): the list. */
function onClose() {
  if (leaving || switching || reopening) return;
  history.replaceState(null, "", hashOf({}));
  show({});
}
/** The editor's Fichier › Nouvelle / Ouvrir / Importer, and map files dropped on it to import: the list, on that action. */
function onStart(kind = "", arg = null) {
  if (kind === "reopen") { reopen(arg); return; }
  if (Array.isArray(arg) && arg.length) pendingFiles = arg;
  const q = { sel: window.__mapper?.id || null, nouveau: kind === "new" ? "1" : null, importer: kind === "import" ? "1" : null };
  history.pushState(null, "", hashOf(q));
  show(q);
}
/** A version restored, or the teammate's save kept after a conflict: the editor opened again on it. */
async function reopen(arg) {
  reopening = true;
  try {
    const source = window.__mapper?.source || null;
    await closeEditor();
    const c2 = await S.card(arg.id);
    await openEditor(arg.id, { doc: arg.doc, version: c2.map.version, source, isNew: !!arg.restored });
  } finally { reopening = false; }
}
/** A dialog given up, or a creation refused: nothing to do, the list is still there. */
const backToStart = () => {};

// ---- a new map ------------------------------------------------------------------------------------------------------------------
async function newMap() {
  const { modal, field } = await import("../tracer/dialogs.js");
  const v = await modal(null, { title: t("map.new.title"), wide: true, ok: t("map.start.newBtn"), body: `
    ${field(t("map.new.name"), `<input name="title" required maxlength="140">`)}
    <fieldset class="mp-choice"><legend>${t("map.new.kind")}</legend>
      <label><input type="radio" name="kind" value="sprint" required> ${t("map.new.sprint")}</label>
      <label><input type="radio" name="kind" value="forest" required> ${t("map.new.forest")}</label></fieldset>
    <fieldset class="mp-choice" data-fscale style="display:none"><legend>${t("map.new.scale")}</legend>
      <label><input type="radio" name="fscale" value="15000" checked> ${t("map.new.scale15")}</label>
      <label><input type="radio" name="fscale" value="10000"> ${t("map.new.scale10")}</label></fieldset>
    ${field(t("map.new.place"), `<input name="place" placeholder="48.3512, -1.2038">`, t("map.new.placeHint"))}
    <p><button type="button" class="btn btn-sm" data-here>${t("map.new.here")}</button> <button type="button" class="btn btn-sm" data-pick>${t("map.new.pick")}</button></p>
    <div class="tr-grid2">
      ${field(t("map.new.width"), `<input name="w" type="number" min="100" max="10000" step="10" value="1000" inputmode="numeric">`)}
      ${field(t("map.new.height"), `<input name="h" type="number" min="100" max="10000" step="10" value="1000" inputmode="numeric">`)}
      ${field(t("map.new.anchor"), `<select name="anchor">${["c", "nw", "ne", "sw", "se"].map((a) => `<option value="${a}">${t(`map.new.anchor.${a}`)}</option>`).join("")}</select>`)}
    </div>
    <p class="mp-hint" data-areainfo></p>
    <p class="mp-hint">${t("map.new.smaller")}</p>
    <fieldset class="mp-choice"><legend>${t("map.new.data")}</legend>
      ${dataBox("town", true, "map.new.town", "map.new.townTip", true)}
      ${dataBox("bdtopo", true, "map.new.national", "map.new.nationalTip")}
      ${dataBox("osm", false, "map.new.osm", "map.new.osmTip")}
      ${dataBox("dem", true, "map.new.dem", "map.new.demTip")}
      ${dataBox("lidar", false, "map.new.lidar", "map.new.lidarTip")}</fieldset>
    <p class="mp-sizewarn" data-sizewarn hidden style="color:var(--bad);font-weight:600;margin:6px 0"></p>
    <div data-support></div>`,
    onOpen: (form) => {
      // what Cartographier has at the place typed; where something is missing, the way to ask Ozimut for that country
      let tick = 0;
      const support = async () => {
        const my = ++tick, p = parsePlace(form.place.value), box = form.querySelector("[data-support]");
        if (!p) { box.innerHTML = ""; return; }
        const SP = await import("../mapper/support.js"), s = await SP.at(...p);
        if (my === tick) box.innerHTML = SP.noteHtml(s, ...p);
      };
      form.place.addEventListener("input", support);
      // the forest map's scale: ISOM's own 1:15 000 by default, 1:10 000 its 150 % enlargement
      form.querySelectorAll("[name=kind]").forEach((r) => r.addEventListener("change", () => { form.querySelector("[data-fscale]").style.display = form.kind.value === "forest" ? "" : "none"; }));
      // ⓘ: the source in a tooltip; a tap (no hover on a phone) shows it under the line
      form.querySelectorAll("[data-tip]").forEach((b) => b.addEventListener("click", () => { const p = b.parentElement.querySelector(".mp-tip"); p.style.display = p.style.display === "none" ? "block" : "none"; }));
      // one set of contours: the LiDAR's replace the terrain model's
      // (a forest map: a sprint map's contours follow the town plan's rules, and the LiDAR's stay out where they lie)
      const contoursBox = () => { const on = form.lidar.checked && form.kind.value === "forest"; if (on) form.dem.checked = false; form.dem.disabled = on; form.dem.closest("label").title = on ? t("map.new.demByLidar") : ""; };
      form.lidar.addEventListener("change", contoursBox);
      // a sprint map: OpenStreetMap ticked and the LiDAR not, unless the mapper chose otherwise (owner, 2026-12-08)
      const touched = new Set();
      for (const k of ["osm", "lidar"]) form[k].addEventListener("change", () => touched.add(k));
      form.querySelectorAll("[name=kind]").forEach((r) => r.addEventListener("change", () => {
        if (form.kind.value === "sprint") { if (!touched.has("osm")) form.osm.checked = true; if (!touched.has("lidar")) form.lidar.checked = false; }
        contoursBox(); sizeCheck();
      }));
      // the size against the sources' limits, said in the form and « Créer la carte » held until it fits (owner, 2026-12-08: the
      // LiDAR's refusal came minutes later, gone before it could be read)
      const ok = form.querySelector("button[type=submit]");
      // (the modules loaded first, then the form read as it is now: checks started one after the other end in any order)
      const sizeCheck = async () => {
        const [L, { countryAt }] = await Promise.all([import("../trace/lidarmap.js"), import("../trace/terrain.js")]);
        const a = areaOfForm(form), msg = problemOf(form, a, L, countryAt);
        const box = form.querySelector("[data-sizewarn]"), info = form.querySelector("[data-areainfo]");
        if (a) {
          const nf = new Intl.NumberFormat(locale());
          info.textContent = [t("map.new.areaInfo", { w: nf.format(a.w), h: nf.format(a.h) }), form.lidar.checked ? tn("map.new.tiles", L.areaAround(a.lat, a.lon, a.w, a.h).ids.length) : ""].filter(Boolean).join(" · ");
        } else info.textContent = "";
        box.textContent = msg || ""; box.hidden = !msg;
        if (ok) ok.disabled = !!msg;
      };
      for (const k of ["w", "h", "anchor", "lidar", "bdtopo", "osm", "town"]) form[k].addEventListener("change", sizeCheck);
      for (const k of ["w", "h"]) form[k].addEventListener("input", sizeCheck);
      // the area drawn on OpenStreetMap: its centre and its size come back into the fields (the rectangle round a polygon)
      form.querySelector("[data-pick]").addEventListener("click", async () => {
        const [A, L, { countryAt }] = await Promise.all([import("../mapper/areapick.js"), import("../trace/lidarmap.js"), import("../trace/terrain.js")]);
        const cur = areaOfForm(form);
        const r = await A.pickArea({ init: cur, check: (b) => problemOf(form, b, L, countryAt) || "", info: (b) => (form.lidar.checked ? tn("map.new.tiles", L.areaAround(b.lat, b.lon, b.w, b.h).ids.length) : "") });
        if (!r) return;
        form.place.value = `${r.lat.toFixed(6)}, ${r.lon.toFixed(6)}`;
        form.w.value = String(Math.max(100, Math.ceil(r.w / 10) * 10)); form.h.value = String(Math.max(100, Math.ceil(r.h / 10) * 10)); form.anchor.value = "c";
        support(); townHere();
      });
      form.place.addEventListener("input", sizeCheck);
      // a sprint map in France: its streets, buildings and the rest come from the town plan (the same as Données › Plan de ville),
      // which uses the national data and OpenStreetMap itself — one box, said as such, instead of two that did something else
      // (owner, 2026-12-09)
      const townHere = async () => {
        const p = parsePlace(form.place.value), { countryAt } = await import("../trace/terrain.js");
        const on = form.kind.value === "sprint" && !!p && countryAt(p[0], p[1]) === "FR";
        form.querySelector('[data-box="town"]').hidden = !on;
        form.querySelector('[data-box="bdtopo"]').hidden = on; form.querySelector('[data-box="osm"]').hidden = on;
        form.dataset.town = on ? "1" : "";
        sizeCheck();
      };
      form.place.addEventListener("input", townHere);
      form.querySelectorAll("[name=kind]").forEach((r) => r.addEventListener("change", townHere));
      form.querySelector("[data-here]").addEventListener("click", () => navigator.geolocation?.getCurrentPosition((p) => { form.place.value = `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`; support(); townHere(); }, () => {}, { enableHighAccuracy: true, timeout: 15000 }));
    },
    validate: async (x, form) => (!x.kind ? t("map.new.needKind") : x.place && !parsePlace(x.place) ? t("map.new.badPlace") : await sizeProblem(form)) });
  if (!v) { backToStart(); return; }
  const sprint = v.kind === "sprint", scale = sprint ? 4000 : Number(v.fscale) === 10000 ? 10000 : 15000, standard = sprint ? "ISSprOM2019-2" : "ISOM2017-2";
  const L = await import("../mapper/layout.js"), D = await import("../mapper/doc.js");
  const set = await L.loadSet(sprint ? "issprom2019-2" : "isom2017-2");
  const doc = D.blank({ title: v.title, scale, standard, colors: set.colors, spots: set.spots, symbols: L.scaled(set, scale).map((s) => ({ ...s, set: sprint ? "issprom2019-2" : "isom2017-2" })) });
  // the place typed is the area's centre or one of its corners: the map is centred on the area's centre
  const area = areaOfForm({ place: { value: v.place }, w: { value: v.w }, h: { value: v.h }, anchor: { value: v.anchor } });
  const place = area ? [area.lat, area.lon] : null;
  if (place) doc.realWorld = await realWorldAt(place, scale);
  const id = await createMap({ title: v.title, scale, standard, place: place ? { lat: place[0], lon: place[1] } : null });
  if (!id) return;
  goEditor(id);
  const E = await openEditor(id, { doc, version: 0, isNew: true });
  if (place && E) {
    const hw = (area.w * 1000) / scale / 2, hh = (area.h * 1000) / scale / 2;   // the area's half width and height, map mm
    E.dataArea = [-hw, -hh, hw, hh];
    E.live.transact("", () => E.live.setDocField("printArea", [-hw, -hh, hw, hh]));
    E.view.fit(E.dataArea);
    // the country's own vectors (BD TOPO, swissTLM3D, The National Map), finer than OpenStreetMap there; elsewhere OpenStreetMap
    const D = await import("../mapper/dataui.js");
    const nat = E.frame?.geo ? await D.nationalSource(E, E.frame) : null;
    if (v.bdtopo && !nat) v.osm = true;
    // one set of contours (owner, 2026-11-12: three came in together): a forest map the LiDAR's when it is asked for, else the
    // terrain model's; a sprint map the town plan's or the terrain model's by the town plan's rules, the LiDAR's only where those
    // are not (dataui.js reliefCover)
    // each step's run takes X, the editor as that step sees it (dataui.generate: the steps download together)
    const steps = [], step = (key, run, more = {}) => steps.push({ key, label: t(`map.gen.step.${key}`), run, ...more });
    // a sprint map in France: the town plan of the generator Virtuoz's races use (LiDAR, BD TOPO, BD ORTHO, cadastre,
    // OpenStreetMap; the townmap workflow, several minutes), its contours with it — one engine, not the separate imports
    if (sprint && nat === "bdtopo") {
      if (v.town) step("town", (X) => D.town(X, { contours: !!v.dem }));
      else if (v.dem) step("contours", (X) => D.contours(X, { quiet: true }));
    } else {
      if (v.dem && !(v.lidar && !sprint)) step("contours", (X) => D.contours(X, { quiet: true }));   // a forest map: the LiDAR's instead
      if (v.bdtopo && nat) step("national", (X) => D.national(X, { quiet: true }));
      if (v.osm) step("osm", (X) => D.osm(X, { quiet: true }));
    }
    // a sprint map's LiDAR keeps to where the relief of the steps before is not (reliefCover): it starts once they are done
    if (v.lidar) step("lidar", (X) => D.lidar(X, { quiet: true }), { after: sprint && steps.length > 0 });
    // each step in the middle of the map, with its stages and its bar, until the panel is closed (owner, 2026-12-08)
    if (steps.length) await D.generate(E, steps);
  }
}
/** The area of « Nouvelle carte »: { lat, lon (its centre), w, h (metres) } from the place, the size and which point the place is
 *  (its centre or a corner); null without a place or a size. */
function areaOfForm(form) {
  const p = parsePlace(form.place.value), w = Number(form.w.value), h = Number(form.h.value);
  if (!p || !(w > 0) || !(h > 0)) return null;
  const n = (lat, lon) => { const la = (h / 2) / 110574, lo = (w / 2) / (111320 * Math.cos((lat * Math.PI) / 180)); return { la, lo }; };
  const { la, lo } = n(p[0], p[1]), a = form.anchor?.value || "c";
  const lat = a === "c" ? p[0] : p[0] + (a[0] === "n" ? -la : la), lon = a === "c" ? p[1] : p[1] + (a[1] === "w" ? lo : -lo);
  return { lat, lon, w, h };
}
/**
 * What makes the area of « Nouvelle carte » impossible, or "": a size outside 100-10 000 m, the LiDAR's 16 tiles of 1 km
 * (trace/lidarmap.js MAX_TILES, counted as the tiles lie round the area), the town plan's 2 × 2 km (a sprint map in France).
 * L: trace/lidarmap.js, countryAt: trace/terrain.js's (loaded by the caller: the map picker asks as it is drawn).
 */
function problemOf(form, a, L, countryAt) {
  if (!a) return "";
  if (a.w < 100 || a.h < 100 || a.w > 10000 || a.h > 10000) return t("map.new.badSize");
  const nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 });
  if (form.lidar.checked) {
    const n = L.areaAround(a.lat, a.lon, a.w, a.h).ids.length;
    if (n > L.MAX_TILES) return t("map.new.tooLargeLidar", { w: nf.format(a.w), h: nf.format(a.h), n, max: L.MAX_TILES });
  }
  if (form.kind.value === "sprint" && form.town.checked && (a.w > 2000 || a.h > 2000) && countryAt(a.lat, a.lon) === "FR") return t("map.new.tooLargeTown");
  return "";
}
async function sizeProblem(form) {
  const a = areaOfForm(form);
  if (!a) return null;
  const [L, { countryAt }] = await Promise.all([import("../trace/lidarmap.js"), import("../trace/terrain.js")]);
  return problemOf(form, a, L, countryAt) || null;
}
/** A data checkbox with its ⓘ (outside the label, so that a tap on it does not tick the box). */
const dataBox = (name, on, label, tip, hidden = false) => `<span style="flex-basis:100%" data-box="${name}"${hidden ? " hidden" : ""}><label><input type="checkbox" name="${name}" ${on ? "checked" : ""}> ${t(label)}</label> <button type="button" class="muted" style="border:0;background:none;padding:0 2px;cursor:help;font:inherit" data-tip title="${t(tip).replace(/"/g, "&quot;")}" aria-label="${t(tip).replace(/"/g, "&quot;")}">ⓘ</button><span class="mp-tip muted" style="display:none;font-size:12.5px">${t(tip)}</span></span>`;
const parsePlace = (s) => { const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(String(s || "")); if (!m) return null; const la = Number(m[1].replace(",", ".")), lo = Number(m[2].replace(",", ".")); return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; };
/** The map's grid at a place: Lambert 93 in metropolitan France, the national grid in Switzerland and New Zealand, else UTM. */
async function realWorldAt([lat, lon], scale) {
  const F = await import("../mapper/data/frame.js");
  const { countryAt } = await import("../trace/terrain.js");
  const cc = countryAt(lat, lon);
  if (cc === "FR") { const [x, y] = F.toL93(lat, lon); return { x, y, angle: 0, grid: 0, paperGrid: 0, on: true, zone: 0, epsg: 2154, gridScale: 1 }; }
  // Switzerland in LV95, New Zealand in NZTM2000, the USA and Canada in NAD83 / UTM (their agencies' own), elsewhere WGS 84 / UTM
  const zone = Math.floor((lon + 180) / 6) + 1;
  const epsg = cc === "CH" ? 2056 : cc === "NZ" ? 2193 : (cc === "US" || cc === "CA") && lat >= 0 ? 26900 + zone : (lat >= 0 ? 32600 : 32700) + zone;
  const p4 = await F.proj4lib(), table = await F.crsTable();
  const def = table.epsg?.[String(epsg)] || `+proj=utm +zone=${zone}${lat < 0 ? " +south" : ""} +datum=WGS84 +units=m`;
  const [x, y] = p4("WGS84", def, [lon, lat]);
  void scale;
  return { x, y, angle: 0, grid: 0, paperGrid: 0, on: true, zone: 0, epsg, gridScale: 1 };
}

/** A map made on the server: its id, or null once the refusal is said (owner, 2026-11-17: a refused creation — the day's limit, the
 *  40 maps, no network — left an empty editor and not a word). */
async function createMap(card) {
  try { return (await S.create(card)).id; }
  catch (e) {
    await alertBox(e.status === 429 ? t("map.start.err.tooMany") : e.code === "quota" ? t("map.start.err.quota", { max: e.data?.max || 40 })
      : t("map.start.err.other", { error: e.status ? `${e.status} ${e.message || ""}`.trim() : e.message || String(e) }));
    backToStart();
    return null;
  }
}

// ---- a file imported -------------------------------------------------------------------------------------------------------------
async function importFile(file) {
  const IO = await import("../mapper/io.js");
  let got;
  try { got = await IO.openBytes(await file.arrayBuffer(), file.name); }
  catch (e) { toastErr(e); backToStart(); return; }
  const { doc, source, files } = got;
  if (!doc.title) doc.title = file.name.replace(/\.[^.]+$/, "");
  const id = await createMap({ title: doc.title, scale: doc.scale, standard: doc.standard || "" });
  if (!id) return;
  if (source) { await S.saveSource(id, source); await S.setCard(id, { source: { name: file.name, kind: "ocad", version: doc.ocad?.version || 0 } }); }
  for (const [sha, f] of Object.entries(files || {})) await S.saveFile(id, f.bytes, f.type || "application/octet-stream").catch(() => {});
  goEditor(id);
  const E = await openEditor(id, { doc, version: 0, source, isNew: true });
  if (E && doc.omap?.losses?.length) IO.sayLosses(E, doc.omap.losses);
}

// ---- opening a map ---------------------------------------------------------------------------------------------------------------
async function openMap(id) {
  let card, doc, version, source = null;
  try {
    card = await S.card(id);
    ({ doc, version } = await S.loadDoc(id));
    if (card.map.source) source = await S.loadSource(id);
    // changes made on this device without the network, newer than the server's
    const F = await import("../mapper/field.js");
    const pend = await F.pendingOf(id);
    if (pend && pend.base === version) { doc = pend.doc; await F.clearPending(id); }
  } catch (e) {
    // without the network: this device's copy
    const F = await import("../mapper/field.js");
    const kept = await F.keptMap(id);
    if (!kept) { await alertBox(e?.status === 403 ? t("map.list.notTeam") : e?.status === 404 ? t("map.list.gone") : e?.message || String(e)); history.replaceState(null, "", hashOf({})); show({}); return; }
    const pend = await F.pendingOf(id);
    card = { map: kept.card?.map || kept.card, role: kept.role }; doc = pend?.doc || kept.doc; version = pend?.base ?? kept.version; source = kept.source;
    return openEditor(id, { doc, version, source, card, role: kept.role, files: kept.files, offline: true });
  }
  if (!doc) { await alertBox(t("map.page.empty")); history.replaceState(null, "", hashOf({})); show({}); return; }
  return openEditor(id, { doc, version, source, card });
}
async function openEditor(id, { doc, version, source = null, card = null, role = null, files = {}, isNew = false }) {
  if (leaving) return null;
  const { openEditor: open } = await import("../mapper/editor.js");
  await closeEditor();
  if (leaving) return null;
  pageMain.innerHTML = "";
  const c = card || (await S.card(id).catch(() => null));
  const E = await open({ container: pageMain, id, card: c?.map || null, role: role || c?.role || "owner", doc, version, source, files, isNew, onClose, onStart, onExit });
  // a town map asked for before the page was left (« Plan de ville »): taken up again
  if (E && id && !isNew) import("../mapper/dataui.js").then((D) => D.resumeTown(E)).catch(() => {});
  return E;
}

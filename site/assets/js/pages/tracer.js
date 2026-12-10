// Compoz (#/tracer; « Organisation › Tracer » from 2026-10-15): course setting in the browser, as Purple Pen does it. Since
// 2026-12-09 (owner) the module lands on the list of one's course settings (those one created or whose team one belongs to:
// worklist.js) — each with its picture, its facts (its event, courses, map, team) and what can be done with it (open, rename,
// team, the event it is tied to, delete or leave) —, « Nouveau tracé » (a name and a map: a file, a club's map, one of one's
// Carto maps) and « Importer » (an Ozimut file .ozmt or .ocnt, a Purple Pen file .ppen, an OCAD course setting, an IOF XML, with
// their map) on top, files dropped anywhere on it. One opened (?id=) is the editor (tracer/editor.js) in full window; its ✕ comes
// back to the list, the one left marked (?sel=); the browser's Back and Forward go between the two (the router's onQuery). « ↗ »
// moves one to a tab of its own (?fen=1; fullwin.js). ?nouveau=1 and ?importer=1 open the list on that action (the editor's
// Fichier menu, Orga's links with ?ev=). Courses stay secret: only the team opens one (functions/api/tracer), and an encrypted
// one has no picture on the list.

import { html, fmtDate } from "../util.js";
import * as auth from "../auth.js";
import * as S from "../tracer/store.js";
import * as M from "../tracer/model.js";
import { readPpen } from "../tracer/ppen.js";
import { readOcn, isOcnFile, ACCEPT as OCN_ACCEPT } from "../tracer/ocnfile.js";
import { openMap, isMapFile, mimeOf, imageDpi, isPdf, isVectorMap, MAP_ACCEPT, formatName } from "../tracer/mapsrc.js";
import { geoFromWorld } from "../tracer/geo.js";
import { dropHtml, dropZone } from "../tracer/dialogs.js";
import { centreOnMap } from "../tracer/calage.js";
import * as OFF from "../tracer/offline.js";
import { bindFull, setFull, leaveFull, inOwnTab } from "../fullwin.js";
import { betaNotice } from "../beta.js";
import { t, tn, lang, locale } from "../tracer/lang.js";
import { bindPicker, sourceOf } from "../orgmapuse.js";
import { confirmBox } from "../askbox.js";
import { mountList, toast } from "../worklist.js";

const today = () => new Date().toISOString().slice(0, 10);
let current = null, pageMain = null, leaving = false;

// the event of Orga the page was opened from (its « Tracé » tab, ?ev=<id>; owner, 2026-11-12): a new course setting is that
// event's — its competition, or its name and day for a training — and tied to it (functions/api/tracer `event`)
let forEvent = null;
/** The OCAD / Mapper files the event's analysis kept from its circuits' import (owner, 2026-11-12: no second upload), as Files. */
async function analysisFiles(aid) {
  const get = async (p) => {
    const r = await fetch(`api/analyses/${encodeURIComponent(aid)}/source${p}`, { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) throw Object.assign(new Error(`http ${r.status}`), { code: (await r.json().catch(() => null))?.error });
    return r;
  };
  const { files } = await (await get("")).json();
  if (!files?.length) throw Object.assign(new Error("none"), { code: "none" });
  return Promise.all(files.map(async (x) => new File([await (await get(`/${x.i}`)).blob()], x.name || `file-${x.i}.ocd`)));
}
async function loadOrgaEvent(id) {
  try {
    const r = await fetch(`api/events/${encodeURIComponent(id)}`, { credentials: "same-origin", cache: "no-store" });
    const d = r.ok ? await r.json() : null;
    return d?.event && (d.member || d.admin) ? d.event : null;
  } catch (e) { return null; }
}

export async function render(main, r) {
  pageMain = main; leaving = false; mode = null; chain = Promise.resolve();
  bindFull();
  // the beta notice once; the list or the course setting the address names (owner, 2026-12-09: the module lands on its list)
  notice = betaNotice("tracer");
  await show(r.query);
  return { title: t("trc.page.title"), onQuery: (q) => { show(q); },
    cleanup: () => { leaving = true; window.__tracer?.close?.(); leaveFull(); } };
}

// ---- the two views: the list of one's course settings, one in the editor; one change at a time (closing saves first) ----------
let mode = null, notice = null, chain = Promise.resolve(), pendingFiles = null, list = null;
const hashOf = (q = {}) => { const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v != null && v !== "")); if (inOwnTab()) p.set("fen", "1"); const s = p.toString(); return `#/tracer${s ? `?${s}` : ""}`; };
const listHash = () => hashOf({});
function show(q) {
  chain = chain.then(() => view(q)).catch((e) => alertBox(e?.message || String(e)));
  return chain;
}
async function view(q) {
  if (leaving) return;
  if (q.ev) forEvent = await loadOrgaEvent(q.ev);
  if (q.id) {
    if (mode === "editor" && window.__tracer && !window.__tracer.blank && window.__tracer.meta?.id === q.id) return;
    toEditor();
    await notice;
    if (q.invite) await joinByInvite(q.id, q.invite);
    await openEvent(q.id);
    return;
  }
  await toList(q.sel || null);
  await notice;
  if (leaving || mode !== "list") return;
  const quiet = () => history.replaceState(null, "", hashOf({ sel: q.sel }));
  if (q.nouveau) { quiet(); choose("new", takePending()); }
  else if (q.importer) { quiet(); choose("import", takePending()); }
  // Orga's « Importer les fichiers des circuits » of an event's analysis (its OCAD files, kept with it)
  else if (forEvent?.analysis && q.depuis === "analyse") { quiet(); analysisFiles(forEvent.analysis).then((f) => choose("import", f)).catch((e) => alertBox(t("trc.page.fromAnalysisErr", { err: e.code || e.message }))); }
  // files handed over (the phone's share sheet, an app's « Ouvrir avec »: pwa.js inbox): a new course setting on them
  else if (q.recu) { quiet(); import("../pwa.js").then((m) => m.takeInbox()).then((f) => { if (f.length) choose("new", f); }).catch(() => {}); }
}
const takePending = () => { const f = pendingFiles; pendingFiles = null; return f; };
/** The editor's place: the whole window (as the analyses), the list gone. */
function toEditor() {
  mode = "editor";
  setFull(true);
  pageMain.innerHTML = html`<div class="boot"><div class="spinner"></div><p>${t("trc.page.opening")}</p></div>`;
}
/** A course setting opened from the list (a card, one just made or imported): its address, then the editor. */
function goEditor(id) {
  history.pushState(null, "", hashOf({ id }));
  toEditor();
}
let switching = false;
async function closeEditor() {
  const E = window.__tracer;
  if (!E) return;
  switching = true;
  try { await E.close(); } finally { switching = false; }
}
const COURSE_ICON = `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M10 38l6-11 6 11z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="30" cy="16" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="36" cy="34" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="36" cy="34" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M19 28l7-8M33 21l2 8" stroke="currentColor" stroke-width="2"/></svg>`;
const LOCK_ICON = `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><rect x="12" y="21" width="24" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M17 21v-5a7 7 0 0 1 14 0v5" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
async function toList(sel) {
  await closeEditor();
  if (leaving) return;
  mode = "list";
  if (!inOwnTab()) leaveFull();
  pageMain.innerHTML = "";
  list = mountList(pageMain, {
    cls: "wl-tracer", title: t("trc.list.title"), lede: t("trc.list.lede"), note: t("trc.list.note"),
    newLabel: t("trc.page.newEvent"), importLabel: t("trc.list.import"), importAccept: `${OCN_ACCEPT},.ppen,.xml,${MAP_ACCEPT}`,
    dropHint: t("trc.list.drop"), searchPh: t("trc.list.search"), loading: t("trc.page.loading"), empty: escA(t("trc.list.empty")),
    noMatch: t("trc.list.noMatch"), offline: t("trc.list.offline"), selected: sel,
    // (an encrypted one has no picture — it would show the server the map and the courses —: a lock in its place)
    placeholder: (e) => (e.encrypted ? LOCK_ICON : COURSE_ICON),
    load: async () => { const items = await loadEvents(); return { items, offline: items.some((x) => x.offline) }; },
    errText: (e) => t("trc.page.listErr", { err: e.code || e.message }),
    thumb: (e) => (e.thumb && !e.encrypted && !e.offline ? `api/tracer/${encodeURIComponent(e.id)}/thumb?v=${encodeURIComponent(e.thumb)}` : ""),
    name: (e) => e.title || t("trc.page.untitled"),
    facts: (e) => [
      [e.date ? fmtDate(e.date, "short") : "", e.eventName ? (e.tie === "pending" ? t("trc.page.tiePending", { name: e.eventName }) : e.eventName) : t("trc.page.noTie")].filter(Boolean).join(" · "),
      [e.courses != null ? tn("trc.list.courses", e.courses) : "", e.controls != null ? tn("trc.page.nControls", e.controls) : "",
        e.mapFrom === "club" ? t("trc.list.mapClub", { name: e.mapName || "" }) : e.mapFrom === "carto" ? t("trc.list.mapCarto") : e.mapName ? t("trc.list.mapFile", { name: e.mapName }) : "",
        e.frozen ? t("trc.list.frozen") : ""].filter(Boolean).join(" · "),
      e.mine === false ? t("trc.list.sharedBy", { name: e.ownerName || "" }) : e.team > 1 ? tn("trc.list.team", e.team) : t("trc.list.alone"),
      e.updated ? (e.updatedBy ? t("trc.list.changedBy", { date: fmtDate(e.updated.slice(0, 10), "short"), name: e.updatedBy }) : t("trc.list.changed", { date: fmtDate(e.updated.slice(0, 10), "short") })) : "",
    ],
    tags: (e) => [...(e.encrypted ? [{ text: `🔒 ${t("trc.list.encrypted")}`, tip: t("trc.list.encryptedTip") }] : []),
      ...(e.offline ? [{ text: t("trc.page.tagOffline") }] : []), ...(e.pending ? [{ text: t("trc.page.tagPending") }] : [])],
    actions: (e) => [
      { k: "open", label: t("trc.list.open"), primary: true },
      ...(e.offline ? [] : [
        { k: "rename", label: t("trc.list.rename") },
        { k: "team", label: t("trc.list.teamBtn"), tip: t("trc.list.teamTip") },
        ...(e.mine ? [{ k: "tie", label: t("trc.list.tieBtn"), tip: t("trc.list.tieTip") }] : []),
        e.mine ? { k: "delete", label: t("trc.list.delete"), danger: true } : { k: "leave", label: t("trc.list.leave"), danger: true },
      ]),
    ],
    onNew: () => choose("new"),
    onImport: (files) => choose(files.some((f) => isPpenFile(f) || isOcnFile(f)) ? "import" : "new", files),
    onAction: (k, e) => action(k, e),
  });
}
/** What a card's buttons do. The team's and the event's dialogs are the editor's own, given what they need of it. */
async function action(k, e) {
  if (k === "open") { goEditor(e.id); return show({ id: e.id }); }
  const say = (msg, ms) => toast(msg, ms);
  if (k === "rename") {
    const v = await modal({ title: t("trc.list.rename"), ok: t("trc.list.renameOk"), body: nameField(e.title), validate: kindProblem });
    if (!v) return;
    try { await S.api(`/${e.id}`, { method: "PUT", body: { title: v.title.trim() } }); }
    catch (err) { alertBox(err.status === 403 ? t("trc.list.notSetter") : t("trc.page.openErr", { err: err.code || err.message })); return; }
    return list?.refresh(e.id);
  }
  if (k === "team" || k === "tie") {
    let info;
    try { info = await S.api(`/${e.id}`); } catch (err) { alertBox(t("trc.page.openErr", { err: err.code || err.message })); return; }
    const pseudo = { meta: info.event, role: info.role, ev: null, toast: say };
    if (k === "team") await (await import("../tracer/dialogs.js")).teamDialog(pseudo);
    else await (await import("../tracer/handover.js")).tieDialog(pseudo);
    return list?.refresh(e.id);
  }
  if (k === "delete") return deleteEvent(e);
  if (k === "leave") {
    if (!(await confirmBox(t("trc.list.leaveQ", { title: e.title }), { ok: t("trc.list.leave") }))) return;
    try { await S.api(`/${e.id}/leave`, { method: "POST", body: {} }); }
    catch (err) { alertBox(err.code === "group" ? t("trc.list.leaveGroup") : t("trc.page.openErr", { err: err.code || err.message })); return; }
    await OFF.dropEvent(e.id).catch(() => {});
    return list?.refresh(null);
  }
}

// ---- the editor's own ways out -------------------------------------------------------------------------------------------------
/** ✕ in the editor: saved and closed, back to the list with this course setting marked. */
function onExit() {
  const id = window.__tracer?.meta?.id || null;
  history.pushState(null, "", hashOf({ sel: id }));
  show({ sel: id });
}
/** The editor closed by itself (« ↗ » moved it to a tab of its own): the list here. */
function onClose() {
  if (leaving || switching) return;
  history.replaceState(null, "", listHash());
  show({});
}
/** The editor's Fichier › Nouveau / Ouvrir / Importer, and files dropped on it to import: the list, on that action. */
function onStart(kind = "", files = null) {
  if (files?.length) pendingFiles = files;
  const q = { sel: window.__tracer?.meta?.id || null, nouveau: kind === "new" ? "1" : null, importer: kind === "import" ? "1" : null };
  history.pushState(null, "", hashOf(q));
  show(q);
}
async function choose(kind, files = null) {
  if (kind === "new") await newEvent(pageMain, files);
  else await importEvent(pageMain, files || []);
}

/** One's events (those one created or whose team one belongs to); without network, those kept on this device. */
async function loadEvents() {
  try { const d = await S.api(""); current = { club: d.club, clubs: d.clubs || [] }; return d.events; }
  catch (e) {
    const kept = e.status ? [] : await OFF.keptEvents().catch(() => []);
    if (!kept.length) throw e;
    return kept.map((x) => ({ ...x, mine: false, offline: true }));
  }
}
/** A course setting deleted for good, by its owner: its card, map, versions, comments, photos (the server's DELETE), and this
 *  device's offline copy; an analysis published from it stays (it is Orga's). */
async function deleteEvent(e) {
  if (!e) return;
  const ok = await modal({ title: t("trc.page.delTitle", { title: e.title }), ok: t("trc.page.delOk"), body: `<p>${escA(t("trc.page.delBody"))}</p>` });
  if (!ok) return;
  try { await S.api(`/${e.id}`, { method: "DELETE" }); }
  catch (err) { alertBox(t("trc.page.delErr", { err: err.code || err.message })); return; }
  await OFF.dropEvent(e.id).catch(() => {});
  list?.refresh(null);
}

// ---- a modal outside the editor (same look) -------------------------------------------------------------------------------
async function modal(opts) { return (await import("../tracer/dialogs.js")).modal(null, opts); }
const field = (label, input, hint = "") => `<label class="tr-field"><span>${label}</span>${input}${hint ? `<small>${hint}</small>` : ""}</label>`;
const escA = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---- the course setting's name (owner, 2026-12-09: a name alone — not necessarily the event's —; its competition and day come
// from the event its owner ties it to later, Équipe et course › Événement associé)
const nameField = (title = "") => field(escA(t("trc.page.nameLabel")), `<input name="title" maxlength="140" value="${escA(title)}" placeholder="${escA(t("trc.page.namePh"))}">`, escA(t("trc.page.nameHint")));
const kindProblem = (o) => ((o.title || "").trim().length < 3 ? t("trc.page.needName") : null);
/** « Carte privée » (owner, 2026-11-06): the map left out of the administrators' collection; off by default. */
const privField = (on = false) => `<label class="tr-check" title="${escA(t("trc.priv.tip"))}"><input type="checkbox" name="priv"${on ? " checked" : ""}> ${escA(t("trc.priv.label"))}</label>`;
async function createEvent(v) {
  const body = { title: v.title.trim(), mapPrivate: !!v.priv, ...(clubMap ? { orgMap: sourceOf(clubMap) } : {}) };
  try {
    const id = (await S.api("", { method: "POST", body })).id;
    if (cartoFrom) await S.api(`/${id}`, { method: "PUT", body: { cartoMap: { id: cartoFrom.id, version: cartoFrom.version } } }).catch(() => {});
    return { id, title: body.title };
  }
  catch (e) { alertBox(e.code === "not organiser" ? t("trc.page.notOrganiser") : t("trc.page.createErr", { err: e.code || e.message })); return null; }
}
const isPpenFile = (f) => /\.(ppen|xml)$/i.test(f.name);
/** An OCAD file's course setting (OCAD's « Course Setting » projects; owner, 2026-11-04): the event its courses make — controls
 *  with their descriptions, courses, a finish where a course ends at its start —, its map's name (the file itself when it holds
 *  a map, else the background map OCAD shows under the courses, its first OCAD or Mapper template), or null when it has no
 *  course. Classes, the advanced level's, for administrators only. */
async function ocadCourses(file) {
  if (!/\.ocd$/i.test(file.name)) return null;
  let map, holdsMap;
  try { const O = await import("../tracer/vmap/ocad.js"); holdsMap = O.holdsMap; ({ map } = O.readOcad(new Uint8Array(await file.arrayBuffer()))); } catch (e) { return null; }
  const cs = map.courseSetting;
  if (!cs?.courses.length) return null;
  const iof = await import("../tracer/iofin.js");
  await (await import("../tracer/symbols.js")).loadSymbols().catch(() => {});
  const got = iof.fromOcad(cs);
  const ev = M.newEvent({ lang: lang(), map: { kind: "none", scale: map.scale || 10000 } });
  ev.title = file.name.replace(/\.ocd$/i, "");
  iof.importInto(ev, got, { fileMm: false });
  const self = holdsMap(map);
  // its layout images (logos): drawn with the map when the file is the map, else image objects of the event where OCAD shows them
  const logos = self ? 0 : await iof.addLayoutImages(ev, map, { fileMm: false });
  const tpl = (map.templates || []).find((x) => /\.(ocd|omap|xmap)$/i.test(x.file));
  ev.map.file = self ? file.name : tpl ? tpl.file.split(/[\\/]/).pop() : "";
  return { ev, self, forked: got.forked, atStart: got.atStart, intervals: Object.values(ev.courses).filter((c) => c.intervals).map((c) => c.name), logos };
}
const fmtN = (v) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }).format(v);
/** « 48.3912, -1.1734 » (or with decimal commas and « ; ») → [lat, lon], or null. */
function osmPlace(text) {
  const m = String(text || "").trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[;,\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1].replace(",", ".")), lon = Number(m[2].replace(",", "."));
  return Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}
/** A file's size in megabytes, one decimal, in the interface's language. */
const fmtMb = (bytes) => t("trc.page.mb", { n: new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(bytes / 1e6) });
/** An OCAD or Mapper map opened as soon as it is chosen: its scale, size and georeference shown before the event is made. */
async function openVectorFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let err = null;
  const src = await openMap(bytes, mimeOf(file.name, file.type), file.name).catch((e) => { err = e; return null; });
  if (!src) return { err };
  src.bytes = bytes;
  src.geoInfo = await (await import("../tracer/vmap/georef.js")).geoFromVector(src.vmap, src).catch(() => null);
  return { src };
}
const vectorLabel = (src) => `${formatName(src)}, 1:${fmtN(src.scale)}, ${fmtN(src.w)} × ${fmtN(src.h)} mm${src.geoInfo ? `, ${t("trc.page.georef", { name: src.geoInfo.name })}` : ""}`;
const baseName = (n) => String(n || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "").toLowerCase();

// ---- a new event: its map, dropped or chosen ----------------------------------------------------------------------------------
// « Une carte du club » (docs/clubs/design.md §2, orgmapuse.js): the club's map taken as if dropped, its source sent with the event
// (functions/api/tracer `orgMap`), the map lent to whoever may not download it
let clubMap = null;
// a map handed over by Cartographier (mapper/io.js toTracer): its document followed version by version — { id, version, name }
let cartoFrom = null;
async function newEvent(main, files = null) {
  let mapFile = null, vec = null, handed = false;
  clubMap = null;
  const v = await modal({ title: t("trc.page.newEvent"), wide: true, ok: t("trc.page.create"), body: `
    ${nameField(forEvent?.name || "")}
    ${dropHtml("tr-new-drop", t("trc.page.newDrop"), MAP_ACCEPT, false)}
    <div class="tr-mapsrc"><b>${escA(t("trc.page.mapFrom"))}</b>
      <div class="om-pick" id="tr-new-club"></div>
      <div class="om-pick" id="tr-new-carto"></div></div>
    <p class="tr-hint" id="tr-new-map">${escA(t("trc.page.newMapHint"))}</p>
    ${privField()}
    <p class="tr-hint">${t("trc.gen.toMapper")}</p>
    <div class="tr-grid2">${field(escA(t("trc.page.scaleLabel")), '<input name="scale" value="10000" inputmode="numeric">')}
    ${field(escA(t("trc.page.dpiLabel")), `<input name="dpi" inputmode="numeric" placeholder="${escA(t("trc.page.dpiPh"))}">`, escA(t("trc.page.dpiHint")))}
    ${field(escA(t("trc.page.stdLabel")), `<select name="std"><option value="2017">${escA(t("trc.page.stdForest"))}</option><option value="Spr2019">${escA(t("trc.page.stdSprint"))}</option></select>`)}</div>
    <details class="tr-details" id="tr-new-osm"><summary>${escA(t("trc.osm.summary"))}</summary>
      <p class="tr-hint">${escA(t("trc.osm.intro"))}</p>
      <div class="tr-grid2">${field(escA(t("trc.osm.where")), '<input name="osmll" placeholder="48.3912, -1.1734" inputmode="decimal">', escA(t("trc.osm.whereHint")))}
      ${field(escA(t("trc.osm.sheet")), `<select name="osmsheet"><option value="210x297">A4 ${escA(t("trc.osm.portrait"))}</option><option value="297x210">A4 ${escA(t("trc.osm.landscape"))}</option><option value="297x420">A3 ${escA(t("trc.osm.portrait"))}</option><option value="420x297">A3 ${escA(t("trc.osm.landscape"))}</option></select>`)}</div>
      <p><button type="button" class="btn btn-sm" id="tr-osm-here">${escA(t("trc.osm.here"))}</button> <span class="tr-hint" id="tr-osm-msg"></span></p>
    </details>`,
  onOpen: (f, done) => {
    const show = (html, bad = false) => { const p = f.querySelector("#tr-new-map"); p.innerHTML = html; p.classList.toggle("tr-bad", bad); };
    const take = async (list) => {
      clubMap = null;                                    // a file of one's own: no longer the club's map
      if (cartoFrom && !list.some((x) => x.name === cartoFrom.name)) cartoFrom = null;
      if (list.some((x) => isPpenFile(x) || isOcnFile(x))) { handed = true; done(null); importEvent(main, list); return; }   // the import
      const file = list.find(isMapFile);
      if (!file) { show(t("trc.page.notMap", { name: escA(list[0].name) }), true); return; }
      mapFile = file; vec = null;
      if (isVectorMap(file.name)) {
        show(t("trc.page.reading", { name: escA(file.name) }));
        // an OCAD file holding courses, dropped here with its map or alone: an import (its courses, on itself or on the map it names)
        for (const x of list) if (/\.ocd$/i.test(x.name) && await ocadCourses(x)) { handed = true; done(null); importEvent(main, list); return; }
        const r = await openVectorFile(file);
        if (mapFile !== file) return;                        // another file chosen meanwhile
        if (!r.src) { mapFile = null; show(escA(mapError(r.err)), true); return; }
        vec = r.src;
        f.elements.scale.value = String(vec.scale);
        stdByScale();
        show(t("trc.page.mapOk", { name: escA(file.name), info: escA(vectorLabel(vec)) }));
        return;
      }
      show(t("trc.page.mapOk", { name: escA(file.name), info: escA(`${isPdf(file.name, file.type) ? "PDF" : t("trc.page.image")}, ${fmtMb(file.size)}`) }));
      if (!isPdf(file.name, file.type)) { const dpi = imageDpi(await file.arrayBuffer()); if (dpi && !f.elements.dpi.value) f.elements.dpi.value = String(dpi); }
    };
    // the map standard follows the scale (a map at 1:5 000 or larger is a sprint map) until the setter chooses it
    let stdChosen = false;
    const stdByScale = () => { const s = Number(f.elements.scale.value); if (!stdChosen && s > 100) f.elements.std.value = s <= 5000 ? "Spr2019" : "2017"; };
    f.elements.std.addEventListener("change", () => { stdChosen = true; });
    f.elements.scale.addEventListener("input", stdByScale);
    dropZone(f.querySelector("#tr-new-drop"), take);
    bindPicker(f.querySelector("#tr-new-club"), "tracer", async (list, src) => { await take(list); if (mapFile && list.includes(mapFile)) clubMap = src; }, { empty: true });
    // one's own maps in Cartographier: written as an OCAD file here, followed version by version (`cartoMap`)
    cartoPicker(f.querySelector("#tr-new-carto"), async (file, m) => { cartoFrom = { id: m.id, version: m.version || 0, name: file.name }; await take([file]); });
    if (files?.length) take(files);
    // no map: the event set on OpenStreetMap, at a place typed or the device's
    f.querySelector("#tr-osm-here").addEventListener("click", () => {
      const msg = f.querySelector("#tr-osm-msg");
      if (!navigator.geolocation) { msg.textContent = t("trc.osm.noGps"); return; }
      msg.textContent = t("trc.osm.locating");
      navigator.geolocation.getCurrentPosition((p) => { f.elements.osmll.value = `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`; msg.textContent = ""; }, () => { msg.textContent = t("trc.osm.noGps"); }, { enableHighAccuracy: false, timeout: 15000 });
    });
  },
  validate: (o) => kindProblem(o) || (!mapFile && osmPlace(o.osmll) ? (!(Number(o.scale) > 100) ? t("trc.page.badScale") : null) : !mapFile && String(o.osmll || "").trim() ? t("trc.osm.badPlace") : !mapFile ? t("trc.page.needMap") : isVectorMap(mapFile.name) && !vec ? t("trc.page.mapReading") : !(Number(o.scale) > 100) ? t("trc.page.badScale")
    : !isPdf(mapFile.name, mapFile.type) && !vec && o.dpi && !(Number(o.dpi) > 10) ? t("trc.page.badDpi") : null) });
  if (!v) return handed ? "import" : null;               // a .ppen, .ozmt or .ocnt dropped here went on to the import
  // no map file: an event set on OpenStreetMap (owner, 2026-11-16) — a blank sheet at the scale chosen, georeferenced round the
  // place given, north up; OpenStreetMap shows under the courses and prints in the map's place (tracer/backdrop.js)
  if (!mapFile) {
    const [lat, lon] = osmPlace(v.osmll), [w, h] = String(v.osmsheet || "210x297").split("x").map(Number), scale = Number(v.scale), mPerMm = scale / 1000;
    const created0 = await createEvent(v);
    if (!created0) return null;
    const ev0 = M.newEvent({ title: created0.title, lang: lang(), standard: v.std, map: { kind: "none", scale, w, h } });
    if (v.std === "Spr2019") ev0.appearance.itemScaling = "RelativeToMap";      // ISSprOM: its sizes at the map's scale
    const p = (lat * Math.PI) / 180, mLat = 111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p), mLon = 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p);
    const kx = mLon / mPerMm, ky = mLat / mPerMm;         // map mm per degree east and north
    ev0.geo = { a: kx, b: 0, c: w / 2 - kx * lon, d: 0, e: ky, f: h / 2 - ky * lat };
    ev0.printBg = "osm";
    await S.saveEvent(created0.id, ev0, null, 0);
    goEditor(created0.id);
    openEvent(created0.id);
    return created0.id;
  }
  const bytes = vec?.bytes || new Uint8Array(await mapFile.arrayBuffer()), type = mimeOf(mapFile.name, mapFile.type);
  let err = null;
  const src = vec || await openMap(bytes, type, mapFile.name, Number(v.dpi) || 0).catch((e) => { err = e; return null; });
  if (!src) { alertBox(mapError(err)); return null; }
  const created = await createEvent(v);
  if (!created) return null;
  const dpi = src.kind === "bitmap" ? src.dpi || 300 : 0;
  const ev = M.newEvent({ title: created.title, lang: lang(), standard: v.std, map: { kind: src.kind === "vector" ? "ocad" : src.kind, file: mapFile.name, scale: Number(v.scale), dpi,
    w: src.kind === "bitmap" ? (src.pxW * 25.4) / dpi : src.w, h: src.kind === "bitmap" ? (src.pxH * 25.4) / dpi : src.h, ox: src.ox, oy: src.oy } });
  if (v.std === "Spr2019") ev.appearance.itemScaling = "RelativeToMap";
  if (src.world) { const g = geoFromWorld(ev, src.world.wf, null, src.pxW, src.pxH, src.world.crs); if (g) ev.geo = g; }   // a GeoTIFF
  if (src.geoInfo) ev.geo = src.geoInfo.geo;                 // an OCAD or Mapper map's own
  await S.saveMap(created.id, bytes, type, null);
  await S.api(`/${created.id}`, { method: "PUT", body: { map: { name: mapFile.name, type, size: bytes.length } } });
  await S.saveEvent(created.id, ev, null, 0);
  goEditor(created.id);
  openEvent(created.id);
  return created.id;
}

// ---- an imported event: an Ozimut file (.ozmt or .ocnt, which holds its map), or a Purple Pen file (.ppen) and its map, dropped together or one after the other
async function importEvent(main, files = []) {
  const st = { ppen: null, ocn: null, ocad: null, iof: false, ev: null, map: null, mapFromOcn: false, notes: [] };
  const v = await modal({ title: t("trc.page.importEvent"), wide: true, ok: t("trc.page.import"), body: `
    <p>${t("trc.page.importBody")}</p>
    ${dropHtml("tr-imp-drop", t("trc.page.importDrop"), `${OCN_ACCEPT},.ppen,.xml,${MAP_ACCEPT}`)}
    <ul class="tr-files" id="tr-imp-files"></ul>
    ${privField()}
    ${nameField()}`,
  onOpen: (f) => {
    const render = () => {
      if (st.ev?.title && !f.elements.title.value.trim()) f.elements.title.value = st.ev.title;        // the file's own title, to change at will
      const ev = st.ev, expected = ev?.map?.file || "", ocad = /\.(ocd|omap|xmap)$/i.test(expected) || ev?.map?.kind === "ocad";
      const lines = [];
      // the event file's line: its name, title, courses and controls, and its map
      const fileVars = (name, inside) => ({ name: escA(name), title: escA(ev.title || t("trc.page.untitled")),
        courses: tn("trc.page.nCourses", Object.keys(ev.courses).length), controls: tn("trc.page.nControls", Object.values(ev.controls).filter((c) => c.kind === "normal").length),
        map: `${expected ? t("trc.page.itsMap", { file: escA(expected), scale: ev.map.scale }) : ""}${inside ? t("trc.page.mapInside") : ""}` });
      if (st.ocn && ev) lines.push(`<li class="ok">${t("trc.page.ocnLine", fileVars(st.ocn.name, st.mapFromOcn))}</li>`);
      else if (st.ocad && ev) {
        const self = st.ocad.self && st.map === st.ppen;
        lines.push(`<li class="ok">${t("trc.page.ocadLine", { ...fileVars(st.ppen.name, self), map: self ? t("trc.page.mapInside") : expected ? t("trc.page.itsMap", { file: escA(expected), scale: ev.map.scale }) : "" })}</li>`);
        if (st.ocad.logos) lines.push(`<li class="ok">${tn("trc.page.ocadLogos", st.ocad.logos)}</li>`);
        if (st.ocad.intervals.length) lines.push(`<li class="ok">${t("trc.page.ocadIntervals", { list: escA(st.ocad.intervals.join(", ")) })}</li>`);
        if (st.ocad.atStart.length) lines.push(`<li class="ok">${t("trc.page.ocadAtStart", { list: escA(st.ocad.atStart.join(", ")) })}</li>`);
        if (st.ocad.forked.length) lines.push(`<li class="warn">${t("trc.page.ocadForked", { list: escA(st.ocad.forked.join(", ")) })}</li>`);
      }
      else if (st.ppen && ev) lines.push(`<li class="ok">${t("trc.page.ppenLine", fileVars(st.ppen.name, false))}</li>`);
      else lines.push(`<li class="todo">${escA(t("trc.page.fileTodo"))}</li>`);
      if (st.map && (st.mapFromOcn || (st.ocad && st.map === st.ppen))) { /* the file's own map: said on its line */ }
      else if (st.map && st.ocad && !expected) lines.push(`<li class="ok">${t("trc.page.mapLine", { name: escA(st.map.name), info: escA(`${isVectorMap(st.map.name) ? t("trc.page.ocadOrMapper") : isPdf(st.map.name, st.map.type) ? "PDF" : t("trc.page.image")}, ${fmtMb(st.map.size)}`) })}</li>`);
      else if (st.map) {
        const vec = isVectorMap(st.map.name), same = !expected || baseName(expected) === baseName(st.map.name);
        lines.push(`<li class="ok">${t("trc.page.mapLine", { name: escA(st.map.name), info: escA(`${vec ? t("trc.page.ocadOrMapper") : isPdf(st.map.name, st.map.type) ? "PDF" : t("trc.page.image")}, ${fmtMb(st.map.size)}`) })}</li>`);
        if (vec && ocad && !same) lines.push(`<li class="ok">${t(st.ocad ? "trc.page.ocadOtherMap" : "trc.page.otherVersion", { file: escA(expected) })}</li>`);
        else if (!same || (vec && !ocad && ev)) lines.push(`<li class="warn">${t(st.ocad ? "trc.page.ocadNotMap" : "trc.page.notPpenMap", { file: escA(expected) })}</li>`);
      } else lines.push(`<li class="todo">${st.ocad && expected ? t("trc.page.mapTodoOcadCs", { file: escA(expected) }) : ocad ? t("trc.page.mapTodoOcad", { file: escA(expected) }) : expected ? t("trc.page.mapTodoFile", { file: escA(expected) }) : escA(t("trc.page.mapTodo"))}</li>`);
      for (const n of st.notes) lines.push(`<li class="bad">${n}</li>`);
      f.querySelector("#tr-imp-files").innerHTML = lines.join("");
    };
    const take = async (list) => {
      st.notes = [];
      for (const file of list) {
        if (isOcnFile(file)) {
          try {
            const r = await readOcn(await file.arrayBuffer());
            st.ev = r.ev; st.ocn = file; st.ppen = null; st.ocad = null;
            if (r.map) { st.map = new File([r.map.bytes], r.map.name, { type: r.map.type || mimeOf(r.map.name, "") }); st.mapFromOcn = true; }
            st.extra = r.extra || []; st.dem = r.dem || null;
            if (f.elements.title && !f.elements.title.value) f.elements.title.value = st.ev.title || "";
          } catch (e) { st.notes.push(t("trc.page.fileErr", { name: escA(file.name), err: escA(e.message) })); }
        } else if (isPpenFile(file)) {
          const text = await file.text();
          try { st.ev = readPpen(text); st.ppen = file; st.ocn = null; st.ocad = null; st.iof = false; if (st.mapFromOcn) { st.map = null; st.mapFromOcn = false; } if (f.elements.title && !f.elements.title.value) f.elements.title.value = st.ev.title || ""; }
          catch (e) {
            // an IOF XML CourseData (Condes, OCAD, MeOS…): the advanced level's import, every account's since 2026-11-08
            const iof = /\.xml$/i.test(file.name) ? await import("../tracer/iofin.js") : null;
            const kind = iof?.iofKind(text);
            if (kind === "coursedata3" || kind === "coursedata2") {
              const data = iof.readIof(text), ev = M.newEvent({ lang: lang(), map: { kind: "none", scale: data.scale || 10000 } });
              ev.title = file.name.replace(/\.xml$/i, "");
              iof.importInto(ev, data, { fileMm: false });
              st.ev = ev; st.ppen = file; st.ocn = null; st.ocad = null; st.iof = true; if (st.mapFromOcn) { st.map = null; st.mapFromOcn = false; }
              if (f.elements.title && !f.elements.title.value) f.elements.title.value = ev.title;
            } else st.notes.push(t("trc.page.badPpen", { name: escA(file.name) }));
          }
        } else if (isMapFile(file)) {
          // an OCAD course-setting file: the event (its courses), and its own map when it holds one
          const oc = /\.ocd$/i.test(file.name) ? await ocadCourses(file) : null;
          if (oc) {
            const wasSelf = st.ocad?.self && st.map === st.ppen;
            st.ev = oc.ev; st.ppen = file; st.ocad = oc; st.ocn = null; st.iof = true;
            if (st.mapFromOcn || wasSelf) { st.map = null; st.mapFromOcn = false; }
            if (oc.self) st.map = file;
            if (f.elements.title && !f.elements.title.value) f.elements.title.value = oc.ev.title;
          } else { st.map = file; st.mapFromOcn = false; }
        }
        else st.notes.push(t("trc.page.badFile", { name: escA(file.name) }));
      }
      render();
    };
    dropZone(f.querySelector("#tr-imp-drop"), take);
    render();
    if (files?.length) take(files);
  },
  validate: (o) => (!st.ev ? t("trc.page.needFile") : !st.map ? t("trc.page.needImpMap") : kindProblem(o)) });
  if (!v) return null;
  const ev = st.ev, file = st.map, bytes = new Uint8Array(await file.arrayBuffer()), type = mimeOf(file.name, file.type);
  // an Ozimut file on its own map (inside it, or the same file): the event as it was, in its own frame — nothing to align
  if (st.ocn && (st.mapFromOcn || baseName(file.name) === baseName(ev.map.file))) {
    let err0 = null;
    const src = await openMap(bytes, type, file.name, ev.map.dpi || 0, ev.map.kind === "ocad" ? ev.map : null).catch((e) => { err0 = e; return null; });
    if (!src) { alertBox(mapError(err0)); return null; }
    const created = await createEvent(v);
    if (!created) return null;
    ev.map.file = file.name;
    if (src.kind === "vector" && ev.map.kind === "ocad") { ev.map.w = src.w; ev.map.h = src.h; }
    if (!ev.title) ev.title = created.title;
    await S.saveMap(created.id, bytes, type, null);
    for (const m of st.extra || []) await S.saveExtraMap(created.id, m.id, m.bytes, m.type || mimeOf(m.name, ""), null).catch(() => null);
    if (st.dem) await S.saveDem(created.id, st.dem, null).catch(() => null);          // the file's elevation model (relief.js)
    await S.api(`/${created.id}`, { method: "PUT", body: { map: { name: file.name, type, size: bytes.length } } });
    await S.saveEvent(created.id, ev, null, 0);
    goEditor(created.id);
    openEvent(created.id);
    return created.id;
  }
  // another file than the .ppen's own (an OCAD map's PDF or image, a scan): the controls are aligned on it once opened; an OCAD or
  // Mapper map for a .ppen made on one keeps the controls' coordinates (Purple Pen keeps the map file's own millimetres)
  // an IOF XML's positions: the map file's own mm on an OCAD or Mapper map (as OCAD, Condes and Purple Pen write them), the
  // sheet's from its bottom left otherwise
  const vector = isVectorMap(file.name, bytes), ppenOcad = st.iof ? vector : ev.map.kind === "ocad" || /\.(ocd|omap|xmap)$/i.test(ev.map.file || "");
  // an Ozimut file on another map than its own: aligned like a .ppen on another map (its coordinates are its own frame's)
  const differs = st.ocn ? true : vector ? !ppenOcad : ppenOcad || (!!ev.map.file && baseName(ev.map.file) !== baseName(file.name));
  let err = null;
  const src = await openMap(bytes, type, file.name, ev.map.dpi || 0).catch((e) => { err = e; return null; });
  if (!src) { alertBox(mapError(err)); return null; }
  const created = await createEvent(v);
  if (!created) return null;
  if (src.kind === "bitmap") {
    const dpi = ev.map.kind === "bitmap" && ev.map.dpi ? ev.map.dpi : src.dpi || 300;
    Object.assign(ev.map, { kind: "bitmap", file: file.name, dpi, w: (src.pxW * 25.4) / dpi, h: (src.pxH * 25.4) / dpi });
  } else if (src.kind === "vector") {
    Object.assign(ev.map, { kind: "ocad", file: file.name, dpi: 0, w: src.w, h: src.h, ox: src.ox, oy: src.oy, scale: ev.map.scale || src.scale });
    if (!differs) M.transformAll(ev, [1, 0, 0, 1, -src.ox, -src.oy]);
    if (!ev.geo) { const g = await (await import("../tracer/vmap/georef.js")).geoFromVector(src.vmap, src).catch(() => null); if (g) ev.geo = g.geo; }
  } else Object.assign(ev.map, { kind: "pdf", file: file.name, dpi: 0, w: src.w, h: src.h });
  if (!ev.title) ev.title = created.title;
  if (src.world && !ev.geo) { const g = geoFromWorld(ev, src.world.wf, null, src.pxW, src.pxH, src.world.crs); if (g) ev.geo = g; }
  if (differs) centreOnMap(ev);                              // most controls off the sheet: a first guess, the course on the map's middle
  await S.saveMap(created.id, bytes, type, null);
  await S.api(`/${created.id}`, { method: "PUT", body: { map: { name: file.name, type, size: bytes.length } } });
  await S.saveEvent(created.id, ev, null, 0);
  goEditor(created.id);
  openEvent(created.id, { align: differs });
  return created.id;
}

const mapError = (e) => (e?.message && e.message !== "map" ? t("trc.page.mapErr", { err: e.message }) : t("trc.page.mapErr0"));
/** The event as kept on this device, opened without the network (offline.js); false when there is none. */
async function openLocal(id, onClose) {
  const card = (await OFF.keptEvents().catch(() => [])).find((x) => x.id === id);
  if (!card) return false;
  let key = card.encrypted ? await S.keyFor(id) : null;
  if (card.encrypted && !key) {
    const v = await modal({ title: t("trc.page.encrypted"), ok: t("trc.page.open"), body: field(escA(t("trc.page.passphrase")), '<input name="p" type="password" autocomplete="current-password">'),
      validate: async (o) => ((await S.unlock(id, card.encrypted, o.p)) ? null : t("trc.page.badPass")) });
    if (!v) return true;
    key = await S.keyFor(id);
  }
  const rec = await OFF.localEvent(id, key);
  if (!rec || rec.locked) return false;
  const mapSrc = rec.map?.bytes ? await openMap(rec.map.bytes, rec.map.type || rec.meta.map?.type || "", rec.meta.map?.name || rec.ev.map.file, rec.ev.map.dpi, rec.ev.map.kind === "ocad" ? rec.ev.map : null).catch(() => null) : null;
  if (mapSrc && rec.ev.map.kind === "bitmap" && rec.ev.map.dpi) mapSrc.dpi = rec.ev.map.dpi;
  const { openEditor } = await import("../tracer/editor.js");
  if (leaving) return true;
  await closeEditor();
  pageMain.innerHTML = "";
  await openEditor({ container: pageMain, meta: rec.meta, role: rec.role, you: rec.you, ev: rec.ev, version: rec.baseVersion, mapSrc, key, readOnly: rec.role === "viewer", offline: true, dem: rec.dem || null, onClose, onStart, onExit });
  return true;
}
function alertBox(text) { return modal({ title: t("trc.page.title"), body: `<p>${escA(text)}</p>`, cancel: null }); }

// ---- opening ----------------------------------------------------------------------------------------------------------------
/** An invitation link (« Équipe et partage »): join the event's team, then the address keeps only the event. */
async function joinByInvite(id, token) {
  try {
    const r = await S.api(`/${id}/join`, { method: "POST", body: { token } });
    if (r?.joined) toastJoin(t("trc.page.joined"));
  } catch (e) {
    await alertBox(e.status === 410 ? t("trc.page.inviteGone") : e.status === 403 ? t("trc.page.inviteDemo") : t("trc.page.openErr", { err: e.code || e.message }));
  }
  history.replaceState(null, "", hashOf({ id }));
}
const toastJoin = (text) => { const n = document.createElement("div"); n.className = "tr-loading"; n.innerHTML = `<p>${escA(text)}</p>`; document.body.appendChild(n); setTimeout(() => n.remove(), 2200); };

async function openEvent(id, { align = false } = {}) {
  const loading = document.createElement("div");
  loading.className = "tr-loading"; loading.innerHTML = `<div class="spinner"></div><p>${escA(t("trc.page.opening"))}</p>`;
  document.body.appendChild(loading);
  let info;
  try { info = await S.api(`/${id}`); }
  catch (e) {
    // no network: the copy kept on this device, if any (offline.js)
    if (!e.status) { loading.remove(); if (await openLocal(id, onClose)) return; }
    loading.remove();
    history.replaceState(null, "", listHash());
    await alertBox(e.status === 403 ? t("trc.page.notTeam") : e.status === 404 ? t("trc.page.notFound") : !e.status ? t("trc.page.noNetwork") : t("trc.page.openErr", { err: e.code || e.message }));
    show({});
    return;
  }
  try {
    let key = null;
    if (info.event.encrypted) {
      key = await S.keyFor(id);
      if (!key) {
        loading.remove();
        const v = await modal({ title: t("trc.page.encrypted"), ok: t("trc.page.open"), body: field(escA(t("trc.page.passphrase")), '<input name="p" type="password" autocomplete="current-password">'),
          validate: async (o) => ((await S.unlock(id, info.event.encrypted, o.p)) ? null : t("trc.page.badPass")) });
        if (!v) { history.replaceState(null, "", listHash()); show({}); return; }
        key = await S.keyFor(id);
        document.body.appendChild(loading);
      }
    }
    const [evR, mapR] = await Promise.all([S.loadJson(id, "event", key), S.loadMap(id, key)]);
    let ev = evR?.data || M.newEvent({ title: info.event.title, lang: lang() }), dirty = false;
    // changes made offline and not sent yet: sent now — or, if the team saved meanwhile, the user chooses
    const pend = await OFF.pendingOf(id, key).catch(() => null);
    if (pend) {
      if (pend.baseVersion === (evR?.version || 0)) { ev = pend.ev; dirty = true; }
      else {
        loading.remove();
        const v = await modal({ title: t("trc.page.pendTitle"), ok: t("trc.page.continue"), body: `<p>${escA(t("trc.page.pendBody", { date: new Date(pend.at).toLocaleString(locale(), { dateStyle: "short", timeStyle: "short" }) }))}</p>
          <label class="tr-check"><input type="radio" name="w" value="mine" checked> ${escA(t("trc.page.pendMine"))}</label>
          <label class="tr-check"><input type="radio" name="w" value="team"> ${escA(t("trc.page.pendTeam"))}</label>`, cancel: null });
        document.body.appendChild(loading);
        if (v?.w === "team") await OFF.clearPending(id);
        else { await S.saveVersion(id, ev, key, t("trc.page.pendVersion"), "").catch(() => {}); ev = pend.ev; dirty = true; }
      }
    }
    const mapType = info.event.map?.type || mapR?.type || "";
    const mapSrc = mapR ? await openMap(mapR.bytes, mapType, info.event.map?.name || ev.map.file, ev.map.dpi, ev.map.kind === "ocad" ? ev.map : null).catch(() => null) : null;
    if (mapSrc && ev.map.kind === "bitmap" && ev.map.dpi) { mapSrc.dpi = ev.map.dpi; }
    loading.remove();
    const { openEditor } = await import("../tracer/editor.js");
    if (leaving) return;                                  // the user went to another page meanwhile
    await closeEditor();
    if (leaving) return;
    pageMain.innerHTML = "";
    await openEditor({ container: pageMain, meta: info.event, role: info.role, you: info.you, ev, version: evR?.version || 0, mapSrc, key, readOnly: info.role === "viewer", lent: !!info.lent, align, dirty,
      lockHolder: info.lock, onClose, onStart, onExit });
  } catch (e) {
    loading.remove();
    history.replaceState(null, "", listHash());
    await alertBox(e.status === 403 ? t("trc.page.notTeam") : e.status === 404 ? t("trc.page.notFound") : t("trc.page.openErr", { err: e.code || e.message }));
    show({});
  }
}

/** « Une de mes cartes » (owner, 2026-12-09): the maps one makes or maps with in Cartographier, as the club's maps are offered. */
async function cartoPicker(box, onFile) {
  if (!box) return;
  const r = await fetch("api/mapper", { credentials: "same-origin", cache: "no-store" }).catch(() => null);
  const maps = r?.ok ? (await r.json()).maps || [] : [];
  if (!box.isConnected) return;
  if (!maps.length) { box.innerHTML = `<p class="tr-hint">${escA(t("trc.page.noCartoMap"))}</p>`; return; }
  box.innerHTML = `<div class="om-pick-row"><span class="om-pick-l">${escA(t("trc.page.cartoLabel"))}</span>
    <select class="om-pick-sel">${maps.map((m, i) => `<option value="${i}">${escA([m.title, m.scale ? `1:${m.scale}` : "", m.mine ? "" : m.ownerName].filter(Boolean).join(" · "))}</option>`).join("")}</select>
    <button type="button" class="btn btn-sm om-pick-go">${escA(t("trc.page.cartoTake"))}</button></div><p class="tr-hint om-pick-msg"></p>`;
  const msg = box.querySelector(".om-pick-msg");
  box.querySelector(".om-pick-go").addEventListener("click", async (e) => {
    const m = maps[Number(box.querySelector(".om-pick-sel").value)];
    if (!m) return;
    e.target.disabled = true; msg.textContent = t("trc.page.cartoLoading", { name: m.title });
    try {
      const { myCartoFile } = await import("../orgmapuse.js");
      await onFile(await myCartoFile(m.id, m.title), m);
      msg.textContent = t("trc.page.cartoTaken", { name: m.title });
    } catch (err) { msg.textContent = t(err?.code === "carto_drafts" ? "trc.page.cartoDrafts" : "trc.page.cartoErr"); }
    e.target.disabled = false;
  });
}

// Cartographier's « Données »: open data brought in as objects the mapper can edit — contours from the terrain model (IGN's
// RGE ALTI in France, else the world's terrain tiles), OpenStreetMap's roads, paths, buildings, water and fences, and the
// LiDAR's contours, cliffs, knolls and pits (karttapullautin's results, the tiles made by the « lidarmap » workflow) with its
// vegetation as a background. Everything comes in a part of its own, « Brouillon », each object marked with its source
// (`src`) and `draft`, never mixed silently with what was surveyed: « Accepter » moves it into the map, « Rejeter » drops it.
// The area: the print area, else what is on the screen. Owner, 2026-11-06: the Tracer's « Générer une carte » moved here.
// « Plan de ville (sprint) » (2026-11-12): a sprint map's town made by tools/virtually/town_map.py on GitHub (the townmap
// workflow: LiDAR, BD TOPO, BD ORTHO, cadastre, OpenStreetMap), one engine with Pixel's town races; « Nouvelle carte » sprint in
// France uses it in place of the separate national, OpenStreetMap and contour imports.

import * as G from "./geom.js";
import { modal, field, sel } from "../tracer/dialogs.js";
import { setBar } from "../waitbar.js";
import * as offers from "../offers.js";
import { t, tn, locale } from "./lang.js";
import { areaCoords as areaCoordsOf, bezier as bezierOf, lineCoords as lineCoordsOf } from "./data/frame.js";
import { dropKnown, fitMinimums } from "./data/dedupe.js";
import { symbolMinimum } from "./checks.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const DRAFT = "draft", HELP_PART = "lidarhelp";
const PCT = () => new Intl.NumberFormat(locale(), { style: "percent", maximumFractionDigits: 0 });

/** The rectangle (map mm) the data is asked for: the one chosen, else the print area, else the screen. */
function areaOf(E) { return E.dataArea || E.doc.printArea || E.view.visibleRect(); }
const styleOf = (E) => (/ISSprOM/i.test(E.doc.standard || "") || E.doc.scale <= 5000 ? "sprint" : "forest");
/** A draft contour from an import (101-103: contours, index contours, form lines, their slope lines), by its source. */
const CONTOUR_SRC = new Set(["dem", "town", "lidar"]);
const isDraftContour = (o) => o.draft && CONTOUR_SRC.has(o.src) && Math.floor(o.sym / 1000) >= 101 && Math.floor(o.sym / 1000) <= 103;
const isContourSym = (sym) => Math.floor(sym / 1000) >= 101 && Math.floor(sym / 1000) <= 103;
/**
 * One set of contours in the draft (owner, 2026-11-12: the terrain model's, the town plan's and the LiDAR's came in together, « un
 * million de courbes »): before an import brings contours from `src` ("dem", "town", "lidar"), draft contours already there from an
 * earlier import are offered for replacement. Resolves true when the new contours are to come in (the old ones then removed, or
 * none there), false when the old ones are kept (the import then brings no contours).
 */
async function oneContourSet(E, src) {
  const old = E.doc.objects.filter(isDraftContour);
  if (!old.length) return true;
  const from = [...new Set(old.map((o) => o.src))].map((k) => t(`map.data.csrc.${k}`)).join(", ");
  const { confirmBox } = await import("../askbox.js");
  const yes = await confirmBox(tn("map.data.contoursReplace", old.length, { from, to: t(`map.data.csrc.${src}`) }),
    { ok: t("map.data.contoursReplaceOk"), cancel: t("map.data.contoursKeep") });
  if (!yes) return false;
  E.live.transact(t("map.undo.reject"), () => { for (const o of old) E.live.remove(o.id); });
  E.sel?.clear?.(); E.selChanged?.();
  return true;
}
function draftPart(E) {
  if (!E.doc.parts.some((p) => p.id === DRAFT)) E.live.setDocField("parts", [...E.doc.parts, { id: DRAFT, name: t("map.parts.draft"), hidden: false, locked: false }]);
  return DRAFT;
}
/** The LiDAR's helper contours' part (2026-11-12): apart from the draft, never « accepted » into the map, hidden at will. */
function helpPart(E) {
  if (!E.doc.parts.some((p) => p.id === HELP_PART)) E.live.setDocField("parts", [...E.doc.parts, { id: HELP_PART, name: t("map.parts.lidarHelp"), hidden: false, locked: false }]);
  return HELP_PART;
}
/** Objects from a data module into the document, in the draft part (opts.helpers: the helper contours' part, not drafts);
 *  symbols the map lacks are named and their objects left out.
 *  ISOM 2017-2's revision 6 numbered 105, 203 and 513 as 105.1, 203.1 and 513.1 and added .2 forms: a map made with the set of
 *  before takes them on its plain number, and a plain number finds its .1.
 *  opts.dedupe (the vector sources: BD TOPO, swissTLM3D, TNM, OpenStreetMap): what the map already shows left out
 *  (data/dedupe.js; 2026-12-12: BD TOPO then OpenStreetMap brought every road twice); E.dupes counts it for the message. */
const dupesNote = (E) => (E.dupes ? " · " + tn("map.data.dupes", E.dupes) : "");
async function bring(E, objects, label, opts = {}) {
  // a new map's steps download together, their objects come in in the steps' order (generate: E.gate)
  if (E.gate) await E.gate;
  E.dupes = 0;
  if (opts.dedupe && E.doc.objects.length) {
    const r = dropKnown(objects, E.doc.objects, E.doc.scale || 10000);
    objects = r.objects; E.dupes = r.dropped;
  }
  // the vector sources' buildings, areas and cut pieces fitted to the specification's minimum sizes (dedupe.js fitMinimums)
  if (opts.dedupe) objects = fitMinimums(objects, (sym) => symbolMinimum(E, sym)).objects;
  const have = new Set(E.doc.symbols.map((s) => s.sym)), missing = new Map();
  const symIn = (sym) => {
    if (have.has(sym)) return sym;
    const base = sym - (sym % 1000);
    return sym % 1000 ? (have.has(base) ? base : sym) : have.has(base + 1) ? base + 1 : sym;
  };
  let n = 0;
  E.live.transact(label, () => {
    const part = opts.helpers ? helpPart(E) : draftPart(E), draft = !opts.helpers;
    for (const o of objects) {
      const sym = symIn(o.sym);
      if (!have.has(sym)) { missing.set(o.sym, (missing.get(o.sym) || 0) + 1); continue; }
      E.live.add({ ang: 0, col: 0, lineWidth: 0, diamFlags: 0, ...o, sym, part, draft });
      n++;
    }
  });
  E.gen?.count(n);
  if (missing.size) E.say(t("map.data.missing", { list: [...missing.keys()].map((s) => `${Math.floor(s / 1000)}${s % 1000 ? "." + (s % 1000) : ""}`).join(", ") }), "bad");
  return n;
}
async function frameOrSay(E) {
  const f = E.frame || (await import("./data/frame.js").then((F) => F.frameOf(E.doc)).catch(() => null));
  if (!f?.geo) { E.say(t("map.data.nogeo"), "bad"); return null; }
  return f;
}
/**
 * Stopping (owner, 2026-12-09: « the map generator is missing a stop button »): each import takes live = alive(E) when it starts
 * and brings nothing once it is false — the map closed, or « Arrêter » pressed (stopData: a new epoch). The waits (the LiDAR's
 * tiles, the town plan) look at it and stop; a download under way ends unread. What the servers were asked goes on there (the
 * LiDAR's tiles serve every map later), unused: a town plan asked for is forgotten here, not brought at the next opening.
 */
const alive = (E) => { const ep = E._dataEpoch || 0; return () => !E.closed && (E._dataEpoch || 0) === ep; };
export function stopData(E) {
  E._dataEpoch = (E._dataEpoch || 0) + 1;
  keepTown(E, null); E._townWait = null;
  E.gen?.stop?.();
}
/** A progress bar in the toast (waitbar.js: the browser's own <progress>, none while the share is unknown); while a new map is
 *  made (generate), the line of its step in the middle of the map instead, with the step's own stages (sub: [{ label, s }]). */
function progress(E) {
  const el = E.$("#mp-toast"), live = alive(E);
  return (msg, frac = null, sub = null) => {
    if (!live()) return;                                     // stopped since: its waits say nothing more
    if (E.gen?.cur) { E.gen.update(msg, frac, sub); return; }
    clearTimeout(E._toast);
    el.hidden = false; el.className = "mp-toast busy";
    el.innerHTML = `${esc(msg)} ${setBar ? "" : ""}<progress class="wait-bar" max="1"${frac != null ? ` value="${frac}"` : ""}></progress><button type="button" class="btn btn-sm" data-stop>${esc(t("map.gen.stop"))}</button>`;
    if (!el._stopBound) {
      el._stopBound = true;
      el.addEventListener("click", (ev) => { if (ev.target.closest("[data-stop]")) { stopData(E); E.say(t("map.gen.stoppedToast")); } });
    }
  };
}

// ---- a new map's making, step by step (owner, 2026-12-08: « carte vide » over the map while the data came, a toast at the top,
// a dialog popping up minutes later and errors gone before they could be read) ------------------------------------------------
/**
 * The message for a failed town plan: its cause in plain words (the run's error is a Python exception: « town_fetch.py: RuntimeError: ign:
 * HTTPSConnectionPool(…): Read timed out », 2026-12-12), its technical end kept short after it for a report.
 */
function townFailure(error = "") {
  const e = String(error);
  if (/outside metropolitan France/i.test(e)) return t("map.data.town.notFrance");             // a sentence of its own
  const cause = /no IGN LiDAR HD/i.test(e) ? t("map.data.town.failLidar")
    : /timed out|did not answer|not answer|Overpass|ConnectionPool|Connection(Error| reset| aborted)|HTTP 5\d\d/i.test(e) ? t("map.data.town.failSource")
    : t("map.data.town.failOther");
  const detail = e.replace(/^[\w.]+\.py:\s*/, "").replace(/RuntimeError:\s*/g, "").trim().slice(0, 160);
  return t("map.data.town.failed", { error: detail ? t("map.data.town.failDetail", { cause, detail }) : cause });
}

/**
 * The sources a new map starts with, shown in a panel in the middle of the map: each step with its state (waiting, running with
 * its bar and its own stages, done with what it brought, failed with why and « Réessayer »), the panel kept until closed.
 * steps: [{ key, label, run: async (X) => {}, after? }]. The steps run together (2026-12-12: one after the other, the terrain
 * model, BD TOPO, OpenStreetMap and the LiDAR made a forest map wait for the sum of their downloads); each gets X, the editor
 * with its own messages (X.say) and progress (X.gen), and its objects come into the map in the steps' order whatever finishes
 * first (bring waits for X.gate: the national data before OpenStreetMap, whose copies of it are then left out). A step with
 * `after` starts once those before it are done (the LiDAR of a sprint map keeps to where their relief is not). A « bad »
 * message fails a step that brought nothing. Resolves once every step has run.
 */
export async function generate(E, steps) {
  const box = E.$("#mp-gen");
  const G = { steps: steps.map((s) => ({ ...s, state: "waiting" })), running: 0 };
  let frame = 0;
  const icon = { done: "✓", failed: "✕" };
  const subHtml = (sub) => (sub?.length ? `<ul>${sub.map((x) => `<li data-s="${x.s}"${x.indent ? ' style="margin-left:18px"' : ""}>${esc(x.label)}</li>`).join("")}</ul>` : "");
  const stepHtml = (s) => {
    const state = s.state === "running" ? (s.frac != null ? PCT().format(s.frac) : "") : s.state === "done" ? "" : t(`map.gen.${["failed", "skipped", "stopped"].includes(s.state) ? s.state : "wait"}`);
    const body = s.state === "running" ? `<div>${esc(s.msg || "")}</div><progress class="wait-bar" max="1"${s.frac != null ? ` value="${s.frac}"` : ""}></progress>${subHtml(s.sub)}`
      : s.state === "done" ? `<div class="g-note">${esc(s.note || tn("map.data.brought", s.n || 0))}</div>${s.bad ? `<div class="g-note" style="color:var(--amber)">${esc(s.bad)}</div>` : ""}`
      : s.state === "failed" ? `<div class="g-note">${esc(s.bad)}</div><button type="button" class="btn btn-sm" data-retry="${esc(s.key)}" style="margin-top:6px">${esc(t("map.gen.retry"))}</button>`
      : "";
    return `<li data-state="${s.state}"><span class="g-ic">${icon[s.state] || ""}</span><span class="g-name">${esc(s.label)}</span><span class="g-state">${esc(state)}</span>${body ? `<div class="g-body">${body}</div>` : ""}</li>`;
  };
  const busy = () => !G.stopped && G.steps.some((s) => s.state === "running" || s.state === "waiting");
  const draw = () => {
    frame = 0;
    if (E.gen !== G) return;
    const failed = G.steps.some((s) => s.state === "failed");
    box.innerHTML = `<h3>${esc(t("map.gen.title"))}</h3><ol>${G.steps.map(stepHtml).join("")}</ol>${busy()
      ? `<div class="g-foot"><button type="button" class="btn btn-sm" data-stop>${esc(t("map.gen.stop"))}</button></div>`
      : `<div class="g-foot"><p>${esc(t(G.stopped ? "map.gen.stoppedAll" : failed ? "map.gen.someFailed" : "map.gen.allDone"))}</p><button type="button" class="btn btn-primary btn-sm" data-close>${esc(t("map.gen.close"))}</button></div>`}`;
  };
  const drawSoon = () => { if (!frame) frame = requestAnimationFrame(draw); };
  const close = () => { if (busy()) return; E.gen = null; box.hidden = true; box.innerHTML = ""; E.status?.(); };
  // « Arrêter »: the steps under way given up at once (stopData: they bring nothing more), those waiting not done
  const halts = new Set();
  G.stop = () => { if (!busy()) return; G.stopped = true; for (const h of [...halts]) h(); };
  /** The editor as one step sees it: its messages and progress to its line (the rest of E through the prototype). */
  const view = (s, gate) => {
    const X = Object.create(E);
    X.say = (msg, kind = "") => { if (!msg) return; if (kind === "bad") s.bad = msg; else s.note = msg; drawSoon(); };
    X.gen = { cur: s, update: (msg, frac, sub) => { s.msg = msg; s.frac = frac; if (sub) s.sub = sub; drawSoon(); }, count: (n) => { s.n = (s.n || 0) + n; }, stop: G.stop };
    X.gate = gate;
    return X;
  };
  const run = async (s, gate = null) => {
    Object.assign(s, { state: "running", msg: "", frac: null, sub: null, n: 0, note: "", bad: "" });
    G.running++; draw();
    let halt;
    const stopped = new Promise((ok) => { halt = ok; halts.add(ok); });
    try { await Promise.race([s.run(view(s, gate)), stopped]); } catch (e) { console.error(e); s.bad = e.message || String(e); }
    halts.delete(halt); G.running--;
    s.state = G.stopped ? "stopped" : s.bad && !s.n ? "failed" : "done";
    draw(); E.status?.();
  };
  box.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-close]")) { close(); return; }
    if (ev.target.closest("[data-stop]")) { stopData(E); return; }
    const b = ev.target.closest("[data-retry]");
    if (b && !busy()) { const s = G.steps.find((x) => x.key === b.dataset.retry); if (s) { G.stopped = false; await run(s); } }
  });
  E.gen = G; box.hidden = false; E.status?.(); draw();
  const ends = [];
  for (const s of G.steps) {
    if (E.closed || G.stopped) break;
    const before = Promise.allSettled(ends.slice()).then(() => {});
    if (s.after) { await before; if (E.closed || G.stopped) break; }
    ends.push(run(s, before));
  }
  await Promise.allSettled(ends);
  for (const s of G.steps) if (s.state === "waiting") s.state = "skipped";
  draw();
}

export async function act(E, act) {
  if (act === "data-area") return chooseArea(E);
  if (act === "data-contours") return contours(E);
  if (act === "data-osm") return osm(E);
  if (act === "data-bdtopo" || act === "data-national") return national(E);
  if (act === "data-town") return townDialog(E);
  if (act === "data-lidar") return lidar(E);
  if (act === "draft-accept") return accept(E, false);
  if (act === "draft-acceptKind") return accept(E, true);
  if (act === "draft-reject") return reject(E);
}
async function chooseArea(E) {
  const v = await modal(E, { title: t("map.rib.data-area"), ok: t("map.ok.apply"), body: field(t("map.data.area"), sel("a", [["screen", t("map.data.area.screen")], ["print", t("map.data.area.print")], ["map", t("map.data.area.map")]], "screen")) });
  if (!v) return;
  E.dataArea = v.a === "print" ? E.doc.printArea : v.a === "map" ? E.live.bounds() : E.view.visibleRect();
  E.say(t("map.data.areaSet"));
}
/** The middle of the area the data is read for, [lat, lon], and what Cartographier supports there (support.js). */
async function placeOf(E, f) {
  const b = areaOf(E), [lat, lon] = f.toLatLon((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  const SP = await import("./support.js");
  return { lat, lon, s: await SP.at(lat, lon), SP };
}
/** The map's buildings (521 areas, the town plan's included) as rings [[x, y]…] in map mm: where a sprint map's contours stop. */
function buildingRings(E) {
  return E.doc.objects.filter((o) => o.otp === 3 && Math.floor(o.sym / 1000) === 521)
    .map((o) => G.partsOf(o.coords).map((p) => G.flatten(p.pts, 0.05).map(([x, y]) => [x, y])));
}
/**
 * Where a sprint map already has its own relief, as covered(x, y) in map mm: 25 m cells under a town plan's objects (their boxes)
 * or near contours not from karttapullautin (two cells round each line's points). karttapullautin's contours and knolls are left
 * out there (owner, 2026-11-12: its dense lines over the town plan's own).
 */
function reliefCover(E) {
  const c = 25000 / E.doc.scale, cells = new Set(), key = (i, j) => `${i},${j}`;
  for (const o of E.doc.objects) {
    const n = Math.floor(o.sym / 1000), town = o.src === "town", contour = n >= 101 && n <= 103 && o.src !== "lidar";
    if (!town && !contour) continue;
    const xs = o.coords.map(G.mmX), ys = o.coords.map(G.mmY);
    if (town) {
      const lo = (v) => v.reduce((m, x) => (x < m ? x : m), Infinity), hi = (v) => v.reduce((m, x) => (x > m ? x : m), -Infinity);
      const i0 = Math.floor(lo(xs) / c), i1 = Math.floor(hi(xs) / c), j0 = Math.floor(lo(ys) / c), j1 = Math.floor(hi(ys) / c);
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 40000) continue;
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cells.add(key(i, j));
    } else for (let k = 0; k < xs.length; k++) {
      const i = Math.floor(xs[k] / c), j = Math.floor(ys[k] / c);
      for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) cells.add(key(i + di, j + dj));
    }
  }
  return cells.size ? (x, y) => cells.has(key(Math.floor(x / c), Math.floor(y / c))) : null;
}
async function contours(E, o = {}) {
  const live = alive(E);
  const f = await frameOrSay(E); if (!f) return;
  const P = o.quiet ? null : await placeOf(E, f).catch(() => null);
  const sprint = styleOf(E) === "sprint";
  const v = o.quiet ? { i: sprint ? "2.5" : "5" } : await modal(E, { title: t("map.rib.data-contours"), ok: t("map.ok.add"), body: field(t("map.data.interval"), sel("i", [["2.5", "2,5 m"], ["5", "5 m"], ["10", "10 m"]], sprint ? "2.5" : "5")) + `<p class="mp-hint">${esc(t("map.data.contoursHint"))}</p>` + (sprint ? `<p class="mp-hint">${esc(t("map.data.contoursSprint"))}</p>` : "") + (P ? P.SP.noteHtml(P.s, P.lat, P.lon, ["dem"]) : "") });
  if (!v) return;
  if (!(await oneContourSet(E, "dem"))) return;
  const say = progress(E);
  say(t("map.data.loadingDem"));
  const C = await import("./data/contours.js");
  // a sprint map's: the town plan's rules, cut at the map's buildings (owner, 2026-11-12: the raw isolines followed every kerb)
  const r = await C.loadContours(f, areaOf(E), { interval: Number(v.i), onProgress: (x) => { if (live()) say(t("map.data.loadingDem"), x); }, ...(sprint ? { sprint: true, buildings: buildingRings(E) } : {}) });
  if (!live()) return;
  const n = await bring(E, r.objects, t("map.undo.data"));
  E.say(tn("map.data.brought", n) + (r.credit ? ` · ${r.credit.text || r.credit}` : ""));
}
/**
 * Before an import from the ribbon (owner, 2026-12-09: « OpenStreetMap » and « Données nationales » brought their objects at
 * once): what will come in, from where, over which area, into the draft part, and how long it takes; « Ajouter à la carte » goes
 * on. The area may be changed there (as « Zone des données »). Resolves true to go on. src: "osm", "bdtopo", "swisstopo", "tnm".
 * Not asked when a new map's steps run them (dataui.generate: the mapper chose them in « Nouvelle carte »).
 */
async function askImport(E, src) {
  const style = styleOf(E), k = (E.doc.scale || 10000) / 1000, town = src === "town";
  const rects = { screen: E.view.visibleRect(), ...(E.doc.printArea ? { print: E.doc.printArea } : {}), map: E.live.bounds() };
  const cur = E.dataArea ? Object.keys(rects).find((x) => rects[x] && rects[x].every((v, i) => Math.abs(v - E.dataArea[i]) < 1e-6)) : null;
  const def = cur || (E.doc.printArea ? "print" : "screen");
  const metres = (r) => [(r[2] - r[0]) * k, (r[3] - r[1]) * k];
  // the town plan: 2 × 2 km at most (the workflow's limit), said under the size and « Ajouter à la carte » held meanwhile
  const tooBig = (r) => town && metres(r).some((m) => m > TOWN_MAX);
  const size = (r) => { const nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 }), [w, h] = metres(r); return t("map.data.ask.size", { w: nf.format(w), h: nf.format(h) }) + (tooBig(r) ? ` ${t("map.data.ask.townMax")}` : ""); };
  const credit = { osm: t("map.data.osm.credit"), bdtopo: t("map.lay.creditBdtopo"), swisstopo: t("map.lay.creditSwisstopo"), tnm: t("map.lay.creditTnm"), town: t("map.data.ask.creditTown") }[src];
  const body = `<p>${esc(t(`map.data.ask.what.${src}`, { kind: t(`map.data.kind.${style}`) }))}</p>`
    + field(t("map.data.area"), sel("a", Object.keys(rects).map((x) => [x, t(`map.data.area.${x}`)]), def)) + `<p class="mp-hint" data-size>${esc(size(rects[def]))}</p>`
    + (town ? `<label class="mp-row mp-check"><input type="checkbox" name="contours" checked> <span>${esc(t("map.data.town.src.contours"))}</span></label>` : "")
    + `<p class="mp-hint">${esc(t("map.data.ask.draft"))}</p>`
    + `<p class="mp-hint">${esc(t(town ? "map.data.town.time" : src === "osm" ? "map.data.ask.time.osm" : "map.data.ask.time"))}</p>`
    + `<p class="mp-hint">${esc(t("map.data.ask.source", { credit }))}</p>`;
  const title = t(town ? "map.rib.data-town" : src === "osm" ? "map.rib.data-osm" : "map.rib.data-national");
  const v = await modal(E, { title, ok: t("map.ok.add"), body, onOpen: (root) => {
    const s = root.querySelector('select[name="a"]'), out = root.querySelector("[data-size]"), ok = root.querySelector('button[type="submit"]');
    const show = () => { out.textContent = size(rects[s.value]); out.style.color = tooBig(rects[s.value]) ? "var(--bad)" : ""; if (ok) ok.disabled = tooBig(rects[s.value]); };
    s?.addEventListener("change", show); show();
  }, validate: (x) => (tooBig(rects[x.a]) ? t("map.data.town.tooLarge") : null) });
  if (!v) return null;
  E.dataArea = rects[v.a] || areaOf(E);
  return v;
}
async function osm(E, o = {}) {
  const live = alive(E);
  const f = await frameOrSay(E); if (!f) return;
  if (!o.quiet && !(await askImport(E, "osm"))) return;
  const style = styleOf(E);
  const say = progress(E);
  const O = await import("./data/osm.js");
  say(t("map.data.osm.asking"));
  // each try said with its server (2026-12-08: overpass-api.de at capacity for minutes, the page saying only « asking »)
  let r;
  try {
    r = await O.loadOsm(f, areaOf(E), style, { onStage: (k) => { if (live()) say(t(k)); },
      onAttempt: (n, of, server, why) => { if (n > 1 && live()) say(t("map.data.osm.retry", { n, of, server, why })); } });
  } catch (e) { if (live()) throw e; return; }
  if (!live()) return;
  const n = await bring(E, r.objects, t("map.undo.data"), { dedupe: true });
  E.say(tn("map.data.brought", n) + dupesNote(E) + ` · ${r.attribution}`);
}
/** The country's own vectors (buildings, roads, paths, water…): IGN's BD TOPO in France, swisstopo's swissTLM3D in Switzerland,
 *  The National Map in the USA (data/bdtopo.js, ch.js, us.js); elsewhere OpenStreetMap is the source. */
export async function nationalSource(E, f) {
  const b = areaOf(E), [la, lo] = f.toLatLon((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  const { countryAt } = await import("../trace/terrain.js");
  const cc = countryAt(la, lo) || (f.epsg === 2154 ? "FR" : null);
  return { FR: "bdtopo", CH: "swisstopo", US: "tnm" }[cc] || null;
}
async function national(E, o = {}) {
  const live = alive(E);
  const f = await frameOrSay(E); if (!f) return;
  const src = await nationalSource(E, f);
  if (!src) {
    // no national data here yet: OpenStreetMap offered, and the way to ask Ozimut for that country
    const P = await placeOf(E, f).catch(() => null);
    if (P) await P.SP.explain(E, P.s, P.lat, P.lon, ["vectors"]); else E.say(t("map.data.national.none"), "bad");
    return;
  }
  if (!o.quiet && !(await askImport(E, src))) return;
  const say = progress(E);
  let r;
  try {
    const onStage = (layer, i, n) => live() && say(t(`map.data.national.reading.${src}`), n ? i / n : null);
    if (src === "bdtopo") r = await (await import("./data/bdtopo.js")).loadBdtopo(f, areaOf(E), styleOf(E), { onStage });
    else if (src === "swisstopo") r = await (await import("./data/ch.js")).loadSwissTlm(f, areaOf(E), styleOf(E), { onStage });
    else r = await (await import("./data/us.js")).loadTnm(f, areaOf(E), styleOf(E), { onStage });
  } catch (e) { if (live()) E.say(e.message === "nogeo" ? t("map.data.nogeo") : /toolarge/i.test(e.message) ? t("map.data.tooLarge") : e.message, "bad"); return; }
  if (!live()) return;
  if (!r.objects.length) { E.say(t("map.data.bdtopo.none"), "bad"); return; }
  const n = await bring(E, r.objects, t("map.undo.data"), { dedupe: true });
  E.say(tn("map.data.brought", n) + dupesNote(E) + ` · ${t({ bdtopo: "map.lay.creditBdtopo", swisstopo: "map.lay.creditSwisstopo", tnm: "map.lay.creditTnm" }[src])}`);
}
// ---- a town's sprint map -------------------------------------------------------------------------------------------------------
/** The ISSprOM set's symbols the town's map uses that a document made before them lacks (501.4, 501.6-501.9, 532.1-532.6, 990,
 *  991, 995), added from the set at the map's scale. */
async function ensureTownSymbols(E) {
  if (!/ISSprOM/i.test(E.doc.standard || "")) return;
  const want = [501004, 501006, 501007, 501008, 501009, 532001, 532002, 532003, 532004, 532005, 532006, 990000, 991000, 995000];
  const have = new Set(E.doc.symbols.map((s) => s.sym)), miss = want.filter((n) => !have.has(n));
  if (!miss.length) return;
  const L = await import("./layout.js");
  const set = await L.loadSet("issprom2019-2");
  const add = L.scaled(set, E.doc.scale).filter((s) => miss.includes(s.sym));
  E.live.transact(t("map.undo.data"), () => { for (const s of add) E.live.addSymbol({ ...s, set: "issprom2019-2" }); });
}
/** A refusal for a limit of the account's plan (its body names the capability, `cap`): shown by the purchase gate? */
const planRefused = (d) => (d?.cap ? offers.refused(["plan", "quota"].includes(d.error) ? d : { ...d, error: "plan" }) : Promise.resolve(false));
const TOWN_API = "/api/townmap", TOWN_MAX = 2000;           // metres a side (the workflow's limit)
/** The area asked for, in m², from the data area at the map's scale. */
function townArea(E) { const b = areaOf(E), k = (E.doc.scale || 4000) / 1000; return [(b[2] - b[0]) * k, (b[3] - b[1]) * k]; }
const townKey = (E) => `ocn.map.town.${E.id || "local"}`;
const readTown = (E) => { try { return JSON.parse(localStorage.getItem(townKey(E)) || "null"); } catch (e) { return null; } };
const keepTown = (E, v) => { try { if (v) localStorage.setItem(townKey(E), JSON.stringify(v)); else localStorage.removeItem(townKey(E)); } catch (e) { /* private window */ } };
async function townDialog(E) {
  const f = await frameOrSay(E); if (!f) return;
  if (styleOf(E) !== "sprint") { E.say(t("map.data.town.notSprint"), "bad"); return; }
  if ((await nationalSource(E, f)) !== "bdtopo") { E.say(t("map.data.town.notFrance"), "bad"); return; }
  const pending = readTown(E);
  if (pending) return waitTown(E, pending);
  // the same window as OpenStreetMap's and the national data's: what comes in, the area and its size, the draft, the time
  const v = await askImport(E, "town");
  if (!v) return;
  return town(E, { contours: !!v.contours });
}
/**
 * A town's sprint map (owner, 2026-11-12: one engine, the generator Pixel's town races use — tools/virtually/town_map.py on
 * IGN's LiDAR HD, BD TOPO, BD ORTHO's infrared, the cadastre and OpenStreetMap —, quality before speed): the area's centre and
 * size asked of /api/townmap, the GitHub workflow townmap.yml making it (several minutes), then its objects brought into the draft
 * part. o: { contours } — the contours kept. The request is kept in this browser (`ocn.map.town.<map>`): a page closed meanwhile
 * takes the map when the editor opens again (resumeTown).
 */
export async function town(E, o = {}) {
  const live = alive(E);
  const f = await frameOrSay(E); if (!f) return;
  if ((await nationalSource(E, f)) !== "bdtopo") { E.say(t("map.data.town.notFrance"), "bad"); return; }
  const b = areaOf(E), [w, h] = townArea(E);
  if (w > TOWN_MAX || h > TOWN_MAX) { E.say(t("map.data.town.tooLarge"), "bad"); return; }
  const [lat, lon] = f.toLatLon((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  progress(E)(t("map.data.town.asking"), null, townSubs("setup"));
  let r;
  try {
    const res = await fetch(TOWN_API, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lat, lon, w: Math.round(w), h: Math.round(h) }) });
    r = await res.json().catch(() => ({}));
    if (!res.ok && (await planRefused(r))) { E.say(""); return; }
    if (!res.ok) throw new Error(res.status === 429 ? t("map.data.town.limit") : r.error === "not france" ? t("map.data.town.notFrance") : r.error || `HTTP ${res.status}`);
  } catch (e) { if (live()) E.say(e.message, "bad"); return; }
  if (!live()) return;
  const pending = { req: r.req, contours: !!o.contours, at: Date.now() };
  keepTown(E, pending);
  return waitTown(E, pending, live);
}
/** A request made before this page was opened (kept in this browser), taken up again when the editor opens. */
export async function resumeTown(E) {
  const p = readTown(E);
  if (p && !E.blank) await waitTown(E, p);
}
/** The town plan's stages for its step's line: preparation, each source downloaded, the map's computation, sending, reading. */
function townSubs(stage, pr = null) {
  const order = ["setup", "fetch", "map", "upload", "read"], i = Math.max(0, order.indexOf(stage)), out = [];
  for (const [j, k] of order.entries()) {
    const s = j < i ? "done" : j === i ? "run" : "wait";
    out.push({ label: t(`map.gen.sub.${k}`) + (k === "map" && s === "run" && pr?.step ? ` — ${t(`map.data.town.step.${pr.step}`)}` : ""), s });
    if (k === "fetch") for (const src of ["lidar", "bdtopo", "ortho", "cadastre", "osm"]) {
      const left = j > i ? true : j < i ? false : (pr?.pending || []).includes(src);
      const label = src === "osm" && pr?.osmTry > 1 ? t("map.data.town.src.osmTry", { n: pr.osmTry }) : t(`map.data.town.src.${src}`);
      out.push({ label: label.charAt(0).toUpperCase() + label.slice(1), s: !left ? "done" : s === "run" ? "run" : "wait", indent: true });
    }
  }
  return out;
}
/** Waits for the workflow (its stage, share and queue shown), then brings the map's objects in. */
async function waitTown(E, p, live = alive(E)) {
  if (E._townWait === p.req) return;
  E._townWait = p.req;
  const say = progress(E), t0 = p.at || Date.now();
  try {
    for (;;) {
      if (!live()) return;
      const r = await fetch(`${TOWN_API}?req=${encodeURIComponent(p.req)}`, { credentials: "same-origin" }).then((x) => (x.ok ? x.json() : x.status === 404 ? { status: "gone" } : null)).catch(() => null);
      const waited = t("map.data.town.waited", { t: elapsedOf(t0) });
      if (r?.status === "done") break;
      if (r?.status === "failed" || r?.status === "gone") { keepTown(E, null); E.say(r.status === "gone" ? t("map.data.town.gone") : townFailure(r.error), "bad"); return; }
      const pr = r?.progress;
      if (pr) say(`${townStage(pr, p)} · ${waited}`, pr.stage === "setup" ? null : pr.frac, townSubs(pr.stage, pr));
      // before the run reports its sources (GitHub starting a runner, the runner installing): « préparation », part of the making —
      // never « waiting for a server » (owner, 2026-11-12); only other users' requests ahead are a queue worth saying
      else say(`${r?.ahead ? tn("map.data.town.ahead", r.ahead) : preparing(p)} · ${waited}`, null, townSubs("setup"));
      for (let i = 0; i < 10 && live(); i++) await new Promise((ok) => setTimeout(ok, 1000));   // (a stop seen within a second)
      if (!live()) return;
    }
    say(t("map.data.town.reading"), 1, townSubs("read"));
    const res = await fetch(`${TOWN_API}/out/${encodeURIComponent(p.req)}`, { credentials: "same-origin" });
    if (!res.ok) { keepTown(E, null); E.say(t("map.data.town.gone"), "bad"); return; }
    const j = await res.json();
    const f = await frameOrSay(E); if (!f) return;
    await ensureTownSymbols(E);
    const objects = townObjects(j, f, { contours: p.contours && (await oneContourSet(E, "town")) });
    if (!live()) return;
    const n = await bring(E, objects, t("map.undo.data"));
    keepTown(E, null);
    E.say(tn("map.data.brought", n) + ` · ${t("map.data.town.credit", { date: lidarYear(j) })}`);
  } finally { if (E._townWait === p.req) E._townWait = null; }
}
/** « Preparing », with the time to expect (a few minutes). */
const preparing = () => t("map.data.town.preparing");
/** What the workflow is doing (townmap_ci.py's progress, 2026-11-12): « setup » (the runner installing) said as the preparation, the
 *  sources still awaited while they download (read at the same time), the map's step while it is computed. */
function townStage(pr, p) {
  if (pr.stage === "setup") return preparing(p);
  if (pr.stage === "fetch" && pr.pending?.length) {
    const names = pr.pending.map((k) => (k === "osm" && pr.osmTry > 1 ? t("map.data.town.src.osmTry", { n: pr.osmTry }) : t(`map.data.town.src.${k}`)));
    let list = names.join(", ");
    try { list = new Intl.ListFormat(locale(), { type: "conjunction" }).format(names); } catch (e) { /* an older browser */ }
    return t("map.data.town.stage.fetchList", { list });
  }
  if (pr.stage === "map" && pr.step) return t("map.data.town.stage.mapStep", { step: t(`map.data.town.step.${pr.step}`) });
  return t(`map.data.town.stage.${pr.stage}`);
}
/** The LiDAR's year (its latest tile's acquisition), with its space, or nothing. */
const lidarYear = (j) => { const y = Object.values(j.lidar || {}).sort().pop()?.slice(0, 4); return y ? ` ${y}` : ""; };
const elapsedOf = (t0) => { const s = Math.max(0, Math.round((Date.now() - t0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/**
 * The generator's objects (town_map.py's map_objects.json: rings in map mm about `realWorld` in Lambert 93 at its scale) as the
 * document's: each point through Lambert 93 into the map's frame, lines marked `curve` as Bézier curves, the north lines left
 * out (« Mise en page » draws them), the contours too when not asked for.
 */
export function townObjects(j, f, { contours = true } = {}) {
  const k = (j.scale || 4000) / 1000, X0 = j.realWorld.x, Y0 = j.realWorld.y;
  const P = ([x, y]) => f.fromL93mm(X0 + x * k, Y0 + y * k);
  const out = [];
  for (const o of j.objects || []) {
    const n = Math.floor(o.sym / 1000);
    if (n === 601 || (!contours && n >= 101 && n <= 103)) continue;
    const rings = (o.rings || []).map((r) => r.map(P));
    if (!rings.length || !rings[0].length) continue;
    const coords = o.otp === 3 ? areaCoordsOf(rings) : o.otp === 2 ? (o.curve && rings[0].length >= 3 ? bezierOf(rings[0]) : lineCoordsOf(rings[0])) : lineCoordsOf([rings[0][0]]);
    if ((o.otp === 3 && coords.length < 4) || (o.otp === 2 && coords.length < 2)) continue;
    out.push({ sym: o.sym, otp: o.otp, ang: o.ang || 0, coords, ...(o.text ? { text: o.text } : {}), src: "town", draft: true });
  }
  return out;
}
/**
 * The LiDAR through karttapullautin (owner, 2026-11-12: no black box): the map's style (its standard, else its scale) decides the
 * intervals offered — ISSprOM 2 or 2.5 m, ISOM 2.5 or 5 m —, the helper contours (karttapullautin's dense « basemap » contours,
 * every 0.5 or 1 m) come into a part of their own in light violet, never printed, and the dialog names karttapullautin and lists
 * the settings the tiles are made with (data/lidar.js kpRows).
 */
async function lidar(E, o = {}) {
  const live = alive(E);
  const f = await frameOrSay(E); if (!f) return;
  const P = await placeOf(E, f).catch(() => null);
  if (P && !P.s.lidar) {
    if (o.quiet) { E.say(t("map.data.lidar.noneHere"), "bad"); return; }
    await P.SP.explain(E, P.s, P.lat, P.lon, ["lidar"]); return;
  }
  const L = await import("./data/lidar.js");
  // the style is the map's own (its standard, else its scale): not asked again (owner, 2026-11-12)
  const style = styleOf(E), [def, other] = L.INTERVALS[style];
  const prefKey = `ocn.map.lidar.${style}`;
  let pref = {};
  try { pref = JSON.parse(localStorage.getItem(prefKey) || "{}") || {}; } catch (e) { /* private window */ }
  const ivs = [def, other].sort((a, b) => a - b);
  const mFmt = (x) => t("map.data.lidar.m", { m: x.toLocaleString(locale()) });
  const table = (iv) => `<table class="mp-kp"><thead><tr><th>${esc(t("map.data.kp.setting"))}</th><th>${esc(t("map.data.kp.value"))}</th><th>${esc(t("map.data.kp.what"))}</th></tr></thead><tbody>${
    L.kpRows(style, iv).map(([k, v]) => `<tr><td><code>${esc(k)}</code></td><td>${esc(v === "auto" ? t("map.data.kp.auto") : v)}</td><td>${esc(t(`map.data.kp.${k}`, { iv: mFmt(iv), h: mFmt(L.helpInterval(iv)) }))}</td></tr>`).join("")}</tbody></table>`;
  const body = `<p><b>${esc(t(`map.data.kind.${style}`))}</b></p>`
    + field(t("map.data.lidar.interval"), sel("i", ivs.map((x) => [String(x), mFmt(x) + (x === def ? ` (${t("map.data.lidar.default")})` : "")]), String(pref.i ?? def)))
    + `<p class="mp-hint">${esc(t(`map.data.lidar.intervalHint.${style}`))}</p>`
    + `<label class="mp-row mp-check"><input type="checkbox" name="h"${pref.h === false ? "" : " checked"}> <span>${esc(t("map.data.lidar.helpers"))}</span></label>`
    + `<p class="mp-hint">${esc(t("map.data.lidarHint"))}</p>`
    + `<p class="mp-hint">${esc(t("map.data.lidar.credit"))} <a href="https://github.com/karttapullautin/karttapullautin" target="_blank" rel="noopener">github.com/karttapullautin</a></p>`
    + `<details class="mp-kpbox"><summary>${esc(t("map.data.kp.title"))}</summary><p class="mp-hint">${esc(t("map.data.kp.lede"))}</p><div data-kp>${table(+(pref.i ?? def))}</div></details>`;
  const v = o.quiet ? { i: String(pref.i ?? def), h: pref.h !== false } : await modal(E, { title: t("map.rib.data-lidar"), ok: t("map.ok.add"), body, wide: true, onOpen: (root) => {
    const s = root.querySelector('select[name="i"]'), box = root.querySelector("[data-kp]");
    s?.addEventListener("change", () => { box.innerHTML = table(+s.value); });
  } });
  if (!v) return;
  const interval = +v.i, helpers = !!v.h;
  try { localStorage.setItem(prefKey, JSON.stringify({ i: interval, h: helpers })); } catch (e) { /* private window */ }
  const say = progress(E);
  let r;
  // a sprint map: no cliffs (in a town karttapullautin's are every building's edge), no contours where the map has its own
  const town = style === "sprint" ? { cliffs: false, covered: reliefCover(E) } : {};
  // the step's own stages, from the key of what is said (the workflow's stage, then the tiles read)
  const at = (key) => (/^an\.gen\.(asking|queued|behind)/.test(key) ? "queued" : /^an\.gen\.stage\.osm/.test(key) ? "osm"
    : /^an\.gen\.stage\./.test(key) ? key.split(".").pop() : "tiles");
  const subs = (key) => { const order = ["queued", "lidar", "kp", "osm", "draw", "tiles"], i = order.indexOf(at(key));
    return order.map((k, j) => ({ label: t(`map.gen.sub.${k}`), s: j < i ? "done" : j === i ? "run" : "wait" })); };
  try { r = await L.loadLidar(f, areaOf(E), style, { interval, helpers, say: (key, vars, frac) => say(t(key, { n: "", t: "", ...vars }), frac, subs(key)), progress: (key, vars, frac) => say(t(key, vars), frac, subs(key)), stop: () => !live(), ...town }); }
  catch (e) { if (await planRefused(e.data)) E.say(""); else E.say(e.message === "tooLarge" ? t("map.data.tooLarge") : e.message === "nogeo" ? t("map.data.nogeo") : e.message, "bad"); return; }
  if (!r || !live()) { if (live()) E.say(""); return; }
  const lost = [...(r.tiles?.failed || [])], why = [...new Set(lost.map((id) => r.tiles.errors?.[id]).filter(Boolean))].join(" ; ") || t("map.data.lidar.unknownError");
  if (lost.length && !r.tiles.ready?.length) { E.say(t("map.data.lidar.failed", { n: lost.length, error: why }), "bad"); return; }
  if (!r.tiles?.ready?.length) { E.say(t("map.data.lidar.noneHere"), "bad"); return; }
  // a forest map: the LiDAR's contours replace another source's draft contours, if the mapper agrees, else they stay out (cliffs,
  // knolls and vegetation come all the same); a sprint map's own relief already keeps them out where it lies (reliefCover)
  const keepOld = style !== "sprint" && !(await oneContourSet(E, "lidar"));
  const n = await bring(E, keepOld ? r.objects.filter((o) => !isContourSym(o.sym)) : r.objects, t("map.undo.data"));
  let nh = 0;
  if (r.helpers?.length) {
    const Lay = await import("./layout.js");
    await Lay.addSetSymbols(E, [L.HELP_SYM]).catch((e) => console.warn("helper symbol", e));
    nh = await bring(E, r.helpers, t("map.undo.data"), { helpers: true });
  }
  if (r.backgrounds?.length) { const B = await import("./backgrounds.js"); await B.addUrls(E, r.backgrounds); }
  E.say(tn("map.data.brought", n) + (nh ? ` · ${tn("map.data.lidar.helpersIn", nh)}` : "") + ` · ${r.credit?.text || r.credit} · karttapullautin`
    + (r.tiles?.noVectors?.length ? ` · ${tn("map.data.noVectors", r.tiles.noVectors.length)}` : ""));
  if (lost.length) E.say(t("map.data.lidar.partial", { n: lost.length, total: lost.length + r.tiles.ready.length, error: why }), "bad");
}
function accept(E, kind) {
  const sel = E.selected().filter((o) => o.draft);
  let list = sel.length ? sel : E.doc.objects.filter((o) => o.draft);
  if (kind && sel.length) { const syms = new Set(sel.map((o) => o.sym)); list = E.doc.objects.filter((o) => o.draft && syms.has(o.sym)); }
  E.live.transact(t("map.undo.accept"), () => { for (const o of list) E.live.update(o.id, { draft: false, part: E.part === DRAFT ? "p1" : E.part }); });
  E.say(tn("map.data.accepted", list.length));
  E.selChanged();
  // the accepted data's credits written on the map, or brought up to date (layout.ensureCredits)
  if (list.some((o) => o.src && o.src !== "layout" && o.src !== "credits"))
    import("./layout.js").then((L) => L.ensureCredits(E)).then((done) => { if (done) E.say(tn("map.data.accepted", list.length) + " · " + t("map.data.creditsAdded")); }).catch((e) => console.warn("credits", e));
}
async function reject(E) {
  const sel = E.selected().filter((o) => o.draft);
  const list = sel.length ? sel : E.doc.objects.filter((o) => o.draft);
  // nothing chosen means the whole draft: asked first (owner, 2026-11-12: a map's 10 750 draft objects — the town plan and the
  // LiDAR — were gone in one click, then saved so)
  if (!sel.length && list.length > 1) {
    const { confirmBox } = await import("../askbox.js");
    if (!(await confirmBox(tn("map.data.rejectAll", list.length), { ok: t("map.rib.draft-reject") }))) return;
  }
  E.live.transact(t("map.undo.reject"), () => { for (const o of list) E.live.remove(o.id); });
  E.sel.clear(); E.selChanged();
  E.say(tn("map.data.rejected", list.length));
}
export { bring, styleOf, contours, osm, national, lidar, TOWN_MAX };
void G;

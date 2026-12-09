// The area of a new map, chosen on a map (owner, 2026-12-09: « a small tool that shows OSM map for the area coming from a search,
// with a drawing tool for the user to draw a polygon for the race area »): OpenStreetMap's tiles (onlinemaps.js, fetched by the
// reader's browser), a search — coordinates, or a place or an address asked of OpenStreetMap's Nominatim on Enter only (its usage
// policy: no search as one types) —, and the area drawn as a rectangle (a drag) or a polygon (a click a corner, a double click or
// a click on the first corner to close). What is computed is the rectangle round it, north up: its centre and its size in
// metres are given back; a polygon is shown with that rectangle dashed round it. The LiDAR's tiles it touches and the town
// plan's 2 × 2 km are said as it is drawn.

import { ONLINE, tileUrl, tileOf, latLonOfTile } from "../onlinemaps.js";
import { modal } from "../tracer/dialogs.js";
import { t, lang, locale } from "./lang.js";

const TILE = 256, L = ONLINE.osm;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const M_LAT = 110574;                                     // metres a degree of latitude (and of longitude at the equator, × cos)
const M_LON = 111320;

/** [lat, lon] pairs: their rectangle north up, { lat, lon (its centre), w, h (metres) }. */
export function boxOf(pts) {
  let a = 90, b = -90, c = 180, d = -180;
  for (const [la, lo] of pts) { a = Math.min(a, la); b = Math.max(b, la); c = Math.min(c, lo); d = Math.max(d, lo); }
  const lat = (a + b) / 2, lon = (c + d) / 2;
  return { lat, lon, w: (d - c) * M_LON * Math.cos((lat * Math.PI) / 180), h: (b - a) * M_LAT };
}
/** A rectangle w × h metres round its centre, as its four corners [lat, lon] (NW, NE, SE, SW). */
export function cornersOf(lat, lon, w, h) {
  const dla = h / 2 / M_LAT, dlo = w / 2 / (M_LON * Math.cos((lat * Math.PI) / 180));
  return [[lat + dla, lon - dlo], [lat + dla, lon + dlo], [lat - dla, lon + dlo], [lat - dla, lon - dlo]];
}
/** The centre of a rectangle w × h metres from one of its points: "c" itself, or a corner "nw", "ne", "sw", "se". */
export function centreFrom(lat, lon, w, h, anchor = "c") {
  if (!anchor || anchor === "c") return [lat, lon];
  const dla = h / 2 / M_LAT, dlo = w / 2 / (M_LON * Math.cos((lat * Math.PI) / 180));
  return [lat + (anchor[0] === "n" ? -dla : dla), lon + (anchor[1] === "w" ? dlo : -dlo)];
}

/**
 * The picker, over the page. init: { lat, lon, w, h } (the area typed so far, shown), check(box) → a message saying what is too
 * large for the sources asked (or ""), info(box) → a line of what the area holds (the LiDAR's tiles). Resolves { lat, lon, w, h,
 * poly } or null.
 */
export async function pickArea({ init = null, check = () => "", info = () => "" } = {}) {
  let api = null, shape = init?.lat != null && init.w ? { kind: "rect", pts: [cornersOf(init.lat, init.lon, init.w, init.h)[0], cornersOf(init.lat, init.lon, init.w, init.h)[2]] } : null;
  const body = `<div class="ap">
    <div class="ap-search"><input type="search" data-q placeholder="${esc(t("map.ap.searchPh"))}" aria-label="${esc(t("map.ap.search"))}" autocomplete="off">
      <button type="button" class="btn btn-sm" data-go>${esc(t("map.ap.go"))}</button></div>
    <ul class="ap-res" data-res hidden></ul>
    <div class="ap-tools" role="toolbar">
      <button type="button" class="btn btn-sm" data-mode="move" aria-pressed="false">${esc(t("map.ap.move"))}</button>
      <button type="button" class="btn btn-sm" data-mode="rect" aria-pressed="true">${esc(t("map.ap.rect"))}</button>
      <button type="button" class="btn btn-sm" data-mode="poly" aria-pressed="false">${esc(t("map.ap.poly"))}</button>
      <button type="button" class="btn btn-sm" data-clear>${esc(t("map.ap.clear"))}</button>
    </div>
    <div class="ap-map tm" data-map></div>
    <p class="mp-hint" data-how></p>
    <p class="ap-size" data-size></p>
    <p class="mp-hint">${esc(t("map.new.smaller"))}</p>
    <p class="mp-hint">${esc(t("map.ap.searchBy"))}</p>
  </div>`;
  const v = await modal(null, { title: t("map.ap.title"), wide: true, ok: t("map.ap.ok"), body, onOpen: (form) => {
    api = mount(form, shape, check, info, (s) => { shape = s; });
    form.closest(".tr-dialog")?.classList.add("ap-dialog");
  }, validate: () => (!shape ? t("map.ap.needShape") : check(boxOf(pointsOf(shape))) || null) });
  api?.destroy();
  if (!v || !shape) return null;
  const pts = pointsOf(shape), box = boxOf(pts);
  return { ...box, poly: shape.kind === "poly" ? pts : null };
}
const pointsOf = (s) => (s.kind === "rect" ? [s.pts[0], [s.pts[0][0], s.pts[1][1]], s.pts[1], [s.pts[1][0], s.pts[0][1]]] : s.pts);

function mount(form, shape0, check, info, onShape) {
  const host = form.querySelector("[data-map]");
  host.innerHTML = `<canvas class="tm-c"></canvas><div class="tm-credit">${esc(L.credit)}</div>
    <div class="tm-zoom"><button type="button" class="tm-in" aria-label="+">+</button><button type="button" class="tm-out" aria-label="−">−</button></div>`;
  const cv = host.querySelector("canvas"), g = cv.getContext("2d"), tiles = new Map();
  let z = 5, cx = 0, cy = 0, frame = 0, mode = "rect", shape = shape0, drag = null, hover = null;
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);
  const size = () => {
    const r = host.getBoundingClientRect(), d = dpr();
    if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
    return { w: r.width, h: r.height, d };
  };
  const toPx = ([la, lo]) => { const { w, h } = size(), [x, y] = tileOf(la, lo, z); return [(x - cx) * TILE + w / 2, (y - cy) * TILE + h / 2]; };
  const toLL = (px, py) => { const { w, h } = size(); return latLonOfTile(cx + (px - w / 2) / TILE, cy + (py - h / 2) / TILE, z); };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function tile(zz, x, y) {
    const n = 2 ** zz, k = `${zz}/${x}/${y}`;
    if (y < 0 || y >= n) return null;
    let im = tiles.get(k);
    if (!im) { im = new Image(); im.onload = () => draw(); im.src = tileUrl(L, zz, ((x % n) + n) % n, y); tiles.set(k, im); if (tiles.size > 400) tiles.delete(tiles.keys().next().value); }
    return im.complete && im.naturalWidth ? im : null;
  }
  const draw = () => { if (!frame) frame = requestAnimationFrame(paint); };
  function paint() {
    frame = 0;
    const { w, h, d } = size();
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = "#e8e6df"; g.fillRect(0, 0, w, h);
    const zi = Math.min(L.max, Math.max(0, Math.round(z))), s = 2 ** (z - zi) * TILE, cxi = cx / 2 ** (z - zi), cyi = cy / 2 ** (z - zi);
    for (let x = Math.floor(cxi - w / 2 / s); x <= Math.floor(cxi + w / 2 / s); x++) for (let y = Math.floor(cyi - h / 2 / s); y <= Math.floor(cyi + h / 2 / s); y++) {
      const im = tile(zi, x, y);
      if (im) g.drawImage(im, (x - cxi) * s + w / 2, (y - cyi) * s + h / 2, s + 0.5, s + 0.5);
    }
    const sh = drag?.shape || shape;
    if (!sh) return;
    const pts = sh.kind === "rect" ? pointsOf(sh) : hover && sh.open ? [...sh.pts, hover] : sh.pts;
    g.lineJoin = "round";
    // the rectangle computed, dashed round a polygon
    if (sh.kind === "poly" && !sh.open && pts.length > 2) {
      const b = boxOf(pts), c = cornersOf(b.lat, b.lon, b.w, b.h).map(toPx);
      g.setLineDash([6, 4]); g.strokeStyle = "#5b3a8a"; g.lineWidth = 1.5;
      g.beginPath(); c.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); g.setLineDash([]);
    }
    g.beginPath(); pts.map(toPx).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (!sh.open) g.closePath();
    g.fillStyle = "rgba(230, 110, 20, .18)"; if (!sh.open) g.fill();
    g.strokeStyle = "#d4561a"; g.lineWidth = 2.5; g.stroke();
    if (sh.kind === "poly") for (const [x, y] of sh.pts.map(toPx)) { g.beginPath(); g.arc(x, y, 4, 0, 2 * Math.PI); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#d4561a"; g.lineWidth = 2; g.stroke(); }
  }
  function centreOn(lat, lon, zz = z) { z = zz; [cx, cy] = tileOf(lat, lon, z); draw(); }
  function fit(pts) {
    const { w, h } = size(), b = boxOf(pts);
    let zz = 18;
    for (; zz > 3; zz--) { const [x0, y0] = tileOf(b.lat + b.h / 2 / M_LAT, b.lon - b.w / 2 / (M_LON * Math.cos((b.lat * Math.PI) / 180)), zz), [x1, y1] = tileOf(b.lat - b.h / 2 / M_LAT, b.lon + b.w / 2 / (M_LON * Math.cos((b.lat * Math.PI) / 180)), zz); if ((x1 - x0) * TILE < w - 80 && (y1 - y0) * TILE < h - 80) break; }
    centreOn(b.lat, b.lon, zz);
  }
  function zoomAt(f, px, py) {
    const { w, h } = size(), nz = Math.max(3, Math.min(L.max, z + f)), k = 2 ** (nz - z);
    const mx = cx + (px - w / 2) / TILE, my = cy + (py - h / 2) / TILE;
    cx = mx * k - (px - w / 2) / TILE; cy = my * k - (py - h / 2) / TILE; z = nz; draw();
  }
  // the size, what it holds and what is too large, as it is drawn
  const sizeEl = form.querySelector("[data-size]"), howEl = form.querySelector("[data-how]"), ok = form.closest(".tr-dialog")?.querySelector('button[type="submit"]');
  const nf = new Intl.NumberFormat(locale(), { maximumFractionDigits: 0 });
  function said() {
    howEl.textContent = t(`map.ap.how.${mode}`);
    const sh = shape && !shape.open ? shape : null;
    if (!sh) { sizeEl.textContent = t("map.ap.none"); sizeEl.style.color = ""; if (ok) ok.disabled = true; return; }
    const b = boxOf(pointsOf(sh)), bad = check(b);
    sizeEl.textContent = [t("map.ap.size", { w: nf.format(b.w), h: nf.format(b.h) }), info(b), bad].filter(Boolean).join(" · ");
    sizeEl.style.color = bad ? "var(--bad)" : "";
    if (ok) ok.disabled = !!bad;
  }
  const setShape = (s) => { shape = s; onShape(s && !s.open ? s : null); said(); draw(); };
  function setMode(m) {
    mode = m;
    form.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m)));
    cv.style.cursor = m === "move" ? "grab" : "crosshair";
    if (shape?.open) setShape(null);
    said();
  }
  form.querySelector(".ap-tools").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode);
    if (e.target.closest("[data-clear]")) setShape(null);
  });
  // the pointer: moving the map (the « move » mode, the middle button, two fingers), else drawing
  const pts = new Map();
  let pan = null, pinch = 0;
  cv.addEventListener("pointerdown", (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* (a pointer the browser no longer tracks) */ }
    pts.set(e.pointerId, at(e));
    if (pts.size > 1) { drag = null; pan = null; return; }
    const p = at(e), ll = toLL(...p);
    if (mode === "move" || e.button === 1) { pan = p; return; }
    if (mode === "rect") { drag = { from: ll, shape: { kind: "rect", pts: [ll, ll] } }; draw(); return; }
    // a polygon: a click a corner; on the first corner (12 px), or a double click, it closes
    const open = shape?.kind === "poly" && shape.open ? shape : null;
    if (open && open.pts.length > 2) { const [fx, fy] = toPx(open.pts[0]); if (Math.hypot(fx - p[0], fy - p[1]) < 12) { setShape({ kind: "poly", pts: open.pts }); return; } }
    setShape(open ? { ...open, pts: [...open.pts, ll] } : { kind: "poly", pts: [ll], open: true });
  });
  cv.addEventListener("pointermove", (e) => {
    const p0 = pts.get(e.pointerId), p = at(e);
    if (pts.size === 2 && p0) {
      const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pts.set(e.pointerId, p);
      const [c, d] = [...pts.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
      if (d0 > 0) { pinch += Math.log2(d1 / d0); if (Math.abs(pinch) > 0.02) { zoomAt(pinch, (c[0] + d[0]) / 2, (c[1] + d[1]) / 2); pinch = 0; } }
      return;
    }
    if (pan) { cx -= (p[0] - pan[0]) / TILE; cy -= (p[1] - pan[1]) / TILE; pan = p; draw(); return; }
    if (drag) { drag.shape = { kind: "rect", pts: [drag.from, toLL(...p)] }; draw(); return; }
    if (shape?.open) { hover = toLL(...p); draw(); }
  });
  const up = (e) => {
    pts.delete(e.pointerId);
    if (pan) { pan = null; return; }
    if (drag) {
      const [a, b] = drag.shape.pts.map(toPx), s = drag.shape;
      drag = null;
      if (Math.abs(a[0] - b[0]) > 6 && Math.abs(a[1] - b[1]) > 6) setShape(s); else draw();
    }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("dblclick", (e) => {
    e.preventDefault();
    if (shape?.kind === "poly" && shape.open) { const p = shape.pts.slice(0, -1); if (p.length > 2) setShape({ kind: "poly", pts: p }); }
  });
  cv.addEventListener("wheel", (e) => { e.preventDefault(); const p = at(e); zoomAt(e.deltaY < 0 ? 0.5 : -0.5, ...p); }, { passive: false });
  host.querySelector(".tm-in").addEventListener("click", () => { const { w, h } = size(); zoomAt(1, w / 2, h / 2); });
  host.querySelector(".tm-out").addEventListener("click", () => { const { w, h } = size(); zoomAt(-1, w / 2, h / 2); });
  const onKey = (e) => { if (e.key === "Enter" && shape?.open && document.activeElement !== form.querySelector("[data-q]")) { e.preventDefault(); const p = shape.pts; if (p.length > 2) setShape({ kind: "poly", pts: p }); } };
  form.addEventListener("keydown", onKey, true);
  const ro = new ResizeObserver(draw); ro.observe(host);

  // the search: « lat, lon », else OpenStreetMap's Nominatim (on Enter or the button only)
  const res = form.querySelector("[data-res]");
  const qEl = form.querySelector("[data-q]");
  // (a field of the dialog's own form: Enter searches instead of choosing the area)
  qEl.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); search(); } });
  form.querySelector("[data-go]").addEventListener("click", () => search());
  async function search() {
    const q = qEl.value.trim();
    if (!q) return;
    const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)\s*$/.exec(q);
    if (m) { res.hidden = true; centreOn(Number(m[1].replace(",", ".")), Number(m[2].replace(",", ".")), 16); return; }
    res.hidden = false; res.innerHTML = `<li class="muted">${esc(t("map.ap.searching"))}</li>`;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${encodeURIComponent(lang())}&q=${encodeURIComponent(q)}`,
        { headers: { Accept: "application/json" }, signal: AbortSignal.timeout?.(12000) });   // (a busy server: said, not waited for)
      const list = r.ok ? await r.json() : [];
      if (!list.length) { res.innerHTML = `<li class="muted">${esc(t("map.ap.noResult"))}</li>`; return; }
      res.innerHTML = list.map((x, i) => `<li><button type="button" data-i="${i}">${esc(x.display_name)}</button></li>`).join("");
      res.onclick = (ev) => {
        const b = ev.target.closest("[data-i]"); if (!b) return;
        const x = list[+b.dataset.i], bb = (x.boundingbox || []).map(Number);
        res.hidden = true;
        if (bb.length === 4 && bb[1] - bb[0] < 0.2) fit([[bb[0], bb[2]], [bb[1], bb[3]]]); else centreOn(Number(x.lat), Number(x.lon), 15);
      };
    } catch (err) { res.innerHTML = `<li class="muted">${esc(t("map.ap.searchFailed"))}</li>`; }
  }

  // the start: the area already typed, else France, else the device's position when the browser gives it at once
  requestAnimationFrame(() => {
    if (shape) fit(pointsOf(shape)); else centreOn(46.6, 2.4, 5);
    said();
  });
  return { destroy() { ro.disconnect(); cancelAnimationFrame(frame); form.removeEventListener("keydown", onKey, true); } };
}

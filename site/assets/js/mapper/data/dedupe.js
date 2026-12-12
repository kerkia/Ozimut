// What an import brings that the map already shows (Cartographier, 2026-12-12: a forest map started with IGN's BD TOPO and
// OpenStreetMap had every road twice, a few metres apart). Before the objects of an import come in, each line of a family —
// ways (502-508), railways (509), watercourses (304-306), walls and fences (513-519) — is compared with the lines of that family
// already on the map: one that runs along them for most of its length is left out, one that does only in places is cut to the
// stretches that are new; each area of a family — buildings, water, open land, paved ground, private ground, vegetation — that
// lies mostly over areas of its family is left out. Whatever came first stays: the mapper chooses the order of the imports.
// The OCAD coordinates of frame.js (hundredths of a mm << 8, the low byte the point's flags); y up.

import { simplify, ocad } from "./frame.js";

const num = (sym) => Math.floor(sym / 1000);
/** A line's family by its symbol number (null: not compared). */
function lineFamily(n) {
  if (n >= 502 && n <= 508) return "way";
  if (n === 509) return "rail";
  if (n >= 304 && n <= 306) return "water";
  if (n >= 513 && n <= 519) return "barrier";
  return null;
}
/** An area's family by its symbol number (null: not compared). */
function areaFamily(n) {
  if (n === 521 || n === 522) return "building";
  if (n >= 301 && n <= 303) return "water";
  if (n >= 401 && n <= 404) return "open";
  if (n >= 405 && n <= 410) return "veg";
  if (n === 501) return "paved";
  if (n === 520) return "private";
  return null;
}
const mm = (c) => [(c.x >> 8) / 100, (c.y >> 8) / 100];
const curved = (coords) => coords.some((c) => (c.x & 3) !== 0);       // OCAD's x flags 1, 2: Bézier handles
/** An area's rings from its coordinates (y flag 2 starts a hole), handles left out. */
function ringsOf(coords) {
  const rings = [];
  for (const c of coords) { if ((c.x & 3) !== 0) continue; if (!rings.length || (c.y & 2)) rings.push([]); rings[rings.length - 1].push(mm(c)); }
  return rings.filter((r) => r.length >= 3);
}
function inRing([x, y], r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inArea = (p, rings) => inRing(p, rings[0]) && !rings.slice(1).some((h) => inRing(p, h));
function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const u = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return (px - ax - u * dx) ** 2 + (py - ay - u * dy) ** 2;
}
/** Points every `step` mm along a polyline (its vertices included). */
function dense(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), k = Math.max(1, Math.ceil(L / step));
    for (let j = 1; j <= k; j++) out.push([ax + ((bx - ax) * j) / k, ay + ((by - ay) * j) / k]);
  }
  return out;
}
const lengthOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };

/**
 * The objects of an import less what `existing` (the document's objects) already shows. scale: the map's (its tolerance: 12 m on
 * the ground, 1.2 mm on the map at most). Returns { objects, dropped (objects left out), cut (lines shortened) }.
 */
export function dropKnown(objects, existing, scale = 10000) {
  const tol = Math.min(1.2, 12000 / scale), tol2 = tol * tol, CELL = 4;
  // the map's lines of each family, segment by segment, in cells of CELL mm; its areas by family with their boxes
  const segs = new Map(), areas = new Map();
  const key = (fam, i, j) => `${fam}:${i}:${j}`;
  for (const o of existing) {
    if (!o.coords?.length || o.otp === 1) continue;
    const n = num(o.sym);
    if (o.otp === 2) {
      const fam = lineFamily(n); if (!fam) continue;
      const pts = o.coords.filter((c) => (c.x & 3) === 0).map(mm);
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        for (let gi = Math.floor((Math.min(ax, bx) - tol) / CELL); gi <= Math.floor((Math.max(ax, bx) + tol) / CELL); gi++)
          for (let gj = Math.floor((Math.min(ay, by) - tol) / CELL); gj <= Math.floor((Math.max(ay, by) + tol) / CELL); gj++) {
            const k = key(fam, gi, gj); if (!segs.has(k)) segs.set(k, []); segs.get(k).push([ax, ay, bx, by]);
          }
      }
    } else if (o.otp === 3) {
      const fam = areaFamily(n); if (!fam) continue;
      const rings = ringsOf(o.coords); if (!rings.length) continue;
      const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]);
      if (!areas.has(fam)) areas.set(fam, []);
      areas.get(fam).push({ rings, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] });
    }
  }
  const near = (fam, [x, y]) => {
    const list = segs.get(key(fam, Math.floor(x / CELL), Math.floor(y / CELL)));
    return !!list && list.some(([ax, ay, bx, by]) => segDist2(x, y, ax, ay, bx, by) <= tol2);
  };
  const covered = (fam, p) => (areas.get(fam) || []).some((a) => p[0] >= a.box[0] && p[0] <= a.box[2] && p[1] >= a.box[1] && p[1] <= a.box[3] && inArea(p, a.rings));
  const out = [];
  let dropped = 0, cut = 0;
  for (const o of objects) {
    const n = num(o.sym);
    if (o.otp === 2 && lineFamily(n) && o.coords?.length >= 2 && segs.size) {
      const fam = lineFamily(n), pts = o.coords.filter((c) => (c.x & 3) === 0).map(mm);
      const d = dense(pts, Math.min(0.5, tol / 2)), on = d.map((p) => near(fam, p));
      const share = on.filter(Boolean).length / on.length;
      if (share >= 0.7) { dropped++; continue; }
      if (share < 0.15 || curved(o.coords)) { out.push(o); continue; }
      // the stretches that are new, each 2 mm at least (shorter ones are the other line's ends seen from aside)
      const runs = [];
      let cur = [];
      d.forEach((p, i) => { if (!on[i]) cur.push(p); else { if (cur.length) runs.push(cur); cur = []; } });
      if (cur.length) runs.push(cur);
      const keep = runs.filter((r) => r.length >= 2 && lengthOf(r) >= 2);
      if (!keep.length) { dropped++; continue; }
      cut++;
      for (const r of keep) out.push({ ...o, coords: simplify(r, 0.02).map(([x, y]) => ocad(x, y)), cutPiece: true });
      continue;
    }
    if (o.otp === 3 && areaFamily(n) && areas.has(areaFamily(n))) {
      const rings = ringsOf(o.coords || []);
      if (rings.length) {
        const fam = areaFamily(n), xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]);
        const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        // a grid of points over the area's box, those inside it: the share already covered
        let inside = 0, cov = 0;
        for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
          const p = [x0 + ((x1 - x0) * (i + 0.5)) / 7, y0 + ((y1 - y0) * (j + 0.5)) / 7];
          if (!inArea(p, rings)) continue;
          inside++; if (covered(fam, p)) cov++;
        }
        if (inside && cov / inside >= 0.6) { dropped++; continue; }
      }
    }
    out.push(o);
  }
  return { objects: out, dropped, cut };
}

/**
 * An import's objects fitted to the specification's minimum sizes on this map (2026-12-12: a new map's check listed the sheds,
 * parkings and leftover pieces under them): a building under its minimum area enlarged to it about its middle (from a quarter of
 * it; smaller, left out), any other area under its minimum left out, a piece dropKnown cut off under its symbol's minimum length
 * left out (a whole line, a dead end included, stays: the mapper judges it). minOf(sym): { area, length } in map mm (mm²).
 * Returns { objects, enlarged, dropped }.
 */
export function fitMinimums(objects, minOf) {
  const out = [];
  let enlarged = 0, dropped = 0;
  for (const o0 of objects) {
    const { cutPiece, ...o } = o0, m = minOf(o.sym) || {};
    if (o.otp === 2 && cutPiece && m.length) {
      const pts = o.coords.map(mm);
      if (lengthOf(pts) < m.length) { dropped++; continue; }
    }
    if (o.otp === 3 && m.area && !curved(o.coords)) {
      const rings = ringsOf(o.coords);
      if (rings.length) {
        const r = rings[0];
        let a = 0, cx = 0, cy = 0;
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; }
        a /= 2;
        const A = Math.abs(a);
        if (A > 0 && A < m.area) {
          if (areaFamily(num(o.sym)) !== "building" || A < m.area / 4) { dropped++; continue; }
          const k = Math.sqrt((m.area * 1.05) / A), x0 = cx / (6 * a), y0 = cy / (6 * a);   // 5 %: clear of the 0.01 mm rounding
          o.coords = o.coords.map((c) => { const [x, y] = mm(c); return ocad(x0 + (x - x0) * k, y0 + (y - y0) * k, c.x & 255, c.y & 255); });
          enlarged++;
        }
      }
    }
    out.push(o);
  }
  return { objects: out, enlarged, dropped };
}

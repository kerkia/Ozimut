// docs/sites/design.md — drawn maps, as inline SVG strings, the same on the server and in the builder (seeded, pure):
//   forestMap(seed, opts)  an orienteering forest map — contours from a height field (marching squares: lines never
//                          cross), open land, vegetation, a lake, paths, and a course (start triangle, numbered circles,
//                          finish double circle) in the course's purple
//   sprintMap(seed, opts)  a sprint map — streets, buildings, olive gardens, a park, water, the course
//   areaMap(map, markers, opts)  a site's locator map (site.maps[key]) with its markers
// Colours are the theme's map variables only (--m-*), through classes the stylesheets define (.mp-*).
import { esc, rng, smoothClosed, smoothOpen, blob } from "./util.js";

const f1 = (v) => (Math.round(v * 10) / 10).toString();

// ---- contours by marching squares --------------------------------------------------------------------------------------
function contourLines(H, nx, ny, cell, level) {
  // edge points keyed by edge; each cell links two edge points
  const pos = new Map(), adj = new Map();
  const key = (o, i, j) => `${o}${i},${j}`;
  const pt = (o, i, j) => {
    const k = key(o, i, j);
    if (!pos.has(k)) {
      let x, y;
      if (o === "h") { const a = H[j][i], b = H[j][i + 1], t = (level - a) / (b - a); x = (i + t) * cell; y = j * cell; }
      else { const a = H[j][i], b = H[j + 1][i], t = (level - a) / (b - a); x = i * cell; y = (j + t) * cell; }
      pos.set(k, [x, y]);
    }
    return k;
  };
  const link = (a, b) => {
    (adj.get(a) || adj.set(a, []).get(a)).push(b);
    (adj.get(b) || adj.set(b, []).get(b)).push(a);
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = H[j][i] > level, b = H[j][i + 1] > level, c = H[j + 1][i + 1] > level, d = H[j + 1][i] > level;
    const code = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const T = () => pt("h", i, j), R = () => pt("v", i + 1, j), B = () => pt("h", i, j + 1), L = () => pt("v", i, j);
    switch (code) {
      case 1: case 14: link(L(), B()); break;
      case 2: case 13: link(B(), R()); break;
      case 3: case 12: link(L(), R()); break;
      case 4: case 11: link(T(), R()); break;
      case 6: case 9: link(T(), B()); break;
      case 7: case 8: link(L(), T()); break;
      case 5: link(L(), T()); link(B(), R()); break;
      case 10: link(T(), R()); link(L(), B()); break;
    }
  }
  const seen = new Set(), lines = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    // walk to one end first (open lines), then collect
    let a = start, prev = null, guard = 0;
    while (guard++ < 100000) {
      const nb = (adj.get(a) || []).filter((x) => x !== prev);
      if ((adj.get(a) || []).length < 2 || !nb.length || nb[0] === start) break;
      prev = a; a = nb[0];
    }
    const chain = [];
    let cur = a; prev = null; guard = 0;
    let closed = false;
    while (cur && !seen.has(cur) && guard++ < 100000) {
      seen.add(cur); chain.push(pos.get(cur));
      const nb = (adj.get(cur) || []).filter((x) => x !== prev && !seen.has(x));
      prev = cur; cur = nb[0];
      if (!cur && (adj.get(prev) || []).length === 2 && chain.length > 3) closed = true;
    }
    if (chain.length > 2) lines.push({ pts: chain, closed });
  }
  return lines;
}
// Thin a line's points (every n-th) so that the curves stay light.
const thin = (pts, n) => pts.filter((_, i) => i % n === 0 || i === pts.length - 1);

// ---- the course --------------------------------------------------------------------------------------------------------
function course(r, W, H, n, opts = {}) {
  const pts = [];
  const m = opts.margin || 90, minD = opts.minD || Math.min(W, H) * 0.22;
  let x = opts.startX ?? W * (0.55 + r() * 0.3), y = opts.startY ?? H * (0.7 + r() * 0.15);
  pts.push([x, y]);
  for (let k = 0, tries = 0; k < n && tries < 600; tries++) {
    const a = r() * Math.PI * 2, d = minD * (0.8 + r() * 0.8);
    const nx = pts[pts.length - 1][0] + Math.cos(a) * d, ny = pts[pts.length - 1][1] + Math.sin(a) * d;
    const bx = opts.box || [m, m, W - m, H - m];
    if (nx < bx[0] || ny < bx[1] || nx > bx[2] || ny > bx[3]) continue;
    if (pts.some((p) => Math.hypot(p[0] - nx, p[1] - ny) < minD * 0.7)) continue;
    pts.push([nx, ny]); k++;
  }
  return pts;
}
function drawCourse(pts, R, opts = {}) {
  if (pts.length < 2) return "";
  let s = `<g class="mp-course">`;
  // legs, cut at the circles
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], d = Math.hypot(bx - ax, by - ay);
    if (d < 2.6 * R) continue;
    const ux = (bx - ax) / d, uy = (by - ay) / d, ra = i === 0 ? R * 1.15 : R, rb = i + 1 === pts.length - 1 ? R * 1.3 : R;
    s += `<path d="M${f1(ax + ux * ra)} ${f1(ay + uy * ra)}L${f1(bx - ux * rb)} ${f1(by - uy * rb)}"/>`;
  }
  // start triangle, pointing to the first control
  const [sx, sy] = pts[0], [tx, ty] = pts[1], ang = Math.atan2(ty - sy, tx - sx), tri = [];
  for (let k = 0; k < 3; k++) { const a = ang + (k * 2 * Math.PI) / 3; tri.push(`${f1(sx + Math.cos(a) * R * 1.2)} ${f1(sy + Math.sin(a) * R * 1.2)}`); }
  s += `<path d="M${tri.join("L")}Z"/>`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(R)}"/>`;
    if (opts.numbers !== false) {
      const p = pts[i - 1], q = pts[i + 1];
      // the number away from both legs
      const vx = (x - p[0]) / (Math.hypot(x - p[0], y - p[1]) || 1) + (x - q[0]) / (Math.hypot(x - q[0], y - q[1]) || 1);
      const vy = (y - p[1]) / (Math.hypot(x - p[0], y - p[1]) || 1) + (y - q[1]) / (Math.hypot(x - q[0], y - q[1]) || 1);
      const vl = Math.hypot(vx, vy) || 1;
      s += `<text class="mp-num" x="${f1(x + (vx / vl) * R * 1.9)}" y="${f1(y + (vy / vl) * R * 1.9 + R * 0.45)}" text-anchor="middle" font-size="${f1(R * 1.25)}">${i}</text>`;
    }
  }
  const [fx, fy] = pts[pts.length - 1];
  s += `<circle cx="${f1(fx)}" cy="${f1(fy)}" r="${f1(R * 0.9)}"/><circle cx="${f1(fx)}" cy="${f1(fy)}" r="${f1(R * 1.3)}"/>`;
  return s + "</g>";
}

// ---- forest ------------------------------------------------------------------------------------------------------------
// forestMap(seed, { w, h, controls, course: bool, cls, label }) → <svg>
export function forestMap(seed = 1, o = {}) {
  const W = o.w || 1200, Hh = o.h || 800, r = rng(seed * 9973 + 17);
  const cell = o.cell || 24, nx = Math.ceil(W / cell) + 2, ny = Math.ceil(Hh / cell) + 2;
  const hills = [];
  const nh = o.hills || (5 + Math.floor(r() * 4));
  for (let k = 0; k < nh; k++) hills.push([r() * W, r() * Hh, (r() < 0.2 ? -1 : 1) * (30 + r() * 55), 70 + r() * 170, 0.6 + r() * 0.8]);
  const tilt = [(r() - 0.5) * 0.05, (r() - 0.5) * 0.05];
  const height = (x, y) => {
    let z = x * tilt[0] + y * tilt[1];
    for (const [hx, hy, a, s, e] of hills) { const dx = (x - hx) / (s * e), dy = (y - hy) / s; z += a * Math.exp(-(dx * dx + dy * dy)); }
    z += 4 * Math.sin(x / 61 + seed) * Math.cos(y / 47 - seed);
    return z;
  };
  const Hm = [];
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < ny; j++) {
    const row = [];
    for (let i = 0; i < nx; i++) { const z = height(i * cell, j * cell); row.push(z); lo = Math.min(lo, z); hi = Math.max(hi, z); }
    Hm.push(row);
  }
  const step = (hi - lo) / (o.levels || 13);
  let contours = "", index = "";
  for (let k = 1, lv = lo + step * 0.5; lv < hi; lv += step, k++) {
    for (const ln of contourLines(Hm, nx, ny, cell, lv + 0.0001)) {
      const pts = thin(ln.pts, 2);
      if (pts.length < 3) continue;
      const d = ln.closed ? smoothClosed(pts) : smoothOpen(pts);
      if (k % 5 === 0) index += d; else contours += d;
    }
  }
  // open land and vegetation, as soft blobs; a lake in the lowest hollow
  let open = "", open2 = "", green = "", green2 = "";
  for (let k = 0; k < 4; k++) open += blob(r() * W, r() * Hh, 40 + r() * 70, r, 0.35, 8, 1.4);
  for (let k = 0; k < 3; k++) open2 += blob(r() * W, r() * Hh, 50 + r() * 60, r, 0.3, 8, 1.3);
  for (let k = 0; k < 7; k++) green += blob(r() * W, r() * Hh, 22 + r() * 55, r, 0.4, 8, 1.2);
  for (let k = 0; k < 4; k++) green2 += blob(r() * W, r() * Hh, 14 + r() * 28, r, 0.4, 7, 1.1);
  let lake = "";
  let best = null;
  for (let j = 2; j < ny - 2; j += 2) for (let i = 2; i < nx - 2; i += 2) if (!best || Hm[j][i] < best[2]) best = [i * cell, j * cell, Hm[j][i]];
  if (best && r() < 0.85) lake = blob(best[0], best[1], 32 + r() * 30, r, 0.25, 9, 1.5);
  // paths: two crossing smooth lines and a track
  const path = (n) => {
    const pts = [];
    const vertical = r() < 0.5;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push(vertical ? [W * (0.15 + r() * 0.7), -20 + t * (Hh + 40)] : [-20 + t * (W + 40), Hh * (0.15 + r() * 0.7)]);
    }
    return smoothOpen(pts);
  };
  const paths = path(4) + path(5), track = path(3);
  // stream from the lake
  let stream = "";
  if (lake) { const pts = [[best[0], best[1]]]; for (let k = 1; k < 5; k++) pts.push([pts[k - 1][0] + 80 + r() * 60, pts[k - 1][1] + (r() - 0.3) * 120]); stream = smoothOpen(pts); }
  // north lines
  let north = "";
  for (let x = 70; x < W + Hh * 0.1; x += 150) north += `M${x} 0L${f1(x - Hh * 0.06)} ${Hh}`;
  // boulders and knolls
  let dots = "", knolls = "";
  for (let k = 0; k < 14; k++) dots += `<circle cx="${f1(r() * W)}" cy="${f1(r() * Hh)}" r="${f1(3 + r() * 2.5)}"/>`;
  for (let k = 0; k < 8; k++) knolls += `<circle cx="${f1(r() * W)}" cy="${f1(r() * Hh)}" r="${f1(5 + r() * 3)}"/>`;
  const R = o.R || Math.min(W, Hh) * 0.034;
  const crs = o.course === false ? "" : drawCourse(course(r, W, Hh, o.controls || 6, { minD: o.minD || Math.min(W, Hh) * 0.2, startX: o.startX, startY: o.startY, box: o.box }), R);
  return `<svg class="mp mp-forest${o.cls ? " " + esc(o.cls) : ""}" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="${o.fit || "xMidYMid slice"}" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"'}>`
    + `<rect class="mp-paper" width="${W}" height="${Hh}"/>`
    + `<path class="mp-open2" d="${open2}"/><path class="mp-open" d="${open}"/><path class="mp-green" d="${green}"/><path class="mp-green2" d="${green2}"/>`
    + (lake ? `<path class="mp-water" d="${lake}"/>` : "") + (stream ? `<path class="mp-stream" d="${stream}"/>` : "")
    + `<path class="mp-contour" d="${contours}"/><path class="mp-index" d="${index}"/>`
    + `<g class="mp-knoll">${knolls}</g><g class="mp-boulder">${dots}</g>`
    + `<path class="mp-path" d="${paths}"/><path class="mp-track" d="${track}"/><path class="mp-north" d="${north}"/>`
    + crs + `</svg>`;
}

// ---- sprint ------------------------------------------------------------------------------------------------------------
export function sprintMap(seed = 1, o = {}) {
  const W = o.w || 1200, Hh = o.h || 800, r = rng(seed * 7919 + 3);
  const ang = (r() - 0.5) * 24;
  const street = 26 + r() * 10;
  // a grid of blocks with irregular widths, drawn in a frame turned by `ang`
  const xs = [-200], ys = [-200];
  while (xs[xs.length - 1] < W + 200) xs.push(xs[xs.length - 1] + 120 + r() * 160);
  while (ys[ys.length - 1] < Hh + 200) ys.push(ys[ys.length - 1] + 100 + r() * 130);
  let bld = "", olive = "", park = "", parkTrees = "", water = "", canopy = "";
  const parkAt = [1 + Math.floor(r() * (xs.length - 3)), 1 + Math.floor(r() * (ys.length - 3))];
  const waterAt = [1 + Math.floor(r() * (xs.length - 3)), 1 + Math.floor(r() * (ys.length - 3))];
  const rect = (x, y, w, h) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`;
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i] + street / 2, y0 = ys[j] + street / 2, w = xs[i + 1] - xs[i] - street, h = ys[j + 1] - ys[j] - street;
    if (w < 30 || h < 30) continue;
    if (i === parkAt[0] && j === parkAt[1]) {
      park += rect(x0, y0, w, h);
      for (let k = 0; k < 10; k++) parkTrees += `<circle cx="${f1(x0 + 12 + r() * (w - 24))}" cy="${f1(y0 + 12 + r() * (h - 24))}" r="${f1(5 + r() * 5)}"/>`;
      continue;
    }
    if (i === waterAt[0] && j === waterAt[1] && (i !== parkAt[0] || j !== parkAt[1])) { water += rect(x0 + 8, y0 + 8, w - 16, h - 16); continue; }
    // buildings along the block's edges, a courtyard of olive or paving inside
    const depth = Math.min(w, h) * (0.3 + r() * 0.12);
    const cuts = 1 + Math.floor(r() * 3);
    if (r() < 0.55) olive += rect(x0 + depth, y0 + depth, w - 2 * depth, h - 2 * depth);
    for (let k = 0; k < cuts; k++) {
      const a = (k / cuts) * w, b = ((k + 1) / cuts) * w - 6;
      bld += rect(x0 + a, y0, b - a, depth);
    }
    const cuts2 = 1 + Math.floor(r() * 2);
    for (let k = 0; k < cuts2; k++) {
      const a = (k / cuts2) * w, b = ((k + 1) / cuts2) * w - 6;
      if (r() < 0.8) bld += rect(x0 + a, y0 + h - depth, b - a, depth);
    }
    if (r() < 0.6) bld += rect(x0, y0 + depth + 6, depth * 0.8, h - 2 * depth - 12);
    if (r() < 0.35) canopy += rect(x0 + w - depth * 0.7, y0 + depth + 6, depth * 0.7, h - 2 * depth - 12);
  }
  // the course: controls on street corners
  const corners = [];
  for (let j = 1; j < ys.length - 1; j++) for (let i = 1; i < xs.length - 1; i++) {
    const cx = xs[i], cy = ys[j];
    // into the screen frame
    const a = (ang * Math.PI) / 180, X = W / 2 + (cx - W / 2) * Math.cos(a) - (cy - Hh / 2) * Math.sin(a), Y = Hh / 2 + (cx - W / 2) * Math.sin(a) + (cy - Hh / 2) * Math.cos(a);
    if (X > 70 && Y > 70 && X < W - 70 && Y < Hh - 70) corners.push([X, Y]);
  }
  const picked = [];
  const want = Math.min(o.controls || 7, corners.length);
  let cur = corners.length ? corners[Math.floor(r() * corners.length)] : null;
  while (cur && picked.length < want + 1) {
    picked.push(cur);
    const cand = corners.filter((p) => !picked.includes(p) && Math.hypot(p[0] - cur[0], p[1] - cur[1]) > 160 && Math.hypot(p[0] - cur[0], p[1] - cur[1]) < 420);
    cur = cand.length ? cand[Math.floor(r() * cand.length)] : null;
  }
  const R = o.R || Math.min(W, Hh) * 0.03;
  const crs = o.course === false || picked.length < 3 ? "" : drawCourse(picked, R);
  return `<svg class="mp mp-sprint${o.cls ? " " + esc(o.cls) : ""}" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="${o.fit || "xMidYMid slice"}" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"'}>`
    + `<rect class="mp-paved" width="${W}" height="${Hh}"/>`
    + `<g transform="rotate(${f1(ang)} ${W / 2} ${Hh / 2})"><path class="mp-olive" d="${olive}"/><path class="mp-park" d="${park}"/>`
    + `<g class="mp-tree">${parkTrees}</g><path class="mp-water" d="${water}"/><path class="mp-canopy" d="${canopy}"/><path class="mp-building" d="${bld}"/></g>`
    + crs + `</svg>`;
}

// ---- a site's locator map ----------------------------------------------------------------------------------------------
// map: { w, h, outline, water, forest, lines, towns }; polygons and lines are [[x,y]…] or { pts, kind, name }.
// markers: [{ label, x, y, kind, text, link? }] — x, y in the map's units, or 0-1 shares of its size.
export function areaMap(map, markers = [], o = {}) {
  if (!map || !map.w || !map.h) return "";
  const W = +map.w, H = +map.h;
  const P = (p) => (Array.isArray(p) ? p : p && p.pts) || [];
  const at = (x, y) => (x <= 1 && y <= 1 && (x > 0 || y > 0) ? [x * W, y * H] : [x, y]);
  const poly = (pts) => (pts.length > 2 ? "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L") + "Z" : "");
  const line = (pts) => (pts.length > 1 ? "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L") : "");
  const outline = Array.isArray(map.outline) && map.outline.length && Array.isArray(map.outline[0]) && Array.isArray(map.outline[0][0])
    ? map.outline.map(poly).join("") : poly(map.outline || []);
  const water = (map.water || []).map((x) => (x && x.kind === "river" ? "" : poly(P(x)))).join("");
  const rivers = (map.water || []).filter((x) => x && x.kind === "river").map((x) => line(P(x))).join("");
  const forest = (map.forest || []).map((x) => poly(P(x))).join("");
  let lines = "";
  for (const l of map.lines || []) {
    const k = (l && l.kind) || "road";
    lines += `<path class="am-${esc(k)}" d="${line(P(l))}"/>`;
  }
  const fs = Math.max(W, H) / 60;
  let towns = "";
  for (const tw of map.towns || []) {
    const [x, y] = at(+tw.x, +tw.y);
    towns += `<g class="am-town${tw.big ? " big" : ""}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(fs * (tw.big ? 0.32 : 0.22))}"/><text x="${f1(x + fs * 0.5)}" y="${f1(y + fs * 0.35)}" font-size="${f1(fs * (tw.big ? 1.05 : 0.85))}">${esc(tw.name)}</text></g>`;
  }
  let mk = "";
  markers.forEach((m, i) => {
    const [x, y] = at(+m.x || 0, +m.y || 0);
    const k = (m.kind || "").toLowerCase();
    const r = fs * 0.75;
    const shape = /start|depart|départ/.test(k) ? `<path d="M${f1(x)} ${f1(y - r)}L${f1(x + r * 0.9)} ${f1(y + r * 0.6)}L${f1(x - r * 0.9)} ${f1(y + r * 0.6)}Z"/>`
      : /finish|arriv/.test(k) ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.65)}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>`
      : /park|camp|bed|lodg|héb|heb/.test(k) ? `<rect x="${f1(x - r * 0.8)}" y="${f1(y - r * 0.8)}" width="${f1(r * 1.6)}" height="${f1(r * 1.6)}" rx="${f1(r * 0.3)}"/>`
      : `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}"/>`;
    mk += `<g class="am-mk am-${esc(k.replace(/[^a-z0-9-]/g, "") || "pt")}" data-mk="${i}" tabindex="0" role="button" aria-label="${esc(m.label || "")}">${shape}`
      + `<text x="${f1(x)}" y="${f1(y + r * 0.42)}" text-anchor="middle" font-size="${f1(r * 1.05)}">${i + 1}</text></g>`;
  });
  return `<svg class="am${o.cls ? " " + esc(o.cls) : ""}" viewBox="0 0 ${W} ${H}" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : ""}>`
    + `<rect class="am-sea" width="${W}" height="${H}"/><path class="am-land" d="${outline}"/><path class="am-forest" d="${forest}"/>`
    + `<path class="am-water" d="${water}"/><path class="am-river" d="${rivers}"/>${lines}${towns}${mk}</svg>`;
}

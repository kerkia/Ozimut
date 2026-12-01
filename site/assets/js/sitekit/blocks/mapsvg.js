// docs/sites/design.md — the drawn locator maps of the live blocks (maps, courses, clubs, schools, cartothèque): a site's
// map `site.maps[<key>]` = { w, h, outline, water, forest, lines, towns } in map units, drawn as an inline SVG in the
// theme's map colours (CSS classes only, never a colour literal), the block's markers on top. Pure string function.
import { esc, rng, smoothClosed, smoothOpen, blob } from "../util.js";

const f1 = (v) => (Math.round(v * 10) / 10).toString();

// A list of polygons from what a site document holds: one polygon [[x,y]…], a list of them, or objects { pts | points }.
export function polys(v) {
  if (!Array.isArray(v) || !v.length) return [];
  if (Array.isArray(v[0]) && typeof v[0][0] === "number") return [v];
  return v.map((p) => (Array.isArray(p) ? p : p && (p.pts || p.points)) || []).filter((p) => Array.isArray(p) && p.length > 1);
}
// Lines: [[x,y]…] alone, a list of them, or { kind: "road"|"path"|"river"|"rail", pts }.
function lines(v) {
  if (!Array.isArray(v) || !v.length) return [];
  if (Array.isArray(v[0]) && typeof v[0][0] === "number") return [{ kind: "road", pts: v }];
  return v.map((l) => (Array.isArray(l) ? { kind: "road", pts: l } : { kind: (l && l.kind) || "road", pts: (l && (l.pts || l.points)) || [] }))
    .filter((l) => l.pts.length > 1);
}
const okPt = (p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]);

// The map of `key`, or a plain drawn one (a few contour loops) so that markers always have a place.
export function mapOf(site, key) {
  const m = site && site.maps && (site.maps[key] || (!key && Object.values(site.maps)[0]));
  if (m && +m.w > 0 && +m.h > 0) return m;
  return { w: 1000, h: 640, plain: true };
}
// A marker's place in map units: x, y given as shares (0-1) of the map, or in map units already.
export function place(m, x, y) {
  const fx = +x, fy = +y;
  if (!isFinite(fx) || !isFinite(fy)) return null;
  if (fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1) return [fx * m.w, fy * m.h];
  return [fx, fy];
}
const size = (m, v, axis) => {
  const n = +v;
  if (!isFinite(n) || n <= 0) return 0;
  return n <= 1 ? n * (axis === "x" ? m.w : m.h) : n;
};

// drawMap(site, key, markers, opts) → `<svg class="lv-map">`. markers: [{ id, x, y, w?, h?, kind: "pin"|"area"|"num"|"dot"|
// "club"|"flag", label?, n?, cls?, title? }]. opts: { label (aria), labels (draw marker labels), skipTowns: [names], hatch }.
export function drawMap(site, key, markers = [], opts = {}) {
  const m = mapOf(site, key), W = +m.w, H = +m.h, u = Math.max(W, H) / 1000, mu = u * 1.7;   // mu: markers and labels, read on a phone too
  const id = "m" + Math.abs(hash(String(key) + markers.length + (opts.uid || ""))).toString(36);
  let s = `<defs><pattern id="${id}-h" width="${f1(10 * u)}" height="${f1(10 * u)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`
    + `<rect class="lv-m-hbg" width="${f1(10 * u)}" height="${f1(10 * u)}"/><line class="lv-m-hl" x1="0" y1="0" x2="0" y2="${f1(10 * u)}" stroke-width="${f1(3 * u)}"/></pattern>`;
  const land = polys(m.outline)[0];
  if (land) s += `<clipPath id="${id}-c"><path d="${smoothClosed(land.filter(okPt))}"/></clipPath>`;
  s += `</defs><rect class="lv-m-bg" width="${W}" height="${H}"/>`;
  if (land) s += `<path class="lv-m-land" d="${smoothClosed(land.filter(okPt))}"/>`;
  let inner = "";
  if (m.plain) {
    const r = rng(hash(String(key)) || 5);
    for (const [cx, cy] of [[W * 0.32, H * 0.38], [W * 0.7, H * 0.6]]) {
      for (let k = 1; k <= 6; k++) inner += `<path class="lv-m-contour${k % 5 === 0 ? " idx" : ""}" d="${blob(cx, cy, k * 40 * u, r, 0.22)}"/>`;
    }
  }
  for (const p of polys(m.forest)) inner += `<path class="lv-m-forest" d="${smoothClosed(p.filter(okPt))}"/>`;
  for (const p of polys(m.water)) inner += `<path class="lv-m-water" d="${smoothClosed(p.filter(okPt))}"/>`;
  s += land ? `<g clip-path="url(#${id}-c)">${inner}</g>` : inner;
  for (const l of lines(m.lines)) {
    const cls = /river|water|stream/.test(l.kind) ? "lv-m-river" : /path|track/.test(l.kind) ? "lv-m-path" : /rail/.test(l.kind) ? "lv-m-rail" : "lv-m-road";
    s += `<path class="${cls}" d="${smoothOpen(l.pts.filter(okPt))}" stroke-width="${f1((cls === "lv-m-river" ? 5 : 2.6) * u)}"/>`;
  }
  if (land) s += `<path class="lv-m-edge" d="${smoothClosed(land.filter(okPt))}"/>`;
  const skip = new Set((opts.skipTowns || []).map((x) => String(x).toLowerCase()));
  for (const tw of Array.isArray(m.towns) ? m.towns : []) {
    if (!tw || !isFinite(tw.x) || !isFinite(tw.y) || skip.has(String(tw.name || "").toLowerCase())) continue;
    const anchor = tw.x > W * 0.86 ? "end" : tw.x < W * 0.14 ? "start" : "middle";
    s += `<g class="lv-m-town"><circle cx="${f1(tw.x)}" cy="${f1(tw.y)}" r="${f1(3 * mu)}"/><text x="${f1(tw.x)}" y="${f1(tw.y + 13 * mu)}" font-size="${f1(10.5 * mu)}" text-anchor="${anchor}">${esc(tw.name)}</text></g>`;
  }
  // north arrow and a quiet frame
  s += `<g class="lv-m-north" transform="translate(${f1(W - 26 * mu)} ${f1(32 * mu)}) scale(${f1(mu * 0.75)})"><path d="M0 -26L9 6L0 0L-9 6Z"/><text y="22" text-anchor="middle" font-size="13">N</text></g>`;
  // markers: areas first, then points
  const ms = (markers || []).map((k) => ({ k, p: place(m, k.x, k.y) })).filter((o) => o.p);
  const sorted = [...ms.filter((o) => o.k.kind === "area"), ...ms.filter((o) => o.k.kind !== "area")];
  for (const { k, p } of sorted) s += marker(k, p, m, mu, id, opts);
  return `<svg class="lv-map" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(opts.label || "")}">${s}</svg>`;
}

function marker(k, [x, y], m, u, id, opts) {
  const label = k.label || k.title || "";
  const a = ` class="lv-mk lv-mk-${esc(k.kind || "pin")}${k.cls ? " " + esc(k.cls) : ""}" data-id="${esc(k.id)}" tabindex="0" role="button" aria-label="${esc(k.title || label)}"`;
  let g = "";
  if (k.kind === "area") {
    const w = size(m, k.w, "x") || 60 * u, h = size(m, k.h, "y") || 44 * u;
    const fill = k.hatch ? ` style="fill:url(#${id}-h)"` : "";
    g = `<rect class="lv-mk-shape" x="${f1(x - w / 2)}" y="${f1(y - h / 2)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(4 * u)}"${fill}/>`;
    if (opts.labels !== false && label && w > 70 * u) g += `<text class="lv-mk-l" x="${f1(x)}" y="${f1(y + 4 * u)}" text-anchor="middle" font-size="${f1(12 * u)}">${esc(short(label))}</text>`;
    return `<g${a}>${g}</g>`;
  }
  const s = u;
  if (k.kind === "num" || k.kind === "club") {
    const r = (k.kind === "club" ? 15 : 12) * s;
    const txt = String(k.n != null ? k.n : "").slice(0, 4);
    g = `<circle class="lv-mk-shape" r="${f1(r)}"/><text class="lv-mk-n" y="${f1(4.2 * s)}" text-anchor="middle" font-size="${f1((txt.length > 3 ? 8.5 : txt.length > 2 ? 10 : 12) * s)}">${esc(txt)}</text>`;
  } else if (k.kind === "dot") {
    g = `<circle class="lv-mk-shape" r="${f1(7 * s)}"/>`;
  } else if (k.kind === "flag") {
    g = `<rect class="lv-mk-flagw" x="${f1(-9 * s)}" y="${f1(-9 * s)}" width="${f1(18 * s)}" height="${f1(18 * s)}"/><path class="lv-mk-flago" d="M${f1(9 * s)} ${f1(-9 * s)}V${f1(9 * s)}H${f1(-9 * s)}z"/>`;
  } else {
    g = `<path class="lv-mk-shape" transform="scale(${f1(s)})" d="M0 0C-7 -9 -11 -14 -11 -20A11 11 0 1 1 11 -20C11 -14 7 -9 0 0Z"/><circle class="lv-mk-hole" cy="${f1(-20 * s)}" r="${f1(4 * s)}"/>`;
  }
  if (opts.labels && label) {
    const left = x > m.w * 0.72;
    g += `<text class="lv-mk-l" x="${f1((left ? -17 : 17) * s)}" y="${f1(5 * s)}" font-size="${f1(11 * s)}"${left ? ' text-anchor="end"' : ""}>${esc(short(label))}</text>`;
  }
  return `<g${a} transform="translate(${f1(x)} ${f1(y)})"><g class="lv-mk-i">${g}</g></g>`;
}
const short = (s) => String(s).replace(/^(Forêt|Bois|Plateau) (de la |des |du |de l'|de |d')/i, "").slice(0, 28);
function hash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

// Compoz's « Image » (owner, 2026-12-10): the image chosen first — from « Mes images » or a file (imagelib.js pick) —, then
// sized and placed with its own proportions: it follows the mouse at its default printed width, the wheel or + / − make it larger
// or smaller (Ctrl + wheel still zooms the map), a click places it, Échap gives up. Several images are placed in a row, one
// height, evenly spaced. A placed image keeps its proportions when resized (actions.js `imageCorner`). The image is copied into
// the course setting (encryption, offline work and every export unchanged); `lib` names its library image and version.
import * as M from "./model.js";
import { t, tn } from "./lang.js";

/** The ribbon's « Image »: the picker, then the placement. */
export async function start(E) {
  if (E.readOnly) return;
  const IL = await import("../imagelib.js");
  const got = await IL.pick({ multiple: true, ok: t("trc.img.place"), title: t("trc.img.title") });
  if (!got?.length) { if (E.tool === "special:image") E.setTool("select"); return; }
  const cd = E.cd, mapScale = E.ev.map.scale || 10000;
  const printScale = (cd.course ? E.ev.courses[cd.course]?.printScale : E.ev.allControls?.printScale) || mapScale;
  const k = printScale / mapScale;                                     // printed mm -> map mm
  const imgs = got.map((g) => ({ name: g.name, w: g.w, h: g.h, mm: (g.mm || 25) * k,
    image: { format: g.format, data: g.data, px: [g.w, g.h], ...(g.lib ? { lib: g.lib } : {}) } }));
  // one height for the row: the median of each image's height at its default width
  const hs = imgs.map((x) => x.mm * x.h / x.w).sort((a, b) => a - b);
  const H = hs[Math.floor(hs.length / 2)];
  for (const x of imgs) x.width = imgs.length > 1 ? H * x.w / x.h : x.mm;
  E.placing = { imgs, H: imgs.length > 1 ? H : imgs[0].mm * imgs[0].h / imgs[0].w, s: 1, at: null };
  E.setTool("special:image");
  E.help(t("trc.img.help"));
  setTimeout(() => { if (E.placing?.at) ghost(E, E.placing.at); }, 200);   // the pictures decoded: drawn without waiting for the mouse
}

/** The boxes [l, b, r, t] of the images in map mm, the row centred on p. */
function boxes(P, p) {
  const H = P.H * P.s, gap = P.imgs.length > 1 ? 0.3 * H : 0;
  const ws = P.imgs.map((x) => (P.imgs.length > 1 ? H * x.w / x.h : x.width * P.s));
  const hs = P.imgs.map((x, i) => (P.imgs.length > 1 ? H : ws[i] * x.h / x.w));
  const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
  let x0 = p[0] - total / 2;
  return ws.map((w, i) => { const b = [x0, p[1] - hs[i] / 2, x0 + w, p[1] + hs[i] / 2]; x0 += w + gap; return b; });
}
export function ghost(E, p) {
  const P = E.placing;
  if (!P) return;
  P.at = p;
  const bs = boxes(P, p);
  E.ghost = { items: P.imgs.map((x, i) => ({ t: "image", box: bs[i], image: x.image })),
    pts: [[bs[0][0], bs[0][1]], [bs[bs.length - 1][2], bs[0][1]], [bs[bs.length - 1][2], bs[0][3]], [bs[0][0], bs[0][3]]], closed: true };
  E.redraw();
}
/** Larger (f > 1) or smaller, about where the mouse is. */
export function scale(E, f) {
  const P = E.placing;
  if (!P) return;
  P.s = Math.min(20, Math.max(0.05, P.s * f));
  if (P.at) ghost(E, P.at);
}
export function place(E, p) {
  const P = E.placing;
  if (!P) return;
  const bs = boxes(P, p);
  let last = null;
  E.change((ev) => {
    P.imgs.forEach((x, i) => { const [l, b, r, tp] = bs[i]; last = M.addSpecial(ev, "image", [[l, tp], [r, b]], { image: x.image, text: x.name }); });
  }, P.imgs.length > 1 ? t("trc.img.placedMany", { n: P.imgs.length }) : t("trc.img.placed"));
  E.placing = null; E.ghost = null;
  E.setTool("select");
  E.select({ kind: "special", id: last });
}

/** A placed image's proportions: its own pixels (`px`, else the picture as loaded), else its box's. */
export function aspectOf(sp, natural) {
  const px = sp.image?.px;
  if (px?.[0] > 0 && px?.[1] > 0) return px[0] / px[1];
  if (natural?.[0] > 0 && natural?.[1] > 0) return natural[0] / natural[1];
  const [a, b] = sp.pts;
  return Math.abs(b[0] - a[0]) / Math.max(1e-6, Math.abs(b[1] - a[1]));
}
/** The corner dragged to p, its opposite corner fixed, the image's proportions kept. */
export function keepAspect(sp, i, p, natural) {
  const o = sp.pts[1 - i], a = aspectOf(sp, natural), cur = sp.pts[i];
  const dx = p[0] - o[0], dy = p[1] - o[1];
  const sx = Math.sign(dx) || Math.sign(cur[0] - o[0]) || 1, sy = Math.sign(dy) || Math.sign(cur[1] - o[1]) || 1;
  // the point of the image's diagonal nearest the pointer (a drag sideways or up and down moves it as much as it says)
  const h = Math.max(0.5 / a, (Math.abs(dx) * a + Math.abs(dy)) / (a * a + 1));
  return [o[0] + sx * h * a, o[1] + sy * h];
}

/** On opening: the images placed from the library whose file was replaced there since — offered to update (one change, undone
 *  as any other); each keeps its width, its height follows the new file's proportions. */
export async function libraryNews(E) {
  const placed = Object.entries(E.ev.specials || {}).filter(([, sp]) => sp.kind === "image" && sp.image?.lib?.id);
  if (!placed.length) return;
  const IL = await import("../imagelib.js");
  const items = new Map((await IL.list()).map((x) => [x.id, x]));
  const old = placed.filter(([, sp]) => (items.get(sp.image.lib.id)?.v || 0) > (sp.image.lib.v || 1));
  if (!old.length) return;
  const { confirmBox } = await import("../askbox.js");
  if (!(await confirmBox(tn("trc.img.news", old.length), { ok: t("trc.img.update") }))) return;
  const fresh = new Map();
  for (const id of new Set(old.map(([, sp]) => sp.image.lib.id))) fresh.set(id, await IL.load(items.get(id)));
  E.change((ev) => {
    for (const [sid] of old) {
      const sp = ev.specials[sid], g = fresh.get(sp?.image?.lib?.id);
      if (!g) continue;
      const [a, b] = sp.pts, w = Math.abs(b[0] - a[0]), h = w * g.h / g.w;
      sp.pts = [[a[0], a[1]], [b[0], a[1] - Math.sign(a[1] - b[1] || 1) * h]];
      sp.image = { format: g.format, data: g.data, px: [g.w, g.h], lib: g.lib };
    }
  }, t("trc.img.updated"));
}

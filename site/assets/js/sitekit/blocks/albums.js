// docs/sites/design.md « Albums » — the club's photo albums on its site (2026-12-01): « clubalbums » (the albums as cards,
// newest first, filtered by year) and « clubalbum » (one album as a gallery with the lightbox of site.js), and the album page
// /<name>/albums/<id> (albumPage, called by render.js; /<name>/albums lists them all). Data: ctx.data.albums and ctx.data.album
// (schema.LIVE): a real club's photos are served by the site at <base>/_photo/<album>/<sha>[.v|.t] (functions/[site]); a demo's
// are images of the repository (`thumb`, `view`, `cover`). Pure strings, as every block module.
import { esc, icon, href, t, tn, fmtDate, heading, paras, placeholder } from "../util.js";

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const ALBUM = /^[a-z0-9-]{1,40}$/;
/** A photo's address: a real one's through the site, a demo's as given. v: "t" thumbnail, "v" viewing copy, "" the photo. */
export function photoUrl(ctx, albumId, p, v = "") {
  if (!p) return "";
  if (p.sha && /^[a-f0-9]{64}$/.test(p.sha) && ALBUM.test(String(albumId || ""))) return `${ctx.base || ""}/_photo/${albumId}/${p.sha}${v ? "." + v : ""}`;
  const u = v === "t" ? p.thumb || p.view : p.view || p.thumb;
  return typeof u === "string" && (/^\/(?!\/)/.test(u) || /^https:\/\//i.test(u)) ? u : "";
}
const coverUrl = (ctx, a) => (a.coverSha ? photoUrl(ctx, a.id, { sha: a.coverSha }, "t") : photoUrl(ctx, a.id, { thumb: a.cover }, "t"));
const albumHref = (ctx, id) => href(`albums/${id}`, ctx);
const motif = (ctx) => (ctx.site && ctx.site.theme && ctx.site.theme.motif) || "contours";
/** The album the data holds for `id` (a real club: { [id]: album }; a demo gives the same map). */
export const albumOf = (ctx, id) => {
  const d = (ctx.data && ctx.data.album) || {};
  return id && d[id] && typeof d[id] === "object" ? d[id] : null;
};
const credit = (ctx, p) => (p.credit ? `© ${p.credit}` : p.former ? `© ${t(ctx, "alb.former")}` : "");

function card(ctx, a, i) {
  const u = coverUrl(ctx, a);
  const pic = u ? `<span class="ph"><img src="${esc(u)}" alt="" loading="lazy" decoding="async"></span>` : placeholder(motif(ctx), "", "", i + 3);
  const year = String(a.date || "").slice(0, 4);
  return `<a class="alb card" href="${esc(albumHref(ctx, a.id))}"${year ? ` data-year="${esc(year)}"` : ""}><div class="alb-img">${pic}</div>`
    + `<div class="alb-body"><h3>${esc(a.title || "")}</h3><p class="muted">${a.date ? esc(fmtDate(a.date, ctx.lang, "full")) : ""}`
    + `${a.count ? ` · ${icon("camera", { size: 14 })} ${esc(tn(ctx, "alb.photos", +a.count))}` : ""}`
    + `${a.members ? ` · ${icon("lock", { size: 13 })} ${esc(t(ctx, "alb.members"))}` : ""}</p></div></a>`;
}
function grid(ctx, albums, { years = true, id = "x" } = {}) {
  const ys = [...new Set(albums.map((a) => String(a.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))];
  const chips = years && ys.length > 1
    ? `<div class="chips alb-years" data-filter="year" role="group" aria-label="${esc(t(ctx, "alb.year"))}">`
      + `<button type="button" class="chip" data-value="*" aria-pressed="true">${esc(t(ctx, "alb.allYears"))}</button>`
      + ys.map((y) => `<button type="button" class="chip" data-value="${esc(y)}" aria-pressed="false">${esc(y)}</button>`).join("") + `</div>` : "";
  return chips + `<div class="grid g-3 alb-grid" id="alb-${esc(id)}">${albums.map((a, i) => card(ctx, a, i)).join("")}</div>`;
}
function gallery(ctx, a, { layout = "grid", count = 0, group = "x" } = {}) {
  let photos = list(a.photos);
  if (count > 0) photos = photos.slice(0, count);
  const lay = ["grid", "strip", "mosaic"].includes(layout) ? layout : "grid";
  const tiles = photos.map((p) => {
    const big = photoUrl(ctx, a.id, p, "v"), small = photoUrl(ctx, a.id, p, "t");
    const cap = [p.caption, credit(ctx, p)].filter(Boolean).join(" — ");
    const wh = p.w && p.h ? ` width="${+p.w}" height="${+p.h}"` : "";
    return big ? `<a class="gal-item" href="${esc(big)}" data-lightbox="${esc(group)}" data-caption="${esc(cap)}">`
      + `<span class="ph"><img src="${esc(small)}" alt="${esc(p.caption || "")}" loading="lazy" decoding="async"${wh}></span></a>` : "";
  }).join("");
  return tiles ? `<div class="gallery gal-${lay}">${tiles}</div>` : "";
}

export const render = {
  clubalbums(b, ctx) {
    const p = b.props || {};
    const all = list(ctx.data && ctx.data.albums).filter((a) => a.id && (ctx.member || !a.members));
    const albums = p.count > 0 ? all.slice(0, +p.count) : all;
    if (!albums.length) return "";
    const more = all.length > albums.length
      ? `<p class="alb-all"><a class="btn btn-quiet" href="${esc(href("albums", ctx))}">${esc(t(ctx, "alb.all"))}${icon("arrow", { size: 16 })}</a></p>` : "";
    return `${heading(p.title)}${p.intro ? `<div class="b-intro">${paras(p.intro)}</div>` : ""}${grid(ctx, albums, { years: p.years !== false, id: b.id || "x" })}${more}`;
  },

  clubalbum(b, ctx) {
    const p = b.props || {};
    const a = albumOf(ctx, String(p.album || ""));
    if (!a || (a.members && !ctx.member) || !list(a.photos).length) return "";
    const g = gallery(ctx, a, { layout: p.layout, count: +p.count || 0, group: `alb-${b.id || a.id}` });
    if (!g) return "";
    const link = p.link !== false ? `<p class="alb-all"><a class="btn btn-quiet" href="${esc(albumHref(ctx, a.id))}">${esc(t(ctx, "alb.open"))}${icon("arrow", { size: 16 })}</a></p>` : "";
    return `${heading(p.title || a.title)}${g}${link}`;
  },
};

/**
 * The album page (render.js): /<name>/albums — every album; /<name>/albums/<id> — one. -> { status, title, desc, main, ogImage,
 * members (noindex and never cached) }.
 */
export function albumPage(site, id, ctx) {
  const back = `<a class="post-back" href="${esc(href("albums", ctx))}">${icon("arrow-left", { size: 16 })} ${esc(t(ctx, "alb.back"))}</a>`;
  const wrap = (inner) => `<section class="b b-albumpage" data-b="albumpage" data-fam="live"><div class="b-in">${inner}</div></section>`;
  if (!id) {
    const inner = render.clubalbums({ id: "all", props: { years: true } }, ctx);
    return { title: t(ctx, "alb.pageTitle"), main: wrap(`<h1 class="b-title">${esc(t(ctx, "alb.pageTitle"))}</h1>${inner || `<p class="b-empty">${esc(t(ctx, "alb.none"))}</p>`}`), members: !!ctx.member };
  }
  const a = albumOf(ctx, id);
  if (!a || (a.members && !ctx.member)) {
    const signin = site.settings && site.settings.membersArea && !ctx.member
      ? `<p><a class="btn btn-quiet" href="${esc(href("membres", ctx))}">${icon("lock", { size: 16 })} ${esc(t(ctx, "alb.signin"))}</a></p>` : "";
    return { title: t(ctx, "alb.missing"), members: true,
      main: wrap(`${back}<h1 class="b-title">${esc(t(ctx, "alb.missing"))}</h1><p>${esc(t(ctx, "alb.missing.text"))}</p>${signin}`) };
  }
  const n = list(a.photos).length;
  const facts = [a.date ? esc(fmtDate(a.date, ctx.lang, "full")) : "", a.place ? esc(a.place) : "", a.event && a.event.name ? esc(a.event.name) : "",
    n ? esc(tn(ctx, "alb.photos", n)) : "", a.members ? `${icon("lock", { size: 13 })} ${esc(t(ctx, "alb.members"))}` : ""].filter(Boolean).join(" · ");
  const cover = a.coverSha ? photoUrl(ctx, a.id, { sha: a.coverSha }, "v") : photoUrl(ctx, a.id, (list(a.photos)[0] || {}), "v");
  const main = wrap(`${back}<header class="b-head alb-head"><h1 class="b-title">${esc(a.title || "")}</h1><p class="muted">${facts}</p>`
    + `${a.text ? `<div class="b-intro">${paras(a.text)}</div>` : ""}</header>`
    + (gallery(ctx, a, { layout: "grid", group: `alb-${a.id}` }) || `<p class="b-empty">${esc(t(ctx, "alb.empty"))}</p>`));
  return { title: a.title || t(ctx, "alb.pageTitle"), desc: a.text ? String(a.text).slice(0, 180) : "", main, ogImage: a.members ? "" : cover, members: !!a.members };
}

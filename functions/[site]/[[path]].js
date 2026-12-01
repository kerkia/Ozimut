// ozimut.com/<name>[/…] — the clubs' public websites (docs/sites/design.md « Addresses », « Rendering »). The login gate lets
// any GET of a site's address through without a session (_middleware.js, _lib/sitenames.js); this Function reads the session
// itself, softly (a signed-in member of the club sees the members' blocks), resolves the address (_lib/sites.js resolve), fetches
// the live data the page's blocks read (_lib/sitedata.js) and draws the page with the kit shared with the builder's preview
// (site/assets/js/sitekit/render.js).
//
//   /<name>                     the home page        /<name>/<page>          a page          /<name>/a/<post>   an article
//   /<name>/<sub>[/<page>]      an event sub-site    /<name>/membres[/…]     the members' area (never cached, noindex)
//   /<name>/_img/<sha>[.t]      an upload (or its thumbnail), cached a year
//   /<name>/albums[/<album>]    the club's albums, one album        /<name>/_photo/<album>/<sha>[.v|.t]   an album's photo
//   /<name>/_map/<token>.t      a member's map shared with the club: its thumbnail (the « doma » block; _lib/clubdoma.js)
//   /<name>/_shop/<file>        a product's picture of the club's shop (the « shop » block; _lib/clubshop.js)
//   /<name>/sitemap.xml, /feed.xml, /agenda.ics, /mentions-legales
// A first segment that is no site's name (the app's own: /api, /data, /assets…) goes on to the static files (next()); a name
// nobody holds, a site not published or suspended: a small 404 page of our own — never the app. A renamed site's old name: 301.
// ?apercu=1 (signed in, the site's builders): the draft, never cached. Demo sites: ?vue=membre, ?etat=avant|pendant|apres.
// Anonymous page views are kept 5 minutes in the Cache API (keyed by the publication, the language, the event's state).
// A private preview (an administrator's site of no org, meta.preview; docs/sites/design.md « Private previews »): served to
// anyone holding its secret address, never cached, noindex/nofollow/noarchive, no referrer, visits not counted, nobody a member,
// its sitemap empty, a thin bar saying it is a proposal not to pass on (ctx.privatePreview).

import * as kit from "../../site/assets/js/sitekit/render.js";
import { liveData, previewOrg } from "../_lib/sitedata.js";
import { searchSite } from "../_lib/sitesearch.js";
import { currentUser } from "../_lib/api.js";
import { turnstileOn } from "../_lib/turnstile.js";
import { siteName } from "../_lib/sitenames.js";
import { cacheKey, canSite, classify, countVisit, imageObject, isMember, locate, resolve } from "../_lib/sites.js";
import { sitePhoto } from "../_lib/clubalbums.js";
import { thumbFor as clubMapThumb } from "../_lib/clubdoma.js";
import { imageObject as shopImage } from "../_lib/clubshop.js";
import { COOKIE } from "../_middleware.js";
import { letterCtx } from "../_lib/newsletter.js";

const STATE_WORD = { avant: "before", pendant: "during", apres: "after" };
const LANGS = ["fr", "en", "de", "es"];
const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|curl|wget|python|headless/i;
const NF = {
  fr: { title: "Ce site n'existe pas (encore)", p: "Aucun site de club n'est publié à cette adresse.", go: "Aller sur Ozimut" },
  en: { title: "This site does not exist (yet)", p: "No club site is published at this address.", go: "Go to Ozimut" },
  de: { title: "Diese Website gibt es (noch) nicht", p: "Unter dieser Adresse ist keine Vereinswebsite veröffentlicht.", go: "Zu Ozimut" },
  es: { title: "Este sitio no existe (todavía)", p: "No hay ningún sitio de club publicado en esta dirección.", go: "Ir a Ozimut" },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** The security headers of every page (CSP: our files, Google's fonts, Turnstile; `hashes`: the page's own inline scripts). */
function headers(kind, { hashes = [], cache = "no-store", noindex = false, type = "text/html; charset=utf-8", secret = false } = {}) {
  const h = new Headers({ "Content-Type": type, "Cache-Control": secret ? "private, no-store" : cache, "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": secret ? "no-referrer" : "strict-origin-when-cross-origin" });
  if (kind === "html") {
    h.set("Content-Security-Policy", ["default-src 'self'",
      `script-src 'self' https://challenges.cloudflare.com${hashes.map((x) => ` 'sha256-${x}'`).join("")}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:", "media-src 'self'", "connect-src 'self'",
      "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com",
      "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"].join("; "));
  } else h.set("Content-Security-Policy", "default-src 'none'; sandbox");
  if (noindex) h.set("X-Robots-Tag", "noindex");
  if (secret) h.set("X-Robots-Tag", "noindex, nofollow, noarchive");     // a private preview: its address is a secret
  return h;
}
/** The SHA-256 (base64) of each inline script of the page's <head>, built by the kit from escaped words only (the theme's
 *  switch): the only inline code the CSP allows. A script in the body is never allowed. */
async function headScripts(html) {
  const head = html.slice(0, Math.max(0, html.indexOf("</head>")));
  const out = [];
  for (const m of head.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(m[1]));
    out.push(btoa(String.fromCharCode(...new Uint8Array(d))));
  }
  return out.slice(0, 3);
}

function langOfRequest(request) {
  for (const part of String(request.headers.get("Accept-Language") || "").split(",")) {
    const l = part.trim().slice(0, 2).toLowerCase();
    if (LANGS.includes(l)) return l;
  }
  return "fr";
}
/** The 404 of a name nobody holds (or a site not published): small, self-contained, in the visitor's language. */
function notFound(request, lang, method) {
  const T = NF[lang] || NF.fr;
  const body = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(T.title)}</title>
<style>body{margin:0;font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f4f6f9;color:#1b2430;display:grid;place-items:center;min-height:100vh}
main{max-width:480px;padding:32px 20px;text-align:center}h1{font-size:22px}.o{color:#e8641c}a{display:inline-block;margin-top:14px;background:#d4561a;color:#fff;
text-decoration:none;padding:10px 18px;border-radius:8px}@media (prefers-color-scheme:dark){body{background:#13171c;color:#e6e9ee}}</style></head>
<body><main><p style="font-weight:700;font-size:20px"><span class="o">O</span>zimut</p><h1>${esc(T.title)}</h1><p>${esc(T.p)}</p>
<a href="/">${esc(T.go)}</a></main></body></html>`;
  return new Response(method === "HEAD" ? null : body, { status: 404, headers: headers("html", { cache: "public, max-age=60", noindex: true }) });
}
const redirect = (to, status = 301) => new Response(null, { status, headers: { Location: to, "Cache-Control": status === 301 ? "public, max-age=3600" : "no-store" } });

let BUILD = null;
async function buildStamp(env, origin) {
  if (BUILD !== null) return BUILD;
  try {
    const r = await env.ASSETS.fetch(new URL("/assets/build.txt", origin));
    const t = r.ok ? (await r.text()).trim() : "";
    BUILD = /^[A-Za-z0-9_-]{4,80}$/.test(t) ? t : "";
  } catch (e) { BUILD = ""; }
  return BUILD;
}

/** An event's calendar as iCalendar (the agenda's items). */
function ics(site, items, origin, base) {
  const e = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/[;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n").replace(/[\u0000-\u001f]/g, " ");
  const fold = (l) => { const out = []; while (l.length > 73) { out.push(l.slice(0, 73)); l = ` ${l.slice(73)}`; } out.push(l); return out.join("\r\n"); };
  const day = (d) => String(d || "").replace(/-/g, "");
  const next = (d) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ""); };
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Ozimut//Club site//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${e(site.name)}`];
  for (const it of (Array.isArray(items) ? items : []).slice(0, 500)) {
    if (!it || !/^\d{4}-\d{2}-\d{2}$/.test(String(it.date || ""))) continue;
    const end = /^\d{4}-\d{2}-\d{2}$/.test(String(it.end || "")) ? it.end : it.date;
    lines.push("BEGIN:VEVENT", `UID:${e(String(it.id || `${it.date}-${it.name}`).slice(0, 80))}@${e(new URL(origin).host)}${e(base)}`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(it.date)}`, `DTEND;VALUE=DATE:${next(end)}`, `SUMMARY:${e(it.name)}`,
      ...(it.place ? [`LOCATION:${e(it.place)}`] : []), ...(/^https:\/\//.test(String(it.href || "")) ? [`URL:${e(it.href)}`] : []), "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  let segments;
  try { segments = url.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s)); }
  catch (e) { return context.next(); }
  const first = String(segments[0] || "");
  // the app's own first segments, files at the root: not a site
  if (!siteName(first.toLowerCase())) return context.next();
  const method = request.method;
  if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // one spelling: lower case, no trailing slash
  const lower = segments.map((s) => s.toLowerCase());
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) return redirect(`/${lower.join("/")}${url.search}`);
  if (segments.some((s, i) => s !== lower[i])) return redirect(`/${lower.join("/")}${url.search}`);
  if (lower.some((s) => !/^[a-z0-9._-]{1,100}$/.test(s) || s === "." || s === "..")) return notFound(request, langOfRequest(request), method);

  const origin = url.origin, q = url.searchParams;
  const loc = await locate(env, origin, lower);
  if (loc.kind === "moved") return redirect(`/${[loc.to, ...loc.rest].join("/")}${url.search}`);
  if (loc.kind !== "site") return notFound(request, langOfRequest(request), method);

  // who asks: a session read softly (none for most visitors: no database read then)
  const hasSession = (request.headers.get("Cookie") || "").includes(`${COOKIE}=`);
  let user = null;
  if (hasSession && env.DB) { try { user = await currentUser(request, env); } catch (e) { user = null; } }
  const pv = !loc.demo && !!loc.meta.preview;          // a private preview (secret address, no org)
  // a preview's pictures: those of its reference club as anyone sees them (its live blocks read the same org; never a member)
  const pvOrg = pv ? async () => previewOrg(env, loc.meta.ref || "").catch(() => 0) : null;
  const preview = !loc.demo && q.get("apercu") === "1" && !!user && await canSite(env, user, pv ? loc.key : loc.meta.org, "write");
  const pre = classify(loc.rest), build = await buildStamp(env, origin);
  const live = loc.demo || loc.meta.state === "published";

  // a member's map shared with the club (docs/sites/design.md « Members' maps (DOMA) »): its thumbnail, only while shared with this
  // site's club; a members' share to a signed-in member only (kept private then). Never a demo's; a private preview's: its
  // reference club's public ones.
  if (loc.rest[0] === "_map") {
    const m = loc.rest.length === 2 && !loc.demo ? /^([a-z2-9]{8,40})\.t$/.exec(loc.rest[1]) : null;
    const org = pv ? await pvOrg() : Number(loc.meta.org) || 0;
    const got = m && org ? await clubMapThumb(env, org, m[1], async () => !pv && !!user && await isMember(env, user, org)).catch(() => null) : null;
    if (!got) return notFound(request, langOfRequest(request), method);
    const h = headers("img", { cache: got.scope === "public" ? "public, max-age=60" : "private, max-age=60", type: got.obj.httpMetadata?.contentType || "image/webp" });
    return new Response(method === "HEAD" ? null : got.obj.body, { headers: h });
  }

  // a product's picture of the club's shop (docs/sites/design.md « Shop »; _lib/clubshop.js), named by its hash: kept a year
  if (loc.rest[0] === "_shop") {
    const org = pv ? await pvOrg() : Number(loc.meta.org) || 0;
    const o = loc.rest.length === 2 && !loc.demo && org && loc.meta.state !== "suspended" ? await shopImage(env, org, loc.rest[1]).catch(() => null) : null;
    if (!o) return notFound(request, langOfRequest(request), method);
    return new Response(method === "HEAD" ? null : o.body, { headers: headers("img", { cache: "public, max-age=31536000, immutable", type: o.type }) });
  }

  // visits: counted (never a preview, a demo, a robot)
  if (["page", "post"].includes(pre.kind) && live && !preview && !loc.demo && !pv && !BOT.test(request.headers.get("User-Agent") || "")) {
    const p = countVisit(env, loc.key, pre.kind === "post" ? `a/${pre.slug}` : pre.slug || "/", request.headers.get("Referer") || "", url.hostname);
    if (p) context.waitUntil(p.catch(() => {}));
  }
  // an anonymous view of a published page: from the Cache API when there (keyed by the publication, the language asked, the
  // Paris day — an event's state follows it — and the build), before any other read
  const ck = !hasSession && !preview && !loc.demo && !pv && live && ["page", "post", "legal"].includes(pre.kind) && globalThis.caches?.default
    && [...q.keys()].every((k) => k === "lang")
    ? cacheKey(origin, url.pathname, { pubRev: loc.meta.pubRev, lang: /^[a-z]{2}$/.test(q.get("lang") || "") ? q.get("lang") : "",
      state: new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }), build }) : null;
  if (ck) {
    const hit = await caches.default.match(ck).catch(() => null);
    if (hit) return method === "HEAD" ? new Response(null, hit) : hit;
  }
  const r = await resolve(env, origin, lower, { draft: preview, loc });
  if (["none", "unpublished", "suspended", "moved"].includes(r.kind)) return notFound(request, langOfRequest(request), method);

  if (r.kind === "img") {
    if (r.demo) return notFound(request, langOfRequest(request), method);
    const o = await imageObject(env, r.key, r.sha, r.thumb);
    if (!o) return notFound(request, langOfRequest(request), method);
    const h = headers("img", { cache: "public, max-age=31536000, immutable", type: o.type, secret: pv });
    if (o.etag) h.set("ETag", o.etag);
    return new Response(method === "HEAD" ? null : o.body, { headers: h });
  }
  // an album's photo (docs/sites/design.md « Albums »): published, its minors' authorisation checked, the album public — or
  // members-only to a signed-in member of the club (kept private then)
  if (r.kind === "photo") {
    const org = pv ? await pvOrg() : Number(r.meta.org) || 0;
    let o = await sitePhoto(env, org, r.album, r.sha, r.variant, false);
    if (!o && user && !pv) o = await sitePhoto(env, org, r.album, r.sha, r.variant, await isMember(env, user, org));
    if (!o) return notFound(request, langOfRequest(request), method);
    const h = headers("img", { cache: o.pub ? "public, max-age=604800" : "private, max-age=3600", type: o.type });
    if (o.etag) h.set("ETag", o.etag);
    return new Response(method === "HEAD" ? null : o.body, { headers: h });
  }

  const site = r.site;
  const langs = Array.isArray(site.langs) && site.langs.length ? site.langs : [site.lang || "fr"];
  const lang = langs.includes(q.get("lang")) ? q.get("lang") : site.lang || "fr";
  let state = kit.stateOf ? kit.stateOf(site, new Date()) : null, stateForced = false;
  if (r.demo && STATE_WORD[q.get("etat")] && site.event) { state = STATE_WORD[q.get("etat")]; stateForced = true; }
  const member = r.demo ? q.get("vue") === "membre" : pv ? false : !!user && await isMember(env, user, r.meta.org);

  // the live data the page's blocks read (a demo: its own); a failure leaves the blocks to their empty states
  let data = site.demoData || {};
  // a live page also gets « club » (its code, départements, trainings' address): the links into Ozimut (docs/sites/design.md)
  const need = r.need && r.need.length ? [...new Set([...r.need, "club"])] : [];
  if (!r.demo && need.length) {
    // the albums the page shows by id: the album page's, the « clubalbum » blocks' (docs/sites/design.md « Albums »)
    const albums = [r.album, ...(r.page?.blocks || []).filter((b) => b.type === "clubalbum").map((b) => b.props?.album)].filter(Boolean);
    try { data = (await liveData(env, site, need, pv ? null : user, { org: pv ? 0 : r.meta.org, key: r.key, member, origin, request, albums, preview: pv })) || {}; }
    catch (e) { data = {}; }
  }

  if (r.kind === "sitemap") {
    const xml = site.settings?.index === false || pv ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n`
      : kit.renderSitemap(site, r.posts || [], { origin, base: r.base });
    return new Response(method === "HEAD" ? null : xml, { headers: headers("xml", { type: "application/xml; charset=utf-8", cache: "public, max-age=3600", secret: pv }) });
  }
  if (r.kind === "feed") {
    return new Response(method === "HEAD" ? null : kit.renderFeed(site, r.posts || [], { origin, base: r.base, lang }),
      { headers: headers("xml", { type: "application/rss+xml; charset=utf-8", cache: "public, max-age=900", secret: pv }) });
  }
  if (r.kind === "ics") {
    return new Response(method === "HEAD" ? null : ics(site, data.agenda || data.calendar || [], origin, r.base),
      { headers: headers("ics", { type: "text/calendar; charset=utf-8", cache: "public, max-age=900", secret: pv }) });
  }

  // the site's search: the words asked, the results (functions/_lib/sitesearch.js; members-only content is never indexed)
  const sq = r.kind === "search" ? String(q.get("q") || "").trim().slice(0, 200) : "";
  const found = sq ? await searchSite(env, r, sq, lang, { draft: preview }).catch(() => null) : null;
  // the newsletter's page /lettre[/<n>]: its issues, or a link's confirmation / unsubscription (_lib/newsletter.js)
  const letter = r.kind === "letter" ? await letterCtx(env, r, q).catch(() => ({ mode: "list", issues: [] })) : null;
  const ctx = {
    ...(letter ? { letter } : {}),
    lang, state, stateForced, member, ...(r.kind === "search" ? { q: sq, ...(found ? { search: found } : {}) } : {}), ...(user && !pv ? { user: { name: user.display_name || `${user.first_name || ""} ${user.last_name || ""}`.trim() } } : {}),
    data, posts: r.posts || [], ...(r.post ? { post: r.post } : {}), base: r.base, assets: "/assets/sitekit", build, now: new Date(),
    preview, origin, org: pv ? 0 : r.meta.org || 0, ...(pv ? { privatePreview: true } : {}), ...(r.parent ? { parentBase: `/${r.name}` } : {}),
    ...(turnstileOn(env) ? { turnstile: env.TURNSTILE_SITE_KEY } : {}),
  };
  let out;
  try { out = kit.renderPage(site, r.path, ctx); }
  catch (e) { return new Response("Server error", { status: 500, headers: headers("text", { type: "text/plain; charset=utf-8" }) }); }
  const noindex = !!out.noindex || r.kind === "members" || preview || pv || site.settings?.index === false;
  const cacheable = !!ck && method === "GET" && out.status === 200 && out.cache !== false && !member;
  const res = new Response(method === "HEAD" ? null : out.html, {
    status: out.status || 200,
    headers: headers("html", { hashes: await headScripts(out.html), noindex, cache: cacheable ? "public, max-age=300" : "private, no-store", secret: pv }),
  });
  if (cacheable) context.waitUntil(caches.default.put(ck, res.clone()).catch(() => {}));
  return res;
}

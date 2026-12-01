// docs/sites/design.md « Newsletter » — the club's newsletter as a mail and on the site: one renderer for the server (the queue's
// messages, functions/_lib/newsletter.js), the builder's preview (« Lettre d'information », site/assets/js/clubsite/newsletter.js:
// exactly the mail) and the archive page /<name>/lettre[/<n>] (render.js). Pure strings, nothing outside sitekit/.
//
// issue  = { n, title, intro: html, sections?: [{ id, kind, title, html }] (rich parts after the intro: « Préparer la lettre du
//            mois », sitekit/letterprefill.js), closing: html, topics: ["news"|"events"|"results"], at, sentAt? }
// parts  = { posts: [{ title, summary, cover, slug, at }], album: { title, date?, href, cover?, photos: [url], count } | null,
//            agenda: [AgendaItem (schema.LIVE.agenda)] | null }
// The mail is a table of 600 px, every style inline (a few media rules for phones), images by absolute https addresses of the
// site's own origin, no tracking pixel and no rewritten link. Its unsubscribe address is `o.unsub` — the server renders once
// with the placeholder UNSUB and puts each subscriber's own link in its place.
import { esc, img, href, t, tn, fmtDate, toDay } from "./util.js";
import { sanitize, plainText } from "./sanitize.js";
import { resolveTheme, onColor, fixContrast, mix } from "./theme.js";

export const UNSUB = "{{UNSUB}}";
export const TOPICS = ["news", "events", "results"];
const FONT = "-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const absUrl = (u, origin) => (!u ? "" : /^https:\/\//i.test(u) ? u : u.startsWith("/") && !u.startsWith("//") ? `${origin}${u}` : "");
/** The issue's colours from the site's theme, always on a light ground (most mail apps show mails light). */
export function letterColours(site) {
  const T = resolveTheme((site && site.theme) || {});
  const primary = T.primary, accent = T.accent;
  return {
    primary, onPrimary: onColor(primary), accent,
    link: fixContrast(primary, "#ffffff", 4.5), accentInk: fixContrast(accent, "#ffffff", 4.5),
    soft: mix(primary, "#ffffff", 0.9), ground: "#eef0f3", ink: "#1c2430", muted: "#5b6573", line: "#e3e6ea",
  };
}
const dateOf = (d, lang) => fmtDate(d, lang, "full");
/** The subject line: the issue's title, else « La lettre de <site> ». */
export function letterSubject(site, issue, lang) {
  const name = (site && (site.short || site.name)) || "";
  return String((issue && issue.title) || t(lang, "nl.m.untitled", { site: name })).slice(0, 180);
}
/** The coming items of an agenda (from `now`, Paris day), at most `n`. */
export function comingAgenda(items, now = new Date(), n = 6) {
  const day = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);
  return (Array.isArray(items) ? items : []).filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) && (x.end || x.date) >= day)
    .sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, n);
}
// a link of the rich text in the issue's colour (mail apps drop the stylesheet's)
const inlineLinks = (h, colour) => h.replace(/<a\s/gi, `<a style="color:${colour};text-decoration:underline" `);
const p = (s, style) => `<p style="margin:0 0 12px;${style || ""}">${s}</p>`;

/**
 * The issue as a mail: { subject, html, text }. o = { origin: "https://ozimut.com", base: "/<name>", lang, unsub (an address,
 * or UNSUB), web (the issue's page on the site), now }.
 */
export function renderLetter(site, issue, parts = {}, o = {}) {
  const lang = o.lang || site.lang || "fr", origin = o.origin || "https://ozimut.com", base = o.base || "";
  const C = letterColours(site);
  const ctx = { lang, base, site };
  const name = site.name || "", short = site.short || name;
  const subject = letterSubject(site, issue, lang);
  const when = issue.sentAt || issue.at || (o.now ? new Date(o.now).toISOString() : "");
  const kicker = issue.n ? t(lang, "nl.m.issue", { n: issue.n, date: dateOf(when, lang) }) : dateOf(when, lang);
  const logo = absUrl(img((site.identity || {}).logo, site, { base }), origin);
  const unsub = o.unsub || UNSUB, web = o.web || `${origin}${base}/lettre`;
  const posts = Array.isArray(parts.posts) ? parts.posts.filter(Boolean) : [];
  const album = parts.album && parts.album.title ? parts.album : null;
  const agenda = Array.isArray(parts.agenda) ? parts.agenda : [];
  const intro = issue.intro ? inlineLinks(sanitize(issue.intro), C.link) : "";
  const closing = issue.closing ? inlineLinks(sanitize(issue.closing), C.link) : "";
  const sections = sectionsOf(issue).map((x) => ({ ...x, html: inlineLinks(sanitize(x.html), C.link) }));
  const h2 = (s) => `<h2 style="margin:0 0 14px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:${C.accentInk};font-family:${FONT}">${esc(s)}</h2>`;
  const button = (url, label, bg = C.primary, fg = C.onPrimary) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${bg}" style="border-radius:6px">`
    + `<a href="${esc(url)}" style="display:inline-block;padding:11px 20px;font-family:${FONT};font-size:15px;font-weight:600;color:${fg};text-decoration:none;border-radius:6px">${esc(label)}</a></td></tr></table>`;
  const block = (inner, pad = "22px 32px") => `<tr><td class="px" style="padding:${pad};font-family:${FONT};font-size:16px;line-height:1.55;color:${C.ink}">${inner}</td></tr>`;
  const rule = `<tr><td class="px" style="padding:0 32px"><div style="height:1px;line-height:1px;background:${C.line}">&nbsp;</div></td></tr>`;

  const rows = [];
  // the head: the club's colour band, its logo and name, the issue's number and day
  rows.push(`<tr><td bgcolor="${C.primary}" class="px" style="padding:22px 32px;background:${C.primary};color:${C.onPrimary};font-family:${FONT}">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>`
    + (logo ? `<td width="56" valign="middle" style="padding-right:14px"><img src="${esc(logo)}" width="48" height="48" alt="" style="display:block;width:48px;height:48px;object-fit:contain;border-radius:6px;background:#ffffff"></td>` : "")
    + `<td valign="middle"><div style="font-size:19px;font-weight:700;line-height:1.2">${esc(short)}</div>`
    + `<div style="font-size:13px;opacity:.85;margin-top:3px">${esc(kicker)}</div></td></tr></table></td></tr>`);
  rows.push(block(`<h1 style="margin:0 0 ${intro ? 14 : 0}px;font-size:26px;line-height:1.25;color:${C.ink};font-family:${FONT}">${esc(subject)}</h1>${intro}`, "28px 32px 10px"));
  for (const x of sections) { rows.push(rule); rows.push(block((x.title ? h2(x.title) : "") + x.html.replace(/<(ul|ol)>/g, '<$1 style="margin:0 0 12px;padding-left:20px">').replace(/<p>/g, '<p style="margin:0 0 8px">'))); }
  if (posts.length) {
    rows.push(rule);
    const items = posts.map((x, i) => {
      const url = `${origin}${base}/a/${encodeURIComponent(x.slug || "")}`;
      const cover = absUrl(img(x.cover, site, { base, thumb: true }), origin);
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="stack" style="margin:${i ? 18 : 0}px 0 0"><tr>`
        + (cover ? `<td width="170" valign="top" style="padding-right:16px"><a href="${esc(url)}"><img src="${esc(cover)}" width="170" alt="" class="fluid" style="display:block;width:170px;height:auto;border-radius:6px;border:0"></a></td>` : "")
        + `<td valign="top" style="font-family:${FONT}"><a href="${esc(url)}" style="font-size:18px;font-weight:700;line-height:1.3;color:${C.ink};text-decoration:none">${esc(x.title || "")}</a>`
        + (x.at ? `<div style="font-size:13px;color:${C.muted};margin:3px 0 6px">${esc(dateOf(x.at, lang))}</div>` : "")
        + (x.summary ? `<div style="font-size:15px;line-height:1.5;color:${C.ink};margin:4px 0 6px">${esc(x.summary)}</div>` : "")
        + `<a href="${esc(url)}" style="font-size:14px;font-weight:600;color:${C.link};text-decoration:none">${esc(t(lang, "nl.m.read"))} &rarr;</a></td></tr></table>`;
    }).join("");
    rows.push(block(h2(t(lang, "nl.m.news")) + items));
  }
  if (album) {
    rows.push(rule);
    const url = absUrl(album.href, origin) || `${origin}${base}`;
    const cover = absUrl(album.cover, origin);
    const strip = (album.photos || []).map((u) => absUrl(u, origin)).filter(Boolean).filter((u) => u !== cover).slice(0, 4);
    const meta = [album.date ? dateOf(album.date, lang) : "", album.count ? tn({ lang }, "nl.m.photos", album.count) : ""].filter(Boolean).join(" · ");
    rows.push(block(h2(t(lang, "nl.m.album"))
      + `<a href="${esc(url)}" style="font-size:18px;font-weight:700;color:${C.ink};text-decoration:none">${esc(album.title)}</a>`
      + (meta ? `<div style="font-size:13px;color:${C.muted};margin:3px 0 12px">${esc(meta)}</div>` : `<div style="height:12px"></div>`)
      + (cover ? `<a href="${esc(url)}"><img src="${esc(cover)}" width="536" alt="" class="fluid" style="display:block;width:100%;max-width:536px;height:auto;border-radius:6px;border:0"></a>` : "")
      + (strip.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px"><tr>`
        + strip.map((u, i) => `<td width="25%" style="padding:0 ${i < strip.length - 1 ? 4 : 0}px 0 0"><a href="${esc(url)}"><img src="${esc(u)}" width="130" alt="" class="fluid" style="display:block;width:100%;height:auto;border-radius:4px;border:0"></a></td>`).join("")
        + `</tr></table>` : "")
      + `<div style="height:14px"></div>` + button(url, t(lang, "nl.m.seeAlbum"), C.soft, C.link)));
  }
  if (agenda.length) {
    rows.push(rule);
    const lines = agenda.map((x) => {
      const u = x.href ? absUrl(href(x.href, ctx), origin) : "";
      const name = u ? `<a href="${esc(u)}" style="color:${C.ink};font-weight:600;text-decoration:none">${esc(x.name || "")}</a>` : `<span style="font-weight:600">${esc(x.name || "")}</span>`;
      const day = toDay(x.date);
      return `<tr><td width="64" valign="top" style="padding:0 12px 12px 0;font-family:${FONT}"><div style="background:${C.soft};border-radius:6px;text-align:center;padding:6px 0;color:${C.link}">`
        + `<div style="font-size:19px;font-weight:700;line-height:1">${day ? day.getUTCDate() : ""}</div><div style="font-size:11px;text-transform:uppercase;letter-spacing:.05em">${esc(fmtDate(x.date, lang, "month") || "")}</div></div></td>`
        + `<td valign="top" style="padding:0 0 12px;font-family:${FONT};font-size:15px;line-height:1.4;color:${C.ink}">${name}`
        + (x.place ? `<div style="font-size:13px;color:${C.muted}">${esc(x.place)}</div>` : "") + `</td></tr>`;
    }).join("");
    rows.push(block(h2(t(lang, "nl.m.agenda")) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${lines}</table>`));
  }
  if (closing) { rows.push(rule); rows.push(block(closing)); }
  rows.push(block(button(web, t(lang, "nl.m.web")), "8px 32px 30px"));
  // the foot: why one receives it, the club's address, the unsubscribe link
  const addr = (site.identity || {}).address;
  rows.push(`<tr><td class="px" style="padding:20px 32px 26px;background:#f6f7f9;font-family:${FONT};font-size:12px;line-height:1.55;color:${C.muted}">`
    + p(esc(t(lang, "nl.m.why", { site: name })))
    + (addr ? p(esc(name) + " · " + esc(addr).replace(/\n/g, ", ")) : "")
    + p(`<a href="${esc(unsub)}" style="color:${C.muted};text-decoration:underline">${esc(t(lang, "nl.m.unsub"))}</a> · <a href="${esc(web)}" style="color:${C.muted};text-decoration:underline">${esc(t(lang, "nl.m.web"))}</a>`)
    + p(esc(t(lang, "nl.m.powered", { site: name })), "margin:0") + `</td></tr>`);

  const pre = plainText(issue.intro || "", 140) || (posts[0] && posts[0].title) || "";
  const html = `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title>`
    + `<style>@media (max-width:620px){.w{width:100%!important}.px{padding-left:18px!important;padding-right:18px!important}`
    + `.stack td{display:block!important;width:100%!important;padding:0 0 10px!important}.fluid{width:100%!important;max-width:100%!important}h1{font-size:22px!important}}</style></head>`
    + `<body style="margin:0;padding:0;background:${C.ground};-webkit-text-size-adjust:100%">`
    + `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.ground}" style="background:${C.ground}"><tr><td align="center" style="padding:24px 10px">`
    + `<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid ${C.line}">`
    + rows.join("") + `</table></td></tr></table></body></html>`;

  // the plain-text alternative
  const L = [short, kicker, "", subject, ""];
  if (issue.intro) L.push(plainText(issue.intro, 4000), "");
  for (const x of sectionsOf(issue)) L.push(...(x.title ? [`— ${x.title} —`] : []), ...textLines(x.html), "");
  if (posts.length) {
    L.push(`— ${t(lang, "nl.m.news")} —`);
    for (const x of posts) L.push(`* ${x.title || ""}${x.at ? ` (${dateOf(x.at, lang)})` : ""}`, ...(x.summary ? [`  ${x.summary}`] : []), `  ${origin}${base}/a/${x.slug || ""}`, "");
  }
  if (album) L.push(`— ${t(lang, "nl.m.album")} —`, album.title, absUrl(album.href, origin) || `${origin}${base}`, "");
  if (agenda.length) {
    L.push(`— ${t(lang, "nl.m.agenda")} —`);
    for (const x of agenda) L.push(`* ${fmtDate(x.date, lang, "short")} · ${x.name || ""}${x.place ? ` · ${x.place}` : ""}`);
    L.push("");
  }
  if (issue.closing) L.push(plainText(issue.closing, 4000), "");
  L.push(`${t(lang, "nl.m.web")}: ${web}`, "", t(lang, "nl.m.why", { site: name }), `${t(lang, "nl.m.unsub")}: ${unsub}`);
  return { subject, html, text: L.join("\n") };
}

/** A rich part as plain-text lines: a paragraph a line, a list item « * … ». */
const textLines = (h) => String(h || "").split(/(?=<li[\s>])|<\/p\s*>|<\/(?:ul|ol)\s*>/i)
  .map((piece) => (/^<li[\s>]/i.test(piece) ? "* " : "") + plainText(piece)).filter((l) => l.replace(/^\* /, "").trim());
/** An issue's rich parts with something in them. */
export const sectionsOf = (issue) => (Array.isArray(issue && issue.sections) ? issue.sections : [])
  .filter((x) => x && (String(x.html || "").replace(/<[^>]*>/g, "").trim() || x.title)).map((x) => ({ title: String(x.title || ""), html: String(x.html || "") }));

/** The double opt-in's mail: { subject, html, text }. o = { url (the confirmation link), lang, origin, base }. */
export function renderConfirm(site, o = {}) {
  const lang = o.lang || site.lang || "fr", origin = o.origin || "https://ozimut.com";
  const C = letterColours(site), name = site.name || "";
  const subject = t(lang, "nl.c.subject", { site: site.short || name });
  const logo = absUrl(img((site.identity || {}).logo, site, { base: o.base || "" }), origin);
  const html = `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>`
    + `<body style="margin:0;padding:0;background:${C.ground}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.ground}"><tr><td align="center" style="padding:24px 10px">`
    + `<table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0" style="width:520px;max-width:100%;background:#ffffff;border-radius:10px;border:1px solid ${C.line}">`
    + `<tr><td bgcolor="${C.primary}" style="padding:18px 28px;background:${C.primary};color:${C.onPrimary};font-family:${FONT};font-size:18px;font-weight:700;border-radius:10px 10px 0 0">`
    + (logo ? `<img src="${esc(logo)}" width="36" height="36" alt="" style="vertical-align:middle;width:36px;height:36px;object-fit:contain;border-radius:5px;background:#ffffff;margin-right:10px">` : "")
    + `${esc(site.short || name)}</td></tr><tr><td style="padding:26px 28px;font-family:${FONT};font-size:16px;line-height:1.55;color:${C.ink}">`
    + p(esc(t(lang, "nl.c.hello"))) + p(esc(t(lang, "nl.c.text", { site: name })))
    + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0"><tr><td bgcolor="${C.primary}" style="border-radius:6px">`
    + `<a href="${esc(o.url)}" style="display:inline-block;padding:12px 22px;font-family:${FONT};font-size:16px;font-weight:600;color:${C.onPrimary};text-decoration:none">${esc(t(lang, "nl.c.button"))}</a></td></tr></table>`
    + p(`<span style="font-size:13px;color:${C.muted}">${esc(t(lang, "nl.c.ignore"))}</span>`, "margin:0")
    + `</td></tr></table></td></tr></table></body></html>`;
  const text = [t(lang, "nl.c.hello"), "", t(lang, "nl.c.text", { site: name }), o.url, "", t(lang, "nl.c.ignore")].join("\n");
  return { subject, html, text };
}

// ---- on the site: /<name>/lettre and /<name>/lettre/<n> -----------------------------------------------------------------------
/** The issue as a part of the site's page (the site's own design, not the mail's). */
export function issueWeb(site, issue, parts = {}, ctx = {}) {
  const L = ctx.lang || site.lang || "fr", base = ctx.base || "";
  const posts = Array.isArray(parts.posts) ? parts.posts : [];
  const album = parts.album && parts.album.title ? parts.album : null;
  const agenda = Array.isArray(parts.agenda) ? parts.agenda : [];
  const when = issue.sentAt || issue.at;
  let h = `<header class="nlw-head"><a class="post-back" href="${esc(base + "/lettre")}">&larr; ${esc(t(L, "nl.page.back"))}</a>`
    + `<p class="nlw-kicker">${esc(t(L, "nl.m.issue", { n: issue.n, date: fmtDate(when, L, "full") }))}</p>`
    + `<h1 class="post-title">${esc(letterSubject(site, issue, L))}</h1></header>`;
  if (issue.intro) h += `<div class="prose">${sanitize(issue.intro)}</div>`;
  for (const x of sectionsOf(issue)) h += `${x.title ? `<h2 class="nlw-h">${esc(x.title)}</h2>` : ""}<div class="prose">${sanitize(x.html)}</div>`;
  if (posts.length) {
    h += `<h2 class="nlw-h">${esc(t(L, "nl.m.news"))}</h2><ul class="nlw-posts">` + posts.map((x) => {
      const cover = img(x.cover, site, { base, thumb: true });
      return `<li><a href="${esc(`${base}/a/${x.slug || ""}`)}">${cover ? `<span class="ph"><img src="${esc(cover)}" alt="" loading="lazy"></span>` : ""}`
        + `<span><b>${esc(x.title || "")}</b>${x.at ? `<small>${esc(fmtDate(x.at, L, "full"))}</small>` : ""}${x.summary ? `<span class="nlw-sum">${esc(x.summary)}</span>` : ""}</span></a></li>`;
    }).join("") + `</ul>`;
  }
  if (album) {
    const photos = (album.photos || []).slice(0, 6);
    h += `<h2 class="nlw-h">${esc(t(L, "nl.m.album"))}</h2><a class="nlw-album" href="${esc(album.href || base)}"><b>${esc(album.title)}</b>`
      + `<span class="nlw-strip">${(album.cover ? [album.cover, ...photos.filter((u) => u !== album.cover)] : photos).slice(0, 5).map((u) => `<span class="ph"><img src="${esc(u)}" alt="" loading="lazy"></span>`).join("")}</span></a>`;
  }
  if (agenda.length) {
    h += `<h2 class="nlw-h">${esc(t(L, "nl.m.agenda"))}</h2><ul class="nlw-agenda">` + agenda.map((x) => {
      const u = x.href ? href(x.href, { lang: L, base, site }) : "";
      const nm = u ? `<a href="${esc(u)}">${esc(x.name || "")}</a>` : esc(x.name || "");
      return `<li><time datetime="${esc(x.date)}">${esc(fmtDate(x.date, L, "short"))}</time><span>${nm}${x.place ? `<small>${esc(x.place)}</small>` : ""}</span></li>`;
    }).join("") + `</ul>`;
  }
  if (issue.closing) h += `<div class="prose">${sanitize(issue.closing)}</div>`;
  return h;
}

/**
 * The main of /<name>/lettre: ctx.letter = { mode: "list", issues: [{ n, title, sentAt }] } | { mode: "issue", issue, parts }
 * | { mode: "notice", kind: "confirmed"|"confirm-bad"|"unsub"|"unsubscribed"|"unsub-bad", site: "<name>[/<sub>]", token? }.
 * -> { title, html, status }.
 */
export function letterMain(site, ctx) {
  const L = ctx.lang || site.lang || "fr", base = ctx.base || "", name = site.name || "";
  const Lt = ctx.letter || { mode: "list", issues: [] };
  const wrap = (inner, cls = "") => `<section class="b b-letter${cls}" data-b="letter" data-fam="ed"><div class="b-in wrap-narrow">${inner}</div></section>`;
  const sub = hasSubscribe(site) ? `<p><a class="btn btn-primary" href="${esc(subscribeHref(site, base))}">${esc(t(L, "nl.page.subscribe"))}</a></p>` : "";
  if (Lt.mode === "notice") {
    const k = Lt.kind;
    const card = (title, text, extra = "") => wrap(`<div class="nl-notice nl-${esc(k)}"><h1>${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ""}${extra}</div>`);
    if (k === "confirmed") return { title: t(L, "nl.ok.confirmed"), html: card(t(L, "nl.ok.confirmed"), t(L, "nl.ok.confirmedText", { site: name }), `<p><a class="btn btn-ghost" href="${esc(base || "/")}">${esc(name)}</a></p>`), status: 200 };
    if (k === "confirm-bad") return { title: t(L, "nl.bad.confirm"), html: card(t(L, "nl.bad.confirm"), t(L, "nl.bad.confirmText"), sub), status: 410 };
    if (k === "unsubscribed") return { title: t(L, "nl.unsub.done"), html: card(t(L, "nl.unsub.done"), t(L, "nl.unsub.doneText", { site: name })), status: 200 };
    if (k === "unsub-bad") return { title: t(L, "nl.unsub.bad"), html: card(t(L, "nl.unsub.bad"), ""), status: 410 };
    // « unsub »: one button, a plain form (works without the page's script; never on a GET, which mail scanners follow)
    const form = `<form method="post" action="/api/sites/unsubscribe" class="nl-unsub">`
      + `<input type="hidden" name="site" value="${esc(Lt.site || "")}"><input type="hidden" name="t" value="${esc(Lt.token || "")}">`
      + `<input type="hidden" name="lang" value="${esc(L)}"><button class="btn btn-primary" type="submit">${esc(t(L, "nl.unsub.button"))}</button></form>`;
    return { title: t(L, "nl.unsub.title"), html: card(t(L, "nl.unsub.title"), t(L, "nl.unsub.text", { site: name }), form), status: 200 };
  }
  if (Lt.mode === "issue" && Lt.issue) {
    return { title: letterSubject(site, Lt.issue, L), html: `<article class="post nlw" data-b="letter" data-fam="ed"><div class="wrap-narrow">${issueWeb(site, Lt.issue, Lt.parts || {}, { ...ctx, lang: L })}</div></article>`, status: 200 };
  }
  if (Lt.mode === "issue") return { title: t(L, "nl.page.title"), html: "", status: 404 };
  const list = (Lt.issues || []).slice().sort((a, b) => (b.n || 0) - (a.n || 0));
  const items = list.length ? `<ul class="nl-archive">${list.map((x) => `<li><a href="${esc(`${base}/lettre/${x.n}`)}"><span class="nl-no">${esc(t(L, "nl.page.no", { n: x.n }))}</span>`
    + `<b>${esc(letterSubject(site, x, L))}</b>${x.sentAt ? `<time datetime="${esc(String(x.sentAt).slice(0, 10))}">${esc(fmtDate(x.sentAt, L, "full"))}</time>` : ""}</a></li>`).join("")}</ul>`
    : `<p class="b-empty">${esc(t(L, "nl.page.none"))}</p>`;
  return { title: t(L, "nl.page.title"), html: wrap(`<h1>${esc(t(L, "nl.page.title"))}</h1><p class="muted">${esc(t(L, "nl.page.lede"))}</p>${items}${sub}`), status: 200 };
}
/** Does the site offer the subscription (a newsletter block on a page shown to everyone)? */
export function hasSubscribe(site) {
  return (site.pages || []).some((pg) => !pg.hidden && !pg.members && (pg.blocks || []).some((b) => b.type === "newsletter" && !b.hidden && !b.members));
}
/** The topics the site's newsletter blocks offer ([] = one subscription to everything). */
export function offeredTopics(site) {
  const out = new Set();
  for (const pg of site.pages || []) for (const b of pg.blocks || []) {
    if (b.type !== "newsletter" || b.hidden) continue;
    const pr = b.props || {};
    if (pr.topicNews) out.add("news");
    if (pr.topicEvents) out.add("events");
    if (pr.topicResults) out.add("results");
  }
  return TOPICS.filter((x) => out.has(x));
}
function subscribeHref(site, base) {
  const pages = site.pages || [];
  for (let i = 0; i < pages.length; i++) {
    const b = (pages[i].blocks || []).find((x) => x.type === "newsletter" && !x.hidden);
    if (b && !pages[i].hidden && !pages[i].members) return `${base}${i ? "/" + pages[i].slug : ""}#b-${b.id || "newsletter"}`;
  }
  return base || "/";
}

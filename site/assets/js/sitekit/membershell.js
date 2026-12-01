// docs/sites/design.md « The members' area » — the page shell of /<name>/membres[/<section>], drawn inside the site's frame by
// render.js (which adds members.css and /assets/sitekit/members.js). A visitor gets a sign-in card and what the area offers;
// a signed-in member (ctx.member) the app's shell — the sections' menu and an empty main that members.js fills from
// /api/clubhub/<org>/… (or, on a demo site, from site.demoData.members, which render.js passes in site-data).
// The org's id: ctx.org (the serving Function knows it from the site's meta), else site.org.
// The members' texts (i18n/members.<lang>.js, keys « mem.* ») are embedded for the client in #members-data.
import { esc, icon, t } from "./util.js";
import fr from "./i18n/members.fr.js";
import en from "./i18n/members.en.js";
import de from "./i18n/members.de.js";
import es from "./i18n/members.es.js";

const CAT = { fr, en, de, es };
// [address segment, text key, icon]
export const SECTIONS = [
  ["", "dash", "grid"], ["inscriptions", "races", "flag"], ["entrainements", "trainings", "compass"], ["annuaire", "directory", "users"],
  ["profil", "profile", "pen"], ["documents", "docs", "file"], ["annonces", "board", "car"], ["messages", "messages", "mail"],
  ["photos", "photos", "camera"],     // the club's albums (docs/sites/design.md « Albums »; sitekit/memberphotos.js)
];
const CLIENT_ICONS = ["close", "flag", "users", "alert", "control", "arrow", "check", "car", "plus", "pen", "download", "info", "clock", "pin", "lock", "camera", "file"];
const FEATURES = ["races", "trainings", "directory", "board", "docs", "messages"];

/** The members' texts of a language, English then French beneath. */
export function memberTexts(lang) {
  return { ...CAT.fr, ...CAT.en, ...(CAT[lang] || CAT.fr) };
}
const LS = String.fromCharCode(0x2028), PS = String.fromCharCode(0x2029);
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c").split(LS).join("\\u2028").split(PS).join("\\u2029");

export function renderMembers(site, ctx = {}) {
  const lang = ctx.lang || site.lang || "fr";
  const base = ctx.base || "";
  const demo = !!(site.demo && site.demoData && site.demoData.members);
  // the demo's switch « Visiteur / Adhérent » lives in the address (vue=membre): kept by the sections' links
  const keep = ctx.keep ? `?${ctx.keep}` : "";
  const keepNoVue = String(ctx.keep || "").split("&").filter((p) => p && !p.startsWith("vue=")).join("&");
  const section = SECTIONS.some((s) => s[0] === ctx.section) ? ctx.section : "";
  const club = site.short || site.name || "";
  const org = ctx.org != null ? ctx.org : site.org != null ? site.org : demo ? (site.demoData.members.org || {}).id || "demo" : "";
  const lead = `<div class="mh-hero"><span class="mh-kicker">${icon("lock", { size: 15 })} ${esc(t(ctx, "mem.area"))}</span><h1>${esc(t(ctx, "mem.area.title", { club }))}</h1></div>`;

  if (!ctx.member) {
    const signed = !!ctx.user;
    const items = FEATURES.map((k) => `<li>${icon("check", { size: 18 })}<div><b>${esc(t(ctx, `mem.feat.${k}`))}</b><span>${esc(t(ctx, `mem.feat.${k}.text`))}</span></div></li>`).join("");
    let card;
    if (ctx.privatePreview) {
      // a private preview: nobody is a member of it — what the area will be once the association's real site exists
      card = `<h2>${esc(t(ctx, "mem.preview.title"))}</h2><p>${esc(t(ctx, "mem.preview.text", { club }))}</p>`;
    } else if (demo) {
      card = `<h2>${esc(t(ctx, "mem.signin.demoTitle"))}</h2><p>${esc(t(ctx, "mem.signin.demoText"))}</p>`
        + `<a class="mh-btn pri" href="${esc(`${base}/membres${section ? "/" + section : ""}?${[keepNoVue, "vue=membre"].filter(Boolean).join("&")}`)}">${esc(t(ctx, "mem.signin.demoGo"))}</a>`;
    } else if (signed) {
      card = `<h2>${esc(t(ctx, "mem.notMember.title"))}</h2><p>${esc(t(ctx, "mem.notMember", { club }))}</p>`
        + `<a class="mh-btn" href="/#/monclub">${esc(t(ctx, "mem.notMember.go"))}</a>`;
    } else {
      card = `<h2>${esc(t(ctx, "mem.signin.title"))}</h2><p>${esc(t(ctx, "mem.signin.text", { club }))}</p>`
        + `<a class="mh-btn pri" data-signin href="/#/compte">${esc(t(ctx, "mem.signin.go"))}</a>`
        + `<p class="mh-small">${esc(t(ctx, "mem.signin.none"))} <a data-signin href="/#/compte/inscription">${esc(t(ctx, "mem.signin.create"))}</a></p>`;
    }
    return `<section class="b mh-page" data-b="members" data-fam="ed"><div class="b-in">${lead}`
      + `<div class="mh-signin" data-members-visitor><div class="mh-card mh-login">${card}</div>`
      + `<div class="mh-offer"><h2>${esc(t(ctx, "mem.offer.title"))}</h2><ul class="mh-feats">${items}</ul></div></div>`
      + `<script type="application/json" id="members-data">${json({ member: false, demo, lang, base })}</script></div></section>`;
  }

  const nav = SECTIONS.map(([seg, key, ic]) => `<a href="${esc(`${base}/membres${seg ? "/" + seg : ""}${keep}`)}" data-sec="${esc(seg)}"${seg === section ? ' aria-current="page"' : ""}>`
    + `${icon(ic, { size: 18 })}<span>${esc(t(ctx, `mem.nav.${key}`))}</span></a>`).join("");
  const icons = {};
  for (const n of CLIENT_ICONS) icons[n] = icon(n, { size: 16 });
  const data = { org, cc: ctx.cc || (site.identity && site.identity.cc) || "FR", lang, base, keep: ctx.keep || "", demo, signedIn: true, member: true, section,
    name: (ctx.user && ctx.user.name) || "", texts: memberTexts(lang), icons };
  return `<section class="b mh-page" data-b="members" data-fam="ed"><div class="b-in">`
    + `<div class="mh" data-members><aside class="mh-side"><div class="mh-who">${icon("users", { size: 18 })}<div><small>${esc(t(ctx, "mem.area"))}</small><b>${esc(data.name || club)}</b></div></div>`
    + `<nav class="mh-nav" aria-label="${esc(t(ctx, "mem.nav"))}">${nav}</nav>`
    + (demo ? `<p class="mh-demo">${esc(t(ctx, "mem.demoNote"))} <button type="button" class="mh-link" data-demo-reset>${esc(t(ctx, "mem.demoReset"))}</button></p>` : "")
    + `</aside><div class="mh-main" id="mh-main" tabindex="-1" aria-live="polite"><div class="mh-loading"><span class="mh-spin"></span>${esc(t(ctx, "mem.loading"))}</div></div></div>`
    + `<noscript><p class="mh-card">${esc(t(ctx, "mem.noscript"))}</p></noscript>`
    + `<script type="application/json" id="members-data">${json(data)}</script></div></section>`;
}

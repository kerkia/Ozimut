// docs/sites/design.md « Newsletter » — the « newsletter » block: the subscription to the club's newsletter. An address, the
// topics the club offers (props topicNews / topicEvents / topicResults; none ticked: one subscription to everything), a line on
// what is kept with a link to the legal page, Cloudflare Turnstile when configured; a signed-in member of the club subscribes
// with the account's address in one click. Sent by site/assets/sitekit/newsletter.js to POST /api/sites/subscribe (double
// opt-in: functions/_lib/newsletter.js). A demo site or a private preview stores and sends nothing (data-demo).
import { esc, icon, href, t, paras, heading } from "../util.js";
import { offeredTopics } from "../letter.js";

export const render = {
  newsletter(b, ctx) {
    const p = b.props || {}, site = ctx.site || {};
    const topics = offeredTopics({ pages: [{ blocks: [{ type: "newsletter", props: p }] }] });
    const id = esc(`nl-${b.id || "x"}`);
    const where = String(ctx.base || "").replace(/^\/+/, "");
    const demo = site.demo ? " data-demo" : ctx.privatePreview ? ' data-demo="preview"' : "";
    const msgs = ["sent", "sentMember", "demo", "preview", "error", "rate", "bad"].map((k) => ` data-t-${k.toLowerCase()}="${esc(t(ctx, `nl.${k}`))}"`).join("");
    const member = ctx.member && ctx.user && !site.demo && !ctx.privatePreview
      ? `<div class="nl-member"><button class="btn btn-ghost" type="button" data-nl-account>${icon("users", { size: 17 })}${esc(t(ctx, "nl.member"))}</button>`
        + `<p class="form-note muted">${esc(t(ctx, "nl.memberNote"))}</p></div>` : "";
    const boxes = topics.length > 1 ? `<fieldset class="nl-topics"><legend>${esc(t(ctx, "nl.topics"))}</legend>`
      + topics.map((k) => `<label class="nl-topic"><input type="checkbox" name="topics" value="${k}" checked><span>${esc(t(ctx, `nl.topic.${k}`))}</span></label>`).join("")
      + `</fieldset>` : topics.map((k) => `<input type="hidden" name="topics" value="${k}">`).join("");
    const archive = p.showArchive ? `<p class="nl-arch"><a href="${esc((ctx.base || "") + "/lettre")}">${icon("arrow", { size: 15 })}${esc(t(ctx, "nl.archive"))}</a></p>` : "";
    return `<div class="nl"><div class="nl-side"><div class="nl-ic">${icon("mail", { size: 26 })}</div>${heading(p.title || t(ctx, "nl.title"))}`
      + `${paras(p.text || t(ctx, "nl.text"))}${archive}</div>`
      + `<form class="form nl-form" data-nl method="post" action="/api/sites/subscribe" data-site="${esc(where)}" data-lang="${esc(ctx.lang || "fr")}"${demo}${msgs} novalidate>`
      + member
      + `<label class="fld"><span>${esc(t(ctx, "nl.mail"))}</span><input id="${id}-m" name="mail" type="email" autocomplete="email" inputmode="email" required maxlength="200"></label>`
      + boxes
      + `<label class="nl-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>`   // i18n-ignore (a field for robots only)
      + (ctx.turnstile && !site.demo && !ctx.privatePreview ? `<div class="cf-turnstile" data-sitekey="${esc(ctx.turnstile)}"></div>` : "")
      + `<div class="form-foot"><button class="btn btn-primary btn-lg" type="submit">${icon("mail", { size: 18 })}${esc(t(ctx, "nl.submit"))}</button></div>`
      + `<p class="form-note muted">${esc(t(ctx, "nl.consent"))} <a href="${esc(href("mentions-legales", ctx))}">${esc(t(ctx, "nl.legal"))}</a></p>`
      + `<p class="form-msg" role="status" aria-live="polite"></p></form></div>`;
  },
};

// Club sites' builder › Équipe du site: who builds the site and who writes for it — the club's members holding the roles
// « Webmaster » (the whole site) and « Rédacteur » (the articles), and the managers, who hold every right —; the roles are
// given in « Mon club › Membres et rôles », as every role, by invitation link too. The review rule (an editor's article waits
// for a webmaster), and the log of what was published and changed.

import { html, $ } from "../util.js";
import { t } from "../i18n.js";
import { sites } from "./api.js";
import { ic, when, tt } from "./ui.js";

export async function render(el, S, ctx) {
  const team = S.team || [];
  const members = `#/monclub?org=${encodeURIComponent(ctx.org.id)}&onglet=membres`;
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.equipe")}</h2><p class="muted">${t("cs.team.lede")}</p></div></div>
    <div class="cs-dash">
      <section class="card cs-c7"><div class="card-head"><div><h2>${t("cs.team.who")}</h2><div class="hint">${t("cs.team.whoHint")}</div></div>
          <a class="btn btn-sm" href="${members}">${ic("users", 15)} ${t("cs.team.toMembers")}</a></div>
        <div class="card-body">${team.length ? html`<ul class="cs-team">${team.map((m) => html`<li><span class="cs-avatar">${(m.name || "?").split(/\s+/).map((x) => x[0] || "").join("").slice(0, 2).toUpperCase()}</span>
            <span class="grow"><b>${m.name}</b><small>${m.roles.map((r) => tt(`cs.role.${r}`, r)).join(", ")}</small></span>
            <span class="tag">${m.roles.includes("manager") || m.roles.includes("webmaster") ? t("cs.team.canSite") : t("cs.team.canWrite")}</span></li>`)}</ul>`
          : html`<p class="muted">${t("cs.team.none")}</p>`}
          <div class="cs-roles">${["manager", "webmaster", "editor"].map((r) => html`<div><b>${tt(`cs.role.${r}`, r)}</b><p class="muted">${t(`cs.role.${r}.h`)}</p></div>`)}</div></div></section>
      <section class="card cs-c5"><div class="card-head"><h2>${t("cs.team.review")}</h2></div><div class="card-body stack" style="gap:10px">
        <label class="cs-tog"><input type="checkbox" data-review ${S.doc.settings?.review ? "checked" : ""}><span>${t("cs.team.reviewOn")}<small>${t("cs.team.reviewHint")}</small></span></label>
        <p class="hint">${t("cs.team.reviewNote")}</p></div></section>
      <section class="card cs-c12"><div class="card-head"><h2>${t("cs.team.log")}</h2></div><div class="card-body" data-log><div class="boot"><div class="spinner"></div></div></div></section>
    </div>`;
  $("[data-review]", el).addEventListener("change", (e) => S.change(() => { S.doc.settings ||= {}; S.doc.settings.review = e.target.checked; }));
  try {
    const L = (await sites.log(S.key)).log || [];
    $("[data-log]", el).innerHTML = L.length ? html`<table class="data compact"><thead><tr><th>${t("cs.team.when")}</th><th>${t("cs.team.whom")}</th><th>${t("cs.team.what")}</th></tr></thead>
      <tbody>${L.map((x) => html`<tr><td class="num">${when(x.at)}</td><td>${x.name || ""}</td><td>${tt(`cs.log.${x.what}`, x.what)}${x.ref ? html` <span class="muted">· ${x.ref}</span>` : ""}${x.note ? html` — <i>${x.note}</i>` : ""}</td></tr>`)}</tbody></table>`
      : html`<p class="muted">${t("cs.dash.noLog")}</p>`;
  } catch (e) { $("[data-log]", el).innerHTML = ""; }
  return {};
}

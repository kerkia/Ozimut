// « Partager avec mon club » (owner, 2026-12-01: « a DOMA-like block to show members' maps, for members who wish to share, of course »;
// docs/sites/design.md « Members' maps (DOMA) »): one map or a selection of « Mes cartes » shared with one of one's clubs, for its
// website's « Cartes des membres » block — with or without the routes, seen by the club's signed-in members only or by every visitor of
// its public site, one's name in full or shortened (« Prénom N. »; always shortened for a minor). Withdrawn at any time: gone at once
// from the map's address, within a minute or so from the site's list. pages/mymaps.js opens it with its own dialog helpers.

import { html, raw, $, $$ } from "../util.js";
import { t, tn } from "../i18n.js";
import * as MM from "./mymaps.js";
import { alertBox } from "../askbox.js";

const PREF = "ocn.mm.club";
const prefs = () => { try { return JSON.parse(localStorage.getItem(PREF) || "{}") || {}; } catch (e) { return {}; } };
const keepPrefs = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) { /* this visit */ } };

/** The clubs a map is shared with (from clubShares()): [{ org, name, scope, traces }]. */
export function sharedClubs(state, mapId) {
  if (!state) return [];
  return state.shares.filter((s) => s.map === mapId).map((s) => ({ ...s, name: (state.clubs.find((c) => c.id === s.org) || {}).name || `#${s.org}` }));
}

/**
 * The dialog. maps: the map objects; ui: { dialog(inner), dlgHead(title), done(state) } — done is called with the new
 * clubShares() state after each change (the page marks its maps).
 */
export async function clubDialog(maps, ui) {
  const ids = maps.map((m) => m.id);
  const d = ui.dialog(html`${ui.dlgHead(t(maps.length > 1 ? "mm.club.titleSel" : "mm.club.title"))}<div class="stack mm-form" id="mm-club"><p class="muted">${t("mm.loading")}</p></div>`);
  let st;
  try { st = await MM.clubShares(); }
  catch (e) { $("#mm-club", d).innerHTML = html`<p>${t(e.status === 503 ? "mm.err.notReady" : "mm.err.load")}</p>`; return; }
  const p = prefs();
  let org = st.clubs.some((c) => c.id === p.org) ? p.org : st.clubs[0]?.id;
  const fill = () => {
    if (!st.clubs.length) { $("#mm-club", d).innerHTML = html`<p>${t("mm.club.none")}</p><p class="muted">${t("mm.club.noneHow")}</p>`; return; }
    const here = st.shares.filter((s) => s.org === org && ids.includes(s.map));
    const cur = here[0] || null;
    const scope = cur?.scope || p.scope || "members", traces = cur ? cur.traces : p.traces !== false, short = cur ? cur.short : !!p.short;
    const elsewhere = maps.length === 1 ? sharedClubs(st, ids[0]).filter((s) => s.org !== org) : [];
    $("#mm-club", d).innerHTML = html`<p>${maps.length > 1 ? tn("mm.club.textSel", maps.length) : t("mm.club.text")}</p>
      ${st.clubs.length > 1 ? html`<label class="stack"><span>${t("mm.club.which")}</span><select id="mm-club-org">${st.clubs.map((c) => html`<option value="${c.id}" ${raw(c.id === org ? "selected" : "")}>${c.name}</option>`)}</select></label>`
        : html`<p><b>${st.clubs[0].name}</b></p>`}
      ${here.length ? html`<p class="mm-club-on">✓ ${maps.length > 1 ? tn("mm.club.sharedN", here.length) : t(`mm.club.shared.${cur.scope}`)}</p>` : ""}
      <fieldset class="mm-what"><legend>${t("mm.club.who")}</legend>
        <label class="mm-check"><input type="radio" name="mm-cs" value="members" ${raw(scope === "members" ? "checked" : "")}> <span>${t("mm.club.members")}</span></label>
        <label class="mm-check"><input type="radio" name="mm-cs" value="public" ${raw(scope === "public" ? "checked" : "")}> <span>${t("mm.club.public")}</span></label></fieldset>
      <fieldset class="mm-what"><legend>${t("mm.share.what")}</legend>
        <label class="mm-check"><input type="radio" name="mm-ct" value="1" ${raw(traces ? "checked" : "")}> <span>${t("mm.share.withTraces")}</span></label>
        <label class="mm-check"><input type="radio" name="mm-ct" value="0" ${raw(traces ? "" : "checked")}> <span>${t("mm.share.mapOnly")}</span></label></fieldset>
      <label class="mm-check"><input type="checkbox" id="mm-cshort" ${raw(short ? "checked" : "")}> <span>${t("mm.club.short")} <span class="muted">— ${t("mm.club.shortTip")}</span></span></label>
      <p class="muted">${t("mm.club.withdraw")}</p>
      <div class="row"><button type="button" class="btn btn-primary" id="mm-club-on">${t(here.length ? "mm.club.update" : "mm.club.make")}</button>
        ${here.length ? html`<button type="button" class="btn btn-sm mm-danger" id="mm-club-off">${t("mm.club.off")}</button>` : ""}</div>
      ${elsewhere.length ? html`<div class="mm-others"><b>${t("mm.club.also")}</b><ul>${elsewhere.map((s) => html`<li><span>${s.name} <span class="muted">· ${t(`mm.club.scope.${s.scope}`)}</span></span>
        <button type="button" class="btn btn-ghost btn-sm mm-danger" data-off="${s.org}">${t("mm.club.off")}</button></li>`)}</ul></div>` : ""}`;
    $("#mm-club-org", d)?.addEventListener("change", (e) => { org = Number(e.target.value); fill(); });
    const run = async (body, btn) => {
      if (btn) btn.disabled = true;
      try { st = await MM.setClubShare(body); ui.done?.(st); fill(); }
      catch (e) { if (btn) btn.disabled = false; alertBox(t(e.message === "club" ? "mm.club.notMember" : "mm.err.save")); }
    };
    $("#mm-club-on", d).addEventListener("click", (e) => {
      const v = { org, scope: $('input[name="mm-cs"]:checked', d).value, traces: $('input[name="mm-ct"]:checked', d).value === "1", short: $("#mm-cshort", d).checked };
      keepPrefs(v);
      run({ maps: ids, on: true, ...v }, e.currentTarget);
    });
    $("#mm-club-off", d)?.addEventListener("click", (e) => run({ maps: ids, org, on: false }, e.currentTarget));
    $$("[data-off]", d).forEach((b) => b.addEventListener("click", () => run({ maps: ids, org: Number(b.dataset.off), on: false }, b)));
  };
  fill();
}

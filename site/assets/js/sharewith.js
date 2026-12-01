// « Partager avec une personne » (owner, 2026-12-01; the contract is docs/analyses/sharing.md): a solo analysis (`run`), one's own
// track in an event's map analysis (`tr`) or a whole event analysis (`an`), shown to the accounts that accept an invitation — a
// link for one person, used once, valid 7 days, made with a name the sharer types to recognise it (never looked up). The window
// lists who sees it and the invitations waiting, each taken back at once. Ozimut sends nothing: the link is copied, or handed to
// the sharer's own mail program. `accept(token)` is the invitation's other end (pages/mapanalysis.js `?invitation=`).

import { html, raw, $, $$, fmtDate } from "./util.js";
import { t } from "./i18n.js";
import { alertBox } from "./askbox.js";

async function call(path, { method = "GET", body } = {}) {
  const r = await fetch(`api/shares${path}`, { method, credentials: "same-origin", headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(d?.error || `HTTP ${r.status}`), { status: r.status, code: d?.error });
  return d;
}
const linkOf = (token) => `${location.origin}${location.pathname}#/analyses?invitation=${encodeURIComponent(token)}`;
const errText = (e) => t(e?.code === "too many" ? "sw.err.tooMany" : e?.code === "demo" ? "sw.err.demo" : e?.status === 403 ? "sw.err.forbidden" : "sw.err.other");

/** What is shared with this account: [{ kind, ref, owner, ownerName, title, day, href, at }]. */
export const mine = () => call("/mine").then((d) => d.items || []).catch(() => []);
/** The account stops seeing a thing shared with it. */
export const leave = (kind, ref) => call("/leave", { method: "POST", body: { kind, ref } });
/** An invitation accepted: { kind, ref, href, name, title }. */
export const accept = (token) => call("/accept", { method: "POST", body: { token } });

/** The window. kind: "run" | "tr" | "an"; ref: what is shared; title: shown at its top. */
export function open({ kind, ref, title = "" }) {
  const box = document.createElement("div");
  box.className = "tr-modal sw-modal";
  let st = { people: [], invites: [], personal: false, title }, made = null, busy = false;
  const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  function close() { box.remove(); document.removeEventListener("keydown", onKey, true); }
  const draw = () => {
    const shown = st.title || title;
    box.innerHTML = html`<div class="tr-dialog sw-dlg" role="dialog" aria-modal="true" aria-labelledby="sw-t"><h2 id="sw-t">${t("sw.title")}</h2>
      <div class="tr-form">${shown ? html`<p><b>${shown}</b></p>` : ""}<p class="muted">${t(`sw.what.${kind}`)}</p>
        <h3 class="sw-h">${t("sw.people")}</h3>
        <ul class="sw-list">${st.people.map((p) => html`<li><span><b>${p.name}</b>${p.label && p.label !== p.name ? html` <span class="muted">· ${p.label}</span>` : ""}
            <span class="muted">· ${t("sw.since", { date: fmtDate(String(p.at).slice(0, 10)) })}${p.ch ? html` · ${t("sw.withCh")}` : ""}</span></span>
            <button type="button" class="btn btn-sm" data-take="${p.uid}">${t("sw.take")}</button></li>`)}
          ${st.invites.map((v) => html`<li><span>${t("sw.waiting")}${v.label ? html` <b>${v.label}</b>` : ""} <span class="muted">· ${t("sw.until", { date: fmtDate(v.expires.slice(0, 10)) })}${v.ch ? html` · ${t("sw.withCh")}` : ""}</span></span>
            <button type="button" class="btn btn-sm" data-cancel="${v.id}">${t("sw.cancel")}</button></li>`)}
          ${!st.people.length && !st.invites.length ? html`<li class="muted">${t("sw.nobody")}</li>` : ""}</ul>
        <h3 class="sw-h">${t("sw.new")}</h3>
        ${made ? html`<div class="sw-made"><div class="row sw-link"><input type="text" readonly id="sw-url" value="${linkOf(made.token)}" aria-label="${t("sw.link")}">
            <button type="button" class="btn btn-sm btn-primary" id="sw-copy">${t("sw.copy")}</button>
            <a class="btn btn-sm" id="sw-mail" href="${mailOf(made)}">${t("sw.mail")}</a></div>
            <p class="hint">${t("sw.made")}</p>
            <button type="button" class="btn btn-sm" id="sw-again">${t("sw.another")}</button></div>`
        : html`<label class="sw-field"><span>${t("sw.who")}</span><input type="text" id="sw-label" maxlength="80" autocomplete="off"></label>
          ${st.personal ? html`<label class="an-opt"><input type="checkbox" id="sw-ch"> ${t("sw.ch")}</label>` : ""}
          <p class="hint">${t("sw.how")}</p>
          <div><button type="button" class="btn btn-primary" id="sw-make">${t("sw.make")}</button></div>`}
        <p class="notice" id="sw-note" hidden></p>
        <div class="tr-dlg-btns"><button type="button" class="btn" data-close>${t("sw.close")}</button></div></div></div>`;
    $("[data-close]", box).addEventListener("click", close);
    $$("[data-take]", box).forEach((b) => b.addEventListener("click", () => act(() => call("", { method: "DELETE", body: { kind, ref, uid: Number(b.dataset.take) } }))));
    $$("[data-cancel]", box).forEach((b) => b.addEventListener("click", () => act(() => call("", { method: "DELETE", body: { kind, ref, invite: b.dataset.cancel } }))));
    $("#sw-make", box)?.addEventListener("click", () => act(async () => {
      const label = $("#sw-label", box).value.trim();
      const d = await call("", { method: "POST", body: { kind, ref, label, ch: !!$("#sw-ch", box)?.checked } });
      made = { token: d.token, label };
      return d;
    }));
    $("#sw-copy", box)?.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText($("#sw-url", box).value); b.textContent = t("sw.copied"); } catch (err) { $("#sw-url", box).select(); }
    });
    $("#sw-again", box)?.addEventListener("click", () => { made = null; draw(); $("#sw-label", box)?.focus(); });
    $("#sw-label", box)?.addEventListener("keydown", (e) => { if (e.key === "Enter") $("#sw-make", box).click(); });
  };
  const mailOf = (m) => `mailto:?subject=${encodeURIComponent(t("sw.mail.subject", { title: st.title || title }))}&body=${encodeURIComponent(t("sw.mail.body", { title: st.title || title, link: linkOf(m.token) }))}`;
  async function act(fn) {
    if (busy) return;
    busy = true;
    try { const d = await fn(); st = { ...st, ...d }; draw(); }
    catch (e) { const n = $("#sw-note", box); if (n) { n.textContent = errText(e); n.hidden = false; } }
    finally { busy = false; }
  }
  document.body.appendChild(box);
  document.addEventListener("keydown", onKey, true);
  draw();
  call(`?kind=${kind}&ref=${encodeURIComponent(ref)}`).then((d) => { st = { ...st, ...d }; draw(); $("#sw-label", box)?.focus(); })
    .catch((e) => { close(); alertBox(errText(e)); });
}

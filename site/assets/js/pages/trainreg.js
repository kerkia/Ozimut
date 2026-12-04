// Orga › an event › « Inscriptions » (a club training's tab, pages/manage.js; owner, 2026-11-30): the training's sign-up list,
// in the place of the Framadate polls clubs pass round. The team says when and where to meet (a time, a meeting point with GPS
// coordinates or a map link), until when to sign up (in words: nothing closes by itself), a note, and who may see the training
// — its club, the holders of its link, both, or everyone, as a map analysis —, then hands out the training's own link (copied,
// or in the organiser's own mail application: Ozimut sends nothing) and adds or takes back any name. The runners sign up in
// Coach › « Entraînements » (./clubtrain.js, whose helpers this page uses), where the team finds the same panel in the
// training's card, `compact` (owner, 2026-11-30: used mostly on a phone — the link's buttons and the names first, no
// explanations, adding a name and the settings folded). functions/api/trainings/[[path]].js.
import { html, raw, $ } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import { confirmBox, alertBox } from "../askbox.js";
import { api, errText, bindPoint, readPoint, parseTime, coords, routeHref, whenText, linkOf, clubLinkOf, SLUG, PASS, plist, swapPlist, selected, leaveMany, LIVE_MS, joinForm, submitJoin, leave, exportPeople } from "./clubtrain.js";
import { wizard, summary, seen, markSeen } from "../wizard.js";

const ACCESS = ["clubcode", "club", "code", "public"];
const mailto = (subject, lines) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.filter((x) => x != null).join("\r\n"))}`;

export async function render(panel, ev, { compact = false } = {}) {
  await loadArea("clubtrain");
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let D;
  try { D = await api(`/${ev.id}`); }
  catch (e) { panel.innerHTML = html`<div class="card"><div class="empty">${e.status === 503 ? t("ct.notReady") : errText(e)}</div></div>`; return; }
  // what is folded in the compact panel, kept over a redraw: the settings open while no meeting point is given
  let saved = "", linkMsg = "", addOpen = false, setOpen = !D.reg || !(D.reg.place || D.reg.url || D.reg.lat != null);

  function draw() {
    const r = D.reg, v = r || { open: true, access: D.access || "clubcode", time: "", place: "", lat: null, lon: null, url: "", deadline: "", note: "", people: [], ...(D.draft || {}) };
    // the link handed out: the club's own, always the same; a training without a club has its own
    const url = r ? (D.clubLink ? clubLinkOf(D.clubLink) : linkOf(ev.id, r.code)) : "", lk = D.clubLink ? "ct.link.club" : "ct.link";
    const s = r ? { ...r, title: D.event.name, date: D.event.date } : null;
    const form = html`<form id="ct-set" class="ct-grid">
        <label class="field"><span>${t("ct.d.time")}</span><input name="time" maxlength="8" inputmode="numeric" value="${v.time || ""}"></label>
        <label class="field"><span>${t("ct.d.deadline")}</span><input name="deadline" maxlength="120" value="${v.deadline || ""}">
          ${compact ? "" : html`<small class="muted">${t("ct.d.deadline.hint")}</small>`}</label>
        <label class="field ct-wide"><span>${t("ct.d.place")}</span><input name="place" maxlength="160" value="${v.place || ""}"></label>
        <label class="field"><span>${t("ct.d.gps")}</span><input name="gps" maxlength="60" value="${coords(v)}"></label>
        <label class="field"><span>${t("ct.d.url")}</span><input name="url" maxlength="600" inputmode="url" value="${v.url || ""}"></label>
        ${compact ? html`<label class="field ct-wide"><span>${t("ct.d.access")}</span><select name="access">${ACCESS
          .map((a) => html`<option value="${a}" ${raw(v.access === a ? "selected" : "")}>${t(`ct.acc.${a}.tip`)}</option>`)}</select>
          ${D.org ? "" : html`<small class="muted">${t("ct.o.noClub")}</small>`}</label>`
          : html`<p class="ct-wide ct-accline"><b>${t("ui.colon", { a: t("ct.d.access") })}</b> ${t(`ct.acc.${v.access}.tip`)}. <span class="muted">${t("ct.acc.where")}</span>
            ${D.org ? "" : html`<small class="muted">${t("ct.o.noClub")}</small>`}<input type="hidden" name="access" value="${v.access}"></p>`}
        <label class="field ct-wide"><span>${t("ct.d.note")}</span><textarea name="note" maxlength="1500" rows="${compact ? 2 : 3}">${v.note || ""}</textarea></label>
        ${r && compact ? html`<label class="check ct-wide"><input type="checkbox" name="open" ${raw(v.open ? "checked" : "")}><span>${t("ct.o.open.short")}</span></label>` : ""}
        <div class="row ct-wide"><button class="btn btn-primary" type="submit">${t(r ? "ct.dlg.save" : "ct.o.openBtn")}</button>
          ${r && compact && !D.clubLink?.slug ? html`<button class="btn btn-sm" type="button" id="ct-renew" title="${t("ct.link.renew.tip")}">${t("ct.link.renew")}</button>` : ""}
          <span class="muted" id="ct-set-msg" role="status">${saved}</span></div>
      </form>`;
    // the club's address, which the team may rename (ozimut.com/e/<name>)
    const slugRow = r && D.clubLink?.slug ? html`<div class="row ct-slug"><label for="ct-slug">${location.host}/e/</label><input id="ct-slug" maxlength="40" autocapitalize="none" autocomplete="off" spellcheck="false" value="${D.clubLink.slug}">
        <button class="btn btn-sm" type="button" id="ct-slug-save">${t("ct.slug.save")}</button></div>` : "";
    // the training's own code (owner, 2026-12-04: no longer the club's), while its access takes one
    const coded = r && (r.access === "code" || r.access === "clubcode");
    const passRow = coded ? html`<div class="row ct-slug"><label for="ct-pass" title="${t("ct.pass.tip")}">${t("ct.pass.label")}</label><input id="ct-pass" maxlength="12" autocapitalize="none" autocomplete="off" spellcheck="false" value="${D.pass || ""}" title="${t("ct.pass.tip")}">
        <button class="btn btn-sm" type="button" id="ct-pass-save">${t("ct.pass.save")}</button></div>` : "";
    const linkBtns = r ? html`<button class="btn ${compact ? "btn-primary" : "btn-sm"}" type="button" id="ct-copy">${t("ct.link.copy")}</button>
        <a class="btn ${compact ? "" : "btn-sm"}" id="ct-mail" title="${t("ct.mail.tip")}" href="${mailto(t("ct.mail.subject", { title: s.title, day: whenText(s) }), [t("ct.mail.hello"), "", s.title, whenText(s),
          s.place || coords(s) ? `${t("ct.place")} ${[s.place, coords(s)].filter(Boolean).join(" · ")}` : null, routeHref(s) || null,
          s.deadline ? `${t("ct.deadline")} ${s.deadline}` : null, s.note ? "" : null, s.note || null, "", t("ct.mail.join"), url,
          D.pass && coded ? t("ct.mail.code", { code: D.pass }) : null])}">${t("ct.mail")}</a>` : "";
    panel.innerHTML = compact ? html`<div class="ct-m" data-s="${ev.id}">
        ${r ? html`<div class="row ct-m-link"><input id="ct-url" type="hidden" value="${url}">${linkBtns}<span class="muted" id="ct-link-msg" role="status">${linkMsg || (r.open ? "" : t("ct.closedTag"))}</span></div>
          ${plist(s, true)}
          <details class="ct-fold" id="ct-add" ${raw(addOpen ? "open" : "")}><summary>${t("ct.addOrg")}</summary>${joinForm("org", { name: "", club: "" }, { code: D.event.clubCode, name: D.org?.name || D.event.club })}</details>` : ""}
        <details class="ct-fold" id="ct-fold-set" ${raw(setOpen ? "open" : "")}><summary>${t("ct.o.set.short")}</summary>${form}${slugRow}${passRow}</details>
      </div>`
      : html`<div class="stack ct-wrap">
      <section class="pub-state ${r ? (r.open ? "on" : "off") : "none"}" role="status">
        <span class="pub-dot" aria-hidden="true"></span>
        <div class="pub-text"><b>${t(r ? (r.open ? "ct.st.open" : "ct.st.closed") : "ct.st.none")}</b>
          <span class="muted">${r ? (r.open ? tn("ct.st.open.n", r.people.length, { n: r.people.length }) : t("ct.st.closed.hint")) : t("ct.st.none.hint")}</span></div>
        ${r ? html`<button type="button" class="btn ${r.open ? "" : "btn-primary"}" id="ct-toggle">${t(r.open ? "ct.st.close" : "ct.st.reopen")}</button>`
          : html`<button type="button" class="btn btn-primary" id="ct-wz">${t("ct.wz.open")}</button>`}</section>
      <section class="card"><div class="card-head"><h2>${t("ct.o.set.title")}</h2></div><div class="card-body">
        <p class="muted ct-o-lede">${t(r ? "ct.o.lede" : "ct.o.lede.new")}</p>${form}</div></section>
      ${r ? html`
      <section class="card ct-link"><div class="card-head"><h2>${t(`${lk}.title`)}</h2></div><div class="card-body">
        <p class="muted">${t(r.open ? `${lk}.lede` : "ct.o.closed")}</p>
        <div class="row mg-share"><input id="ct-url" type="hidden" value="${url}"><b class="ct-urltext">${url}</b>${linkBtns}
          ${D.clubLink?.slug ? "" : html`<button class="btn btn-sm" type="button" id="ct-renew" title="${t("ct.link.renew.tip")}">${t("ct.link.renew")}</button>`}
          <span class="muted" id="ct-link-msg" role="status">${linkMsg}</span></div>${slugRow}${passRow}</div></section>
      <section class="card" data-s="${ev.id}"><div class="card-body ct-body">
        ${plist(s, true)}
        <h3>${t("ct.addOrg")}</h3>
        ${joinForm("org", { name: "", club: "" }, { code: D.event.clubCode, name: D.org?.name || D.event.club })}
      </div></section>` : ""}
    </div>`;
    saved = ""; linkMsg = "";
    $("#ct-add", panel)?.addEventListener("toggle", (e) => { addOpen = e.target.open; });
    $("#ct-fold-set", panel)?.addEventListener("toggle", (e) => { setOpen = e.target.open; });
    const f = $("#ct-set", panel);
    bindPoint(f);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const say = (m) => { $("#ct-set-msg", panel).textContent = m; };
      const p = readPoint(f), time = parseTime(f.elements.time.value);
      if (p.error) { say(t(`ct.d.${p.error}.bad`)); f.elements[p.error].focus(); return; }
      if (time === null) { say(t("ct.err.time")); f.elements.time.focus(); return; }
      say(t("ct.saving"));
      try {
        D = await api(`/${ev.id}`, { method: "PUT", body: { open: f.elements.open ? f.elements.open.checked : r ? r.open : true, access: f.elements.access.value, time,
          place: f.elements.place.value, lat: p.lat, lon: p.lon, url: p.url, deadline: f.elements.deadline.value, note: f.elements.note.value } });
        saved = t(r ? "ct.o.saved" : "ct.o.opened");
        if (compact) { setOpen = false; linkMsg = saved; }
        draw();
        panel.dispatchEvent(new CustomEvent("ct:changed", { bubbles: true }));
      } catch (err) { say(errText(err)); }
    });
  }

  /** The club's address as typed in its field, when it is not the one in force. */
  const slugTyped = () => { const v = $("#ct-slug", panel)?.value.trim().toLowerCase(); return v && D.clubLink?.slug && v !== D.clubLink.slug ? v : ""; };
  /** That address saved, after a question: true once it is the club's (the panel drawn again with the new link). */
  async function saveSlug() {
    const slug = slugTyped();
    if (!slug) return false;
    if (!SLUG.test(slug)) { await alertBox(t("ct.err.slug")); return false; }
    if (!(await confirmBox(t("ct.slug.q", { old: D.clubLink.slug, slug }), { ok: t("ct.slug.save") }))) return false;
    try { D.clubLink = (await api(`/${ev.id}/slug`, { method: "POST", body: { slug } })).clubLink; linkMsg = t("ct.link.renewed"); draw(); return true; }
    catch (err) { alertBox(errText(err)); return false; }
  }
  panel.onkeydown = (e) => { if (e.key === "Enter" && e.target.id === "ct-slug") { e.preventDefault(); saveSlug(); } };
  panel.onsubmit = async (e) => {
    const form = e.target.closest("form.ct-join");
    if (!form) return;
    e.preventDefault();
    const next = await submitJoin(form, ev.id);
    if (next) { D.reg = { ...D.reg, ...next }; draw(); $("form.ct-join input[name=name]", panel)?.focus(); }
  };
  // ---- the assistant (owner, 2026-12-03): the sign-up's first setting, step by step, ending with its opening. Shown by itself on
  // this browser's first visit of the tab for this training while the list was never opened; « Annuler » keeps what was typed
  // (saved unopened: `keep`)
  function assistant() {
    const W = { access: D.access || "clubcode", time: "", place: "", lat: null, lon: null, url: "", deadline: "", note: "", ...(D.draft || {}) };
    const keep = async (extra = {}) => {
      const j = await api(`/${ev.id}`, { method: "PUT", body: { ...W, ...extra } });
      D = j;
      return j;
    };
    const kept = () => keep({ keep: true }).then(() => {}).catch((e) => { throw new Error(errText(e)); });
    const field = (name, label, value, extra = "") => html`<label class="field"><span>${label}</span><input name="${name}" value="${value || ""}" ${raw(extra)}></label>`;
    const card = () => html`<div class="ct-wz-prev"><b>${D.event.name}</b><div>${whenText({ ...W, date: D.event.date })}</div>
      ${W.place || coords(W) ? html`<div>${t("ct.place")} ${[W.place, coords(W)].filter(Boolean).join(" · ")}</div>` : ""}
      ${W.deadline ? html`<div>${t("ct.deadline")} ${W.deadline}</div>` : ""}${W.note ? html`<p>${W.note}</p>` : ""}</div>`;
    let f = null;
    const steps = [
      { key: "when", label: t("ct.wz.s.when"),
        draw: (body) => { body.innerHTML = html`<p class="muted">${t("ct.wz.when.lede")}</p><form class="ct-grid">
          ${field("time", t("ct.d.time"), W.time, 'maxlength="8" inputmode="numeric"')}
          <label class="field"><span>${t("ct.d.deadline")}</span><input name="deadline" maxlength="120" value="${W.deadline || ""}"><small class="muted">${t("ct.d.deadline.hint")}</small></label></form>`; f = $("form", body); },
        check: () => (parseTime(f.elements.time.value) === null ? t("ct.err.time") : null),
        leave: () => { const tm = parseTime(f.elements.time.value); if (tm !== null) W.time = tm; W.deadline = f.elements.deadline.value.trim(); return kept(); } },
      { key: "where", label: t("ct.wz.s.where"),
        draw: (body) => { body.innerHTML = html`<p class="muted">${t("ct.wz.where.lede")}</p><form class="ct-grid">
          <label class="field ct-wide"><span>${t("ct.d.place")}</span><input name="place" maxlength="160" value="${W.place || ""}"></label>
          ${field("gps", t("ct.d.gps"), coords(W), 'maxlength="60"')}${field("url", t("ct.d.url"), W.url, 'maxlength="600" inputmode="url"')}</form>`; f = $("form", body); bindPoint(f); },
        check: () => { const p = readPoint(f); return p.error ? t(`ct.d.${p.error}.bad`) : null; },
        leave: () => { W.place = f.elements.place.value.trim(); const p = readPoint(f); if (!p.error) Object.assign(W, { lat: p.lat, lon: p.lon, url: p.url }); return kept(); } },
      { key: "note", label: t("ct.wz.s.note"),
        draw: (body) => { body.innerHTML = html`<p class="muted">${t("ct.wz.note.lede")}</p>
          <label class="field"><span>${t("ct.d.note")}</span><textarea name="note" maxlength="1500" rows="5" id="ct-wz-note">${W.note || ""}</textarea></label>
          <h3 class="wz-h">${t("ct.wz.preview")}</h3><div id="ct-wz-card">${card()}</div>`;
          $("#ct-wz-note", body).addEventListener("input", (e) => { W.note = e.target.value; $("#ct-wz-card", body).innerHTML = card(); }); },
        leave: () => { W.note = ($("#ct-wz-note", panel)?.value || "").trim(); return kept(); } },
      { key: "open", label: t("ct.wz.s.open"),
        draw: (body) => { body.innerHTML = html`<p class="muted">${t("ct.wz.open.lede")}</p>${summary([
          [t("ct.d.time"), W.time, 0], [t("ct.d.deadline"), W.deadline, 0],
          [t("ct.d.place"), [W.place, coords(W)].filter(Boolean).join(" · "), 1], [t("ct.d.url"), W.url, 1],
          [t("ct.d.note"), W.note, 2]])}
          <p class="muted">${t("ui.colon", { a: t("ct.d.access") })} ${t(`ct.acc.${W.access}.tip`)}. ${t("ct.acc.where")}</p>`; },
        actions: [{ label: t("ct.o.openBtn"), primary: true, run: async () => {
          try { await keep({ open: true }); } catch (e) { return errText(e); }
          W.done = true; wz.close(); saved = t("ct.o.opened"); draw(); panel.dispatchEvent(new CustomEvent("ct:changed", { bubbles: true }));
          return null;
        } }] },
    ];
    markSeen(`ct.${ev.id}`);
    const wz = wizard(panel, { title: t("ct.wz.title"), steps, onCancel: () => draw() });
  }

  panel.onclick = async (e) => {
    if (e.target.closest("#ct-wz")) { assistant(); return; }
    const b = e.target.closest("[data-act=leave], [data-act=leave-sel], [data-act=export], #ct-copy, #ct-mail, #ct-renew, #ct-slug-save, #ct-pass-save, #ct-toggle");
    if (!b || !D.reg) return;
    if (b.id === "ct-toggle") {
      const r = D.reg, open = !r.open;
      if (!open && !(await confirmBox(t("ct.st.close.q"), { ok: t("ct.st.close") }))) return;
      b.disabled = true;
      try {
        D = await api(`/${ev.id}`, { method: "PUT", body: { open, access: r.access, time: r.time || "", place: r.place || "", lat: r.lat, lon: r.lon, url: r.url || "",
          deadline: r.deadline || "", note: r.note || "" } });
        draw();
        panel.dispatchEvent(new CustomEvent("ct:changed", { bubbles: true }));
      } catch (err) { b.disabled = false; alertBox(errText(err)); }
      return;
    }
    if (b.dataset.act === "export") {
      try { await exportPeople({ ...D.reg, title: D.event.name, date: D.event.date }); } catch (err) { alertBox(errText(err)); }
      return;
    }
    if (b.id === "ct-pass-save") {
      const pass = $("#ct-pass", panel).value.trim().toLowerCase();
      if (pass === D.pass) return;
      if (!PASS.test(pass)) { alertBox(t("ct.err.pass")); return; }
      if (!(await confirmBox(t("ct.pass.q", { old: D.pass, pass }), { ok: t("ct.pass.save") }))) return;
      try { D.pass = (await api(`/${ev.id}/pass`, { method: "POST", body: { pass } })).pass; linkMsg = t("ct.pass.saved"); draw(); }
      catch (err) { alertBox(errText(err)); }
      return;
    }
    // a new address typed and not yet saved (owner, 2026-11-30: « Copier le lien » gave the old one): saved first, after its
    // question; given up, nothing is copied or mailed
    if (b.id === "ct-mail") {
      if (!slugTyped()) return;
      e.preventDefault();
      if (await saveSlug()) $("#ct-mail", panel)?.click();
      return;
    }
    if (b.id === "ct-copy") {
      if (slugTyped() && !(await saveSlug())) return;
      const inp = $("#ct-url", panel), say = (m) => { $("#ct-link-msg", panel).textContent = m; };
      try { await navigator.clipboard.writeText(inp.value); say(t("ct.link.copied")); }
      catch (err) { if (inp.type !== "hidden") { inp.focus(); inp.select(); say(t("ct.link.select")); } else alertBox(inp.value); }
      return;
    }
    if (b.id === "ct-slug-save") { await saveSlug(); return; }
    if (b.id === "ct-renew") {
      if (!(await confirmBox(t(D.clubLink ? "ct.link.club.renew.q" : "ct.link.renew.q"), { ok: t("ct.link.renew") }))) return;
      try {
        const j = await api(`/${ev.id}/code`, { method: "POST" });
        D.reg.code = j.code;
        if (j.clubLink) D.clubLink = j.clubLink;
        linkMsg = t("ct.link.renewed");
        draw();
      }
      catch (err) { alertBox(errText(err)); }
      return;
    }
    const next = b.dataset.act === "leave-sel" ? await leaveMany({ id: ev.id }, selected(b.closest(".ct-plist"))) : await leave({ ...D.reg, id: ev.id }, b.dataset.p);
    if (next) { D.reg = { ...D.reg, ...next }; draw(); panel.dispatchEvent(new CustomEvent("ct:changed", { bubbles: true })); }
  };
  if (!compact && !D.reg && !seen(`ct.${ev.id}`)) assistant(); else draw();
  // what the runners (or a team-mate) change shows here by itself: asked every few seconds whether the list changed; the names
  // alone are put in place — what is being typed stays —, the whole panel only when its settings changed elsewhere
  const SET = ["open", "access", "time", "place", "lat", "lon", "url", "deadline", "note"];
  const timer = setInterval(async () => {
    if (!panel.isConnected) return clearInterval(timer);
    if (document.hidden || !D.reg) return;
    try {
      if ((await api(`/${ev.id}/stamp`)).v === D.reg.v) return;
      const F = await api(`/${ev.id}`), was = D.reg;
      if (!F.reg || !panel.isConnected) return;
      const a = document.activeElement, typing = panel.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox";
      D = F;
      if (!typing && !slugTyped() && SET.some((k) => was[k] !== F.reg[k])) draw();
      else swapPlist(panel, { ...F.reg, title: F.event.name, date: F.event.date }, true);
      panel.dispatchEvent(new CustomEvent("ct:changed", { bubbles: true }));
    } catch (e) { /* the next round */ }
  }, LIVE_MS);
}

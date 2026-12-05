// Orga › an event's « Annonce » tab (owner, 2026-12-05): the race announcement French organisers publish before every
// competition, written in an assistant — prefilled from what Ozimut knows (the event, France's calendar: the officials, the
// signposting, the contact, the online entries and their circuits) — and downloaded as a Word or PDF file made in the browser
// (../annonce.js). What is typed is kept with the event (GET|PUT /api/events/<id>/annonce), its logos inside, resized here.
import { html, raw, $, $$ } from "../util.js";
import { t, loadArea } from "../i18n.js";
import { alertBox } from "../askbox.js";
import { wizard, seen, markSeen } from "../wizard.js";
import { empty, prefill, previewHtml, docxBlob, pdfBlob, save } from "../annonce.js";

const api = async (id, body) => {
  const r = await fetch(`api/events/${encodeURIComponent(id)}/annonce`, { method: body ? "PUT" : "GET", credentials: "same-origin", cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify({ annonce: body }) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || r.status });
  return j;
};
const errText = (e) => (e.code === "too large" ? t("ann.err.large") : t("ann.err.save", { e: e.message || "" }));

/** A logo chosen on the device, as a PNG (or a JPEG for a photograph) of 800 px at most: { data, w, h }. */
async function logoOf(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const jpeg = /jpe?g/i.test(file.type);
    return { data: c.toDataURL(jpeg ? "image/jpeg" : "image/png", 0.9), w, h };
  } finally { URL.revokeObjectURL(url); }
}

const fileName = (a, ext) => `${t("ann.file")} ${a.title || ""} ${a.date || ""}`.trim().replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "_") + `.${ext}`;

/** The tab. D: the event as /api/events/<id> gives it; race: { e: France's calendar row, if any }. */
export async function render(panel, D, race) {
  await loadArea("annonce");
  const ev = D.event;
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let a, stored = true;
  try { a = (await api(ev.id)).annonce; } catch (e) { panel.innerHTML = html`<div class="card"><div class="empty">${errText(e)}</div></div>`; return; }
  if (!a) {
    stored = false;
    let courses = [];
    if (!race?.e?.reg?.circuits?.length && ev.analysis) {
      const r = await fetch(`api/analyses/${encodeURIComponent(ev.analysis)}`, { credentials: "same-origin", cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      courses = (r?.analysis?.courses || r?.courses || []).map((c) => ({ name: c.name }));
    }
    a = prefill(ev, race?.e || null, courses);
  }
  a = { ...empty(), ...a };
  const keep = async () => { const r = await api(ev.id, a); a.updated = r.updated; stored = true; };

  function page() {
    panel.innerHTML = html`<section class="card"><div class="card-body ann-bar">
        <div><b>${t("ann.title")}</b><div class="muted">${t(stored ? "ann.lede.saved" : "ann.lede.new")}</div></div>
        <span class="mg-acts"><button type="button" class="btn" id="ann-wz">${t("ann.edit")}</button>
          <button type="button" class="btn btn-primary" id="ann-docx">${t("ann.docx")}</button>
          <button type="button" class="btn btn-primary" id="ann-pdf">${t("ann.pdf")}</button></span></div></section>
      <div class="ann-paper">${raw(previewHtml(a))}</div>`;
    $("#ann-wz", panel).addEventListener("click", () => assistant(0));
    $("#ann-docx", panel).addEventListener("click", (e) => dl(e.currentTarget, "docx"));
    $("#ann-pdf", panel).addEventListener("click", (e) => dl(e.currentTarget, "pdf"));
  }
  async function dl(b, ext) {
    b.disabled = true;
    try { save(await (ext === "pdf" ? pdfBlob(a) : docxBlob(a)), fileName(a, ext)); }
    catch (e) { alertBox(t("ann.err.make", { e: e.message || String(e) })); }
    finally { b.disabled = false; }
  }

  // ---- the assistant ------------------------------------------------------------------------------------------------------
  const field = (k, label, v, { type = "text", wide, hint } = {}) => html`<label class="field ${wide ? "ann-wide" : ""}"><span>${label}</span>
    ${type === "area" ? html`<textarea data-k="${k}" rows="5">${v || ""}</textarea>` : html`<input type="${type}" data-k="${k}" value="${v || ""}">`}
    ${hint ? html`<small class="muted">${hint}</small>` : ""}</label>`;
  const get = (k) => k.split(".").reduce((o, p) => o?.[p], a);
  const set = (k, v) => { const ps = k.split("."), last = ps.pop(); ps.reduce((o, p) => o[p], a)[last] = v; };
  const F = (k, label, opts) => field(k, label, get(k), opts);
  const readFields = (body) => { for (const el of $$("[data-k]", body)) set(el.dataset.k, el.type === "checkbox" ? el.checked : el.value.trim()); };
  const grid = (...xs) => html`<div class="ann-grid">${xs}</div>`;

  /** An image field: the logo shown, « Choisir » and « Retirer ». */
  const logoBox = (img, id) => html`<div class="ann-logobox">${img ? html`<img src="${img.data}" alt="">` : html`<span class="muted">${t("ann.logo.none")}</span>`}
    <label class="btn btn-sm">${t(img ? "ann.logo.change" : "ann.logo.pick")}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="${id}" hidden></label>
    ${img ? html`<button type="button" class="btn btn-sm" data-rm="${id}">${t("ann.logo.remove")}</button>` : ""}</div>`;

  function assistant(start) {
    let W;
    const steps = [
      { key: "race", label: t("ann.st.race"), draw(body) {
        body.innerHTML = html`<p class="muted">${t("ann.st.race.lede")}</p>${grid(F("level", t("ann.f.level"), { hint: t("ann.f.level.hint") }), F("title", t("ann.f.title")),
          F("date", t("ann.f.date"), { type: "date" }), F("place", t("ann.f.place")))}
          <label class="field"><span>${t("ann.f.cn")}</span><select data-k="cn"><option value="">—</option>
            <option value="yes" ${raw(a.cn === "yes" ? "selected" : "")}>${t("ann.f.cn.yes")}</option><option value="no" ${raw(a.cn === "no" ? "selected" : "")}>${t("ann.f.cn.no")}</option></select></label>
          <div class="field"><span>${t("ann.f.logo")}</span><div id="ann-orglogo">${logoBox(a.logos.org, "ann-orgfile")}</div></div>`;
        const bind = () => {
          $("#ann-orgfile", body)?.addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; a.logos.org = await logoOf(f).catch(() => null); $("#ann-orglogo", body).innerHTML = logoBox(a.logos.org, "ann-orgfile"); bind(); });
          $("[data-rm]", body)?.addEventListener("click", () => { a.logos.org = null; $("#ann-orglogo", body).innerHTML = logoBox(null, "ann-orgfile"); bind(); });
        };
        bind();
      }, check: () => (a.title || $("[data-k=title]")?.value.trim() ? null : t("ann.err.title")),
        leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "org", label: t("ann.st.org"), draw(body) {
        const rows = () => a.roles.map((r, i) => html`<div class="ann-row" data-i="${i}"><input class="ann-rl" value="${r.label}" aria-label="${t("ann.f.roleLabel")}">
          <input class="ann-rn" value="${r.name}" aria-label="${t("ann.f.roleName")}"><button type="button" class="btn btn-sm" data-del="${i}" title="${t("ann.row.del")}">✕</button></div>`);
        const draw = () => {
          body.innerHTML = html`<p class="muted">${t("ann.st.org.lede")}</p>${F("org", t("ann.f.org"), { wide: true })}
            <div class="ann-rows"><div class="ann-rowhead"><span>${t("ann.f.roleLabel")}</span><span>${t("ann.f.roleName")}</span></div>${rows()}</div>
            <button type="button" class="btn btn-sm" id="ann-addrole">+ ${t("ann.row.add")}</button>`;
          $("#ann-addrole", body).addEventListener("click", () => { readRoles(body); a.roles.push({ label: "", name: "" }); draw(); });
          $$("[data-del]", body).forEach((b) => b.addEventListener("click", () => { readRoles(body); a.roles.splice(Number(b.dataset.del), 1); draw(); }));
        };
        draw();
      }, leave: async () => { const b = $(".wz-body", panel); readFields(b); readRoles(b); await keep(); } },
      { key: "map", label: t("ann.st.map"), draw(body) {
        body.innerHTML = html`${grid(F("map.name", t("ann.l.mapName")), F("map.scale", t("ann.l.scale")), F("map.survey", t("ann.l.survey")),
          F("map.mapper", t("ann.l.mapper")), F("map.equi", t("ann.l.equi")), F("map.terrain", t("ann.l.terrain")))}`;
      }, leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "access", label: t("ann.st.access"), draw(body) {
        body.innerHTML = html`${grid(F("access.signs", t("ann.l.signs")), F("access.gps", t("ann.l.gps"), { hint: t("ann.f.gps.hint") }))}
          ${F("access.parkings", t("ann.f.parkings"), { type: "area", wide: true })}
          ${grid(F("access.toStart", t("ann.l.toStart")), F("access.fromFinish", t("ann.l.fromFinish")),
            F("times.reception", t("ann.l.reception")), F("times.start", t("ann.l.start")), F("times.close", t("ann.l.close")))}`;
      }, leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "circuits", label: t("ann.st.circuits"), draw(body) {
        const draw = () => {
          body.innerHTML = html`${grid(F("circuits.comp", t("ann.l.comp")), F("circuits.disc", t("ann.l.disc")))}
            <div class="table-wrap"><table class="data compact ann-ctable"><thead><tr><th>${t("ann.c.name")}</th><th>${t("ann.c.length")}</th><th>${t("ann.c.climb")}</th><th>${t("ann.c.controls")}</th><th></th></tr></thead>
              <tbody>${a.circuits.rows.map((r, i) => html`<tr data-i="${i}">${["name", "length", "climb", "controls"].map((k) => html`<td><input data-c="${k}" value="${r[k] || ""}"></td>`)}
                <td><button type="button" class="btn btn-sm" data-del="${i}" title="${t("ann.row.del")}">✕</button></td></tr>`)}</tbody></table></div>
            <button type="button" class="btn btn-sm" id="ann-addc">+ ${t("ann.c.add")}</button>
            ${F("circuits.note", t("ann.f.cnote"), { type: "area", wide: true })}`;
          $("#ann-addc", body).addEventListener("click", () => { readCircuits(body); a.circuits.rows.push({ name: "", length: "", climb: "", controls: "" }); draw(); });
          $$("[data-del]", body).forEach((b) => b.addEventListener("click", () => { readCircuits(body); a.circuits.rows.splice(Number(b.dataset.del), 1); draw(); }));
        };
        draw();
      }, leave: async () => { const b = $(".wz-body", panel); readFields(b); readCircuits(b); await keep(); } },
      { key: "money", label: t("ann.st.money"), draw(body) {
        body.innerHTML = html`<p class="muted">${t("ann.st.money.lede")}</p>${F("prices", t("ann.s.prices"), { type: "area", wide: true })}${F("entries", t("ann.s.entries"), { type: "area", wide: true })}`;
      }, leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "more", label: t("ann.st.more"), draw(body) {
        body.innerHTML = html`${F("results", t("ann.s.results"), { type: "area", wide: true })}${F("services", t("ann.s.services"), { type: "area", wide: true })}
          ${grid(F("contact.name", t("ann.f.cname")), F("contact.email", t("ann.f.cemail"), { type: "email" }), F("contact.phone", t("ann.f.cphone")))}`;
      }, leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "rules", label: t("ann.st.rules"), draw(body) {
        const draw = () => {
          body.innerHTML = html`<p class="muted">${t("ann.st.rules.lede")}</p>${F("rules", t("ann.s.rules"), { type: "area", wide: true })}${F("extra", t("ann.s.extra"), { type: "area", wide: true })}
            <div class="field"><span>${t("ann.f.partners")}</span><small class="muted">${t("ann.f.partners.hint")}</small>
              <div class="ann-partners-edit">${a.logos.partners.map((l, i) => html`<span class="ann-plogo"><img src="${l.data}" alt=""><button type="button" class="btn btn-sm" data-pdel="${i}" title="${t("ann.logo.remove")}">✕</button></span>`)}
              <label class="btn btn-sm">+ ${t("ann.logo.add")}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="ann-pfile" multiple hidden></label></div></div>`;
          $("#ann-pfile", body).addEventListener("change", async (e) => {
            readFields(body);
            for (const f of [...e.target.files].slice(0, 12 - a.logos.partners.length)) { const l = await logoOf(f).catch(() => null); if (l) a.logos.partners.push(l); }
            draw();
          });
          $$("[data-pdel]", body).forEach((b) => b.addEventListener("click", () => { readFields(body); a.logos.partners.splice(Number(b.dataset.pdel), 1); draw(); }));
        };
        draw();
      }, leave: async () => { readFields($(".wz-body", panel)); await keep(); } },
      { key: "check", label: t("ann.st.check"), draw(body) {
        body.innerHTML = html`<p class="muted">${t("ann.st.check.lede")}</p><div class="ann-paper">${raw(previewHtml(a))}</div>`;
      }, actions: [
        { label: t("ann.docx"), run: async () => { save(await docxBlob(a), fileName(a, "docx")); return null; } },
        { label: t("ann.pdf"), run: async () => { save(await pdfBlob(a), fileName(a, "pdf")); return null; } },
        { label: t("ann.done"), primary: true, run: async () => { await keep(); W.close(); page(); return null; } }] },
    ];
    panel.innerHTML = html`<div id="ann-wzhost"></div>`;
    W = wizard($("#ann-wzhost", panel), { title: t("ann.wz.title"), steps, start, onCancel: () => page() });
  }
  function readRoles(body) {
    a.roles = $$(".ann-row", body).map((r) => ({ label: $(".ann-rl", r).value.trim(), name: $(".ann-rn", r).value.trim() }));
  }
  function readCircuits(body) {
    a.circuits.rows = $$(".ann-ctable tbody tr", body).map((tr) => Object.fromEntries(["name", "length", "climb", "controls"].map((k) => [k, $(`[data-c=${k}]`, tr).value.trim()])));
  }

  // the assistant on this browser's first visit of the tab for this event, while nothing is kept
  if (!stored && !seen(`ann.${ev.id}`)) { markSeen(`ann.${ev.id}`); assistant(0); }
  else page();
}

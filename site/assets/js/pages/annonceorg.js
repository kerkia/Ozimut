// Orga › an event's « Annonce » tab (owner, 2026-12-05): the race announcement French organisers publish before every
// competition, on FFCO's template (../annonce.js), written in an assistant — prefilled from what Ozimut knows (the event,
// France's calendar: the officials, the signposting, the contact, the online entries and their circuits) — and downloaded as a
// Word or PDF file made in the browser. Each short field says how it will print (« Sur l'annonce : Échelle : 1/10000 »), its
// unit beside it, and is checked as typed; the long ones take bold, italic, underline, a colour, a size, a frame. What is
// typed is kept with the event (GET|PUT /api/events/<id>/annonce), its logos inside, resized here.
import { html, raw, $, $$ } from "../util.js";
import { t, loadArea } from "../i18n.js";
import { alertBox, confirmBox } from "../askbox.js";
import { wizard, seen, markSeen } from "../wizard.js";
import { richField } from "../richtext.js";
import { FONTSOURCE } from "../vendor.js";
import { upgrade, prefill, defaults, previewInto, docxBlob, pdfBlob, save, FIELDS, KINDS, LEVELS, COLORS, SIZES, shown, check, crossChecks, LOGO_FFCO, LOGO_COPIED } from "../annonce.js";

const api = async (id, body) => {
  const r = await fetch(`api/events/${encodeURIComponent(id)}/annonce`, { method: body ? "PUT" : "GET", credentials: "same-origin", cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify({ annonce: body }) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || r.status });
  return j;
};
const errText = (e) => (e.code === "too large" ? t("ann.err.large") : t("ann.err.save", { e: e.message || "" }));

/** A logo chosen on the device, as a PNG (or a JPEG for a photograph) of 800 px at most: { data, w, h }. */
async function logoOf(file, max = 800) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const jpeg = /jpe?g/i.test(file.type);
    return { data: c.toDataURL(jpeg ? "image/jpeg" : "image/png", 0.9), w, h };
  } finally { URL.revokeObjectURL(url); }
}

const fileName = (a, ext) => `${t("ann.file")} ${a.title || ""} ${a.date || ""}`.trim().replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, "_") + `.${ext}`;
// the template's font in the editors too (Carlito: Calibri's metrics)
let fontsOn = false;
const useFont = () => {
  if (fontsOn) return;
  fontsOn = true;
  // declared here with the .woff files the site keeps (fontsource's own CSS names .woff2 files first, which are not vendored)
  const st = document.createElement("style");
  st.textContent = [[400, "normal"], [700, "normal"], [400, "italic"], [700, "italic"]].map(([w, i]) => ["latin"].map((sub) =>
    `@font-face{font-family:Carlito;font-weight:${w};font-style:${i};src:url(${FONTSOURCE}/carlito@5.3.0/files/carlito-${sub}-${w}-${i}.woff) format("woff")}`).join("")).join("");
  document.head.appendChild(st);
};

/** The tab. D: the event as /api/events/<id> gives it; race: { e: France's calendar row, if any }. */
export async function render(panel, D, race) {
  await loadArea("annonce");
  useFont();
  const ev = D.event;
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let a, stored = true;
  try { a = (await api(ev.id)).annonce; } catch (e) { panel.innerHTML = html`<div class="card"><div class="empty">${errText(e)}</div></div>`; return; }
  if (!a) {
    stored = false;
    let courses = [];
    // the figures the course setting tied to the event handed over (Compoz, owner 2026-12-09): its courses, lengths, climbs, controls
    const tr = await fetch(`api/tracer?event=${encodeURIComponent(ev.id)}`, { credentials: "same-origin", cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const given = (tr?.events || []).map((x) => x.released?.params?.data?.courses).find((c) => c?.length);
    if (given) courses = given.map((c) => ({ name: c.name, length: c.length, climb: c.climb, controls: c.controls }));
    if (!courses.length && !race?.e?.reg?.circuits?.length && ev.analysis) {
      const r = await fetch(`api/analyses/${encodeURIComponent(ev.analysis)}`, { credentials: "same-origin", cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      courses = (r?.analysis?.courses || r?.courses || []).map((c) => ({ name: c.name }));
    }
    a = prefill(ev, race?.e || null, courses);
    // the template's rules and logos to start from
    const d = await defaults().catch(() => null);
    if (d) { a.rules = d.rules; a.logos.partners = d.partners; }
  }
  a = upgrade(a);
  const keep = async () => { const r = await api(ev.id, a); a.updated = r.updated; stored = true; };

  function page() {
    panel.innerHTML = html`<section class="card"><div class="card-body ann-bar">
        <div><b>${t("ann.title")}</b><div class="muted">${t(stored ? "ann.lede.saved" : "ann.lede.new")}</div></div>
        <span class="mg-acts"><button type="button" class="btn" id="ann-wz">${t("ann.edit")}</button>
          <button type="button" class="btn btn-primary" id="ann-docx">${t("ann.docx")}</button>
          <button type="button" class="btn btn-primary" id="ann-pdf">${t("ann.pdf")}</button></span></div></section>
      <div class="ann-paper" id="ann-pv"><div class="boot"><div class="spinner"></div></div></div>`;
    $("#ann-wz", panel).addEventListener("click", () => assistant(0));
    $("#ann-docx", panel).addEventListener("click", (e) => dl(e.currentTarget, "docx"));
    $("#ann-pdf", panel).addEventListener("click", (e) => dl(e.currentTarget, "pdf"));
    previewInto($("#ann-pv", panel), a).catch((e) => { $("#ann-pv", panel).innerHTML = html`<div class="empty">${t("ann.err.make", { e: e.message || String(e) })}</div>`; });
  }
  async function dl(b, ext) {
    b.disabled = true;
    try { save(await (ext === "pdf" ? pdfBlob(a) : docxBlob(a)), fileName(a, ext)); }
    catch (e) { alertBox(t("ann.err.make", { e: e.message || String(e) })); }
    finally { b.disabled = false; }
  }

  // ---- the fields ---------------------------------------------------------------------------------------------------------
  const get = (k) => k.split(".").reduce((o, p) => o?.[p], a);
  const set = (k, v) => { const ps = k.split("."), last = ps.pop(); ps.reduce((o, p) => o[p], a)[last] = v; };
  /** A short field: its label, the field with its unit, and how it will print (or what is wrong with it). `fk` names its kind
   *  in FIELDS when the field is one of a list (a parking's distance); `show` the label it prints under, if not `label`. */
  const F = (k, label, { fk, show, hint, wide } = {}) => {
    const f = FIELDS[fk || k] || {}, K = KINDS[f.kind || "text"] || {}, v = get(k) ?? "";
    return html`<label class="field ann-f ${wide ? "ann-wide" : ""}"><span>${label}${f.req ? " *" : ""}</span>
      <span class="ann-in">${f.prefix ? html`<i>${f.prefix}</i>` : ""}<input data-k="${k}" ${raw(fk ? `data-fk="${fk}"` : "")} type="${K.type || "text"}" ${raw(K.input ? `inputmode="${K.input}"` : "")} placeholder="${K.ph || ""}" value="${v}">${f.unit ? html`<i>${f.unit}</i>` : ""}</span>
      ${hint ? html`<small class="muted">${hint}</small>` : ""}<small class="ann-out" data-out data-show="${show ?? label}"></small></label>`;
  };
  /** The line under a field: how it prints, or what is wrong. */
  const out = (el) => {
    const k = el.dataset.k, fk = el.dataset.fk || k, v = el.value, c = check(fk, v), o = el.closest(".ann-f")?.querySelector("[data-out]");
    el.classList.toggle("ann-bad", !!c.err);
    el.title = c.err || c.warn || "";
    if (!o) return c;
    const p = shown(fk, v);
    o.className = `ann-out${c.err ? " bad" : c.warn ? " warn" : ""}`;
    o.innerHTML = c.err ? html`⚠ ${c.err}` : String(v).trim() ? html`${t("ann.out")} <b>${t("ui.colon", { a: o.dataset.show })}</b> ${p || v}${c.warn ? html` — ${c.warn}` : ""}` : "";
    return c;
  };
  const bindFields = (body) => {
    for (const el of $$("input[data-k]", body)) { out(el); el.addEventListener("input", () => out(el)); el.addEventListener("change", () => out(el)); }
  };
  const readFields = (body) => { for (const el of $$("[data-k]", body)) set(el.dataset.k, el.type === "checkbox" ? el.checked : el.value.trim()); };
  /** The step's fields that cannot be printed: the first one's sentence, else null. */
  const badField = (body) => {
    for (const el of $$("input[data-k]", body)) {
      const c = out(el);
      if (c.err) { el.focus(); const lab = el.closest(".ann-f")?.querySelector("span")?.textContent || el.closest("tr")?.dataset.name || ""; return t("ann.err.field", { f: lab.replace(/\s*\*$/, ""), e: c.err }); }
    }
    return null;
  };
  const grid = (...xs) => html`<div class="ann-grid">${xs}</div>`;
  const rich = {};
  /** A long field: the rich editor. */
  const R = (k, label, hint) => html`<div class="field ann-wide"><span>${label}</span>${hint ? html`<small class="muted">${hint}</small>` : ""}<div data-rich="${k}"></div></div>`;
  const mountRich = (body) => { for (const el of $$("[data-rich]", body)) rich[el.dataset.rich] = richField(el, get(el.dataset.rich), { colors: COLORS, sizes: SIZES, onImage: (f) => logoOf(f, 500) }); };
  const readRich = (body) => { for (const el of $$("[data-rich]", body)) set(el.dataset.rich, rich[el.dataset.rich].get()); };
  const leaveAll = async () => { const b = $(".wz-body", panel); readFields(b); readRich(b); await keep(); };
  const checkAll = (step) => () => { const b = $(".wz-body", panel), e = badField(b); if (e) return e; readFields(b); const x = crossChecks(a).find((c) => c.step === step && c.err); return x ? x.text : null; };
  const crossLine = (body, step) => { readFields(body); $("#ann-x", body).innerHTML = crossChecks(a).filter((c) => c.step === step).map((c) => html`<p class="ann-out ${c.err ? "bad" : "warn"}">⚠ ${c.text}</p>`).join(""); };

  /** An image field: the logo shown, « Choisir » and « Retirer ». */
  const logoBox = (img, id) => html`<div class="ann-logobox">${img ? html`<img src="${img.data}" alt="">` : html`<span class="muted">${t("ann.logo.none")}</span>`}
    <label class="btn btn-sm">${t(img ? "ann.logo.change" : "ann.logo.pick")}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" id="${id}" hidden></label>
    ${img ? html`<button type="button" class="btn btn-sm" data-rm="${id}">${t("ann.logo.remove")}</button>` : ""}</div>`;

  function assistant(start) {
    let W;
    const steps = [
      { key: "race", label: t("ann.st.race"), draw(body) {
        body.innerHTML = html`<p class="muted">${t("ann.st.race.lede")}</p>
          ${grid(html`<label class="field"><span>${t("ann.f.level")}</span><select data-k="level"><option value="">${t("ann.level.none")}</option>
              ${LEVELS.map((l) => html`<option value="${l}" ${raw(a.level === l ? "selected" : "")}>${t(`ann.level.${l}`)}</option>`)}</select>
              <small class="muted">${t("ann.f.level.hint")}</small></label>`,
            F("title", t("ann.f.title")), F("date", t("ann.f.date")), F("place", t("ann.f.place")))}
          <label class="field"><span>${t("ann.f.cn")}</span><select data-k="cn"><option value="">—</option>
            <option value="yes" ${raw(a.cn === "yes" ? "selected" : "")}>${t("ann.f.cn.yes")}</option><option value="no" ${raw(a.cn === "no" ? "selected" : "")}>${t("ann.f.cn.no")}</option></select></label>
          <div class="field ann-wide"><span>${t("ann.f.logos")}</span><small class="muted">${t("ann.f.logos.hint")}</small>
            <div class="ann-fedlogos">
              <label class="ann-fedlogo"><input type="checkbox" id="ann-disc" ${raw(a.logos.disc ? "checked" : "")}><img src="${LOGO_COPIED}" alt=""><span>${t("ann.f.logo.disc")}</span></label>
              <label class="ann-fedlogo"><input type="checkbox" id="ann-ffco" ${raw(a.logos.ffco ? "checked" : "")}><img src="${LOGO_FFCO}" alt=""><span>${t("ann.f.logo.ffco")}</span></label></div></div>
          <div class="field"><span>${t("ann.f.logo")}</span><div id="ann-orglogo">${logoBox(a.logos.org, "ann-orgfile")}</div></div>`;
        bindFields(body);
        const bind = () => {
          $("#ann-orgfile", body)?.addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; a.logos.org = await logoOf(f).catch(() => null); $("#ann-orglogo", body).innerHTML = logoBox(a.logos.org, "ann-orgfile"); bind(); });
          $("[data-rm]", body)?.addEventListener("click", () => { a.logos.org = null; $("#ann-orglogo", body).innerHTML = logoBox(null, "ann-orgfile"); bind(); });
        };
        bind();
      }, check: checkAll("race"),
        leave: async () => { const b = $(".wz-body", panel); a.logos.ffco = $("#ann-ffco", b).checked; a.logos.disc = $("#ann-disc", b).checked; await leaveAll(); } },
      { key: "org", label: t("ann.st.org"), draw(body) {
        const draw = () => {
          body.innerHTML = html`<p class="muted">${t("ann.st.org.lede")}</p>${F("org", t("ann.f.org"), { wide: true, show: t("ann.l.org") })}
            <div class="ann-rows"><div class="ann-rowhead"><span>${t("ann.f.roleLabel")}</span><span>${t("ann.f.roleName")}</span></div>
            ${a.roles.map((r, i) => html`<div class="ann-row"><input class="ann-rl" value="${r.label}" aria-label="${t("ann.f.roleLabel")}">
              <input class="ann-rn" value="${r.name}" aria-label="${t("ann.f.roleName")}"><button type="button" class="btn btn-sm" data-del="${i}" title="${t("ann.row.del")}">✕</button></div>`)}</div>
            <button type="button" class="btn btn-sm" id="ann-addrole">+ ${t("ann.row.add")}</button>`;
          bindFields(body);
          $("#ann-addrole", body).addEventListener("click", () => { readRoles(body); readFields(body); a.roles.push({ label: "", name: "" }); draw(); });
          $$("[data-del]", body).forEach((b) => b.addEventListener("click", () => { readRoles(body); readFields(body); a.roles.splice(Number(b.dataset.del), 1); draw(); }));
        };
        draw();
      }, leave: async () => { readRoles($(".wz-body", panel)); await leaveAll(); } },
      { key: "map", label: t("ann.st.map"), draw(body) {
        body.innerHTML = grid(F("map.name", t("ann.l.mapName")), F("map.scale", t("ann.l.scale")), F("map.survey", t("ann.l.survey")),
          F("map.equi", t("ann.l.equi")), F("map.mapper", t("ann.l.mapper")), F("map.update", t("ann.f.update"), { show: t("ann.l.mapper") }), F("map.terrain", t("ann.l.terrain")));
        bindFields(body);
      }, check: checkAll("map"), leave: leaveAll },
      { key: "access", label: t("ann.st.access"), draw(body) {
        const draw = () => {
          body.innerHTML = html`${grid(F("access.signs", t("ann.l.signs")), F("access.gps", t("ann.l.gps"), { hint: t("ann.f.gps.hint") }))}
            <div class="field ann-wide"><span>${t("ann.f.parkings")}</span>
              ${a.access.parkings.map((p, i) => html`<div class="ann-park">${F(`access.parkings.${i}.name`, t("ann.f.parkName"), { show: t("ann.l.parking") })}
                ${F(`access.parkings.${i}.dist`, t("ann.f.parkDist"), { fk: "park.dist", show: t("ann.fmt.park", { p: p.name || t("ann.l.parking") }) })}
                <button type="button" class="btn btn-sm" data-pdel="${i}" title="${t("ann.row.del")}">✕</button></div>`)}
              <button type="button" class="btn btn-sm" id="ann-addpark">+ ${t("ann.f.addPark")}</button></div>
            ${grid(F("access.toStart", t("ann.l.toStart")), F("access.fromFinish", t("ann.l.fromFinish")))}
            <h4 class="ann-h">${t("ann.s.times")}</h4>
            ${grid(F("times.recFrom", t("ann.f.recFrom"), { show: t("ann.l.reception") }), F("times.recTo", t("ann.f.recTo"), { show: t("ann.l.reception") }),
              F("times.startFrom", t("ann.f.startFrom"), { show: t("ann.l.start") }), F("times.startTo", t("ann.f.startTo"), { show: t("ann.l.start") }), F("times.close", t("ann.l.close")))}
            <div id="ann-x"></div>`;
          bindFields(body);
          $("#ann-addpark", body).addEventListener("click", () => { readFields(body); a.access.parkings.push({ name: "", dist: "" }); draw(); });
          $$("[data-pdel]", body).forEach((b) => b.addEventListener("click", () => { readFields(body); a.access.parkings.splice(Number(b.dataset.pdel), 1); draw(); }));
          body.addEventListener("change", () => crossLine(body, "access"));
          crossLine(body, "access");
        };
        draw();
      }, check: checkAll("access"), leave: leaveAll },
      { key: "circuits", label: t("ann.st.circuits"), draw(body) {
        const cell = (i, c) => {
          const fk = `c.${c}`, f = FIELDS[fk] || {}, K = KINDS[f.kind || "text"] || {};
          return html`<td><span class="ann-in"><input data-k="circuits.rows.${i}.${c}" ${raw(c === "name" ? "" : `data-fk="${fk}"`)} ${raw(K.input ? `inputmode="${K.input}"` : "")} value="${a.circuits.rows[i][c] || ""}">${f.unit ? html`<i>${f.unit}</i>` : ""}</span></td>`;
        };
        const draw = () => {
          body.innerHTML = html`${grid(F("circuits.comp", t("ann.l.comp")), F("circuits.disc", t("ann.l.disc")))}
            <div class="table-wrap"><table class="data compact ann-ctable"><thead><tr><th>${t("ann.c.name")}</th><th>${t("ann.c.length")}</th><th>${t("ann.c.climb")}</th><th>${t("ann.c.controls")}</th><th></th></tr></thead>
              <tbody>${a.circuits.rows.map((r, i) => html`<tr data-name="${r.name || ""}">${["name", "length", "climb", "controls"].map((c) => cell(i, c))}
                <td><button type="button" class="btn btn-sm" data-del="${i}" title="${t("ann.row.del")}">✕</button></td></tr>`)}</tbody></table></div>
            <p class="ann-out" id="ann-crow"></p>
            <button type="button" class="btn btn-sm" id="ann-addc">+ ${t("ann.c.add")}</button>
            ${R("circuits.note", t("ann.f.cnote"))}<div id="ann-x"></div>`;
          bindFields(body);
          mountRich(body);
          // how the row being typed in prints in the table
          const rowLine = (tr) => {
            const i = $$(".ann-ctable tbody tr", body).indexOf(tr), v = (c) => $(`[data-k="circuits.rows.${i}.${c}"]`, tr).value;
            const cells = ["length", "climb", "controls"].map((c) => (check(`c.${c}`, v(c)).err ? "⚠" : shown(`c.${c}`, v(c)) || "—"));
            $("#ann-crow", body).innerHTML = html`${t("ann.out")} <b>${v("name")}</b> · ${t("ann.c.length")} ${cells[0]} · ${t("ann.c.climb")} ${cells[1]} · ${t("ann.c.controls")} ${cells[2]}`;
          };
          body.addEventListener("input", (e) => { const tr = e.target.closest(".ann-ctable tbody tr"); if (tr) rowLine(tr); });
          body.addEventListener("focusin", (e) => { const tr = e.target.closest(".ann-ctable tbody tr"); if (tr) rowLine(tr); });
          $("#ann-addc", body).addEventListener("click", () => { readFields(body); readRich(body); a.circuits.rows.push({ name: "", length: "", climb: "", controls: "" }); draw(); });
          $$("[data-del]", body).forEach((b) => b.addEventListener("click", () => { readFields(body); readRich(body); a.circuits.rows.splice(Number(b.dataset.del), 1); draw(); }));
          body.addEventListener("change", () => crossLine(body, "circuits"));
          crossLine(body, "circuits");
        };
        draw();
      }, check: checkAll("circuits"), leave: leaveAll },
      { key: "money", label: t("ann.st.money"), draw(body) {
        body.innerHTML = html`<h4 class="ann-h">${t("ann.s.prices")}</h4>${R("prices.text", t("ann.f.prices"), t("ann.f.prices.hint"))}
          ${grid(F("prices.chip", t("ann.l.chip")), F("prices.chipNote", t("ann.f.chipNote"), { show: t("ann.l.chip") }))}
          <h4 class="ann-h">${t("ann.s.entries")}</h4>
          ${grid(F("entries.url", t("ann.f.entriesUrl"), { show: t("ann.f.entriesUrl") }), F("entries.until", t("ann.f.until")), F("entries.untilTime", t("ann.f.untilTime")))}
          ${R("entries.note", t("ann.f.entriesNote"))}<div id="ann-x"></div>`;
        bindFields(body);
        mountRich(body);
        body.addEventListener("change", () => crossLine(body, "money"));
        crossLine(body, "money");
      }, check: checkAll("money"), leave: leaveAll },
      { key: "more", label: t("ann.st.more"), draw(body) {
        body.innerHTML = html`${R("results", t("ann.s.results"), t("ann.f.results.hint"))}${R("services", t("ann.s.services"))}
          <h4 class="ann-h">${t("ann.s.contact")}</h4>
          ${grid(F("contact.name", t("ann.f.cname")), F("contact.email", t("ann.f.cemail")), F("contact.phone", t("ann.f.cphone")))}`;
        bindFields(body);
        mountRich(body);
      }, check: checkAll("more"), leave: leaveAll },
      { key: "rules", label: t("ann.st.rules"), draw(body) {
        const draw = () => {
          body.innerHTML = html`<p class="muted">${t("ann.st.rules.lede")}</p>${R("rules", t("ann.s.rules"), t("ann.f.rules.hint"))}
            <button type="button" class="btn btn-sm" id="ann-rreset">${t("ann.f.rules.reset")}</button>
            ${R("extra", t("ann.s.extra"))}`;
          mountRich(body);
          $("#ann-rreset", body).addEventListener("click", async () => {
            if (!await confirmBox(t("ann.f.rules.resetAsk"), { ok: t("ann.f.rules.reset") })) return;
            readRich(body);
            a.rules = (await defaults()).rules;
            draw();
          });
        };
        draw();
      }, leave: leaveAll },
      { key: "partners", label: t("ann.st.partners"), draw(body) {
        const draw = () => {
          const P = a.logos.partners;
          body.innerHTML = html`<p class="muted">${t("ann.f.partners.hint")}</p>
            <div class="ann-drop" id="ann-pdrop">${t("ann.f.partners.drop")}
              <button type="button" class="btn btn-sm btn-primary" id="ann-ppick">+ ${t("ann.logo.add")}</button></div>
            <p class="muted">${t("ann.f.partners.count", { n: String(P.length) })}</p>
            <div class="ann-band">${P.map((l, i) => html`<span class="ann-plogo"><img src="${l.data}" alt="">
              <span class="row"><button type="button" class="btn btn-sm" data-pmove="${i}:-1" title="${t("ann.logo.left")}" ${raw(i ? "" : "disabled")}>‹</button>
              <button type="button" class="btn btn-sm" data-pdel="${i}" title="${t("ann.logo.remove")}">✕</button>
              <button type="button" class="btn btn-sm" data-pmove="${i}:1" title="${t("ann.logo.right")}" ${raw(i < P.length - 1 ? "" : "disabled")}>›</button></span></span>`)}</div>`;
          const add = async (files) => {
            for (const f of [...files].filter((x) => /^image\//.test(x.type)).slice(0, 40 - P.length)) { const l = await logoOf(f, 500).catch(() => null); if (l) P.push(l); }
            draw();
          };
          // « Mes images » (owner, 2026-12-10): the library or a file, through the one picker (imagelib.js)
          $("#ann-ppick", body).addEventListener("click", async () => {
            const IL = await import("../imagelib.js");
            const got = await IL.pick({ multiple: true });
            if (got?.length) add(got.map((g) => new File([g.bytes], g.name, { type: g.type })));
          });
          const drop = $("#ann-pdrop", body);
          drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
          drop.addEventListener("dragleave", () => drop.classList.remove("over"));
          drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); add(e.dataTransfer.files); });
          $$("[data-pdel]", body).forEach((b) => b.addEventListener("click", () => { P.splice(Number(b.dataset.pdel), 1); draw(); }));
          $$("[data-pmove]", body).forEach((b) => b.addEventListener("click", () => { const [i, d] = b.dataset.pmove.split(":").map(Number); [P[i], P[i + d]] = [P[i + d], P[i]]; draw(); }));
        };
        draw();
      }, leave: async () => { await keep(); } },
      { key: "check", label: t("ann.st.check"), draw(body) {
        const x = crossChecks(a);
        body.innerHTML = html`${x.map((c) => html`<p class="ann-out ${c.err ? "bad" : "warn"}">⚠ ${c.text}</p>`)}<div class="ann-paper" id="ann-cpv"><div class="boot"><div class="spinner"></div></div></div>`;
        previewInto($("#ann-cpv", body), a).catch((e) => { $("#ann-cpv", body).innerHTML = html`<div class="empty">${t("ann.err.make", { e: e.message || String(e) })}</div>`; });
      }, actions: [
        { label: t("ann.docx"), run: async () => { save(await docxBlob(a), fileName(a, "docx")); return null; } },
        { label: t("ann.pdf"), run: async () => { save(await pdfBlob(a), fileName(a, "pdf")); return null; } },
        { label: t("ann.done"), primary: true, run: async () => { await keep(); W.close(); page(); return null; } }] },
    ];
    panel.innerHTML = html`<div id="ann-wzhost"></div>`;
    W = wizard($("#ann-wzhost", panel), { title: t("ann.wz.title"), steps, start, open: stored, onCancel: () => page() });
  }
  function readRoles(body) {
    a.roles = $$(".ann-row", body).map((r) => ({ label: $(".ann-rl", r).value.trim(), name: $(".ann-rn", r).value.trim() }));
  }

  // the assistant on this browser's first visit of the tab for this event, while nothing is kept
  if (!stored && !seen(`ann.${ev.id}`)) { markSeen(`ann.${ev.id}`); assistant(0); }
  else page();
}

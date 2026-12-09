// Compoz and the others (owner, 2026-12-09). Course setting is a module of its own: the event's organisers never open it, and its
// map usually comes from a club or a mapper. Here, both hand-overs:
//   - to the event: its owner ties the course setting to an event of Orga (`tieDialog`; accepted by that event's team unless the
//     owner is on it), then its setters hand over, item by item, now or at a day and time, what the organisation needs
//     (`handoverDialog`: the courses' figures, the control codes, the courses for the timing — written into the event's Chronoz —,
//     the print files by a link); never the map, never a control's place (functions/_lib/handover.js);
//   - from the map: the club map or Cartographier map it is set on is followed version by version (`mapNews` on opening,
//     `mapDialog`: what changed near the controls, the update, the version frozen for printing), a map is asked of a club
//     (`requestDialog`), and an error found on the ground goes to the map's mappers (`mapError`).

import * as S from "./store.js";
import * as M from "./model.js";
import * as G from "./geo.js";
import { modal, field } from "./dialogs.js";
import { t, tn, locale } from "./lang.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const when = (iso) => { try { return new Date(iso).toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" }); } catch (e) { return iso || ""; } };
const day = (d) => { try { return new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { dateStyle: "medium" }); } catch (e) { return d || ""; } };
const KNOWN = ["forbidden", "event", "orgmap", "carto", "frozen", "nolink", "org", "too many", "too big", "fields"];
const errOf = (e) => (KNOWN.includes(e?.code) ? t(`trc.ho.err.${e.code.replace(" ", "")}`) : t("trc.ho.err.other", { err: e?.code || e?.message || "" }));
const isSetter = (E) => E.role === "owner" || E.role === "setter";

// ---- the tie to an event of Orga ----------------------------------------------------------------------------------------------
/** The owner ties the course setting to an event (its address, or one of the owner's events), or unties it. */
export async function tieDialog(E) {
  if (E.role !== "owner") { E.toast(t("trc.ho.ownerOnly"), 6000); return; }
  let L;
  try { L = await S.api(`/${E.meta.id}/events`); } catch (e) { E.toast(errOf(e)); return; }
  const tied = L.tied;
  const opts = (L.events || []).map((e) => `<option value="${esc(e.id)}"${tied?.id === e.id ? " selected" : ""}>${esc(e.name)} · ${esc(day(e.date))}${e.mine ? "" : ` · ${esc(t("trc.ho.tie.notMine"))}`}</option>`).join("");
  let untie = false;
  const v = await modal(E, { title: t("trc.ho.tie.title"), ok: t("trc.ho.tie.ok"),
    extra: tied ? `<button type="button" class="btn" data-untie>${esc(t("trc.ho.tie.untie"))}</button>` : "",
    body: `<p>${esc(t("trc.ho.tie.intro"))}</p>
      ${tied ? `<p class="notice${tied.tie === "pending" ? "" : " ok"}">${esc(t(tied.tie === "pending" ? "trc.ho.tie.pending" : "trc.ho.tie.now", { name: tied.name }))}</p>` : ""}
      ${opts ? field(t("trc.ho.tie.pick"), `<select name="ev"><option value="">—</option>${opts}</select>`) : `<p class="tr-hint">${esc(t("trc.ho.tie.noneMine"))}</p>`}
      ${field(t("trc.ho.tie.addr"), `<input name="addr" autocomplete="off">`, t("trc.ho.tie.addrHint"))}`,
    onOpen: (f, done) => f.querySelector("[data-untie]")?.addEventListener("click", () => { untie = true; done({}); }),
    validate: (o) => (untie || o.ev || /[a-z0-9]{6,20}/.test(o.addr || "") ? null : t("trc.ho.tie.need")) });
  if (!v) return;
  const id = untie ? null : v.ev || (/[?&]ev=([a-z0-9]{6,20})/.exec(v.addr || "") || /^\s*([a-z0-9]{6,20})\s*$/.exec(v.addr || "") || [])[1];
  if (!untie && !id) { E.toast(t("trc.ho.tie.need")); return; }
  try {
    const r = await S.api(`/${E.meta.id}`, { method: "PUT", body: { event: id } });
    E.meta = r.event;
    E.toast(untie ? t("trc.ho.tie.untied") : t(r.event.tie === "pending" ? "trc.ho.tie.asked" : "trc.ho.tie.done", { name: r.event.eventName || "" }), 7000);
  } catch (e) { E.toast(e.code === "event" ? t("trc.ho.tie.unknown") : errOf(e), 7000); }
}

// ---- what is handed over to the event -----------------------------------------------------------------------------------------
const ITEMS = ["params", "codes", "timing", "print"];
/** Each item's data, made here from the courses (the server never needs to read them). */
async function dataOf(E, item) {
  const { handoverCourses } = await import("./exports.js");
  const list = handoverCourses(E.ev);
  if (item === "params") return { courses: list.map((c) => ({ name: c.name, kind: c.kind, length: c.length, climb: c.climb, controls: c.codes.length, classes: c.classes })) };
  if (item === "codes") return { courses: list.map((c) => ({ name: c.name, codes: c.codes })) };
  if (item === "timing") return { courses: list.map((c) => ({ name: c.name, length: c.length, climb: c.climb, controls: c.codes.map(Number).filter((n) => n > 0) })),
    classes: list.flatMap((c) => c.classes.map((k) => ({ name: k, course: c.name }))) };
  return null;
}
const pad = (n) => String(n).padStart(2, "0");
const localParts = (iso) => { if (!iso) return ["", ""]; const d = new Date(iso); return [`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(d.getHours())}:${pad(d.getMinutes())}`]; };
/** The setters' hand-over, item by item: not handed over, now, or at a day and time; the print files and their link. */
export async function handoverDialog(E) {
  let H;
  try { H = await S.api(`/${E.meta.id}/handover`); } catch (e) { E.toast(errOf(e)); return; }
  const setter = isSetter(E), items = H.handover.items || {}, now = Date.now();
  const dis = setter ? "" : " disabled";
  const state = (x) => (!x?.at ? t("trc.ho.st.none") : Date.parse(x.at) <= now ? t("trc.ho.st.done", { at: when(x.at) }) : t("trc.ho.st.later", { at: when(x.at) }));
  const stale = (k) => !!items[k]?.at && k !== "print" && (items[k].v || 0) < (E.version || 0);
  const link = (n) => (H.links || []).find((l) => l.n === n)?.url;
  const printBlock = (x) => {
    const files = x?.data?.files || [];
    return `<ul class="tr-ho-files">${files.map((f) => `<li>${esc(f.name)} <span class="tr-hint">${esc((f.size / 1048576).toFixed(1))} MB</span>
        ${link(f.n) ? `<button type="button" class="btn btn-sm" data-copy="${esc(new URL(link(f.n), location.href).href)}">${esc(t("trc.ho.print.copy"))}</button>` : ""}
        ${setter ? `<button type="button" class="btn btn-sm" data-del="${f.n}">${esc(t("trc.ho.print.del"))}</button>` : ""}</li>`).join("")}</ul>
      ${setter ? `<label class="btn btn-sm">${esc(t("trc.ho.print.add"))}<input type="file" accept="application/pdf,.pdf" multiple hidden data-pdf></label>
      <p class="tr-hint">${esc(t("trc.ho.print.make"))}</p>` : ""}
      <label class="tr-check"><input type="checkbox" name="team"${x?.data?.team ? " checked" : ""}${setter && !H.embargo ? "" : " disabled"}> ${esc(t("trc.ho.print.team"))}</label>
      ${H.embargo ? `<p class="tr-hint">${esc(t("trc.ho.print.embargo"))}</p>` : ""}`;
  };
  const row = (k) => {
    const x = items[k], later = x?.at && Date.parse(x.at) > now, [d, h] = localParts(later ? x.at : "");
    const mode = !x?.at ? "none" : later ? "later" : "now";
    return `<fieldset class="tr-ho-item" data-item="${k}"><legend><b>${esc(t(`trc.ho.${k}.title`))}</b> · <span class="tr-hint">${esc(state(x))}</span></legend>
      <p class="tr-hint">${esc(t(`trc.ho.${k}.hint`))}</p>
      ${stale(k) ? `<p class="notice">${esc(t("trc.ho.stale"))}</p>` : ""}
      ${k === "print" ? printBlock(x) : ""}
      <div class="tr-ho-when">
        <label class="tr-check"><input type="radio" name="w_${k}" value="none"${mode === "none" ? " checked" : ""}${dis}> ${esc(t("trc.ho.w.none"))}</label>
        <label class="tr-check"><input type="radio" name="w_${k}" value="now"${mode === "now" ? " checked" : ""}${dis}> ${esc(t(mode === "now" ? "trc.ho.w.again" : "trc.ho.w.now"))}</label>
        <label class="tr-check"><input type="radio" name="w_${k}" value="later"${mode === "later" ? " checked" : ""}${dis}> ${esc(t("trc.ho.w.later"))}</label>
        <input type="date" name="d_${k}" value="${d}"${dis}> <input type="time" name="h_${k}" value="${h || "18:00"}"${dis}></div></fieldset>`;
  };
  const head = !H.tie ? `<p class="notice">${esc(t("trc.ho.noTie"))} ${E.role === "owner" ? `<button type="button" class="btn btn-sm" data-tie>${esc(t("trc.ho.tie.title"))}</button>` : ""}</p>`
    : H.tie.tie === "pending" ? `<p class="notice">${esc(t("trc.ho.tie.pending", { name: H.tie.name }))}</p>` : `<p>${esc(t("trc.ho.tiedTo", { name: H.tie.name }))}</p>`;
  const v = await modal(E, { title: t("trc.ho.title"), wide: true, ok: setter ? t("trc.ho.save") : t("trc.dlg.close"), cancel: setter ? t("trc.dlg.cancel") : "",
    body: `${head}<p class="tr-hint">${esc(t("trc.ho.intro"))}</p>${ITEMS.map(row).join("")}
      <fieldset class="tr-ho-item"><legend><b>${esc(t("trc.ho.after.title"))}</b></legend><p class="tr-hint">${esc(t("trc.ho.after.hint"))}</p>
        <p>${esc(E.meta.published?.at ? t("trc.ho.after.done", { at: when(E.meta.published.at) }) : t("trc.ho.after.none"))}</p></fieldset>`,
    onOpen: (f, done) => {
      f.querySelector("[data-tie]")?.addEventListener("click", () => { done(null); tieDialog(E); });
      f.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); E.toast(t("trc.ho.print.copied")); } catch (e) { E.toast(b.dataset.copy, 15000); }
      }));
      f.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
        try { await S.api(`/${E.meta.id}/handover/print/${b.dataset.del}`, { method: "DELETE" }); b.closest("li").remove(); } catch (e) { E.toast(errOf(e)); }
      }));
      f.querySelector("[data-pdf]")?.addEventListener("change", async (e) => {
        const files = [...e.target.files].filter((x) => /\.pdf$/i.test(x.name) || x.type === "application/pdf");
        const used = new Set((items.print?.data?.files || []).map((x) => x.n));
        for (const file of files) {
          let n = 1; while (used.has(n)) n++; used.add(n);
          E.status(t("trc.ho.print.sending", { name: file.name }), "busy");
          try { await S.api(`/${E.meta.id}/handover/print/${n}?name=${encodeURIComponent(file.name)}`, { method: "PUT", body: file, type: "application/pdf" }); }
          catch (err) { E.toast(errOf(err)); }
        }
        E.status("");
        done(null); handoverDialog(E);
      });
    } });
  if (!v || !setter) return;
  let chrono = null, changed = 0;
  for (const k of ITEMS) {
    const w = v[`w_${k}`], x = items[k], was = x?.at || null;
    const at = w === "none" ? null : w === "now" ? "now" : v[`d_${k}`] ? new Date(`${v[`d_${k}`]}T${v[`h_${k}`] || "18:00"}`).toISOString() : null;
    // « now » again on an item already released: its data made again (the courses changed since), else left alone
    const again = w === "now" && was && Date.parse(was) <= now;
    const teamChanged = k === "print" && !!v.team !== !!x?.data?.team;
    if ((at === was || (again && !stale(k) && k !== "timing")) && !teamChanged) continue;
    if (!at && !was && !teamChanged) continue;
    try {
      const body = { item: k, at: again && k === "print" ? was : at, ...(k === "print" ? { team: !!v.team } : { data: at ? await dataOf(E, k) : null }) };
      const r = await S.api(`/${E.meta.id}/handover`, { method: "PUT", body });
      if (r.chrono) chrono = r.chrono;
      changed++;
    } catch (e) { E.toast(errOf(e), 7000); return; }
  }
  if (changed) E.toast(chrono?.pushed ? tn("trc.ho.savedChrono", chrono.pushed.courses) : t("trc.ho.saved"), 6000);
}

// ---- the map it is set on ------------------------------------------------------------------------------------------------------
async function mapSource(E) { try { return await S.api(`/${E.meta.id}/mapsource`); } catch (e) { return null; } }
const newerOf = (src) => !!src && ((src.orgMap && (src.orgMap.current > src.orgMap.version || (src.orgMap.carto && src.orgMap.carto.current > src.orgMap.carto.version)))
  || (src.cartoMap && src.cartoMap.current > src.cartoMap.version));
/** Opening a course setting: a newer version of its map said, with the way to it. */
export async function mapNews(E) {
  if (E.blank || (!E.meta?.orgMap && !E.meta?.cartoMap)) return;
  const src = await mapSource(E);
  if (!newerOf(src)) return;
  let box = E.root.querySelector("#tr-mapnews");
  if (!box) { box = document.createElement("div"); box.id = "tr-mapnews"; box.className = "tr-banner"; E.root.querySelector("#tr-banner")?.after(box); }
  box.hidden = false;
  box.innerHTML = `<span>${esc(t(src.frozen ? "trc.ho.map.newerFrozen" : "trc.ho.map.newer", { name: src.orgMap?.name || src.cartoMap?.title || "" }))}</span>
    <button type="button" class="btn btn-sm" data-mapsrc>${esc(t("trc.ho.map.see"))}</button>`;
  box.querySelector("[data-mapsrc]").addEventListener("click", () => mapDialog(E));
}
/** A club map's files now (its own, or its Cartographier document written as OCAD), through the course setting's rights. */
async function clubFiles(E, org, map) {
  const U = await import("../orgmapuse.js");
  const m = (await U.usable("tracer", E.meta.id)).find((x) => x.org === org && x.id === map);
  if (!m) throw Object.assign(new Error("orgmap"), { code: "orgmap" });
  const files = await U.filesOf(m, "tracer", null, E.meta.id);
  return { file: files.find((x) => /\.(ocd|omap|xmap)$/i.test(x.name)) || files.find((x) => /\.(pdf|png|jpe?g|tiff?|gif|webp)$/i.test(x.name)) || files[0], m };
}
/** A Cartographier map's current document as an OCAD file (its team's member). */
async function cartoNow(id, title) {
  const get = (w) => fetch(`api/mapper/${id}/${w}`, { credentials: "same-origin", cache: "no-store" });
  const [d, s] = await Promise.all([get("doc"), get("source")]);
  if (!d.ok) throw Object.assign(new Error("carto"), { code: "carto" });
  const buf = new Uint8Array(await d.arrayBuffer());
  const text = buf[0] === 0x1f && buf[1] === 0x8b ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(buf);
  const doc = JSON.parse(text), source = s.ok ? new Uint8Array(await s.arrayBuffer()) : null;
  const { writeOcadDoc } = await import("../mapper/ocadout.js");
  const bytes = writeOcadDoc(doc, source, { version: source && doc.ocad?.version >= 9 ? doc.ocad.version : 2018 });
  return new File([bytes], `${String(title || "map").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80) || "map"}.ocd`, { type: "application/x-ocad" });
}
/** What changed round each control between the map in use and `file`: the controls concerned, a crop before and after. */
async function changesNear(E, file) {
  const { openMap, mimeOf } = await import("./mapsrc.js");
  const ev = E.ev, origin = ev.map.kind === "ocad" ? { ox: ev.map.ox, oy: ev.map.oy } : null;
  const next = await openMap(new Uint8Array(await file.arrayBuffer()), mimeOf(file.name, file.type), file.name, ev.map.dpi || 0, origin);
  if (next.kind === "bitmap" && (next.pxW !== E.map.pxW || next.pxH !== E.map.pxH)) return null;     // another size: nothing to compare place by place
  const half = Math.max(3, 75000 / (ev.map.scale || 10000)), k = 6, W = Math.round(2 * half * k);      // 75 m round each control
  const crop = async (src, x, y) => {
    if (src.renderRegion) return src.renderRegion([x - half, y - half, x + half, y + half], k);
    const c = document.createElement("canvas"); c.width = W; c.height = W;
    const sx = src.pxW / ev.map.w, sy = src.pxH / ev.map.h;
    c.getContext("2d").drawImage(src.image, (x - half) * sx, (ev.map.h - y - half) * sy, 2 * half * sx, 2 * half * sy, 0, 0, W, W);
    return c;
  };
  const share = (a, b) => {
    const w = Math.min(a.width, b.width), h = Math.min(a.height, b.height);
    if (!w || !h) return 1;
    const A = a.getContext("2d").getImageData(0, 0, w, h).data, B = b.getContext("2d").getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 90) n++;
    return n / (w * h);
  };
  const out = [];
  for (const id of Object.keys(ev.controls).map(Number)) {
    const c = ev.controls[id];
    if (!["normal", "start", "finish"].includes(c.kind)) continue;
    const pair = await Promise.all([crop(E.map, c.x, c.y), crop(next, c.x, c.y)]).catch(() => null);
    if (!pair) continue;
    const s = share(pair[0], pair[1]);
    if (s > 0.004) out.push({ name: c.kind === "normal" ? String(c.code) : t(`trc.ho.map.kind.${c.kind}`), s, before: pair[0].toDataURL("image/jpeg", 0.8), after: pair[1].toDataURL("image/jpeg", 0.8) });
  }
  return out.sort((p, q) => q.s - p.s);
}
/** The map's versions: the one used, the newer ones, what changed near the controls, the update, the version frozen for printing. */
export async function mapDialog(E) {
  const src = await mapSource(E);
  if (!src) { E.toast(t("trc.ho.err.other", { err: "" })); return; }
  const om = src.orgMap, cm = src.cartoMap, setter = isSetter(E);
  if (!om && !cm) {
    const v = await modal(E, { title: t("trc.ho.map.title"), ok: setter ? t("trc.ho.req.title") : t("trc.dlg.close"), cancel: setter ? t("trc.dlg.close") : "", body: `<p>${esc(t("trc.ho.map.noLink"))}</p>` });
    if (v && setter) requestDialog(E);
    return;
  }
  const newer = newerOf(src);
  const lines = [];
  if (om) lines.push(t("trc.ho.map.club", { name: om.name, v: om.version, cur: om.current }), ...(om.newer || []).map((x) => t("trc.ho.map.vnote", { v: x.version, at: when(x.at), note: x.note || "—" })));
  if (om?.carto) lines.push(t("trc.ho.map.cartoV", { v: om.carto.version || "?", cur: om.carto.current }));
  if (cm) lines.push(cm.gone ? t("trc.ho.map.cartoGone") : t("trc.ho.map.carto", { name: cm.title, v: cm.version, cur: cm.current }));
  let act = "";
  const v = await modal(E, { title: t("trc.ho.map.title"), wide: true, ok: t("trc.dlg.close"), cancel: "",
    extra: setter ? `${newer && !src.frozen ? `<button type="button" class="btn" data-a="diff">${esc(t("trc.ho.map.diff"))}</button><button type="button" class="btn btn-primary" data-a="update">${esc(t("trc.ho.map.update"))}</button>` : ""}
      <button type="button" class="btn" data-a="freeze">${esc(t(src.frozen ? "trc.ho.map.unfreeze" : "trc.ho.map.freeze"))}</button>` : "",
    body: `<ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <p class="${src.frozen ? "notice" : "tr-hint"}">${esc(src.frozen ? t("trc.ho.map.frozen", { at: when(src.frozen.at), by: src.frozen.by || "" }) : t("trc.ho.map.freezeHint"))}</p>
      <p class="tr-hint">${esc(t(newer ? "trc.ho.map.updateHint" : "trc.ho.map.upToDate"))}</p>`,
    onOpen: (f, done) => f.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => { act = b.dataset.a; done({}); })) });
  if (!v || !act) return;
  if (act === "freeze") {
    try { const r = await S.api(`/${E.meta.id}`, { method: "PUT", body: { frozen: !src.frozen } }); E.meta = r.event; E.toast(t(src.frozen ? "trc.ho.map.unfrozen" : "trc.ho.map.frozenNow")); }
    catch (e) { E.toast(errOf(e)); }
    return;
  }
  E.status(t("trc.ho.map.fetching"), "busy");
  let file, put;
  try {
    if (om) {
      const got = await clubFiles(E, om.org, om.map);
      file = got.file;
      put = { orgMap: { org: om.org, map: om.map, version: got.m.version, ...(got.m.carto ? { cartoVersion: got.m.carto.version } : {}) } };
    } else { file = await cartoNow(cm.id, cm.title); put = { cartoMap: { id: cm.id, version: cm.current } }; }
  } catch (e) { E.status(""); E.toast(errOf(e), 7000); return; }
  E.status("");
  if (act === "diff") {
    E.status(t("trc.ho.map.comparing"), "busy");
    const list = await changesNear(E, file).catch(() => null);
    E.status("");
    const go = await modal(E, { title: t("trc.ho.map.diffTitle"), wide: true, ok: t("trc.ho.map.update"), cancel: t("trc.dlg.close"),
      body: !list ? `<p>${esc(t("trc.ho.map.diffFail"))}</p>` : !list.length ? `<p>${esc(t("trc.ho.map.diffNone"))}</p>`
        : `<p>${esc(tn("trc.ho.map.diffSome", list.length))}</p><div class="tr-ho-diff">${list.slice(0, 40).map((x) => `<figure><figcaption><b>${esc(x.name)}</b></figcaption>
            <div><img src="${x.before}" alt="${esc(t("trc.ho.map.before"))}" title="${esc(t("trc.ho.map.before"))}"><img src="${x.after}" alt="${esc(t("trc.ho.map.after"))}" title="${esc(t("trc.ho.map.after"))}"></div></figure>`).join("")}</div>` });
    if (!go) return;
  }
  const { changeMap } = await import("./extras.js");
  if (!(await changeMap(E, file))) return;
  try {
    const r = await S.api(`/${E.meta.id}`, { method: "PUT", body: put });
    E.meta = r.event;
    E.root.querySelector("#tr-mapnews")?.setAttribute("hidden", "");
    E.toast(t("trc.ho.map.updated"), 6000);
  } catch (e) { E.toast(errOf(e), 7000); }
}

// ---- a map asked of a club ------------------------------------------------------------------------------------------------------
/** The requests sent and their answers, a map granted taken, and a new request to a club. */
export async function requestDialog(E) {
  if (!isSetter(E)) { E.toast(t("trc.ho.req.setters"), 6000); return; }
  const R = await S.api(`/${E.meta.id}/maprequests`).catch(() => ({ requests: [] }));
  const reqs = (R.requests || []).slice().reverse();
  let take = null, found = [], pick = null;
  const label = (o) => (o.code ? `${o.code} ${o.name}` : o.name);
  const v = await modal(E, { title: t("trc.ho.req.title"), wide: true, ok: t("trc.ho.req.send"),
    body: `${reqs.length ? `<ul class="tr-ho-reqs">${reqs.map((r) => `<li><b>${esc(r.orgName || "")}</b> · ${esc(t(`trc.ho.req.st.${r.state}`, { map: r.mapName || "", until: r.until ? day(r.until) : "" }))}
        ${r.state === "granted" ? ` <button type="button" class="btn btn-sm btn-primary" data-take="${r.org}:${r.map}">${esc(t("trc.ho.req.take"))}</button>` : ""}</li>`).join("")}</ul>` : ""}
      <p>${esc(t("trc.ho.req.intro"))}</p>
      <div class="tr-grid2">${field(t("trc.ho.req.country"), `<input name="cc" value="FR" maxlength="2" style="width:5em">`)}
        ${field(t("trc.ho.req.club"), `<input name="q" autocomplete="off" list="tr-ho-clubs"><datalist id="tr-ho-clubs"></datalist>`, t("trc.ho.req.clubHint"))}</div>
      ${field(t("trc.ho.req.message"), `<textarea name="message" rows="3" maxlength="600"></textarea>`, t("trc.ho.req.messageHint"))}`,
    onOpen: (f, done) => {
      let timer = 0;
      f.elements.q.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
          const q = f.elements.q.value.trim();
          if (q.length < 2) return;
          try {
            const r = await fetch(`api/orgs/find?cc=${encodeURIComponent(f.elements.cc.value.trim().toUpperCase() || "FR")}&q=${encodeURIComponent(q)}`, { credentials: "same-origin" });
            found = r.ok ? (await r.json()).orgs || [] : [];
            f.querySelector("#tr-ho-clubs").innerHTML = found.map((o) => `<option value="${esc(label(o))}"></option>`).join("");
          } catch (e) { /* typed on */ }
        }, 250);
      });
      f.querySelectorAll("[data-take]").forEach((b) => b.addEventListener("click", () => { take = b.dataset.take; done({}); }));
    },
    validate: (o) => {
      if (take) return null;
      pick = found.find((x) => label(x) === o.q.trim()) || (found.length === 1 ? found[0] : null);
      return pick ? null : t("trc.ho.req.pickClub");
    } });
  if (!v) return;
  if (take) {
    const [org, map] = take.split(":").map(Number);
    E.status(t("trc.ho.map.fetching"), "busy");
    try {
      const { file, m } = await clubFiles(E, org, map);
      E.status("");
      const { changeMap } = await import("./extras.js");
      if (!(await changeMap(E, file))) return;
      const r = await S.api(`/${E.meta.id}`, { method: "PUT", body: { orgMap: { org, map, version: m.version, ...(m.carto ? { cartoVersion: m.carto.version } : {}) } } });
      E.meta = r.event;
      E.toast(t("trc.ho.req.taken", { name: m.name }), 6000);
    } catch (e) { E.status(""); E.toast(errOf(e), 7000); }
    return;
  }
  try {
    const r = await fetch("api/orgmaps/request", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tracer: E.meta.id, ...(pick.org ? { org: pick.org } : { cc: pick.cc, kind: pick.kind, code: pick.code }), message: v.message || "" }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error), { code: j.error }); }
    E.toast(t("trc.ho.req.sent", { name: pick.name || "" }), 7000);
  } catch (e) { E.toast(errOf(e), 7000); }
}

// ---- an error of the map, to its mappers ----------------------------------------------------------------------------------------
/** A point picked on the map, a few words and a photo: sent to the club map's notes and the Cartographier map's comments. */
export function mapError(E) {
  if (!E.meta?.orgMap && !E.meta?.cartoMap) { E.toast(t("trc.ho.err.nolink"), 7000); return; }
  E.pickOnce = async (p) => {
    E.help();
    const v = await modal(E, { title: t("trc.ho.mapErr.title"), ok: t("trc.ho.mapErr.send"),
      body: `<p class="tr-hint">${esc(t("trc.ho.mapErr.intro"))}</p>${field(t("trc.ho.mapErr.text"), `<textarea name="text" rows="4" maxlength="1000"></textarea>`)}
        ${E.key ? "" : field(t("trc.ho.mapErr.photo"), `<input type="file" name="photo" accept="image/*">`)}`,
      validate: (o) => (o.text.trim() ? null : t("trc.ho.mapErr.need")) });
    if (!v) return;
    let pid = null;
    const f = v.photo?.[0];
    if (f && !E.key) {
      try {
        const bmp = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        const bytes = new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82))).arrayBuffer());
        pid = `m${Date.now().toString(36)}`;
        await S.savePhoto(E.meta.id, pid, bytes, null);
      } catch (e) { pid = null; }
    }
    const [ox, oy] = M.fileOffset(E.ev);
    const ll = G.hasGeo(E.ev) ? G.toLatLon(E.ev, p[0], p[1]) : null;
    try {
      const r = await S.api(`/${E.meta.id}/maperror`, { method: "POST", body: { text: v.text.trim(), x: p[0] + ox, y: p[1] + oy, ...(ll ? { lat: ll[0], lon: ll[1] } : {}), ...(pid ? { photo: pid } : {}) } });
      E.toast(t(r.sent.club && r.sent.carto ? "trc.ho.mapErr.sentBoth" : r.sent.club ? "trc.ho.mapErr.sentClub" : "trc.ho.mapErr.sentCarto"), 6000);
    } catch (e) { E.toast(errOf(e), 7000); }
  };
  E.pickCancel = () => E.help();
  E.help(t("trc.ho.mapErr.pick"));
}

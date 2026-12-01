// « Entraînements » (#/entrainements, route clubTrainings, Coach; owner, 2026-11-30: in the place of the Framadate polls the
// clubs pass round): the clubs' trainings one may sign up for — each an Orga event of the kind « training » whose team opened
// the sign-up (its tab « Inscriptions », ./trainreg.js) — with their day, time, meeting point (GPS and a map link), a deadline
// in words, a note, and under each who is coming, with their club. One sees the trainings of one's club signed in, those open
// to all, and those whose link one was sent (?e=<event>&code=<code>, kept in this browser; a visitor without an account too),
// and adds a name. A training's organisers also get « Gérer les inscriptions » on its card (owner, 2026-11-30: Orga is not
// offered on a phone): the Orga tab's own panel drawn in the card — settings, link, names. Trainings are created in Orga.
// functions/api/trainings/[[path]].js.
// The page (owner, 2026-11-30, evening): the trainings listed on the left — those to come, then the last two months' —, the
// one chosen shown beside (the next to come by default), its analysis linked once online; what others change shows by itself.
// Addresses: ?c=<name> (a club's own link, always the same: ozimut.com/e/<name> leads here), ?club=<org>&code=<code> (its first form), ?e=<event>[&code=<code>] (one training: shown).
import { html, raw, $, dateFormat, displayName } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import * as auth from "../auth.js";
import { confirmBox, alertBox } from "../askbox.js";
import { ensurePass } from "../guestpass.js";
import { dateWords } from "../datewords.js";
import * as country from "../country.js";
import * as data from "../data.js";
import { appKey } from "../appbridge.js";

const BASE = "#/entrainements";
const LS = { codes: "ocn.ct.links", key: "ocn.ct.key", who: "ocn.ct.who" };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kept for the page only */ } };
/** The key that makes a visitor's names theirs to take back, kept in this browser. */
function visitorKey() {
  let k = read(LS.key, "");
  if (!/^[A-Za-z0-9]{16,64}$/.test(k)) {
    k = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
    write(LS.key, k);
  }
  return k;
}

/** /api/trainings, with the links this browser holds and, for a visitor, its key. */
export async function api(path = "", opts = {}, again = true) {
  const { method = "GET", body } = opts;
  const headers = body ? { "Content-Type": "application/json" } : {};
  const codes = Object.entries(read(LS.codes, {})).slice(-40).map(([ev, code]) => (ev.startsWith("s.") ? `s:${code}` : ev.startsWith("k.") ? `k:${code}` : `${ev}:${code}`)).join(",");
  if (codes) headers["X-Training-Codes"] = codes;
  if (!auth.session()) headers["X-Training-Key"] = visitorKey();
  const r = await fetch(`api/trainings${path}`, { method, credentials: "same-origin", cache: "no-store", headers, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  // a visitor's pass ran out: a new one, once
  if (r.status === 401 && j.error === "guest" && again && !auth.session()) { await ensurePass({ force: true }); return api(path, opts, false); }
  if (r.status === 401 && auth.session()) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
export const errText = (e) => { const k = `ct.err.${String(e?.code || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("ct.err.other"); };

// ---- a meeting point as typed: coordinates, or a map's link (its coordinates read when it shows them) ----------------------
const NUM = "(-?\\d{1,3}\\.\\d+)";
const inRange = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
export function parsePoint(v) {
  v = String(v || "").trim();
  if (!v) return { lat: null, lon: null, url: "" };
  if (/^https:\/\//i.test(v)) {
    let dec = v;
    try { dec = decodeURIComponent(v); } catch (e) { /* as typed */ }
    const m = dec.match(new RegExp(`!3d${NUM}!4d${NUM}`)) || dec.match(new RegExp(`/dir/[^?#]*?/${NUM},\\s*${NUM}`))
      || dec.match(new RegExp(`[?&](?:destination|daddr|q|query|ll|center)=${NUM},\\s*${NUM}`, "i"))
      || dec.match(new RegExp(`[?&]mlat=${NUM}&mlon=${NUM}`)) || dec.match(new RegExp(`#map=\\d+/${NUM}/${NUM}`)) || dec.match(new RegExp(`@${NUM},${NUM}`));
    const lat = m ? Number(m[1]) : null, lon = m ? Number(m[2]) : null;
    return m && inRange(lat, lon) ? { lat, lon, url: v } : { lat: null, lon: null, url: v };
  }
  // « 48.4214, 2.6962 », « 48,4214 ; 2,6962 », « N 48.4214 E 2.6962 »
  let s = v.replace(/[°NnEe]/g, " ").trim();
  if (/^-?\d+,\d+\s*[; ]\s*-?\d+,\d+$/.test(s)) s = s.replace(/,/g, ".");
  const m = s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (m && inRange(Number(m[1]), Number(m[2]))) return { lat: Number(m[1]), lon: Number(m[2]), url: "" };
  return { error: true };
}
/** A time as typed — « 14:00 », « 14h », « 14h30 », « 1430 », « 9.15 » — as « 14:00 »; "" for none, null when it is not one. */
export function parseTime(v) {
  v = String(v || "").trim().toLowerCase();
  if (!v) return "";
  const m = v.match(/^(\d{1,2})\s*(?:[:h.]\s*(\d{2})?|(\d{2}))?$/);
  const h = m ? Number(m[1]) : 99, min = m ? Number(m[2] || m[3] || 0) : 99;
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}
/** The map link made from coordinates (one whose coordinates parsePoint reads back). */
export const mapsHref = (p) => (p.lat != null && p.lon != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}` : "");
/** A meeting point's two fields, `gps` and `url` (owner, 2026-11-30): each fills the other while that one is empty or was
 *  filled from it — coordinates give the map's link, a link showing its coordinates gives them. */
export function bindPoint(form) {
  const g = form.elements.gps, u = form.elements.url;
  const fromGps = () => { const p = parsePoint(g.value); return p.lat != null && !p.url ? mapsHref(p) : ""; };
  const fromUrl = () => { const p = /^https:\/\//i.test(u.value.trim()) ? parsePoint(u.value) : {}; return p.lat != null ? coords(p) : ""; };
  let autoU = !u.value.trim() || u.value.trim() === fromGps(), autoG = !g.value.trim() || g.value.trim() === fromUrl();
  if (autoU && !u.value.trim()) u.value = fromGps();
  g.addEventListener("input", () => { autoG = !g.value.trim(); if (autoU) u.value = fromGps(); });
  u.addEventListener("input", () => { autoU = !u.value.trim(); if (autoG) { g.value = fromUrl(); if (autoU) u.value = fromGps(); } });
}
/** What those two fields say: { lat, lon, url }, or { error: "gps" | "url" }. */
export function readPoint(form) {
  const gv = form.elements.gps.value.trim(), uv = form.elements.url.value.trim();
  const p = gv ? parsePoint(gv) : { lat: null, lon: null };
  if (p.error || p.url) return { error: "gps" };
  if (uv && !/^https:\/\/\S+$/i.test(uv)) return { error: "url" };
  return { lat: p.lat, lon: p.lon, url: uv };
}
export const coords = (s) => (s.lat != null && s.lon != null ? `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}` : "");
export const routeHref = (s) => s.url || (s.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}` : "");
const UA = navigator.userAgent || "";
const ANDROID = /Android/i.test(UA), APPLE = /iPhone|iPad|iPod|Macintosh/i.test(UA);
const PIN = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.500001a2.5 2.5 0 0 1 0 5z"/></svg>';
/** The ways to a meeting point: the map's link, and from its coordinates Google Maps, Waze, Apple's Plans on Apple's devices,
 *  on Android a « geo: » link — the phone then offers every navigation app installed —, OpenStreetMap on a computer. */
function navLinks(s) {
  const L = [], ext = (href, label) => L.push(html`<a class="ct-go" href="${href}" target="_blank" rel="noopener noreferrer">${raw(PIN)}${label}<span aria-hidden="true">↗</span></a>`);
  const google = /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl)\//i.test(s.url || "");
  if (s.lat != null) {
    const ll = `${s.lat},${s.lon}`;
    ext(google ? s.url : `https://www.google.com/maps/dir/?api=1&destination=${ll}`, "Google Maps");
    ext(`https://waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes`, "Waze");
    if (APPLE) ext(`https://maps.apple.com/?daddr=${ll}`, t("ct.nav.apple"));
    if (ANDROID) L.push(html`<a class="ct-go" href="geo:${ll}?q=${ll}">${raw(PIN)}${t("ct.nav.other")}</a>`);
    else if (!APPLE || !navigator.maxTouchPoints) ext(osmHref(s), "OpenStreetMap");
    if (s.url && !google) ext(s.url, t("ct.nav.map"));
  } else if (s.url) ext(s.url, google ? "Google Maps" : t("ct.nav.map"));
  return L;
}
export const osmHref = (s) => (s.lat != null ? `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=16/${s.lat}/${s.lon}` : "");
const dayDate = (iso) => new Date(`${iso}T12:00:00`);
const longDay = (iso) => dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dayDate(iso));
export const whenText = (s) => (s.time ? t("ct.when", { day: longDay(s.date), time: s.time }) : longDay(s.date));
/** A club's own link, always the same: its trainings, whichever are open. */
export const clubLinkOf = (c) => (c.slug ? `${location.origin}/e/${c.slug}` : `${location.origin}${location.pathname}${BASE}?club=${c.org}&code=${c.code}`);
export const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;
/** A club's code, typed by those outside the club to open its trainings (the address alone lists them). */
export const PASS = /^[a-z0-9]{4,12}$/;
export const ACCESS = ["clubcode", "club", "code", "public"];
/** The link of a training's sign-up, as its organisers hand it out. */
export const linkOf = (ev, code) => `${location.origin}${location.pathname}${BASE}?e=${ev}&code=${code}`;

/** The names on a training's list; `all`: the reader is on its team — any name taken back, one by one or those ticked, and
 *  when each was added (the server gives `at` to the team alone). */
export function peopleTable(s, all) {
  if (!s.people.length) return "";
  return html`<div class="table-wrap ct-people"><table class="data"><thead><tr>${all ? html`<th class="ct-c"><input type="checkbox" data-selall title="${t("ct.sel.all")}" aria-label="${t("ct.sel.all")}"></th>` : ""}
      <th class="num">#</th><th>${t("ct.col.name")}</th><th>${t("ct.col.club")}</th>${all ? html`<th class="ct-atc">${t("ct.col.at")}</th>` : ""}<th>${t("ct.col.note")}</th><th></th></tr></thead><tbody>
    ${s.people.map((p, i) => html`<tr class="${p.mine ? "ct-mine" : ""}">${all ? html`<td class="ct-c"><input type="checkbox" data-sel="${p.id}" aria-label="${p.name}"></td>` : ""}
      <td class="num">${i + 1}</td><td><b>${p.name}</b>${p.org ? html` <span class="tag" title="${t("ct.byOrg.tip")}">${t("ct.byOrg")}</span>` : ""}
        ${p.at ? html`<small class="muted ct-at">${t("ct.at", { d: AT().format(new Date(p.at)) })}</small>` : ""}
        ${all && byText(p) ? html`<small class="muted ct-by">${t("ct.by.line", { by: byText(p) })}</small>` : ""}</td>
      <td>${p.club}</td>${all ? html`<td class="ct-atc">${p.at ? AT().format(new Date(p.at)) : ""}</td>` : ""}<td class="ct-pnote">${p.note}</td>
      <td class="ct-x">${p.mine || all ? html`<button class="btn btn-sm" type="button" data-act="leave" data-p="${p.id}" title="${t(p.mine ? "ct.leave.tip" : "ct.remove.tip", { name: p.name })}">${t(p.mine ? "ct.leave" : "ct.remove")}</button>` : ""}</td></tr>`)}
  </tbody></table></div>
  ${all ? html`<p class="ct-selbar" hidden><button class="btn btn-sm ct-danger" type="button" data-act="leave-sel"></button></p>` : ""}`;
}
const AT = () => dateFormat({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** Who added a name, as the team reads it: the person themself, an organiser, another account (named), a visitor. */
function byText(p) {
  if (p.self) return t("ct.by.self");
  const who = p.by ? displayName(p.by) : "";
  if (p.org) return who ? t("ct.by.teamNamed", { name: who }) : t("ct.by.team");
  if (p.visitor) return t("ct.by.visitor");
  return who;
}
/** The list as someone signing up from the club's link sees it (owner, 2026-12-01: « showing the rows but with something on
 *  top that hides them »): a row for everyone signed up, only their own names written, the others covered — no other name is in
 *  the page at all. */
function blindList(s) {
  const own = s.people.filter((p) => p.mine), hidden = Math.max(0, (s.n || 0) - own.length);
  return html`<div class="ct-plist"><h3>${s.n ? tn("ct.count", s.n) : t("ct.count.none")}</h3>
    ${s.n ? html`<div class="table-wrap ct-people"><table class="data"><thead><tr><th>${t("ct.col.name")}</th><th>${t("ct.col.club")}</th><th>${t("ct.col.note")}</th><th></th></tr></thead><tbody>
      ${own.map((p) => html`<tr class="ct-mine"><td><b>${p.name}</b></td><td>${p.club}</td><td class="ct-pnote">${p.note}</td>
        <td class="ct-x"><button class="btn btn-sm" type="button" data-act="leave" data-p="${p.id}" title="${t("ct.leave.tip", { name: p.name })}">${t("ct.leave")}</button></td></tr>`)}
      ${Array.from({ length: hidden }, (_, i) => html`<tr class="ct-masked" aria-label="${t("ct.masked")}"><td colspan="4"><span class="ct-mask" style="width:${[62, 48, 70, 55, 66, 44][i % 6]}%" aria-hidden="true"></span><span class="ct-mask-tag">🔒 ${t("ct.masked")}</span></td></tr>`)}
    </tbody></table></div>` : ""}</div>`;
}
/** How many are coming, and their names: the part of a training that others change (swapPlist puts a fresh one in its place). */
export const plist = (s, all) => html`<div class="ct-plist"><div class="row ct-phead"><h3>${s.people.length ? tn("ct.count", s.people.length) : t("ct.count.none")}</h3>
    ${all && s.people.length ? html`<button class="btn btn-primary ct-export" type="button" data-act="export" title="${t("ct.export.tip")}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>${t("ct.export")}</button>` : ""}</div>${peopleTable(s, all)}</div>`;
/** The names as an Excel file, for the training's team (owner, 2026-12-01): number, name, club, when added, remark. */
export async function exportPeople(s) {
  const { downloadXlsx } = await import("../xlsx.js");
  const when = dateFormat({ day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const rows = [["#", t("ct.col.name"), t("ct.col.club"), t("ct.col.at"), t("ct.col.note"), t("ct.col.by")],
    ...s.people.map((p, i) => [i + 1, p.name, p.club || "", p.at ? when.format(new Date(p.at)) : "", p.note || "", byText(p)])];
  const slug = String(s.title || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  await downloadXlsx(`${t("ct.export.file")}-${s.date || ""}${slug ? `-${slug}` : ""}.xlsx`, t("ct.export.sheet"), rows);
}
/** The names ticked in such a list. */
export const selected = (box) => [...(box?.querySelectorAll("[data-sel]:checked") || [])].map((x) => x.dataset.sel);
function syncSel(box) {
  const n = selected(box).length, bar = box.querySelector(".ct-selbar"), all = box.querySelector("[data-selall]");
  if (bar) { bar.hidden = !n; bar.firstElementChild.textContent = tn("ct.sel.remove", n); }
  if (all) all.checked = n > 0 && n === box.querySelectorAll("[data-sel]").length;
}
document.addEventListener("change", (e) => {
  const c = e.target, box = c.matches?.(".ct-people input[type=checkbox]") ? c.closest(".ct-plist") : null;
  if (!box) return;
  if (c.hasAttribute("data-selall")) for (const x of box.querySelectorAll("[data-sel]")) x.checked = c.checked;
  syncSel(box);
});
/** A fresh list of names in the place of the one shown, the ticks kept. */
export function swapPlist(root, s, all) {
  const old = root.querySelector(".ct-plist");
  if (!old) return;
  const ticked = new Set(selected(old)), tmp = document.createElement("div");
  tmp.innerHTML = plist(s, all);
  const box = tmp.firstElementChild;
  for (const x of box.querySelectorAll("[data-sel]")) x.checked = ticked.has(x.dataset.sel);
  old.replaceWith(box);
  syncSel(box);
}
/** How often a page asks whether the list it shows changed. */
export const LIVE_MS = 10000;
/** The names offered when one adds someone else (owner, 2026-11-30): the runners of the training's own club — France's, to a
 *  reader the server gave the club's number (its members, the team) and who has France's runners —, nobody else's. A list of our
 *  own under the field (owner, 2026-12-01: the browser's datalist stayed empty when the runners had not loaded yet — they load
 *  after these pages are drawn — and a name typed by hand came with a typo and no club): the runners are awaited, a name is found
 *  by the start of any of its words, accents and case apart, and choosing it writes the club too. */
const MEMBERS = new Map();
async function members(code) {
  if (!MEMBERS.has(code)) MEMBERS.set(code, (async () => {
    if (!auth.session() || data.loadedCountry() !== "FR") return [];
    if (!data.isPrivateLoaded()) await data.bootPrivate().catch(() => {});
    const from = String(new Date().getFullYear() - 3);
    const names = [...new Set(data.runners().list.filter((r) => data.clubParts(r.club).code === code && !data.isAnon(r.lic) && String(r.last || "") >= from)
      .map((r) => displayName(r.nom)))].sort((a, b) => a.localeCompare(b));
    if (!names.length) MEMBERS.delete(code);      // the runners not there yet: asked again next time
    return names.map((n) => ({ n, w: fold(n).split(" ") }));
  })());
  return MEMBERS.get(code);
}
const fold = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// (the same words in any order, case and accents apart: « DUPONT Marie », « marie dupont » — owner, 2026-12-01: two members the
// team had typed by hand were listed without their club)
const nameWords = (s) => fold(s).split(" ").filter(Boolean).sort().join(" ");
/** The members whose name holds every word typed as the start of one of its words: « pas pre » finds « Pascale Prévost ». */
function matches(list, typed) {
  const q = fold(typed).split(" ").filter(Boolean);
  if (!q.length) return [];
  return list.filter((m) => q.every((x) => m.w.some((w) => w.startsWith(x)))).slice(0, 8);
}
/** The suggestions under a form's name field, drawn as one types; ↑ ↓ to move, Enter or a click to choose, Échap to close. */
async function suggest(input) {
  const form = input.form, code = input.dataset.code;
  let box = form.querySelector(".ct-sugg");
  const list = await members(code);
  const found = input === document.activeElement ? matches(list, input.value) : [];
  // a name already written in full is not offered again
  const shown = found.length === 1 && nameWords(found[0].n) === nameWords(input.value) ? [] : found;
  if (!shown.length) { box?.remove(); input.setAttribute("aria-expanded", "false"); return; }
  if (!box) {
    box = document.createElement("ul");
    box.className = "ct-sugg";
    box.setAttribute("role", "listbox");
    box.id = `ct-sugg-${Math.random().toString(36).slice(2, 8)}`;
    input.closest("label").append(box);
    input.setAttribute("aria-controls", box.id);
  }
  input.setAttribute("aria-expanded", "true");
  box.innerHTML = html`${shown.map((m, k) => html`<li role="option" data-n="${m.n}" aria-selected="${k === 0 ? "true" : "false"}">${m.n}</li>`)}`;
}
function choose(input, name) {
  input.value = name;
  const club = input.form.elements.club;
  club.value = input.form.dataset.club || club.value;
  input.form.querySelector(".ct-sugg")?.remove();
  input.setAttribute("aria-expanded", "false");
  input.form.elements.note?.focus();
}
const NAME_FIELD = "form.ct-join input[name=name][data-code]";
document.addEventListener("input", (e) => { if (e.target.matches?.(NAME_FIELD)) suggest(e.target); });
document.addEventListener("focusin", (e) => { if (e.target.matches?.(NAME_FIELD)) { members(e.target.dataset.code); if (e.target.value) suggest(e.target); } });
document.addEventListener("focusout", (e) => {
  if (!e.target.matches?.(NAME_FIELD)) return;
  const i = e.target;
  setTimeout(() => { if (document.activeElement !== i) { i.form?.querySelector(".ct-sugg")?.remove(); fillClub(i.form); } }, 150);
});
// a press, not a click: the field keeps its focus until the name is chosen
document.addEventListener("pointerdown", (e) => {
  const li = e.target.closest?.(".ct-sugg li");
  if (!li) return;
  e.preventDefault();
  choose(li.closest("form").elements.name, li.dataset.n);
});
document.addEventListener("keydown", (e) => {
  const i = e.target;
  if (!i.matches?.(NAME_FIELD)) return;
  const box = i.form.querySelector(".ct-sugg"), items = box ? [...box.children] : [];
  if (!items.length) return;
  const at = items.findIndex((x) => x.getAttribute("aria-selected") === "true");
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const n = (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items.forEach((x, k) => x.setAttribute("aria-selected", k === n ? "true" : "false"));
    items[n].scrollIntoView({ block: "nearest" });
  } else if (e.key === "Enter" && at >= 0) {
    e.preventDefault();
    choose(i, items[at].dataset.n);
  } else if (e.key === "Escape") {
    e.preventDefault();
    box.remove();
  }
});
/** A member's name written in full (typed, pasted): their club beside it. */
async function fillClub(form) {
  const i = form?.elements.name, club = form?.elements.club;
  if (!i?.dataset.code || club.value.trim()) return;
  const typed = nameWords(i.value);
  if (typed && (await members(i.dataset.code)).some((m) => nameWords(m.n) === typed)) club.value = form.dataset.club || "";
}
/** The form that adds a name: `mode` « self » (one's own), « other » (someone else, one's own to take back), « org » (the team's). */
export function joinForm(mode, who, club = null) {
  const list = mode !== "self" && /^\d{4}$/.test(club?.code || "") ? raw(` data-code="${club.code}" role="combobox" aria-autocomplete="list" aria-expanded="false"`) : "";
  return html`<form class="ct-join" data-mode="${mode}" data-club="${club?.name || ""}">
    <label class="field"><span>${t(mode === "self" ? "ct.f.name" : "ct.f.nameOther")}</span><input name="name" maxlength="64" required autocomplete="${mode === "self" ? "name" : "off"}" value="${who.name || ""}"${list}></label>
    <label class="field"><span>${t("ct.f.club")}</span><input name="club" maxlength="80" value="${who.club || ""}" placeholder="${mode === "org" ? "" : t("ct.f.club.ph")}"></label>
    <label class="field ct-f-note"><span>${t("ct.f.note")}</span><input name="note" maxlength="160"></label>
    <span class="row ct-join-btns"><button class="btn btn-primary" type="submit">${t(mode === "self" ? "ct.join" : "ct.joinOther")}</button>
      ${mode === "other" ? html`<button class="btn" type="button" data-act="close">${t("dlg.cancel")}</button>` : ""}<span class="muted ct-msg" role="status"></span></span>
  </form>`;
}
/** A name added from such a form: the training as it then is, or an error said in the form (null). */
export async function submitJoin(form, ev) {
  const mode = form.dataset.mode, msg = $(".ct-msg", form), btn = form.querySelector("[type=submit]");
  await fillClub(form);               // Enter pressed in the name field: no « change » came before
  const body = { name: form.elements.name.value.trim(), club: form.elements.club.value.trim(), note: form.elements.note.value.trim(), ...(mode === "org" ? { as: "org" } : {}) };
  if (body.name.length < 2) { form.elements.name.focus(); return null; }
  if (mode !== "org" && body.name.split(/\s+/).filter(Boolean).length < 2) { msg.textContent = t("ct.err.fullname"); form.elements.name.focus(); return null; }
  btn.disabled = true;
  msg.textContent = "";
  try {
    const j = await api(`/${ev}/join`, { method: "POST", body });
    if (mode === "self" && !auth.session()) write(LS.who, { name: body.name, club: body.club });
    return j.session;
  } catch (err) {
    msg.textContent = errText(err);
    btn.disabled = false;
    return null;
  }
}
/** The team takes several names back at once, after a question: the training as it then is, or null. */
export async function leaveMany(s, pids) {
  if (!pids.length || !(await confirmBox(tn("ct.sel.q", pids.length), { ok: t("ct.remove") }))) return null;
  try { return (await api(`/${s.id}/leave`, { method: "POST", body: { pids } })).session; }
  catch (err) { alertBox(errText(err)); return null; }
}
/** A name taken back after a question: the training as it then is, or null. */
export async function leave(s, pid) {
  const p = s.people.find((x) => x.id === pid);
  if (!p) return null;
  if (!(await confirmBox(t(p.mine ? "ct.leave.q" : "ct.remove.q", { name: p.name }), { ok: t(p.mine ? "ct.leave" : "ct.remove") }))) return null;
  try { return (await api(`/${s.id}/leave`, { method: "POST", body: { pid } })).session; }
  catch (err) { alertBox(errText(err)); return null; }
}

export async function render(main, r) {
  await loadArea("clubtrain");
  const q = r.query || {};
  const me = auth.session();
  const title = t("ct.title");
  // a link's code kept in this browser, so that the page shows its trainings again without the link: a club's own link
  // (?club=<org>&code=, always the same) or one training's (?e=<event>&code=)
  const linked = /^[a-z0-9]{6,20}$/.test(q.e || "") ? q.e : null;
  if (SLUG.test(q.c || "")) write(LS.codes, { ...read(LS.codes, {}), [`s.${q.c}`]: q.c });       // (ozimut.com/e/<name>)
  if (/^[a-z2-9]{8,20}$/.test(q.code || "")) {
    if (/^\d{1,9}$/.test(q.club || "")) write(LS.codes, { ...read(LS.codes, {}), [`c${Number(q.club)}`]: q.code });
    else if (linked) write(LS.codes, { ...read(LS.codes, {}), [linked]: q.code });
  }
  main.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  // « Nouvel entraînement » for the accounts that organise (the Orga module shown, an administrator): Orga itself is not
  // offered on a phone (owner, 2026-11-30); on a phone or a narrow window only, as « Gérer »: a computer creates in Orga
  const organiser = !!me && !me.demo && (me.orga || me.admin);
  const head = () => html`<div class="page-head"><div><h1>${title}</h1><p class="lede">${t("ct.lede")}</p></div>
    ${organiser ? html`<div class="row ct-phone-only"><button class="btn btn-primary" type="button" id="ct-new">${t("ct.new")}</button></div>` : ""}</div>`;
  const S = { data: null, open: {}, managing: {}, sel: linked, gone: false };

  async function load() {
    try { S.data = await api(""); }
    catch (e) {
      main.innerHTML = html`${head()}<div class="notice">${e.status === 503 ? t("ct.notReady") : errText(e)}</div>`;
      return false;
    }
    // the links that open nothing any more (a code changed, an event deleted or over): forgotten
    if (S.data.stale?.length) {
      const codes = read(LS.codes, {});
      for (const ev of S.data.stale) delete codes[ev];
      write(LS.codes, codes);
    }
    await whole(current());
    return true;
  }
  /** A past training comes in short in the list (`lazy`): read whole when it is the one shown. */
  async function whole(s) {
    if (!s?.lazy) return;
    try { Object.assign(s, (await api(`/${s.id}/view`)).session); }
    catch (e) { Object.assign(s, { people: [], open: false, access: "club", manage: false, noreg: true }); }
    s.lazy = false;
  }
  /** The training shown: the one chosen, else the next to come, else the last one held. */
  function current() {
    const L = S.data.sessions;
    let s = L.find((x) => x.id === S.sel);
    if (!s) { s = L.find((x) => x.date >= S.data.today) || L[L.length - 1] || null; S.sel = s?.id || null; }
    return s;
  }
  const selfWho = () => (me ? { name: displayName(S.data.me?.name || ""), club: S.data.me?.club || "" } : { name: "", club: "", ...read(LS.who, {}) });

  /** The trainings, on the left: those to come, then the last two months'; one select on a phone. */
  function listHtml() {
    const D = S.data, next = D.sessions.filter((s) => s.date >= D.today), past = D.sessions.filter((s) => s.date < D.today).reverse();
    const day = (s) => `${dateFormat({ weekday: "short", day: "numeric", month: "short" }).format(dayDate(s.date))}${s.time ? ` · ${s.time}` : ""}`;
    const count = (s) => (s.people && !s.locked ? s.people.length : s.n || 0);
    const item = (s) => html`<button type="button" class="ct-item ${s.id === S.sel ? "on" : ""} ${s.date < D.today ? "ct-old" : ""}" data-pick="${s.id}" aria-current="${s.id === S.sel ? "true" : "false"}">
      <span class="ct-i-day">${day(s)}</span><b>${s.title}</b>
      <span class="muted">${[s.locked ? "🔒" : "", count(s) ? tn("ct.count", count(s)) : "", s.open || s.date < D.today ? "" : t("ct.closedTag"), s.analysis ? t("ct.analysis.tag") : ""].filter(Boolean).join(" · ")}</span></button>`;
    const opt = (s) => html`<option value="${s.id}" ${raw(s.id === S.sel ? "selected" : "")}>${day(s)} — ${s.title}</option>`;
    return html`<select class="ct-pick-sel" id="ct-pick" aria-label="${t("ct.pick")}">
        ${next.length ? html`<optgroup label="${t("ct.list.next")}">${next.map(opt)}</optgroup>` : ""}
        ${past.length ? html`<optgroup label="${t("ct.past.title")}">${past.map(opt)}</optgroup>` : ""}</select>
      ${next.length ? html`<h3 class="ct-h-next">${t("ct.list.next")}</h3>${next.map(item)}` : ""}
      ${past.length ? html`<h3 class="ct-h-past">${t("ct.past.title")} <span>${past.length}</span></h3>${past.map(item)}` : ""}`;
  }
  function top(s, managing) {
    const d = dayDate(s.date), nav = navLinks(s), past = s.date < S.data.today;
    return html`<div class="ct-top">
        <div class="ct-day" aria-hidden="true"><span>${dateFormat({ weekday: "short" }).format(d)}</span><b>${d.getDate()}</b><span>${dateFormat({ month: "short" }).format(d)}</span></div>
        <div class="ct-main">
          <h2>${s.title} ${past ? html`<span class="tag">${t("ct.pastTag")}</span>` : !s.open ? html`<span class="tag tag-warn">${t("ct.closedTag")}</span>` : ""} ${!past && (s.manage || s.access === "public") ? html`<span class="tag" title="${t(`ct.acc.${s.access}.tip`)}">${t(`ct.acc.${s.access}`)}</span>` : ""}</h2>
          <p class="ct-when">${whenText(s)}${s.club ? html` <span class="ct-club">· ${s.club}</span>` : ""}</p>
          ${s.place || coords(s) ? html`<p class="ct-place"><b>${t("ct.place")}</b> ${s.place}${coords(s) ? html` <span class="muted">${coords(s)}</span>` : ""}</p>` : ""}
          ${nav.length || s.analysis || s.analysisLocked ? html`<p class="ct-nav">${nav.length ? html`<b class="ct-nav-l">${t("ct.nav.label")}</b>` : ""}${nav}${s.analysis ? html`<a class="btn btn-sm btn-primary" href="#/analyses?id=${s.analysis}">${t("ct.analysis")}</a>`
            : s.analysisLocked ? html`<span class="btn btn-sm ct-an-off" aria-disabled="true" title="${t(s.access === "club" ? "ct.analysis.lockedClub" : me ? "ct.analysis.locked" : "ct.analysis.lockedGuest")}">🔒 ${t("ct.analysis")}</span>` : ""}</p>` : ""}
          ${s.deadline ? html`<p class="ct-deadline"><b>${t("ct.deadline")}</b> ${s.deadline}</p>` : ""}
          ${s.note ? html`<p class="ct-note">${s.note}</p>` : ""}
        </div>
        ${s.manage ? html`<div class="ct-tools ${managing ? "" : "ct-phone-only"}"><button class="btn btn-sm" type="button" data-act="manage" aria-expanded="${managing ? "true" : "false"}">${t(managing ? "ct.manage.close" : "ct.manage")}</button></div>` : ""}
      </div>`;
  }
  function card(s) {
    const past = s.date < S.data.today, managing = s.manage && !!S.managing[s.id];
    const own = s.people.filter((p) => p.mine);
    // the form shown: one's own name while it is not on the list, else the one asked for (someone else's)
    const mode = S.open[s.id] || (!own.length && !past && s.open ? "self" : null);
    return html`<section class="card ct-s ${past ? "ct-past" : ""}" id="ct-s-${s.id}" data-s="${s.id}">
      ${top(s, managing)}
      ${s.locked ? html`<div class="card-body ct-body ct-lock">
        ${s.canJoin ? html`${blindList(s)}
          ${own.length && !mode ? html`<p class="ct-in">${t("ct.in", { names: own.map((p) => p.name).join(", ") })}</p>` : ""}
          ${mode ? joinForm(mode, mode === "self" ? selfWho() : { name: "", club: "" }, null) : ""}
          ${mode !== "other" && !past && (own.length || mode === "self") ? html`<p class="ct-more"><button class="btn btn-sm" type="button" data-act="other">${t("ct.addOther")}</button></p>` : ""}`
          : s.n ? html`<h3>${tn("ct.count", s.n)}</h3>` : ""}
        ${s.access === "club" ? html`<p class="ct-lock-msg">🔒 ${t(me ? "ct.lock.club" : "ct.lock.club.guest")}</p>`
          : !me ? html`<p class="ct-lock-msg">🔒 ${raw(t(appKey(s.registered ? "ct.lock.account.in" : s.canJoin ? "ct.lock.account.more" : "ct.lock.account"), { a: `<a href="#/?s=login">`, b: "</a>", c: `<a href="#/compte/inscription">`, d: "</a>" }))}</p>`
          : html`<form class="ct-unlock"><p class="ct-lock-msg">🔒 ${t(s.registered ? "ct.lock.code.in" : s.canJoin ? "ct.lock.code.more" : "ct.lock.code")}</p>
            <span class="row"><label class="field"><span>${t("ct.lock.label")}</span><input name="code" maxlength="12" autocapitalize="none" autocomplete="off" spellcheck="false" required></label>
              <button class="btn btn-primary" type="submit">${t("ct.lock.btn")}</button><span class="muted ct-msg" role="status"></span></span></form>`}
      </div>` : managing ? html`<div class="ct-manage" data-manage="${s.id}"></div>` : s.noreg && !s.manage ? "" : html`<div class="card-body ct-body">
        ${s.noreg ? "" : plist(s, s.manage)}
        ${own.length && !mode ? html`<p class="ct-in">${t("ct.in", { names: own.map((p) => p.name).join(", ") })}</p>` : ""}
        ${mode ? joinForm(mode, mode === "self" ? selfWho() : { name: "", club: s.clubCode ? "" : selfWho().club }, { code: s.clubCode, name: s.club }) : ""}
        ${mode !== "other" && !past && (own.length || mode === "self") ? html`<p class="ct-more"><button class="btn btn-sm" type="button" data-act="other">${t("ct.addOther")}</button></p>` : ""}
      </div>`}
    </section>`;
  }
  /** The organisers' panels, drawn where a card asks for them (the Orga tab's own page: ./trainreg.js). */
  async function fillManage() {
    for (const box of main.querySelectorAll("[data-manage]:empty")) (await import("./trainreg.js")).render(box, { id: box.dataset.manage }, { compact: true });
  }
  /** The list and the training shown, drawn again. */
  function parts() {
    const s = current(), list = $(".ct-list", main), det = $(".ct-detail", main);
    if (!list || !det) return draw();
    list.innerHTML = listHtml();
    det.innerHTML = s ? card(s) : "";
    fillManage();
  }
  /** A training as the server just returned it (a name added or taken back): shown. */
  function redraw(s) {
    const i = S.data.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) S.data.sessions[i] = s = { ...S.data.sessions[i], ...s };
    parts();
  }
  function draw() {
    const D = S.data, s = current();
    S.gone = S.gone || (!!linked && !D.sessions.some((x) => x.id === linked));
    main.innerHTML = html`${head()}
      ${S.gone ? html`<div class="notice">${t("ct.err.linkGone")}</div>` : ""}
      ${s ? html`<div class="ct-split"><nav class="ct-list" aria-label="${title}">${listHtml()}</nav><div class="ct-detail">${card(s)}</div></div>`
        : html`<div class="notice info">${t(me ? "ct.empty" : "ct.empty.guest")}</div>`}`;
    fillManage();
  }
  async function pick(id) {
    const s = S.data.sessions.find((x) => x.id === id);
    if (!s) return;
    await whole(s);
    S.sel = id;
    history.replaceState(null, "", `${BASE}?e=${id}`);
    parts();
  }

  // ---- what others change shows here by itself (owner, 2026-11-30): the training shown is asked every few seconds whether
  // its list changed, and read again when it did; what is being typed stays (only the list, the head and the names change)
  async function refresh(force) {
    if (!S.data || !main.isConnected || document.hidden) return;
    const s = current();
    if (!force && s && (s.date < S.data.today || s.locked)) return;          // (a past training's list no longer moves; a locked one shows none)
    if (!force && s) {
      try { if ((await api(`/${s.id}/stamp`)).v === s.v) return; } catch (e) { /* gone, or closed: the list says */ }
    }
    const fresh = await api("").catch(() => null);
    if (!fresh || !main.isConnected) return;
    const had = !!$(".ct-split", main);
    S.data = fresh;
    await whole(current());
    const cur = current(), det = $(".ct-detail", main), shown = det?.firstElementChild;
    if (!had || !cur || !shown || shown.dataset.s !== cur.id) return draw();
    $(".ct-list", main).innerHTML = listHtml();
    const managing = cur.manage && !!S.managing[cur.id];
    const tmp = document.createElement("div");
    tmp.innerHTML = top(cur, managing);
    $(".ct-top", shown)?.replaceWith(tmp.firstElementChild);
    if (!managing) swapPlist(shown, cur, cur.manage);          // (the team's panel follows on its own)
  }
  const timer = setInterval(() => refresh(false), LIVE_MS);
  const onShow = () => { if (!document.hidden) refresh(true); };
  document.addEventListener("visibilitychange", onShow);

  /** A new training: an Orga event of the kind « club training » made here, its sign-up opened at once, then its panel. */
  function newDialog() {
    const dlg = document.createElement("dialog");
    dlg.className = "mg-dialog ct-dialog";
    dlg.innerHTML = html`<form method="dialog" class="mg-dlg">
      <h2>${t("ct.new")}</h2>
      <div class="ct-grid">
        <label class="field ct-wide"><span>${t("ct.d.title")}</span><input name="title" maxlength="120" required></label>
        <label class="field"><span>${t("ct.d.date")}</span><input type="date" name="date" required></label>
        <label class="field"><span>${t("ct.d.time")}</span><input name="time" maxlength="8" inputmode="numeric"></label>
        <label class="field ct-wide"><span>${t("ct.d.place")}</span><input name="place" maxlength="160"></label>
        <label class="field"><span>${t("ct.d.gps")}</span><input name="gps" maxlength="60"></label>
        <label class="field"><span>${t("ct.d.url")}</span><input name="url" maxlength="600" inputmode="url"></label>
        <label class="field ct-wide"><span>${t("ct.d.access")}</span><select name="access">${ACCESS.map((a) => html`<option value="${a}">${t(`ct.acc.${a}.tip`)}</option>`)}</select></label>
      </div>
      <div class="mg-sec row" style="justify-content:flex-end;gap:8px"><span class="muted" id="ct-dlg-msg" role="status"></span>
        <button type="button" class="btn btn-sm" id="ct-dlg-cancel">${t("dlg.cancel")}</button>
        <button type="submit" class="btn btn-sm btn-primary">${t("ct.new.create")}</button></div></form>`;
    document.body.append(dlg);
    dlg.showModal();
    const form = $("form", dlg), f = (n) => form.elements[n], say = (m) => { $("#ct-dlg-msg", dlg).textContent = m; };
    dateWords(f("date"));
    bindPoint(form);
    dlg.addEventListener("close", () => dlg.remove());
    $("#ct-dlg-cancel", dlg).addEventListener("click", () => dlg.close());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const time = parseTime(f("time").value);
      if (f("title").value.trim().length < 3) { say(t("ct.err.title")); f("title").focus(); return; }
      if (!f("date").value) { say(t("ct.err.date")); f("date").focus(); return; }
      if (time === null) { say(t("ct.err.time")); f("time").focus(); return; }
      const pt = readPoint(form);
      if (pt.error) { say(t(`ct.d.${pt.error}.bad`)); f(pt.error).focus(); return; }
      // the event's country: the site's when the account has joined it, else the first it has joined
      const mine = (me.countries || []).filter((c) => c.status === "ok").map((c) => c.cc);
      const cc = mine.includes(country.current()) ? country.current() : mine[0] || (me.lic ? "FR" : country.current());
      say(t("ct.saving"));
      try {
        const r = await fetch("api/events", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "training", form: "individual", country: cc, name: f("title").value.trim(), date: f("date").value, club: S.data?.me?.club || "" }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.event) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status) });
        await api(`/${j.event.id}`, { method: "PUT", body: { access: f("access").value, time, place: f("place").value, lat: pt.lat, lon: pt.lon, url: pt.url } });
        dlg.close();
        S.managing[j.event.id] = true;
        S.sel = j.event.id;
        if (await load()) draw();
      } catch (err) { say(errText(err)); }
    });
    f("title").focus();
  }

  // the organisers' panel changed the training's settings: the list and the card's head follow, the panel left as it is
  main.addEventListener("ct:changed", () => refresh(true));
  const sessionOf = (el) => S.data?.sessions.find((x) => x.id === el.closest("[data-s]")?.dataset.s);
  main.onchange = (e) => { if (e.target.id === "ct-pick") pick(e.target.value); };
  main.onsubmit = async (e) => {
    // the club's code typed: kept in this browser once it is the right one, and everything read again
    const lock = e.target.closest("form.ct-unlock");
    if (lock) {
      e.preventDefault();
      const s = sessionOf(lock), code = lock.elements.code.value.trim().toLowerCase(), msg = $(".ct-msg", lock);
      if (!s) return;
      if (!PASS.test(code)) { msg.textContent = t("ct.err.code"); return; }
      msg.textContent = "";
      try {
        await api(`/${s.id}/unlock`, { method: "POST", body: { code } });
        write(LS.codes, { ...read(LS.codes, {}), [`k.${code}`]: code });
        if (await load()) draw();
      } catch (err) { msg.textContent = errText(err); }
      return;
    }
    const form = e.target.closest("form.ct-join");
    if (!form || form.closest(".ct-manage")) return;       // (the organisers' panel handles its own)
    e.preventDefault();
    const s = sessionOf(form);
    const next = s && await submitJoin(form, s.id);
    if (next) { delete S.open[s.id]; redraw(next); }
  };
  main.onclick = async (e) => {
    const b = e.target.closest("[data-act], [data-pick], #ct-new");
    if (!b || !S.data || b.closest(".ct-manage")) return;
    if (b.id === "ct-new") return newDialog();
    if (b.dataset.pick) return pick(b.dataset.pick);
    const s = sessionOf(b), act = b.dataset.act;
    if (!s) return;
    if (act === "manage") {
      // opened: the organisers' panel in the card; closed: the list read again, with what was changed there
      S.managing[s.id] = !S.managing[s.id];
      if (S.managing[s.id]) parts(); else if (await load()) draw();
      return;
    }
    if (act === "other") { S.open[s.id] = "other"; parts(); $(`#ct-s-${s.id} form.ct-join input[name=name]`, main)?.focus(); return; }
    if (act === "close") { delete S.open[s.id]; parts(); return; }
    if (act === "export") { try { await exportPeople(s); } catch (err) { alertBox(errText(err)); } return; }
    if (act === "leave") { const next = await leave(s, b.dataset.p); if (next) redraw(next); }
    if (act === "leave-sel") { const next = await leaveMany(s, selected(b.closest(".ct-plist"))); if (next) redraw(next); }
  };

  if (await load()) draw();
  return { title, cleanup: () => { clearInterval(timer); document.removeEventListener("visibilitychange", onShow); } };
}

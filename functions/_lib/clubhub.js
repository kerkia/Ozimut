// The members' area of a club's site (docs/sites/design.md « The members' area »): storage and rules, R2 only.
//   clubhub/<org>/cards/<uid>.json      a member's card: what they show to the others (per field), SportIdent cards, the
//                                       person to call, a photo (clubhub/<org>/photos/<uid>)
//   clubhub/<org>/collect/<id>.json     a race the club collects sign-ups for, its entries inside; its summary in the custom
//                                       metadata so that one list gives the index
//   clubhub/<org>/docs/<id>             a reserved document, its name, title, kind, size, who and when in custom metadata
//   clubhub/<org>/board.json            small ads, and the seats asked in the cars the collections' entries offer
//   clubhub/<org>/messages/<group>.json the last 200 messages of a group (all, juniors, competitors, committee)
// Every write is a read-modify-write with `onlyIf` (as _lib/trainings.js mutate). The functions here know no D1: the API
// (functions/api/clubhub/[[path]].js) resolves accounts, rights and « Mes coureurs », and hands the people over.

export const ROOT = "clubhub/";
export const prefix = (org) => `${ROOT}${org}/`;
export const GROUPS = ["all", "juniors", "competitors", "committee"];
export const MAX_ENTRIES = 400;          // entries a collection
export const MAX_COLLECTS = 400;         // collections kept a club
export const MAX_MSGS = 200;             // messages kept a group
export const MAX_ADS = 120;
export const MAX_CARDS = 5;              // SportIdent cards a member
export const DOC_MAX = 20 * 1024 * 1024;
export const PHOTO_MAX = 600 * 1024;
export const DOC_TYPES = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint", pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text", ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation", txt: "text/plain", csv: "text/csv",
};
export const DOC_KINDS = ["ag", "report", "rules", "forms", "other"];
const JSON_TYPE = { httpMetadata: { contentType: "application/json; charset=utf-8" } };
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";

export const randomId = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
export const nowIso = () => new Date().toISOString();
export const parisToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const text = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
const line = (v, max) => text(v, max).replace(/\s+/g, " ").trim();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v) => (DAY.test(String(v || "")) ? String(v) : "");
const num = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const money = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 100) / 100 : null; };
const cardNo = (v) => (/^\d{3,10}$/.test(String(v ?? "").trim()) ? String(v).trim() : "");
const fold = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const keyOf = (org, kind, id) => `${prefix(org)}${kind}/${id}.json`;
export const ID = /^[a-z2-9]{6,16}$/;

// ---- R2 -------------------------------------------------------------------------------------------------------------------
export async function readJson(env, key) {
  const o = await env.BUCKET.get(key);
  return o ? await o.json().catch(() => null) : null;
}
/**
 * Read-modify-write of one JSON object: fn(doc) changes it in place and returns what the caller gets ({ error } stops);
 * `make()` gives a new doc when there is none (null: « not found »), `meta(doc)` its custom metadata. Up to 14 tries.
 */
export async function mutateJson(env, key, fn, make = null, meta = null) {
  for (let i = 0; i < 14; i++) {
    if (i) await new Promise((r) => setTimeout(r, 15 + Math.random() * 50 * i));
    const o = await env.BUCKET.get(key);
    const doc = o ? await o.json().catch(() => null) : make ? make() : null;
    if (!doc) return { error: "not found" };
    const out = await fn(doc);
    if (out?.error) return out;
    if (out?.unchanged) return out;
    doc.updated = nowIso();
    const put = await env.BUCKET.put(key, JSON.stringify(doc), { ...JSON_TYPE, ...(meta ? { customMetadata: meta(doc) } : {}),
      onlyIf: o ? { etagMatches: o.etag } : { etagDoesNotMatch: "*" } });
    if (put) return out || {};
  }
  return { error: "busy" };
}

// ---- cards ------------------------------------------------------------------------------------------------------------------
/** A member's card as sent, checked over the card kept (`was`): only the fields the member may set. */
export function cleanCard(b, was = {}) {
  const c = { ...emptyCard(), ...was };
  if (b.phone !== undefined) c.phone = line(b.phone, 30).replace(/[^\d+ ().-]/g, "");
  if (b.mail !== undefined) { const m = line(b.mail, 120).toLowerCase(); c.mail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) ? m : ""; }
  if (b.showMail !== undefined) c.showMail = !!b.showMail;
  if (b.showPhone !== undefined) c.showPhone = !!b.showPhone;
  if (b.sex !== undefined) c.sex = b.sex === "F" || b.sex === "M" ? b.sex : "";
  if (Array.isArray(b.cards)) {
    const seen = new Set(), cards = [];
    for (const x of b.cards.slice(0, MAX_CARDS)) {
      const no = cardNo(x?.no);
      if (!no || seen.has(no)) continue;
      seen.add(no);
      cards.push({ no, label: line(x.label, 24), def: !!x.def });
    }
    if (cards.length && !cards.some((x) => x.def)) cards[0].def = true;
    let d = false;
    for (const x of cards) { if (x.def && !d) d = true; else x.def = false; }
    c.cards = cards;
  }
  if (b.emergency !== undefined) {
    const e = b.emergency || {};
    c.emergency = { name: line(e.name, 80), phone: line(e.phone, 30).replace(/[^\d+ ().-]/g, "") };
    if (!c.emergency.name && !c.emergency.phone) c.emergency = null;
  }
  return c;
}
export const emptyCard = () => ({ phone: "", mail: "", showMail: false, showPhone: false, sex: "", cards: [], emergency: null, photo: "" });
export const defaultCard = (card) => (card?.cards || []).find((x) => x.def)?.no || card?.cards?.[0]?.no || "";

/**
 * The directory as `viewer` ({ uid, manager }) sees it. `members`: [{ uid, first, last, cat, roles: [..], junior }] (the org's
 * members in force, from D1); `cards`: { [uid]: card }; `email`: { [uid]: the account's address }. E-mail and phone only when
 * the member shows them (or it is oneself), the person to call to managers only.
 */
export function directoryRows(members, cards, viewer, email = {}) {
  return members.map((m) => {
    const c = cards[m.uid] || emptyCard(), self = String(m.uid) === String(viewer.uid);
    const row = { uid: m.uid, first: m.first || "", last: m.last || "", cat: m.cat || "", officer: (m.roles || []).length > 0, roles: m.roles || [],
      junior: !!m.junior, photo: !!c.photo, cards: (c.cards || []).map((x) => x.no) };
    const mail = c.mail || email[m.uid] || "";
    if (mail && (c.showMail || self)) row.mail = mail;
    if (c.phone && (c.showPhone || self)) row.phone = c.phone;
    if (viewer.manager && c.emergency) row.emergency = c.emergency;
    return row;
  }).sort((a, b) => fold(a.last).localeCompare(fold(b.last)) || fold(a.first).localeCompare(fold(b.first)));
}

// ---- collections ----------------------------------------------------------------------------------------------------------
/** The agenda's id of a race (« 12345 »): `agendaId`, else an `id` that is one (« 12345 », « a12345 »); "" when none. */
export const agendaIdOf = (r) => { const m = /^a?(\d{1,12})$/.exec(String(r?.agendaId || r?.id || "").trim()); return m ? m[1] : ""; };
/** A collection as an officer sends it (create, or change over `was`): { collect } or { error }. */
export function cleanCollect(b, was = null) {
  const r = b.race || was?.race || {};
  const race = { id: line(r.id, 40), name: line(r.name, 140), date: day(r.date), end: day(r.end), place: line(r.place, 140),
    discipline: line(r.discipline, 30), level: line(r.level, 60), url: /^https:\/\/\S{4,400}$/.test(String(r.url || "")) ? String(r.url) : "",
    agendaId: agendaIdOf(r) };
  if (!race.name || !race.date) return { error: "race" };
  const kind = (b.kind ?? was?.kind) === "relay" ? "relay" : "race";
  const circuits = [];
  for (const c of (Array.isArray(b.circuits) ? b.circuits : was?.circuits || []).slice(0, 40)) {
    const name = line(c?.name, 40);
    if (!name || circuits.some((x) => fold(x.name) === fold(name))) continue;
    circuits.push({ name, km: line(c.km, 12), note: line(c.note, 80) });
  }
  const p = b.prices ?? was?.prices ?? {};
  const prices = { adult: money(p.adult), young: money(p.young), rent: money(p.rent), lodging: money(p.lodging), meal: money(p.meal) };
  const o = b.options ?? was?.options ?? {};
  const options = { carshare: o.carshare !== false, lodging: !!o.lodging, meal: !!o.meal };
  const deadline = b.deadline !== undefined ? day(b.deadline) : was?.deadline || "";
  const clubDeadline = b.clubDeadline !== undefined ? day(b.clubDeadline) : was?.clubDeadline || "";
  const note = b.note !== undefined ? text(b.note, 1500) : was?.note || "";
  return { collect: { race, kind, circuits, prices, options, deadline, clubDeadline, note, lodgingNote: b.lodgingNote !== undefined ? line(b.lodgingNote, 200) : was?.lodgingNote || "" } };
}
export function newCollect(org, fields, actor) {
  return { v: 1, id: randomId(10), org: Number(org) || org, ...fields, state: "open", entries: [], by: actor.uid, byName: actor.name || "",
    created: nowIso(), sentAt: "", sentBy: 0, sentByName: "" };
}
/** The summary kept in the custom metadata (strings only). */
export const collectMeta = (c) => ({ name: String(c.race?.name || "").slice(0, 140), date: c.race?.date || "", end: c.race?.end || "", state: c.state,
  kind: c.kind || "race", club: c.clubDeadline || "", ag: agendaIdOf(c.race), n: String((c.entries || []).filter((e) => !e.cancelled && (c.kind !== "relay" || e.avail === "yes")).length) });
/** open | closed | sent, and « past » once the race is over. */
export const stateOf = (c, today = parisToday()) => ((c.race?.end || c.race?.date || "9999") < today ? "past" : c.state);
/** Would an entry made today be late (after the club's deadline, or the collection closed or sent)? */
export const lateNow = (c, today = parisToday()) => c.state !== "open" || (!!c.clubDeadline && today > c.clubDeadline);

/** The keys a person is known by: their licence, their account, their name. One entry a person and collection. */
export function personKeys(p) {
  const out = [];
  if (p.licence) out.push(`l${p.licence}`);
  if (p.uid) out.push(`u${p.uid}`);
  const n = fold(`${p.first} ${p.last}`);
  if (n) out.push(`n${n}`);
  return out;
}
export const entryOfPerson = (c, p) => {
  const keys = new Set(personKeys(p));
  return (c.entries || []).find((e) => !e.cancelled && personKeys(e).some((k) => keys.has(k))) || null;
};
/** May `actor` ({ uid, officer }) change or take back this entry: the person's own, one they made, or an officer's. */
export const mayTouch = (e, actor) => !!actor.officer || (!!actor.uid && (String(e.uid) === String(actor.uid) || String(e.by) === String(actor.uid)));

/** The entry's own fields from a body, checked against the collection: { fields } or { error }. */
function entryFields(c, b, person) {
  const f = { remark: text(b.remark, 400) };
  if (c.kind === "relay") {
    if (!["yes", "maybe", "no"].includes(b.avail)) return { error: "avail" };
    f.avail = b.avail; f.circuit = ""; f.card = ""; f.rent = false; f.options = {};
    return { fields: f };
  }
  const circuit = line(b.circuit, 40);
  if (c.circuits.length) {
    const hit = c.circuits.find((x) => fold(x.name) === fold(circuit));
    if (!hit) return { error: "circuit" };
    f.circuit = hit.name;
  } else {
    if (!circuit) return { error: "circuit" };
    f.circuit = circuit;
  }
  f.rent = b.card === "rent";
  f.card = f.rent ? "" : cardNo(b.card) || (b.card === undefined ? person.card || "" : "");
  const o = b.options || {}, opts = {};
  if (c.options?.carshare) {
    const seats = num(o.seats, 1, 8);
    if (seats) opts.seats = seats; else if (o.need) opts.need = true;
    if (opts.seats || opts.need) opts.from = line(o.from, 60);
  }
  if (c.options?.lodging && o.lodging) opts.lodging = true;
  if (c.options?.meal && o.meal) opts.meal = true;
  f.options = opts;
  return { fields: f };
}

/**
 * Add an entry for `person` ({ kind: "self"|"runner"|"member", uid?, runner?, first, last, licence, cat, card }) made by
 * `actor` ({ uid, name, officer }): one entry a person; late after the club's deadline; flagged when the list was sent.
 */
export function addEntry(c, person, b, actor, today = parisToday()) {
  if (stateOf(c, today) === "past") return { error: "past" };
  const had = entryOfPerson(c, person);
  if (had) return { error: "already", entry: had.id };
  if ((c.entries || []).length >= MAX_ENTRIES) return { error: "full" };
  if (!person.first || !person.last) return { error: "who" };
  const r = entryFields(c, b, person);
  if (r.error) return r;
  const late = lateNow(c, today);
  const e = { id: randomId(8), kind: person.kind, uid: person.uid || 0, runner: person.runner || 0, first: person.first, last: person.last,
    licence: person.licence || "", cat: person.cat || line(b.cat, 8), ...r.fields, by: actor.uid, byName: actor.name || "", at: nowIso(),
    late, afterSent: c.state === "sent" || !!c.sentAt };
  if (!e.afterSent) delete e.afterSent;
  if (!e.late) delete e.late;
  c.entries = c.entries || [];
  c.entries.push(e);
  return { entry: e };
}
/** Change an entry (its fields, not the person). */
export function editEntry(c, id, b, actor, today = parisToday()) {
  const e = (c.entries || []).find((x) => x.id === id && !x.cancelled);
  if (!e) return { error: "not found" };
  if (!mayTouch(e, actor)) return { error: "forbidden" };
  if (stateOf(c, today) === "past" && !actor.officer) return { error: "past" };
  const r = entryFields(c, { card: e.rent ? "rent" : e.card, ...b }, { card: e.card });
  if (r.error) return r;
  Object.assign(e, r.fields);
  if (!e.cat && b.cat) e.cat = line(b.cat, 8);
  e.edited = nowIso(); e.editedBy = actor.uid;
  if (e.sent) e.changed = true;
  if (lateNow(c, today) && !actor.officer) e.late = true;
  if (actor.officer && b.late === false) delete e.late;          // the officer accepts a late request
  return { entry: e };
}
/** Take an entry back. Once the list was sent it stays, marked cancelled, for the officer to cancel it on the federation's
 *  site (`purge`, an officer's, removes it for good). */
export function removeEntry(c, id, actor, { purge = false } = {}) {
  const i = (c.entries || []).findIndex((x) => x.id === id);
  if (i < 0) return { error: "not found" };
  const e = c.entries[i];
  if (!mayTouch(e, actor)) return { error: "forbidden" };
  if (e.sent && !(purge && actor.officer)) { e.cancelled = nowIso(); e.cancelledBy = actor.uid; return { entry: e }; }
  c.entries.splice(i, 1);
  return { removed: id };
}
/** The officer marks the list as typed on the federation's site (on) or takes that back (off). */
export function markSent(c, on, actor) {
  if (on) {
    c.state = "sent"; c.sentAt = nowIso(); c.sentBy = actor.uid; c.sentByName = actor.name || "";
    c.entries = (c.entries || []).filter((e) => !e.cancelled);
    for (const e of c.entries) { e.sent = true; delete e.afterSent; delete e.changed; }
  } else {
    c.state = "open";
  }
  return { state: c.state, sentAt: c.sentAt };
}

// ---- export -----------------------------------------------------------------------------------------------------------------
const HEAD = {
  fr: ["Licence", "Nom", "Prénom", "Catégorie", "Circuit", "Puce"], en: ["Licence", "Last name", "First name", "Category", "Course", "Card"],
  de: ["Lizenz", "Nachname", "Vorname", "Kategorie", "Bahn", "Chip"], es: ["Licencia", "Apellido", "Nombre", "Categoría", "Recorrido", "Pinza"],
};
const RENT = { fr: "location", en: "hire", de: "Leihchip", es: "alquiler" };
/**
 * The list in the federation form's order — licence, last name, first name, category, circuit, card — sorted by circuit (the
 * collection's order) then name, and what to check before typing it: { rows, checks, csv }. Relays: the members available.
 */
export function exportList(c, lang = "fr") {
  const L = HEAD[lang] ? lang : "fr";
  const order = (c.circuits || []).map((x) => x.name);
  const live = (c.entries || []).filter((e) => !e.cancelled && (c.kind !== "relay" || e.avail === "yes"));
  const pos = (e) => { const i = order.indexOf(e.circuit); return i < 0 ? 999 : i; };
  live.sort((a, b) => pos(a) - pos(b) || fold(a.last).localeCompare(fold(b.last)) || fold(a.first).localeCompare(fold(b.first)));
  const rows = live.map((e) => ({ id: e.id, licence: e.licence || "", last: String(e.last || "").toUpperCase(), first: e.first || "", cat: e.cat || "",
    circuit: e.circuit || "", card: e.rent ? RENT[L] : e.card || "" }));
  const checks = [];
  const name = (e) => `${e.first} ${e.last}`;
  for (const e of live) {
    if (c.kind !== "relay" && !e.card && !e.rent) checks.push({ id: e.id, code: "card", name: name(e) });
    if (!e.licence) checks.push({ id: e.id, code: "licence", name: name(e) });
    if (c.kind !== "relay" && order.length && !order.includes(e.circuit)) checks.push({ id: e.id, code: "circuit", name: name(e), circuit: e.circuit });
    if (!e.cat) checks.push({ id: e.id, code: "cat", name: name(e) });
    if (e.late) checks.push({ id: e.id, code: "late", name: name(e) });
    if (e.afterSent) checks.push({ id: e.id, code: "afterSent", name: name(e) });
    if (e.changed) checks.push({ id: e.id, code: "changed", name: name(e) });
  }
  for (const e of (c.entries || []).filter((x) => x.cancelled)) checks.push({ id: e.id, code: "cancelled", name: name(e) });
  const cell = (v) => { const s = String(v ?? ""); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = "﻿" + [HEAD[L], ...rows.map((r) => [r.licence, r.last, r.first, r.cat, r.circuit, r.card])].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
  return { rows, checks, csv };
}

// ---- board ------------------------------------------------------------------------------------------------------------------
export const emptyBoard = () => ({ ads: [], seats: [] });
export function addAd(board, b, actor) {
  const title = line(b.title, 100), body = text(b.text, 800);
  if (!title) return { error: "title" };
  if (board.ads.filter((a) => String(a.uid) === String(actor.uid)).length >= 10) return { error: "too many" };
  const ad = { id: randomId(8), uid: actor.uid, name: actor.name || "", title, text: body, at: nowIso() };
  board.ads.unshift(ad);
  board.ads = board.ads.slice(0, MAX_ADS);
  return { ad };
}
export function removeAd(board, id, actor) {
  const i = board.ads.findIndex((a) => a.id === id);
  if (i < 0) return { error: "not found" };
  if (!actor.manager && String(board.ads[i].uid) !== String(actor.uid)) return { error: "forbidden" };
  board.ads.splice(i, 1);
  return { removed: id };
}
/** Ask a seat in the car an entry offers (the collection and the entry checked by the caller). */
export function askSeat(board, collect, entry, actor) {
  if (board.seats.some((s) => s.collect === collect && s.entry === entry && String(s.uid) === String(actor.uid))) return { unchanged: true };
  board.seats.push({ collect, entry, uid: actor.uid, name: actor.name || "", at: nowIso() });
  board.seats = board.seats.slice(-500);
  return { ok: true };
}
export function dropSeat(board, collect, entry, actor) {
  const n = board.seats.length;
  board.seats = board.seats.filter((s) => !(s.collect === collect && s.entry === entry && String(s.uid) === String(actor.uid)));
  return n === board.seats.length ? { unchanged: true } : { ok: true };
}
/** Car-sharing from the collections to come: [{ collect, race, offers: [{ entry, uid, name, seats, left, from, asked: [names], mine }],
 *  needs: [{ entry, uid, name, from }] }], only races with something in it. */
export function carshare(collects, board, viewerUid, today = parisToday()) {
  const out = [];
  for (const c of collects) {
    if (c.kind === "relay" || stateOf(c, today) === "past") continue;
    const offers = [], needs = [];
    for (const e of c.entries || []) {
      if (e.cancelled) continue;
      const name = `${e.first} ${e.last}`;
      if (e.options?.seats) {
        const asked = board.seats.filter((s) => s.collect === c.id && s.entry === e.id);
        offers.push({ entry: e.id, uid: e.uid, name, seats: e.options.seats, left: Math.max(0, e.options.seats - asked.length), from: e.options.from || "",
          asked: asked.map((s) => s.name), mine: asked.some((s) => String(s.uid) === String(viewerUid)) });
      } else if (e.options?.need) needs.push({ entry: e.id, uid: e.uid, name, from: e.options.from || "" });
    }
    if (offers.length || needs.length) out.push({ collect: c.id, race: c.race, offers, needs });
  }
  return out.sort((a, b) => a.race.date.localeCompare(b.race.date));
}

// ---- messages ---------------------------------------------------------------------------------------------------------------
/** Who reads and writes a group: « all » every member reads, managers and officers write; « committee » the officers; the
 *  others every member. `r`: the asker's rights. */
export function groupRights(group, r) {
  const officer = !!(r.manage || r.entries || r.site || r.organise || r.treasure);
  if (group === "committee") return { read: officer, post: officer };
  if (group === "all") return { read: !!r.member, post: officer };
  return { read: !!r.member, post: !!r.member };
}
export function postMessage(doc, b, actor) {
  const body = text(b.text, 2000);
  if (!body) return { error: "text" };
  doc.msgs = Array.isArray(doc.msgs) ? doc.msgs : [];
  const m = { id: randomId(8), uid: actor.uid, name: actor.name || "", text: body, at: nowIso() };
  doc.msgs.push(m);
  doc.msgs = doc.msgs.slice(-MAX_MSGS);
  return { msg: m };
}
export function removeMessage(doc, id, actor) {
  const i = (doc.msgs || []).findIndex((m) => m.id === id);
  if (i < 0) return { error: "not found" };
  if (!actor.manager && String(doc.msgs[i].uid) !== String(actor.uid)) return { error: "forbidden" };
  doc.msgs.splice(i, 1);
  return { removed: id };
}

// ---- documents --------------------------------------------------------------------------------------------------------------
/** A file's extension and media type when it is one the area takes, else null. */
export function docType(name, type) {
  const ext = String(name || "").toLowerCase().match(/\.([a-z0-9]{2,5})$/)?.[1] || "";
  if (DOC_TYPES[ext]) return { ext, type: DOC_TYPES[ext] };
  const hit = Object.entries(DOC_TYPES).find(([, t]) => t === type);
  return hit ? { ext: hit[0], type: hit[1] } : null;
}
export const safeName = (s) => line(s, 120).replace(/[\\/:*?"<>|]+/g, "-") || "document";

// ---- account deletion -------------------------------------------------------------------------------------------------------
/** In a collection: the person's own entries to come go, those they made for others keep the person and lose the maker. */
export function forgetInCollect(c, uid, today = parisToday()) {
  const coming = stateOf(c, today) !== "past";
  const n = (c.entries || []).length;
  c.entries = (c.entries || []).filter((e) => !(coming && String(e.uid) === String(uid)));
  let changed = c.entries.length !== n;
  for (const e of c.entries) {
    if (String(e.by) === String(uid)) { e.by = 0; e.byName = ""; changed = true; }
    if (String(e.uid) === String(uid)) { e.uid = 0; changed = true; }
  }
  if (String(c.by) === String(uid)) { c.by = 0; changed = true; }
  return changed;
}
export function forgetInBoard(board, uid) {
  const n = board.ads.length + board.seats.length;
  board.ads = board.ads.filter((a) => String(a.uid) !== String(uid));
  board.seats = board.seats.filter((s) => String(s.uid) !== String(uid));
  return n !== board.ads.length + board.seats.length;
}
/** Messages stay, under « ancien membre » (no name, no account). */
export function forgetInMessages(doc, uid) {
  let changed = false;
  for (const m of doc.msgs || []) if (String(m.uid) === String(uid)) { m.uid = 0; m.name = ""; m.former = true; changed = true; }
  return changed;
}
/** An account deleted: its cards and photos in every club, its entries to come, its ads and seats; its messages unsigned. */
export async function forgetUser(env, uid) {
  if (!env.BUCKET || !uid) return;
  let cursor;
  const orgs = new Set();
  do {
    const l = await env.BUCKET.list({ prefix: ROOT, cursor, limit: 1000 });
    for (const o of l.objects) {
      const m = /^clubhub\/([^/]+)\/(cards|photos|collect|messages)\/([^/]+?)(\.json)?$/.exec(o.key) || /^clubhub\/([^/]+)\/board\.json$/.exec(o.key);
      if (!m) continue;
      orgs.add(m[1]);
      if ((m[2] === "cards" || m[2] === "photos") && m[3] === String(uid)) await env.BUCKET.delete(o.key);
      else if (m[2] === "collect") await mutateJson(env, o.key, (c) => (forgetInCollect(c, uid) ? {} : { unchanged: true }), null, collectMeta);
      else if (m[2] === "messages") await mutateJson(env, o.key, (d) => (forgetInMessages(d, uid) ? {} : { unchanged: true }));
      else if (!m[2]) await mutateJson(env, o.key, (d) => { d.ads ||= []; d.seats ||= []; return forgetInBoard(d, uid) ? {} : { unchanged: true }; });
    }
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return orgs.size;
}

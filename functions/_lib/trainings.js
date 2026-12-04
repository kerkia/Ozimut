// The sign-up list of a club training (owner, 2026-11-30: in the place of the Framadate polls clubs pass round). A training is
// an Orga event of the kind « training » (_lib/events.js); what its organisers add for the runners — a time, a meeting point,
// a deadline in words, a note, who may see it — and the names of those who come are kept here, R2 only, no D1 table:
//   trainreg/<event>.json   { ev, org, open, access, code, time, place, lat, lon, url, deadline, note, by, byName, created,
//                           updated, people: [{ id, name, club, note, uid, kh, org, at }] }; custom metadata o (the event's
//                           club, an org id), a (access), op (open "1" | "0"), n (how many names), b (who opened it), u (the
//                           accounts among its participants: "12,45", or "*" when too many to list) — a list is one R2 list
// The event's name, day and club stay the event's (D1 `events`). A change reads the record, changes it and writes it back only
// if nobody wrote meanwhile (R2's etag), a few tries: people adding their names at the same moment all stay. A participant is
// an account's (`uid`), a visitor's (`kh`, the SHA-256 of a key that visitor's browser keeps) or one an organiser added
// (`org`); never served: uid, kh. functions/api/trainings/[[path]].js, pages/clubtrain.js (Coach), pages/trainreg.js (Orga).
import { nowIso } from "./api.js";
import { sha256hex } from "../_middleware.js";

export const PREFIX = "trainreg/";
export const MAX_PEOPLE = 300;         // participants a training
export const ACCESS = ["clubcode", "club", "code", "public"];
export const EVENT = /^[a-z0-9]{6,20}$/;
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";

export const randomId = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
export const keyOf = (ev) => `${PREFIX}${ev}.json`;
export const dayPlus = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const keyHash = async (key) => (/^[A-Za-z0-9_-]{16,64}$/.test(String(key || "")) ? sha256hex(`clubtrain|${key}`) : null);
export const accessOf = (r) => (ACCESS.includes(r?.access) ? r.access : "clubcode");

const metaOf = (r) => {
  const uids = [...new Set((r.people || []).map((p) => p.uid).filter(Boolean))].join(",");
  return { o: String(r.org || 0), a: accessOf(r), op: r.open ? "1" : "0", nv: r.never ? "1" : "", n: String((r.people || []).length), b: String(r.by || 0), u: uids.length > 1200 ? "*" : uids, p: r.pass || "" };
};

/** Every sign-up list's summary: [{ ev, org, access, open, n }] (the list's metadata alone). */
export async function summaries(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: PREFIX, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of r.objects) {
      const m = o.customMetadata || {};
      out.push({ ev: o.key.slice(PREFIX.length).replace(/\.json$/, ""), org: Number(m.o) || 0, access: m.a || "clubcode", open: m.op === "1", never: m.nv === "1", n: Number(m.n) || 0, pass: m.p || "" });
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}

// ---- a club's own link (owner, 2026-11-30: the link members are sent must always be the same): one code a club, kept in
// trainclub/<org>.json { code }; whoever holds it sees the club's trainings a link opens (access « clubcode » or « code »)
const clubKey = (org) => `trainclub/${Number(org) || 0}.json`;
export async function clubCode(env, org, create = false) {
  if (!(Number(org) > 0)) return "";
  const o = await env.BUCKET.get(clubKey(org));
  const code = o ? (await o.json().catch(() => null))?.code || "" : "";
  if (code || !create) return code;
  return renewClubCode(env, org);
}
export async function renewClubCode(env, org) {
  if (!(Number(org) > 0)) return "";
  const code = randomId(12);
  await env.BUCKET.put(clubKey(org), JSON.stringify({ ...(await clubRec(env, org)), code, at: nowIso() }), JSON_TYPE);
  return code;
}

// A club's address one can type (owner, 2026-11-30): ozimut.com/e/<name> — the name made from the club's (« balise77 »), which
// its trainings' teams may change; whoever knows it holds the club's link. trainclub-slug/<name>.json { org }; the club's
// record keeps its `slug`.
export const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;
const slugKey = (slug) => `trainclub-slug/${slug}.json`;
const slugify = (name) => String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 30);
const clubRec = async (env, org) => { const o = await env.BUCKET.get(clubKey(org)); return (o && await o.json().catch(() => null)) || {}; };
export async function orgOfSlug(env, slug) {
  if (!SLUG.test(String(slug || ""))) return 0;
  const o = await env.BUCKET.get(slugKey(slug));
  return o ? Number((await o.json().catch(() => null))?.org) || 0 : 0;
}
/** The club's name in its address; made from the club's name at the first need (a number added while the name is taken). */
export async function clubSlug(env, org, name = "") {
  if (!(Number(org) > 0)) return "";
  const rec = await clubRec(env, org);
  if (rec.slug) return rec.slug;
  const base = slugify(name).length >= 3 ? slugify(name) : `club${org}`;
  for (let i = 1; i < 30; i++) {
    const slug = i === 1 ? base : `${base}${i}`;
    const res = await setClubSlug(env, org, slug);
    if (!res.error) return slug;
  }
  return "";
}
/** Another name for the club's address: {} or { error: "slug" | "taken" }; the name of before stops working. */
export async function setClubSlug(env, org, slug) {
  slug = String(slug || "").trim().toLowerCase();
  if (!SLUG.test(slug) || !(Number(org) > 0)) return { error: "slug" };
  const holder = await orgOfSlug(env, slug);
  if (holder && holder !== Number(org)) return { error: "taken" };
  const rec = await clubRec(env, org);
  if (!holder) {
    const put = await env.BUCKET.put(slugKey(slug), JSON.stringify({ org: Number(org), at: nowIso() }), { ...JSON_TYPE, onlyIf: { etagDoesNotMatch: "*" } });
    if (!put) return { error: "taken" };
  }
  if (rec.slug && rec.slug !== slug) await env.BUCKET.delete(slugKey(rec.slug)).catch(() => {});
  await env.BUCKET.put(clubKey(org), JSON.stringify({ ...rec, slug, at: nowIso() }), JSON_TYPE);
  return {};
}

// A club's code (owner, 2026-11-30): what someone outside the club types to see who signed up, sign up and open the analyses
// of the trainings whose access takes a code; one a club (the club's record's `pass`), short enough to say or type, which the
// trainings' teams may change. The club's address alone lists the trainings and nothing more.
export const PASS = /^[a-z0-9]{4,12}$/;
export async function clubPass(env, org, create = false) {
  if (!(Number(org) > 0)) return "";
  const rec = await clubRec(env, org);
  if (rec.pass || !create) return rec.pass || "";
  const pass = randomId(6);
  await env.BUCKET.put(clubKey(org), JSON.stringify({ ...rec, pass, at: nowIso() }), JSON_TYPE);
  return pass;
}
/** A training's own code (owner, 2026-12-04: « code de l'entraînement », set when the training is created, `pass` in its
 *  record), else — a training of before — its club's. */
export async function passOf(env, r, org) { return r?.pass || clubPass(env, org || r?.org || 0); }
/** Does a code typed open this training (its own code, else its club's that the asker typed — `who.pass`)? */
export const passOk = (r, who) => (r?.pass ? who.typed.has(r.pass) : !!r?.org && who.pass.has(r.org));
export async function setClubPass(env, org, pass) {
  pass = String(pass || "").trim().toLowerCase();
  if (!PASS.test(pass) || !(Number(org) > 0)) return { error: "pass" };
  await env.BUCKET.put(clubKey(org), JSON.stringify({ ...(await clubRec(env, org)), pass, at: nowIso() }), JSON_TYPE);
  return {};
}

export async function getReg(env, ev) {
  if (!EVENT.test(String(ev || ""))) return null;
  const o = await env.BUCKET.get(keyOf(ev));
  const r = o ? await o.json().catch(() => null) : null;
  if (r) r.people = Array.isArray(r.people) ? r.people : [];
  return r;
}
/** An event deleted: its sign-up list goes with it. */
export const dropReg = (env, ev) => (env.BUCKET && EVENT.test(String(ev || "")) ? env.BUCKET.delete(keyOf(ev)).catch(() => {}) : null);

/**
 * Change a sign-up list in place: `fn(record)` changes it and returns what the caller wants, or { error } to give up. Written
 * back only when nobody wrote it meanwhile, else read and changed again. `make`: the record to start from when there is none.
 */
export async function mutate(env, ev, fn, make = null) {
  if (!EVENT.test(String(ev || ""))) return { error: "not found" };
  const key = keyOf(ev);
  for (let i = 0; i < 14; i++) {
    if (i) await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * i));     // others are writing: a moment, then again
    const o = await env.BUCKET.get(key);
    const r = o ? await o.json().catch(() => null) : make ? make() : null;
    if (!r) return { error: "not found" };
    r.people = Array.isArray(r.people) ? r.people : [];
    const out = await fn(r);
    if (out?.error) return out;
    r.updated = nowIso();
    const put = await env.BUCKET.put(key, JSON.stringify(r), { ...JSON_TYPE, customMetadata: metaOf(r), onlyIf: o ? { etagMatches: o.etag } : { etagDoesNotMatch: "*" } });
    if (put) return out || {};
  }
  return { error: "busy" };
}

/** A training as the pages get it: the event's name, day and club, what its organisers added, the names; no account number,
 *  no key, no code; `mine` on the names the asker added (an organiser takes any back); `at`, when each name was added, to the
 *  training's team only (owner, 2026-11-30). */
export function view(e, r, { uid = 0, kh = null, manage = false, club = "" } = {}) {
  return { id: e.id, title: e.name, date: e.date, club, open: !!r.open, access: accessOf(r), time: r.time || "", place: r.place || "",
    v: r.updated || "", lat: r.lat ?? null, lon: r.lon ?? null, url: r.url || "", deadline: r.deadline || "", note: r.note || "", byName: r.byName || "", manage,
    // who added each name, to the team (owner, 2026-12-01: « Pascale », without her surname or club, came from another runner's
    // account and read as her own sign-up): « self » the person's own account, else the account's name, « visitor » without one
    people: (r.people || []).map((p) => ({ id: p.id, name: p.name, club: p.club || "", note: p.note || "", org: !!p.org,
      ...(manage ? { at: p.at || "", by: p.uid ? p.byName || "" : "", self: !!p.self, visitor: !p.uid } : {}),
      mine: (!!uid && p.uid === uid && !p.org) || (!!kh && p.kh === kh) })) };
}

/** A training to someone who may list it but not open it (the club's address without its code, owner 2026-11-30): what its
 *  name and day are and how many signed up — neither its time nor its meeting point, no analysis. Since 2026-12-01 (owner:
 *  « allow anyone, including unregistered users, to register to a training from the link; they should not see others ») such
 *  a reader may sign up while its list is open (`canJoin`, not a « club seulement » training): the names they added come back
 *  whole (to take back), the others are only counted. */
export function lockedView(e, r, club, { uid = 0, kh = null } = {}) {
  r = r || {};
  const mineOf = (p) => (!!uid && p.uid === uid && !p.org) || (!!kh && p.kh === kh);
  const own = (r.people || []).filter(mineOf).map((p) => ({ id: p.id, name: p.name, club: p.club || "", note: p.note || "", org: false, mine: true }));
  // once signed up, everything about the training but who else is coming (owner, 2026-12-01: « une personne inscrite doit pouvoir
  // voir le lieu et l'heure, et toutes les infos de l'entraînement sauf la liste des inscrits »); the analysis stays locked
  const inn = own.length > 0;
  return { id: e.id, title: e.name, date: e.date, club, open: !!r.open, access: accessOf(r), v: r.updated || "",
    time: inn ? r.time || "" : "", place: inn ? r.place || "" : "", lat: inn ? r.lat ?? null : null, lon: inn ? r.lon ?? null : null,
    url: inn ? r.url || "" : "", deadline: inn ? r.deadline || "" : "", note: inn ? r.note || "" : "",
    manage: false, people: own, n: (r.people || []).length, locked: true, registered: inn,
    canJoin: !!r.open && accessOf(r) !== "club" };
}

/** An account deleted: its names leave every list; the lists it opened stay with their events, without its name. */
export async function forgetUser(env, uid) {
  if (!env.BUCKET) return;
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: PREFIX, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of r.objects) {
      const m = o.customMetadata || {};
      const among = m.u === "*" || String(m.u || "").split(",").includes(String(uid));
      if (!among && m.b !== String(uid)) continue;
      await mutate(env, o.key.slice(PREFIX.length).replace(/\.json$/, ""), (x) => {
        x.people = x.people.filter((p) => p.uid !== uid || p.org);
        for (const p of x.people) if (p.uid === uid) p.uid = 0;
        if (x.by === uid) { x.by = 0; x.byName = ""; }
        return {};
      }).catch(() => {});
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}

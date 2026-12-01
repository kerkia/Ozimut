// An analysis shared with a person (owner, 2026-12-01; the contract is docs/analyses/sharing.md): a solo analysis (`run`, a
// « Mes cartes » run), one's own track in an event's map analysis (`tr`, `<analysis>.<circuit>.<uid>`) or a whole event analysis
// (`an`), seen by the accounts that accepted an invitation — a link for one person, used once, valid 7 days; only its token's
// SHA-256 kept. R2 only:
//   ashare/<kind>/<ref>.json      { kind, ref, owner, title, day, href, people: [{ uid, name, label, ch, at }], invites: [{ id, hash, label, ch, created, expires }] }
//   ashare-inv/<hash>.json        { kind, ref, id, expires }: the invitation found by its token
//   ashare-to/<uid>/<kind>~<ref>  empty; custom metadata { owner, ownerName, title, day, at }: what is shared with an account

import { nowIso } from "./api.js";
import { newToken, randomBytes, sha256hex } from "./crypto.js";

export const KINDS = ["run", "tr", "an"];
const REF = { run: /^[a-z2-9]{8,40}$/, an: /^[a-z0-9]{8,16}$/, tr: /^[a-z0-9]{8,16}\.\d{1,2}\.\d{1,12}$/ };
export const refOk = (kind, ref) => !!REF[kind]?.test(String(ref || ""));
const REC = (kind, ref) => `ashare/${kind}/${ref}.json`;
const INV = (hash) => `ashare-inv/${hash}.json`;
const TO = (uid, kind, ref) => `ashare-to/${uid}/${kind}~${ref}`;
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
export const WAITING = 20, DAYS = 7;
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
const shortId = () => Array.from(randomBytes(10), (b) => ALPHA[b % 32]).join("");
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
// (custom metadata are ASCII headers: the names percent-encoded)
const enc = (s) => encodeURIComponent(String(s || "").slice(0, 200));
const dec = (s) => { try { return decodeURIComponent(s || ""); } catch (e) { return ""; } };

/** The record of what is shared (null: nothing yet). */
export async function getShare(env, kind, ref) {
  if (!refOk(kind, ref)) return null;
  const o = await env.BUCKET.get(REC(kind, ref));
  return o ? await o.json().catch(() => null) : null;
}
/** Is the account one of the people the thing is shared with? (a record read once by the caller, or read here) */
export async function sharedWith(env, kind, ref, uid, rec) {
  const r = rec === undefined ? await getShare(env, kind, ref) : rec;
  return (r?.people || []).find((p) => p.uid === uid) || null;
}

/** The record changed by fn(rec), written only if nobody wrote meanwhile; `make` the record of a first share. */
async function mutate(env, kind, ref, fn, make = null) {
  const key = REC(kind, ref);
  for (let i = 0; i < 12; i++) {
    if (i) await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * i));
    const o = await env.BUCKET.get(key);
    const r = o ? await o.json().catch(() => null) : make ? make() : null;
    if (!r) return { error: "not found" };
    r.people = Array.isArray(r.people) ? r.people : [];
    r.invites = (Array.isArray(r.invites) ? r.invites : []).filter((v) => v.expires > nowIso());
    const out = await fn(r);
    if (out?.error) return out;
    r.updated = nowIso();
    const put = await env.BUCKET.put(key, JSON.stringify(r), { ...JSON_TYPE, onlyIf: o ? { etagMatches: o.etag } : { etagDoesNotMatch: "*" } });
    if (put) return { rec: r, ...(out || {}) };
  }
  return { error: "busy" };
}

/** What the sharer sees: the people (no account number but theirs to remove), the invitations waiting (no hash). */
export const view = (r) => ({ title: r?.title || "", people: (r?.people || []).map((p) => ({ uid: p.uid, name: p.name, label: p.label || "", ch: !!p.ch, at: p.at })),
  invites: (r?.invites || []).filter((v) => v.expires > nowIso()).map((v) => ({ id: v.id, label: v.label || "", ch: !!v.ch, created: v.created, expires: v.expires })) });

/** A new invitation: { token, rec } or { error }. `about`: { owner, title, day, href } of the thing shared. */
export async function invite(env, kind, ref, about, { label = "", ch = false } = {}) {
  const token = newToken(), hash = await sha256hex(token), now = nowIso();
  const expires = new Date(Date.now() + DAYS * 86400e3).toISOString();
  const id = shortId();
  const r = await mutate(env, kind, ref, (rec) => {
    if (rec.invites.length >= WAITING) return { error: "too many" };
    Object.assign(rec, { owner: about.owner, title: clean(about.title, 200), day: about.day || "", href: about.href || "" });
    rec.invites.push({ id, hash, label: clean(label, 80), ch: !!ch, created: now, expires });
  }, () => ({ kind, ref, owner: about.owner, title: clean(about.title, 200), day: about.day || "", href: about.href || "", people: [], invites: [] }));
  if (r.error) return r;
  await env.BUCKET.put(INV(hash), JSON.stringify({ kind, ref, id, expires }), JSON_TYPE);
  return { token, rec: r.rec };
}

/** An invitation cancelled, or a person taken back (their « shared with me » entry gone too). */
export async function revoke(env, kind, ref, { uid = null, invite: inv = null } = {}) {
  let gone = null;
  const r = await mutate(env, kind, ref, (rec) => {
    if (inv) { gone = rec.invites.find((v) => v.id === inv); rec.invites = rec.invites.filter((v) => v.id !== inv); }
    if (uid != null) rec.people = rec.people.filter((p) => p.uid !== Number(uid));
  });
  if (r.error) return r;
  if (gone?.hash) await env.BUCKET.delete(INV(gone.hash)).catch(() => {});
  if (uid != null) await env.BUCKET.delete(TO(Number(uid), kind, ref)).catch(() => {});
  return r;
}

/** An invitation accepted by `user`: { kind, ref, rec } or { error } (gone: used, cancelled or expired). */
export async function accept(env, user, token, ownerName = "") {
  const hash = await sha256hex(String(token || "").slice(0, 100));
  const o = await env.BUCKET.get(INV(hash));
  const inv = o ? await o.json().catch(() => null) : null;
  if (!inv || inv.expires < nowIso()) return { error: "gone" };
  const name = `${String(user.first_name || "").trim()} ${String(user.last_name || "").trim()}`.trim() || user.display_name || "";
  const r = await mutate(env, inv.kind, inv.ref, (rec) => {
    const v = rec.invites.find((x) => x.id === inv.id);
    if (!v) return { error: "gone" };
    if (rec.owner === user.id) return { error: "self" };
    rec.invites = rec.invites.filter((x) => x.id !== inv.id);
    const had = rec.people.find((p) => p.uid === user.id);
    if (had) { had.ch = had.ch || v.ch; if (v.label && !had.label) had.label = v.label; }
    else rec.people.push({ uid: user.id, name: clean(name, 120), label: v.label || "", ch: !!v.ch, at: nowIso() });
  });
  if (r.error === "self") return r;                       // (the invitation kept: it was meant for someone else)
  await env.BUCKET.delete(INV(hash)).catch(() => {});
  if (r.error) return r;
  await env.BUCKET.put(TO(user.id, inv.kind, inv.ref), "", { customMetadata: { owner: String(r.rec.owner || ""), ownerName: enc(ownerName),
    title: enc(r.rec.title), day: r.rec.day || "", href: enc(r.rec.href), at: nowIso() } });
  return { kind: inv.kind, ref: inv.ref, rec: r.rec, href: r.rec.href || "" };
}

/** What is shared with an account: [{ kind, ref, owner, ownerName, title, day, href, at }]. */
export async function mine(env, uid, prefix = "") {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: `ashare-to/${uid}/${prefix}`, cursor, include: ["customMetadata"], limit: 1000 });
    for (const o of r.objects) {
      const name = o.key.slice(`ashare-to/${uid}/`.length), i = name.indexOf("~");
      const kind = name.slice(0, i), ref = name.slice(i + 1), m = o.customMetadata || {};
      if (refOk(kind, ref)) out.push({ kind, ref, owner: Number(m.owner) || 0, ownerName: dec(m.ownerName), title: dec(m.title), day: m.day || "", href: dec(m.href), at: m.at || "" });
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}

/** The account stops seeing a thing shared with it. */
export const leave = (env, uid, kind, ref) => revoke(env, kind, ref, { uid });

/** A thing gone (a run, an analysis, a track deleted): its record, its invitations and every « shared with me » entry. */
export async function drop(env, kind, ref) {
  const rec = await getShare(env, kind, ref);
  if (!rec) return;
  const keys = [REC(kind, ref), ...(rec.invites || []).map((v) => INV(v.hash)), ...(rec.people || []).map((p) => TO(p.uid, kind, ref))];
  for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000)).catch(() => {});
}
/** Every share of an analysis (`an` and its tracks' `tr`): its deletion. */
export async function dropAnalysis(env, id) {
  await drop(env, "an", id);
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: `ashare/tr/${id}.`, cursor, limit: 1000 });
    for (const o of r.objects) await drop(env, "tr", o.key.slice("ashare/tr/".length, -5));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}
/** An account deleted: what was shared with it (its place in each record), and what it shared (its runs and tracks: dropped with them). */
export async function forgetUser(env, uid) {
  for (const x of await mine(env, uid)) await revoke(env, x.kind, x.ref, { uid }).catch(() => {});
}

// Chronoz, the desktop app, linked to an Ozimut account (owner, 2026-12-05: « when starting it, it should be able to
// connect to Ozimut to offer a drop down of events to choose from »). A device link, as a television signs in: the app
// asks for a code (POST /api/chrono/link), opens the computer's browser at ozimut.com/#/chronoz?lien=<code>, where the
// signed-in account says yes (POST /api/chrono/link/<code>); the app, which asked every few seconds with the poll secret
// only it holds (GET /api/chrono/link/<code>?p=…), then receives the device key once. The key is « <uid>.<secret> »: R2
// `chrono-keys/<uid>/<sha-256 of the secret>.json` ({ at, label }), so the account's keys are one listing (account deletion,
// _lib below) and a key is checked with one read. A link lives 10 minutes in `chrono-link/<code>.json`. Nothing in D1.
// What a key opens is what the account's session opens on /api/chrono (api/chrono: who()), and the list of its events.

import { currentUser } from "./api.js";

const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // no O, 0, I, L, 1: read aloud or typed without doubt
export const CODE = /^[A-HJKMNP-Z2-9]{8}$/;
const LINK_MS = 10 * 60e3;

const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sha(s) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
}
const linkKey = (code) => `chrono-link/${code}.json`;
const readJson = async (env, key) => { const o = await env.BUCKET.get(key); if (!o) return null; try { return await o.json(); } catch (e) { return null; } };

/** A new link: `{ code, poll, expires }` (the poll secret is the app's alone). */
export async function startLink(env) {
  const code = Array.from(rand(8), (b) => ALPHA[b % ALPHA.length]).join(""), poll = b64u(rand(24));
  const at = Date.now();
  await env.BUCKET.put(linkKey(code), JSON.stringify({ poll: await sha(poll), at, state: "pending" }), { httpMetadata: { contentType: "application/json" } });
  return { code, poll, expires: new Date(at + LINK_MS).toISOString() };
}

/** The link as the browser's page shows it: "pending" | "done" | "gone". */
export async function linkState(env, code) {
  const l = CODE.test(code) ? await readJson(env, linkKey(code)) : null;
  if (!l || Date.now() - l.at > LINK_MS) return "gone";
  return l.state === "pending" ? "pending" : "done";
}

/** The account says yes: its device key made and left for the app. "ok" | "gone" | "done". */
export async function approve(env, code, user, label = "") {
  const l = CODE.test(code) ? await readJson(env, linkKey(code)) : null;
  if (!l || Date.now() - l.at > LINK_MS) return "gone";
  if (l.state !== "pending") return "done";
  const secret = b64u(rand(32)), key = `${user.id}.${secret}`;
  await env.BUCKET.put(`chrono-keys/${user.id}/${await sha(secret)}.json`, JSON.stringify({ at: new Date().toISOString(), label: String(label).slice(0, 80) }),
    { httpMetadata: { contentType: "application/json" } });
  await env.BUCKET.put(linkKey(code), JSON.stringify({ ...l, state: "ok", key, name: nameOf(user) }), { httpMetadata: { contentType: "application/json" } });
  return "ok";
}

/** The app asks: `{ state: "pending" }`, `{ state: "ok", key, name }` (once: the link is then gone) or `{ state: "gone" }`. */
export async function poll(env, code, secret) {
  const l = CODE.test(code) ? await readJson(env, linkKey(code)) : null;
  if (!l || Date.now() - l.at > LINK_MS) { if (l) await env.BUCKET.delete(linkKey(code)); return { state: "gone" }; }
  if (!secret || (await sha(secret)) !== l.poll) return { state: "gone" };
  if (l.state !== "ok") return { state: "pending" };
  await env.BUCKET.delete(linkKey(code));
  return { state: "ok", key: l.key, name: l.name };
}

export const nameOf = (u) => String(u.display_name || `${u.first_name || ""} ${u.last_name || ""}`).trim();

const parse = (key) => { const m = /^(\d{1,12})\.([A-Za-z0-9_-]{40,60})$/.exec(String(key || "")); return m ? { uid: Number(m[1]), secret: m[2] } : null; };

/** The account a request's `Authorization: Bearer <key>` names, as currentUser checks a session's; null when none or refused. */
export async function userOfKey(request, env) {
  const h = request.headers.get("Authorization") || "", k = parse(h.replace(/^Bearer\s+/i, ""));
  if (!k || !env.BUCKET || !env.DB) return null;
  if (!(await env.BUCKET.head(`chrono-keys/${k.uid}/${await sha(k.secret)}.json`))) return null;
  const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(k.uid).first();
  return u && u.status === "active" && u.email_verified && !u.demo_until ? u : null;
}
/** The request's account: a session, else a device key. */
export const userOf = async (request, env) => (request.headers.get("Authorization") ? userOfKey(request, env) : currentUser(request, env));

/** The key the request carries, forgotten (the app's « Se déconnecter d'Ozimut »). */
export async function revoke(request, env) {
  const k = parse((request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""));
  if (k) await env.BUCKET.delete(`chrono-keys/${k.uid}/${await sha(k.secret)}.json`);
}

/** Every key of an account (its deletion). */
export async function dropUser(env, uid) {
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: `chrono-keys/${uid}/`, cursor, limit: 1000 });
    if (r.objects.length) await env.BUCKET.delete(r.objects.map((o) => o.key));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}

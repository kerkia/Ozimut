// What a course setting hands over to the event it is tied to (owner, 2026-12-09). Course setting is a module of its own,
// Compoz: its courses are its team's, and the event's organisers never open it. Its owner ties it to an event (any event: the
// setters are often from another club than the organisers'), accepted by a member of the event's team unless the owner is one;
// then its setters hand over, item by item, now or at a day and time, what the organisation needs — never the map, never the
// controls' places:
//   params   each course's name, kind, length, climb, number of controls and classes (the announcement)
//   codes    each course's control codes in order (programming the punching units)
//   timing   the courses (name, length, climb, codes) and the classes' courses, for the timing: written into the event's Chronoz
//            log once released (_lib/chronocourses.js), and offered as IOF XML
//   print    the PDFs for the print shop: a link that expires (GET /api/tracer/p/<token>, no account); shown to the event's team
//            only when the setters say so, and never while the club map the course setting uses is under embargo
// Kept in R2 tracer/<id>/handover.json { items: { <item>: { at (released from), set, by, data, v (the event's version then),
// pushed (timing: what was written to Chronoz) } } }; the PDFs under tracer/<id>/handover/print-<n>. The data are made by the
// setters' browser from the courses (an encrypted course setting too: what is handed over is theirs to reveal).

import { mapRow, embargoed } from "./orgmaps.js";
import { pushCourses } from "./chronocourses.js";

export const ITEMS = ["params", "codes", "timing", "print"];
export const hKey = (id) => `tracer/${id}/handover.json`;
export const printKey = (id, n) => `tracer/${id}/handover/print-${n}`;

export async function loadHandover(env, id) {
  try { const o = await env.BUCKET.get(hKey(id)); const h = o ? await o.json() : null; return h && typeof h === "object" && h.items ? h : { items: {} }; }
  catch (e) { return { items: {} }; }
}
export const saveHandover = (env, id, h) => env.BUCKET.put(hKey(id), JSON.stringify(h), { httpMetadata: { contentType: "application/json" } });
/** Is an item released (its day and time reached)? */
export const released = (x, now = Date.now()) => !!x?.at && Date.parse(x.at) <= now;
/** Is a course setting tied to that event, the tie accepted? (a tie of before 2026-12-09 has no state: accepted) */
export const tiedOk = (meta, eventId) => !!meta?.event && String(meta.event) === String(eventId) && meta.tie !== "pending";

// ---- the print shop's link: signed, no account, expiring ------------------------------------------------------------------------
async function hmac(env, text) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(`${env.SESSION_SECRET}|trprint`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 32);
}
export async function printToken(env, id, n, exp) { return `${id}.${n}.${exp}.${await hmac(env, `${id}.${n}.${exp}`)}`; }
export async function readToken(env, token) {
  const [id, n, exp, sig] = String(token || "").split(".");
  if (!/^[a-z0-9]{8,16}$/.test(id || "") || !/^\d{1,2}$/.test(n || "") || !/^\d{10,13}$/.test(exp || "") || Number(exp) < Date.now()) return null;
  return sig === (await hmac(env, `${id}.${n}.${exp}`)) ? { id, n: Number(n), exp: Number(exp) } : null;
}

/** Is the club map the course setting uses under embargo? (the print files then stay away from the event's team) */
export async function mapEmbargoed(env, meta) {
  if (!meta?.orgMap?.map) return false;
  const m = await mapRow(env, meta.orgMap.map).catch(() => null);
  return !!m && embargoed(m);
}

/**
 * The timing's courses written into the event's Chronoz log once released, again when the setters changed them since.
 * `ev` the Orga event's row. -> { pushed } | { skipped } ; quiet on failure (tried again at the next read).
 */
export async function pushTiming(env, meta, h, ev, { force = false } = {}) {
  const x = h.items.timing;
  if (!ev || !tiedOk(meta, ev.id) || !released(x) || !x.data) return { skipped: "none" };
  const sig = JSON.stringify(x.data).length + ":" + (x.set || "");
  if (!force && x.pushed === sig) return { skipped: "same" };
  try {
    const did = await pushCourses(env, ev, x.data);
    x.pushed = sig; x.pushedAt = new Date().toISOString();
    await saveHandover(env, meta.id, h);
    return { pushed: did };
  } catch (e) { return { skipped: "busy" }; }
}

/** What the event's team sees of a course setting tied to its event: who set it, and the items released (print as links). */
export async function eventView(env, meta, ev) {
  const h = await loadHandover(env, meta.id);
  if (ev && meta.tie !== "pending") await pushTiming(env, meta, h, ev);
  const out = {}, next = [];
  for (const k of ITEMS) {
    const x = h.items[k];
    if (!x?.at) continue;
    if (!released(x)) { next.push({ item: k, at: x.at }); continue; }
    if (k === "print") {
      if (!x.data?.team || await mapEmbargoed(env, meta)) { out.print = { at: x.at, team: false }; continue; }
      const exp = Date.now() + 2 * 864e5;
      out.print = { at: x.at, team: true, files: await Promise.all((x.data.files || []).map(async (f) => ({ name: f.name, size: f.size, url: `api/tracer/p/${await printToken(env, meta.id, f.n, exp)}` }))) };
    } else out[k] = { at: x.at, by: x.by || "", data: x.data, ...(k === "timing" ? { pushedAt: x.pushedAt || null } : {}) };
  }
  return { released: out, next, published: meta.published ? { at: meta.published.at, analysis: meta.published.analysis || "" } : null };
}

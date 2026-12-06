// GET /api/live/event?ev=<event> — what the runners' QR code needs to find a competition's live results (owner, 2026-12-06:
// « Orga › Direct »'s poster, printed days before, must lead to the live results whatever the organisers send to — Ozimut's
// own broadcast, liveresultat, O'Live, SPORTident Center, a MeOS results site…). The event's public facts (name, day, place,
// organising club, the competition's key) and the broadcasts tied to its competition with the time of their last sending;
// the page (pages/live.js `byEvent`) then looks for the competition in the live list and on « Résultats ».
// Open to visitors with a guest pass (_middleware.js GUEST): a QR code is scanned by runners without an account. A club
// training has no live results: not served.
import { json } from "../../_lib/api.js";
import { broadcasts } from "../../_lib/live.js";

const ID = /^[a-z0-9]{6,20}$/;

export async function onRequestGet({ request, env }) {
  const ev = new URL(request.url).searchParams.get("ev") || "";
  if (!ID.test(ev)) return json({ error: "bad event" }, 400);
  let e = null;
  try {
    e = await env.DB.prepare("SELECT id, type, country, name, date, place, club, terrain, epreuve, race_key, link_key FROM events WHERE id = ? AND status = 'active'").bind(ev).first();
  } catch (err) { return json({ error: "not ready" }, 503); }
  if (!e || /^training/.test(e.type)) return json({ error: "unknown event" }, 404);
  const keys = new Set([e.race_key, e.link_key].filter(Boolean));
  let bc = [];
  if (keys.size && env.LIVE_DIR) {
    try { bc = (await broadcasts(env)).filter((b) => b.race && keys.has(b.race)).map((b) => ({ id: b.id, last: b.last || null })); } catch (err) { bc = []; }
  }
  return json({ id: e.id, name: e.name, date: e.date, place: e.place, org: e.club, country: e.country, terrain: e.terrain,
    key: e.race_key || null, broadcasts: bc }, 200, { "Cache-Control": "private, max-age=20" });
}

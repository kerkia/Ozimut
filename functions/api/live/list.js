// GET /api/live/list — liveresultat's competitions of the last 3 and next 7 days, from Ozimut's live relay (live/, Worker
// « ocn-live », its Durable Object « Directory », bound here as LIVE_DIR). Kept in the edge cache: fresh for the directory's
// own lifetime (2 minutes, 30 s while races still lack their country), then still served at once for up to STALE_S while
// a fresh one is asked for in the background (2026-12-06: building the list reads liveresultat's whole list, probes up to
// 15 races and the other platforms one after another — seconds; the Agenda drew its rows without « direct » meanwhile).
// So a crowd opening « En direct » makes liveresultat read once per place and period; an empty list (liveresultat
// overloaded) is never kept. Signed-in accounts only (the login gate).
import { liveDir } from "../../_lib/live.js";

const JSON_TYPE = "application/json; charset=utf-8";
const STALE_S = 1800;                // a list older than this is not served: the relay is asked and waited for
let refreshing = null;               // one background refresh at a time in this isolate

async function refresh(env, cache, key) {
  const fresh = await liveDir(env).fetch("https://ocn-live/list");
  const body = await fresh.text();
  if (fresh.ok && !/"comps":\[\]/.test(body)) {
    const age = /max-age=(\d+)/.exec(fresh.headers.get("Cache-Control") || "")?.[1] || "120";
    await cache.put(key, new Response(body, { headers: { "Content-Type": JSON_TYPE, "Cache-Control": `public, max-age=${STALE_S}`,
      "X-Fresh-Until": String(Date.now() + Number(age) * 1000) } }));
  }
  return { ok: fresh.ok, body };
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.LIVE_DIR) return new Response(JSON.stringify({ comps: [] }), { status: 500, headers: { "Content-Type": JSON_TYPE } });
  const send = (body, status = 200) => new Response(body, { status, headers: { "Content-Type": JSON_TYPE, "Cache-Control": "no-store" } });
  const cache = caches.default;
  const key = new Request(new URL("/api/live/list", request.url).toString());
  const hit = await cache.match(key);
  if (hit) {
    const until = Number(hit.headers.get("X-Fresh-Until") || 0);
    if (Date.now() > until && !refreshing) {
      refreshing = refresh(env, cache, key).catch(() => null).finally(() => { refreshing = null; });
      waitUntil(refreshing);
    }
    return send(await hit.text());
  }
  const { ok, body } = await refresh(env, cache, key);
  return send(body, ok ? 200 : 502);
}

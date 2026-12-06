// GET /api/live/list — the live competitions of the last 3 and next 7 days (liveresultat first, then the other platforms),
// from Ozimut's live relay (live/, Worker « ocn-live », its Durable Object « Directory », bound here as LIVE_DIR). Kept in
// the edge cache: fresh for the directory's own lifetime (60 s, 30 s while races still lack their country); once stale a
// fresh one is asked for and waited up to WAIT_MS, else the kept one is served at once (for up to STALE_S) while the fresh
// one comes in the background (2026-12-06: the Agenda drew its rows without « direct » while the relay built the list).
// A list served from the cache has its punch ages (comps[i][6]) counted to now from the time the relay built it (`built`),
// so a race does not stay « live » on an old copy. An empty list (liveresultat overloaded) is never kept.
// Signed-in accounts only (the login gate).
import { liveDir } from "../../_lib/live.js";

const JSON_TYPE = "application/json; charset=utf-8";
const STALE_S = 1800;                // a list older than this is not served: the relay is asked and waited for
const WAIT_MS = 3000;                // a stale list: the fresh one waited this long before the kept one is served
let refreshing = null;               // one refresh at a time in this isolate

async function refresh(env, cache, key) {
  const fresh = await liveDir(env).fetch("https://ocn-live/list");
  const body = await fresh.text();
  if (fresh.ok && !/"comps":\[\]/.test(body)) {
    const age = /max-age=(\d+)/.exec(fresh.headers.get("Cache-Control") || "")?.[1] || "60";
    await cache.put(key, new Response(body, { headers: { "Content-Type": JSON_TYPE, "Cache-Control": `public, max-age=${STALE_S}`,
      "X-Fresh-Until": String(Date.now() + Number(age) * 1000) } }));
  }
  return { ok: fresh.ok, body };
}

// the ages counted to now (a list of before `built` is left as it is)
function aged(body) {
  try {
    const j = JSON.parse(body);
    if (!j.built) return body;
    const d = Math.round((Date.now() - j.built) / 1000);
    if (d < 5) return body;
    for (const c of j.comps || []) if (c[6] != null) c[6] += d;
    j.built += d * 1000;
    return JSON.stringify(j);
  } catch (e) { return body; }
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (!env.LIVE_DIR) return new Response(JSON.stringify({ comps: [] }), { status: 500, headers: { "Content-Type": JSON_TYPE } });
  const send = (body, status = 200) => new Response(body, { status, headers: { "Content-Type": JSON_TYPE, "Cache-Control": "no-store" } });
  const cache = caches.default;
  const key = new Request(new URL("/api/live/list", request.url).toString());
  const hit = await cache.match(key);
  if (hit) {
    const kept = await hit.text();
    if (Date.now() <= Number(hit.headers.get("X-Fresh-Until") || 0)) return send(aged(kept));
    if (!refreshing) {
      refreshing = refresh(env, cache, key).catch(() => null).finally(() => { refreshing = null; });
      waitUntil(refreshing);
    }
    const got = await Promise.race([refreshing, new Promise((r) => setTimeout(() => r(null), WAIT_MS))]);
    return send(got?.ok && !/"comps":\[\]/.test(got.body) ? got.body : aged(kept));
  }
  const { ok, body } = await refresh(env, cache, key);
  return send(body, ok ? 200 : 502);
}

// /api/shares — an analysis shared with a person (owner, 2026-12-01; the contract is docs/analyses/sharing.md, the store
// functions/_lib/shares.js): a solo analysis (`run`), one's own track in an event's map analysis (`tr`), a whole event analysis
// (`an`, its organisers). A person is added only by an invitation they accept: a link for one person, used once, valid 7 days.
//   GET    /api/shares?kind=&ref=          the sharer: { title, people, invites }
//   POST   /api/shares                     the sharer: { kind, ref, label, ch } -> { token, title, people, invites }
//   DELETE /api/shares                     the sharer: { kind, ref, uid } | { kind, ref, invite } -> as GET
//   POST   /api/shares/accept              { token } -> { kind, ref, href, name } (410 gone; 400 « self »; 403 « demo »)
//   GET    /api/shares/mine                { items: [{ kind, ref, owner, ownerName, title, day, href, at }] }
//   POST   /api/shares/leave               { kind, ref }: the account stops seeing it

import { allow, isAdmin, json, readBody, withUser } from "../../_lib/api.js";
import * as S from "../../_lib/shares.js";
import { analysisFor, hasTrace, hrefOf } from "../analyses/[[path]].js";

const nameOf = (u) => `${String(u?.first_name || "").trim()} ${String(u?.last_name || "").trim()}`.trim() || u?.display_name || "";

/** The thing shared, if the account may share it: { owner, title, day, href, personal } or null. */
async function about(env, request, user, kind, ref) {
  const admin = isAdmin(env, user);
  if (kind === "run") {
    const r = await env.DB.prepare(`SELECT r.id, r.user_id, r.title, r.day, r.source, r.personal, m.title AS mtitle, m.day AS mday
      FROM mymap_runs r JOIN mymaps m ON m.id = r.map_id WHERE r.id = ?`).bind(ref).first().catch(() => null);
    if (!r || !(r.user_id === user.id || admin)) return null;
    return { owner: r.user_id, title: r.title || r.mtitle || "", day: r.day || r.mday || "", href: `#/analyse-solo?partage=${ref}`, personal: !!r.personal };
  }
  if (kind === "tr") {
    const [id, n, uid] = ref.split(".");
    if (!(Number(uid) === user.id || admin)) return null;
    const a = await analysisFor(env, request, user, id);
    if (!a || !(await hasTrace(env, id, Number(n), Number(uid)))) return null;
    const c = (a.meta.courses || []).find((x) => x.n === Number(n));
    return { owner: Number(uid), title: [a.meta.title, c?.name].filter(Boolean).join(" · "), day: a.meta.date || "", href: `${hrefOf(a.meta)}&c=${n}` };
  }
  if (kind === "an") {
    const a = await analysisFor(env, request, user, ref);
    if (!a?.organiser) return null;
    return { owner: user.id, title: a.meta.title || "", day: a.meta.date || "", href: hrefOf(a.meta) };
  }
  return null;
}

export const onRequest = withUser(async (ctx, user) => {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  const method = request.method, url = new URL(request.url);
  if (method !== "GET" && user.demo_until) return json({ error: "demo" }, 403);

  if (parts[0] === "mine" && method === "GET") return json({ items: await S.mine(env, user.id) }, 200, { "Cache-Control": "no-store" });
  if (parts[0] === "accept" && method === "POST") {
    if (!(await allow(env, `shacc:${user.id}`, 30, 3600))) return json({ error: "too many" }, 429);
    const b = (await readBody(request)) || {};
    // the sharer's name, kept with the person's entry (« Partagées avec moi »)
    const r = await S.accept(env, user, b.token, "");
    if (r.error === "self") return json({ error: "self" }, 400);
    if (r.error) return json({ error: "gone" }, 410);
    const owner = r.rec.owner ? await env.DB.prepare("SELECT first_name, last_name, display_name FROM users WHERE id = ?").bind(r.rec.owner).first().catch(() => null) : null;
    if (owner) {                                          // written again with the sharer's name
      const key = `ashare-to/${user.id}/${r.kind}~${r.ref}`, o = await env.BUCKET.head(key);
      if (o) await env.BUCKET.put(key, "", { customMetadata: { ...o.customMetadata, ownerName: encodeURIComponent(nameOf(owner).slice(0, 200)) } });
    }
    return json({ kind: r.kind, ref: r.ref, href: r.href, name: nameOf(owner), title: r.rec.title || "" });
  }
  if (parts[0] === "leave" && method === "POST") {
    const b = (await readBody(request)) || {};
    if (!S.refOk(b.kind, b.ref)) return json({ error: "bad request" }, 400);
    await S.leave(env, user.id, b.kind, b.ref);
    return json({ ok: true });
  }
  if (parts.length) return json({ error: "not found" }, 404);

  const b = method === "GET" ? Object.fromEntries(url.searchParams) : (await readBody(request)) || {};
  const kind = String(b.kind || ""), ref = String(b.ref || "");
  if (!S.refOk(kind, ref)) return json({ error: "bad request" }, 400);
  const ab = await about(env, request, user, kind, ref);
  if (!ab) return json({ error: "forbidden" }, 403);
  if (method === "GET") return json({ ...S.view(await S.getShare(env, kind, ref)), title: ab.title, personal: !!ab.personal }, 200, { "Cache-Control": "no-store" });
  if (method === "POST") {
    if (!(await allow(env, `shinv:${user.id}`, 60, 86400))) return json({ error: "too many" }, 429);
    const r = await S.invite(env, kind, ref, ab, { label: b.label, ch: kind === "run" && ab.personal && b.ch === true });
    if (r.error === "too many") return json({ error: "too many" }, 409);
    if (r.error) return json({ error: r.error }, 503);
    return json({ token: r.token, ...S.view(r.rec), title: ab.title, personal: !!ab.personal });
  }
  if (method === "DELETE") {
    const r = await S.revoke(env, kind, ref, { uid: b.uid != null ? Number(b.uid) : null, invite: b.invite ? String(b.invite) : null });
    if (r.error && r.error !== "not found") return json({ error: r.error }, 503);
    return json({ ...S.view(r.rec || null), title: ab.title, personal: !!ab.personal });
  }
  return json({ error: "method" }, 405);
});

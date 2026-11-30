// /<name> — a club's own address for its trainings (owner, 2026-11-30: a link one can type, without « e/ »): ozimut.com/balise77
// leads to Coach › « Entraînements » with the club's link (pages/clubtrain.js, ?c=<name>; _lib/trainings.js clubSlug). Only a
// name a club holds is answered here; anything else at the site's root goes on as before (a file, the site's page).
import { RESERVED, SLUG, orgOfSlug } from "./_lib/trainings.js";

export async function onRequestGet({ request, env, params, next }) {
  const slug = String(params.slug || "").toLowerCase();
  if (!SLUG.test(slug) || RESERVED.has(slug) || !env.BUCKET || !(await orgOfSlug(env, slug).catch(() => 0))) return next();
  return new Response(null, { status: 302, headers: { Location: new URL(`/#/entrainements?c=${slug}`, request.url).href, "Cache-Control": "no-store" } });
}

// /e/<name> — a club's own address for its trainings (owner, 2026-11-30: a link one can type): ozimut.com/e/balise77 leads to
// Coach › « Entraînements » with the club's link (pages/clubtrain.js, ?c=<name>; _lib/trainings.js clubSlug). Nothing is
// checked here: the page asks the API, which knows the name or not.
export function onRequestGet({ request, params }) {
  const slug = String(params.slug || "").toLowerCase();
  const to = new URL(/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug) ? `/#/entrainements?c=${slug}` : "/#/entrainements", request.url);
  return new Response(null, { status: 302, headers: { Location: to.href, "Cache-Control": "no-store" } });
}

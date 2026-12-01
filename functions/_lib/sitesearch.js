// A club site's search (docs/sites/design.md « Search »): /<name>/recherche?q=…, served by functions/[site]/[[path]].js.
// The index is the kit's (site/assets/js/sitekit/search.js: pages' blocks and articles, members-only content never in it):
//   - kept with each publication as R2 sites/<key>/search.json (`indexOnPublish`, called by sites.publish) — the pages and the
//     articles then published, with their bodies;
//   - articles published since (or changed) come from the site's article list (title and summary; the body once the site is
//     published again), and articles withdrawn since leave the results;
//   - a demo site, a draft seen in the builder's preview, a site published before the search existed: built on the fly, kept a
//     few minutes per isolate (by key, publication and language).
import { buildIndex, searchIndex, VERSION } from "../../site/assets/js/sitekit/search.js";

const CACHE = new Map();
const TTL = 10 * 60e3, MAX = 60;
const remember = (k, v) => { CACHE.set(k, { at: Date.now(), v }); if (CACHE.size > MAX) CACHE.delete(CACHE.keys().next().value); return v; };
const recall = (k) => { const h = CACHE.get(k); return h && Date.now() - h.at < TTL ? h.v : null; };
/** For the tests. */
export const _clear = () => CACHE.clear();

const objKey = (key) => `sites/${key}/search.json`;

/** At a publication: the index of the document published and its published articles (bodies read, 200 at most). */
export async function indexOnPublish(env, key, doc, { listPosts, getPost }) {
  if (!env?.BUCKET) return;
  const metas = (await listPosts(env, key, { published: true }).catch(() => [])).slice(0, 200);
  const posts = [];
  for (const m of metas) posts.push((await getPost(env, key, m.id).catch(() => null)) || m);
  const langs = Array.isArray(doc?.langs) && doc.langs.length ? doc.langs : [doc?.lang || "fr"];
  const byLang = Object.fromEntries(langs.slice(0, 4).map((l) => [l, buildIndex(doc, posts, { lang: l })]));
  await env.BUCKET.put(objKey(key), JSON.stringify({ v: VERSION, at: new Date().toISOString(), byLang }), { httpMetadata: { contentType: "application/json" } });
  for (const k of [...CACHE.keys()]) if (k.startsWith(`${key}|`)) CACHE.delete(k);
}

/**
 * The results of a query on a resolved site (resolve()'s answer: { key, meta, demo, site, posts }) in `lang`:
 * searchIndex's shape { q, terms, total, pages, posts }. `draft`: the builder's preview (never the stored index).
 */
export async function searchSite(env, r, q, lang, { draft = false } = {}) {
  const site = r.site, posts = r.posts || [];
  const stamp = r.demo ? "demo" : draft ? `draft${r.meta?.draftRev || 0}` : `pub${r.meta?.pubRev || 0}`;
  const ck = `${r.key}|${stamp}|${lang}`;
  let index = recall(ck);
  if (!index) {
    let stored = null;
    if (!r.demo && !draft && env?.BUCKET) {
      try { const o = await env.BUCKET.get(objKey(r.key)); stored = o ? await o.json() : null; } catch (e) { stored = null; }
    }
    index = stored?.v === VERSION && stored.byLang?.[lang] ? stored.byLang[lang] : buildIndex(site, posts, { lang });
    remember(ck, index);
  }
  // the articles as they are now: those withdrawn since out, those published since in (title and summary)
  const live = new Set(posts.filter((p) => !p.state || p.state === "published").map((p) => `a/${p.slug || p.id}`));
  const known = new Set(index.docs.filter((d) => d.kind === "post").map((d) => d.path));
  const fresh = posts.filter((p) => (!p.state || p.state === "published") && !known.has(`a/${p.slug || p.id}`));
  const docs = index.docs.filter((d) => d.kind !== "post" || live.has(d.path))
    .concat(fresh.length ? buildIndex({ pages: [] }, fresh, { lang }).docs : []);
  return searchIndex({ ...index, docs }, q);
}

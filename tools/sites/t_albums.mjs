// Tests of the club's photo albums (docs/sites/design.md « Albums »): the rules and storage of functions/_lib/clubalbums.js
// on an in-memory R2 — who may add, publish, change and delete photos, pending against published, the minors rule on what a
// club's site serves, the quota, an account deleted — and the blocks and album page the site draws (sitekit/blocks/albums.js).
// node tools/sites/t_albums.mjs
import * as A from "../../functions/_lib/clubalbums.js";
import { classify } from "../../functions/_lib/sites.js";
import { renderPage } from "../../site/assets/js/sitekit/render.js";
import { render as blocks, albumPage } from "../../site/assets/js/sitekit/blocks/albums.js";
import { BLOCKS, LIVE, PAGE_RESERVED } from "../../site/assets/js/sitekit/schema.js";
import fr from "../../site/assets/js/sitekit/i18n/albums.fr.js";
import en from "../../site/assets/js/sitekit/i18n/albums.en.js";
import de from "../../site/assets/js/sitekit/i18n/albums.de.js";
import es from "../../site/assets/js/sitekit/i18n/albums.es.js";

let fails = 0, passes = 0;
const ok = (c, what) => { if (c) passes++; else { fails++; console.error("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

/** An R2 bucket in memory (get, put with onlyIf, list with customMetadata, delete). */
function fakeR2() {
  const store = new Map();
  let n = 0;
  const tick = () => new Promise((r) => setTimeout(r, Math.random() * 2));
  const bytes = (b) => (typeof b === "string" ? new TextEncoder().encode(b) : b instanceof Uint8Array ? b : new Uint8Array(b));
  return {
    store,
    async get(key) {
      await tick();
      const o = store.get(key);
      if (!o) return null;
      return { etag: o.etag, size: o.body.length, customMetadata: o.meta, httpMetadata: o.http, body: o.body,
        json: async () => JSON.parse(new TextDecoder().decode(o.body)), arrayBuffer: async () => o.body.slice().buffer };
    },
    async put(key, body, opts = {}) {
      await tick();
      const was = store.get(key), c = opts.onlyIf;
      if (c?.etagMatches && (!was || was.etag !== c.etagMatches)) return null;
      if (c?.etagDoesNotMatch === "*" && was) return null;
      store.set(key, { body: bytes(body), etag: `e${++n}`, meta: opts.customMetadata || {}, http: opts.httpMetadata || {} });
      return { etag: `e${n}` };
    },
    async delete(keys) { await tick(); for (const k of [].concat(keys)) store.delete(k); },
    async list({ prefix = "", cursor, limit = 1000 } = {}) {
      await tick();
      const all = [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
      const from = cursor ? Number(cursor) : 0, page = all.slice(from, from + limit);
      return { objects: page.map((k) => ({ key: k, size: store.get(k).body.length, customMetadata: store.get(k).meta })),
        truncated: from + limit < all.length, cursor: String(from + limit) };
    },
  };
}
const ORG = 42;
const mod = { uid: 9, name: "Claire Photographe", mod: true };
const ann = { uid: 1, name: "Anne Martin", mod: false };
const bob = { uid: 2, name: "Bruno Petit", mod: false };
const sha = (c) => c.repeat(64);

// ---- an album's card
eq(A.cleanAlbum({ title: "x", date: "2026-11-15" }).error, "title", "a title of two characters at least");
eq(A.cleanAlbum({ title: "Championnat", date: "15/11/2026" }).error, "date", "a new album needs an ISO day");
{
  const f = A.cleanAlbum({ title: "  Champ <b>  ligue ", date: "2026-11-15", visibility: "everyone", state: "?", event: { kind: "event", id: "77", name: "CL MD" } });
  eq(f.fields.title, "Champ b ligue", "title cleaned");
  eq(f.fields.visibility, "members", "an unknown visibility is members-only");
  eq(f.fields.state, "open", "an unknown state is open");
  eq(f.fields.event, { kind: "event", id: "77", name: "CL MD" }, "an Orga event kept");
  eq(A.cleanEvent({ kind: "race", key: "a12345" }), { kind: "race", key: "a12345", name: "" }, "a race's key kept");
  eq(A.cleanEvent({ kind: "race", key: "<x>" }), null, "a bad key dropped");
  eq(Object.keys(A.cleanAlbum({ state: "closed" }, { title: "T" }).fields), ["state"], "a change keeps the fields not sent");
}

// ---- photos: pending, published, closed, rights
{
  const d = A.newAlbum(ORG, A.cleanAlbum({ title: "Nuit de la crête", date: "2026-10-24", visibility: "public" }).fields, mod);
  ok(A.ID.test(d.id), "an album id");
  const p1 = A.addPhoto(d, { sha: sha("a"), size: 1000, type: "image/jpeg", w: 3000, h: 2000 }, ann);
  eq(p1.photo.status, "pending", "a member's photo arrives pending");
  const p2 = A.addPhoto(d, { sha: sha("b"), size: 1000, type: "image/jpeg", caption: "Départ", minors: true }, mod);
  eq(p2.photo.status, "published", "a moderator's photo arrives published");
  eq(A.addPhoto(d, { sha: sha("a"), size: 1 }, bob).error, "already", "the same picture twice refused");
  ok(!A.appVisible(d.photos[sha("a")], bob), "another member does not see a pending photo");
  ok(A.appVisible(d.photos[sha("a")], ann), "its sender sees it");
  ok(A.appVisible(d.photos[sha("a")], mod), "a moderator sees it");
  eq(A.appView(d, bob).photos.map((p) => p.sha), [sha("b")], "a member's view: the published photos");
  eq(A.editPhoto(d, sha("a"), { caption: "Poste 7" }, bob).error, "forbidden", "a member may not change another's photo");
  eq(A.editPhoto(d, sha("a"), { caption: "Poste 7", consent: true }, ann).photo.caption, "Poste 7", "its sender changes its caption while pending");
  ok(!d.photos[sha("a")].consent, "only a moderator ticks « autorisation vérifiée »");
  eq(A.editPhoto(d, sha("a"), { status: "published" }, ann).error, "forbidden", "only a moderator publishes");
  eq(A.editPhoto(d, sha("a"), { status: "published" }, mod).photo.status, "published", "a moderator publishes");
  eq(A.editPhoto(d, sha("a"), { caption: "x" }, ann).error, "forbidden", "a published photo is no longer its sender's to change");
  ok(!A.mayDelete(d, sha("a"), ann), "nor to delete");
  ok(A.mayDelete(d, sha("a"), mod), "a moderator deletes any");
  d.state = "closed";
  eq(A.addPhoto(d, { sha: sha("c"), size: 1 }, ann).error, "closed", "a closed album takes no member's photo");
  ok(A.addPhoto(d, { sha: sha("c"), size: 1 }, mod).photo, "a moderator still adds to a closed album");
  eq(A.setOrder(d, [sha("c"), sha("zz"), sha("a")]), {}, "order set");
  eq(d.order, [sha("c"), sha("a"), sha("b")], "the order: those named, then the rest, unknown ones left out");
  eq(A.setCover(d, sha("q")).error, "cover", "a cover must be a photo of the album");

  // the minors rule
  ok(!A.siteVisible(d.photos[sha("b")]), "a photo showing minors without the authorisation is not for the site");
  A.editPhoto(d, sha("b"), { consent: true }, mod);
  ok(A.siteVisible(d.photos[sha("b")]), "with the authorisation checked it is");
  A.editPhoto(d, sha("b"), { minors: false }, mod);
  ok(!d.photos[sha("b")].consent, "no minors, no authorisation kept");
  A.addPhoto(d, { sha: sha("d"), size: 1, minors: true }, mod);
  const site = A.siteAlbum(d, false);
  ok(site && !site.photos.some((p) => p.sha === sha("d")), "the site's album leaves out a minors' photo not authorised");
  ok(!site.photos.some((p) => p.sha === sha("e")), "nor a pending one");
  eq(A.counts(d).held, 1, "one photo held back for its minors");
  eq(A.removePhoto(d, sha("c"), ann).error, "forbidden", "a member may not reject");
  eq(A.removePhoto(d, sha("c"), mod).removed, sha("c"), "a moderator rejects");
}

// ---- visibility on the site
{
  const members = A.newAlbum(ORG, { title: "École", date: "2026-06-27", visibility: "members" }, mod);
  A.addPhoto(members, { sha: sha("f"), size: 1 }, mod);
  eq(A.siteAlbum(members, false), null, "a members-only album: nothing for a visitor");
  ok(A.siteAlbum(members, true)?.photos.length === 1, "a member sees it");
  const empty = A.newAlbum(ORG, { title: "Vide", date: "2026-01-01", visibility: "public" }, mod);
  A.addPhoto(empty, { sha: sha("g"), size: 1 }, ann);
  eq(A.siteAlbum(empty, true), null, "an album with no photo the site may show is not shown");
  const sums = [A.summaryOf({ key: `clubalbums/${ORG}/aaaaaaaaaa.json`, customMetadata: A.albumMeta(members) }),
    A.summaryOf({ key: `clubalbums/${ORG}/bbbbbbbbbb.json`, customMetadata: A.albumMeta(empty) })];
  eq(A.siteAlbums(sums, false).length, 0, "the albums block: none for a visitor here");
  eq(A.siteAlbums(sums, true).map((a) => a.title), ["École"], "a member: the members' album, not the empty one");
}

// ---- storage: create, add, quota, serving, deletion
{
  const env = { BUCKET: fakeR2(), ALBUMS_QUOTA_MB: "1" };
  eq(A.quota(env), 1024 * 1024, "the quota from ALBUMS_QUOTA_MB");
  eq(A.quota({}), 2000 * 1024 * 1024, "2 000 MB by default");
  const d = A.newAlbum(ORG, { title: "Relais", date: "2026-05-10", visibility: "public" }, mod);
  ok((await A.createAlbum(env, ORG, d)).album, "album created");
  eq((await A.createAlbum(env, ORG, d)).error, "busy", "never written over");
  const put = async (c, actor, extra = {}) => {
    await env.BUCKET.put(A.photoKey(ORG, d.id, sha(c)), new Uint8Array(300 * 1024), { httpMetadata: { contentType: "image/jpeg" }, customMetadata: { by: String(actor.uid) } });
    return A.mutateAlbum(env, ORG, d.id, (doc) => A.addPhoto(doc, { sha: sha(c), size: 300 * 1024, type: "image/jpeg", ...extra }, actor));
  };
  ok((await put("1", mod)).photo, "a photo stored");
  ok((await put("2", ann)).photo, "a member's photo stored");
  ok((await put("3", mod, { minors: true })).photo, "a minors' photo stored");
  await env.BUCKET.put(A.photoKey(ORG, d.id, sha("1"), "t"), new Uint8Array(20 * 1024), { httpMetadata: { contentType: "image/jpeg" } });
  eq(await A.usedBytes(env, ORG), 920 * 1024, "the quota counts every photo and copy, not the album's record");
  ok(await A.usedBytes(env, ORG) + 300 * 1024 > A.quota(env), "a fourth photo would pass the quota");
  // concurrent additions all kept (the read-modify-write)
  await Promise.all(["4", "5", "6"].map((c) => put(c, mod)));
  eq(Object.keys((await A.readAlbum(env, ORG, d.id)).photos).length, 6, "concurrent additions all kept");
  const list = await A.listAlbums(env, ORG);
  eq(list.length, 1, "one album listed (the photos are not albums)");
  eq([list[0].published, list[0].pending, list[0].site], [5, 1, 4], "its summary: published, pending, on the site");

  // what the site serves
  ok(await A.sitePhoto(env, ORG, d.id, sha("1"), "t", false), "a published photo of a public album is served");
  eq((await A.sitePhoto(env, ORG, d.id, sha("1"), "v", false))?.size, 300 * 1024, "a missing viewing copy falls back to the photo");
  eq((await A.sitePhoto(env, ORG, d.id, sha("1"), "t", false))?.size, 20 * 1024, "the thumbnail when there is one");
  eq(await A.sitePhoto(env, ORG, d.id, sha("2"), "", false), null, "a pending photo is never served");
  eq(await A.sitePhoto(env, ORG, d.id, sha("3"), "", true), null, "a minors' photo without the authorisation is never served, to a member neither");
  eq(await A.sitePhoto(env, 43, d.id, sha("1"), "", false), null, "another org's site gets nothing");
  await A.mutateAlbum(env, ORG, d.id, (doc) => { doc.visibility = "members"; return {}; });
  eq(await A.sitePhoto(env, ORG, d.id, sha("1"), "", false), null, "a members-only album: nothing for a visitor");
  const m = await A.sitePhoto(env, ORG, d.id, sha("1"), "", true);
  ok(m && m.pub === false, "a member gets it, kept private");
  const by = await A.albumsById(env, ORG, [d.id, "nope!!"], true);
  eq(Object.keys(by), [d.id], "albums by id: the valid ones");
  eq(by[d.id].photos.length, 4, "with the photos the site shows");
  eq(await A.albumsForSite(env, 0, true), [], "no org (a private preview): no album");

  // an account deleted
  await A.forgetUser(env, 1);
  const after = await A.readAlbum(env, ORG, d.id);
  ok(!after.photos[sha("2")], "its pending photo goes");
  ok(!env.BUCKET.store.has(A.photoKey(ORG, d.id, sha("2"))), "with its file");
  await A.mutateAlbum(env, ORG, d.id, (doc) => { doc.photos[sha("4")].by = 2; doc.photos[sha("4")].byName = "Bruno Petit"; return {}; });
  await env.BUCKET.put(A.photoKey(ORG, d.id, sha("4")), new Uint8Array(10), { customMetadata: { by: "2" } });
  await A.forgetUser(env, 2);
  const p4 = (await A.readAlbum(env, ORG, d.id)).photos[sha("4")];
  ok(p4 && p4.former && !p4.byName && !p4.by, "a published photo stays, « ancien membre »");
  eq(A.siteAlbum(await A.readAlbum(env, ORG, d.id), true).photos.find((p) => p.sha === sha("4")).former, true, "credited as a former member on the site");
  eq(env.BUCKET.store.get(A.photoKey(ORG, d.id, sha("4"))).meta.by, "0", "its object names nobody");

  // the album deleted with its photos
  await A.deleteAlbum(env, ORG, d.id);
  eq([...env.BUCKET.store.keys()].filter((k) => k.startsWith(A.prefix(ORG))).length, 0, "an album deleted takes every photo with it");
}

// ---- addresses
eq(classify(["albums"]).kind, "album", "/albums: the albums page");
eq(classify(["albums", "hvchampsud"]), { kind: "album", path: "albums/hvchampsud", album: "hvchampsud" }, "/albums/<id>");
eq(classify(["albums", "Bad!"]).kind, "notfound", "a bad album id");
eq(classify(["_photo", "hvchampsud", `${sha("a")}.t`]), { kind: "photo", path: `_photo/hvchampsud/${sha("a")}.t`, album: "hvchampsud", sha: sha("a"), variant: "t" }, "a photo's address");
eq(classify(["_photo", "hvchampsud", "x.t"]).kind, "notfound", "a bad photo address");
ok(PAGE_RESERVED.includes("albums") && PAGE_RESERVED.includes("_photo"), "no page may take those slugs");
ok(BLOCKS.clubalbums?.data === "albums" && BLOCKS.clubalbum?.data === "album" && LIVE.albums && LIVE.album, "the blocks and their data in the schema");

// ---- the blocks and the album page
{
  const site = { name: "Club", slug: "club", lang: "fr", langs: ["fr", "en"], settings: { membersArea: true }, pages: [{ id: "p", slug: "", title: "Accueil", blocks: [] }] };
  const data = {
    albums: [{ id: "aaaaaaaaaa", title: "Public 2026", date: "2026-05-01", count: 3, coverSha: sha("a") },
      { id: "bbbbbbbbbb", title: "Membres 2025", date: "2025-03-01", count: 2, members: true }],
    album: { aaaaaaaaaa: { id: "aaaaaaaaaa", title: "Public 2026", date: "2026-05-01", photos: [{ sha: sha("a"), w: 4, h: 3, caption: "Départ", credit: "Anne" }, { sha: sha("b"), former: true }] } },
  };
  const ctx = (member) => ({ site, lang: "fr", base: "/club", data, member, keep: "" });
  const vis = blocks.clubalbums({ id: "x", props: { title: "Albums", years: true } }, ctx(false));
  ok(vis.includes("Public 2026") && !vis.includes("Membres 2025"), "a visitor: the public album only");
  ok(vis.includes(`/club/_photo/aaaaaaaaaa/${sha("a")}.t`), "the cover served through the site");
  ok(!vis.includes('data-filter="year"'), "one year shown: no year filter");
  const mem = blocks.clubalbums({ id: "x", props: { years: true } }, ctx(true));
  ok(mem.includes("Membres 2025") && mem.includes('data-filter="year"'), "a member: both albums and the filter by year");
  const g = blocks.clubalbum({ id: "y", props: { album: "aaaaaaaaaa", layout: "mosaic" } }, ctx(false));
  ok(g.includes('data-lightbox="alb-y"') && g.includes(`/club/_photo/aaaaaaaaaa/${sha("a")}.v`), "the gallery with the lightbox and viewing copies");
  ok(g.includes("© ancien membre"), "a former member credited so");
  eq(blocks.clubalbum({ id: "y", props: { album: "zzzzzzzzzz" } }, ctx(true)), "", "an album not there: nothing");
  const pg = renderPage(site, "albums/aaaaaaaaaa", { lang: "fr", base: "/club", data, member: false });
  ok(pg.status === 200 && pg.html.includes("<title>Public 2026 — Club</title>"), "the album page");
  const miss = albumPage(site, "bbbbbbbbbb", ctx(false));
  ok(miss.members && miss.main.includes("/club/membres"), "a members' album to a visitor: the sign-in way, never indexed");
  const all = renderPage(site, "albums", { lang: "en", base: "/club", data, member: false });
  ok(all.html.includes("Photo albums"), "the albums page in English");
}

// ---- the four catalogues hold the same keys and placeholders
const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(",");
for (const [l, c] of Object.entries({ en, de, es })) {
  for (const k of Object.keys(fr)) { ok(k in c, `albums.${l}.js: missing ${k}`); if (k in c) ok(ph(c[k]) === ph(fr[k]), `albums.${l}.js: ${k} placeholders`); }
  for (const k of Object.keys(c)) ok(k in fr, `albums.${l}.js: ${k} not in fr`);
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);

// Tests of the members' area's rules and storage (functions/_lib/clubhub.js) on an in-memory R2.
// node tools/sites/t_clubhub.mjs
import * as H from "../../functions/_lib/clubhub.js";

let fails = 0, passes = 0;
const ok = (cond, what) => { if (cond) passes++; else { fails++; console.error("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

/** An R2 bucket in memory: get, put (onlyIf etagMatches / etagDoesNotMatch "*"), list (prefix, cursor, customMetadata), delete.
 *  Every call yields to the event loop so that concurrent writers interleave. */
function fakeR2() {
  const store = new Map();
  let n = 0;
  const tick = () => new Promise((r) => setTimeout(r, Math.random() * 3));
  return {
    store,
    async get(key) { await tick(); const o = store.get(key); if (!o) return null;
      return { etag: o.etag, size: o.body.length, customMetadata: o.meta, httpMetadata: o.http, body: o.body, json: async () => JSON.parse(o.body), text: async () => o.body }; },
    async put(key, body, opts = {}) {
      await tick();
      const was = store.get(key), c = opts.onlyIf;
      if (c?.etagMatches && (!was || was.etag !== c.etagMatches)) return null;
      if (c?.etagDoesNotMatch === "*" && was) return null;
      const o = { body: typeof body === "string" ? body : String(body), etag: `e${++n}`, meta: opts.customMetadata || {}, http: opts.httpMetadata || {} };
      store.set(key, o);
      return { etag: o.etag };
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

const today = "2026-12-01";
const officer = { uid: 9, name: "Claire Officier", officer: true, manager: false };
const ann = { uid: 1, name: "Anne Martin", officer: false };
const bob = { uid: 2, name: "Bruno Petit", officer: false };
const pAnne = { kind: "self", uid: 1, first: "Anne", last: "Martin", licence: "123456", cat: "D45", card: "2045871" };
const pBob = { kind: "self", uid: 2, first: "Bruno", last: "Petit", licence: "123457", cat: "H21", card: "" };
const pKid = { kind: "runner", runner: 77, uid: 0, first: "Léo", last: "Martin", licence: "", cat: "", card: "8000123" };

function collect(over = {}) {
  const f = H.cleanCollect({ race: { name: "Régionale LD", date: "2026-12-13", place: "Trilport" }, circuits: [{ name: "Violet long" }, { name: "Orange" }, { name: "Jaune" }],
    deadline: "2026-12-09", clubDeadline: "2026-12-06", options: { carshare: true, lodging: false }, ...over });
  ok(!f.error, "cleanCollect accepts a race");
  return H.newCollect(42, f.collect, officer);
}

// ---- a collection's checks
eq(H.cleanCollect({ race: { name: "", date: "2026-12-13" } }).error, "race", "a race needs a name");
// the agenda's id: picked from the calendar (`agendaId`, or an `id` that is one), kept in the summary as `ag`
{
  const fromCal = H.cleanCollect({ race: { id: "9001", agendaId: "9001", name: "Régionale", date: "2026-12-13" } }).collect;
  eq(fromCal.race.agendaId, "9001", "agendaId kept");
  eq(H.cleanCollect({ race: { id: "a9002", name: "X", date: "2026-12-13" } }).collect.race.agendaId, "9002", "an agenda key as id gives the agenda id");
  eq(H.cleanCollect({ race: { id: "o77", name: "X", date: "2026-12-13" } }).collect.race.agendaId, "", "an Orga event's id is no agenda id");
  eq(H.cleanCollect({ race: { name: "X", date: "2026-12-13" } }).collect.race.agendaId, "", "a race typed by hand: none");
  eq(H.collectMeta({ race: fromCal.race, state: "open", entries: [] }).ag, "9001", "the summary's ag");
}
eq(H.cleanCollect({ race: { name: "X", date: "13/12/2026" } }).error, "race", "a race needs an ISO date");
eq(H.cleanCollect({ race: { name: "X", date: "2026-12-13" }, circuits: [{ name: "A" }, { name: "a" }, { name: "" }] }).collect.circuits.map((c) => c.name), ["A"], "circuits deduplicated");

// ---- entries: add, one a person, late, circuit
{
  const c = collect();
  const a = H.addEntry(c, pAnne, { circuit: "violet long", card: "2045871", options: { seats: 3, from: "Montigny" }, remark: "départ tôt" }, ann, today);
  ok(a.entry && a.entry.circuit === "Violet long", "circuit matched whatever its case");
  eq(a.entry.options, { seats: 3, from: "Montigny" }, "car-sharing offer kept");
  ok(!a.entry.late, "not late before the club's deadline");
  eq(H.addEntry(c, pAnne, { circuit: "Orange" }, ann, today).error, "already", "one entry a person (same account)");
  eq(H.addEntry(c, { ...pAnne, uid: 0, kind: "member" }, { circuit: "Orange" }, bob, today).error, "already", "one entry a person (same licence, made by another)");
  eq(H.addEntry(c, { kind: "runner", runner: 5, first: "ANNE", last: "martin" }, { circuit: "Orange" }, bob, today).error, "already", "one entry a person (same name)");
  eq(H.addEntry(c, pBob, { circuit: "Bleu" }, bob, today).error, "circuit", "an unknown circuit is refused");
  const k = H.addEntry(c, pKid, { circuit: "Jaune" }, ann, today);
  ok(k.entry && k.entry.card === "8000123" && k.entry.by === 1, "a runner's default card, entered by the account");
  const late = H.addEntry(c, pBob, { circuit: "Orange", card: "rent" }, bob, "2026-12-07");
  ok(late.entry?.late === true && late.entry.rent === true, "late after the club's deadline, card hired");
  eq(H.addEntry(c, { kind: "member", uid: 3, first: "Zoé", last: "Roux" }, { circuit: "Orange" }, officer, "2026-12-14").error, "past", "nothing after the race");
  const c2 = collect(); c2.state = "closed";
  ok(H.addEntry(c2, pBob, { circuit: "Orange" }, bob, today).entry.late, "late once the collection is closed");
  const c3 = collect({ options: { carshare: false } });
  eq(H.addEntry(c3, pBob, { circuit: "Orange", options: { seats: 2 } }, bob, today).entry.options, {}, "no car-sharing when the collection offers none");
}

// ---- who may change or take back
{
  const c = collect();
  const a = H.addEntry(c, pAnne, { circuit: "Orange" }, ann, today).entry;
  const k = H.addEntry(c, pKid, { circuit: "Jaune" }, ann, today).entry;
  eq(H.editEntry(c, a.id, { circuit: "Jaune" }, bob, today).error, "forbidden", "another member cannot change one's entry");
  eq(H.editEntry(c, k.id, { circuit: "Orange" }, ann, today).entry.circuit, "Orange", "the maker changes the entry they made");
  eq(H.editEntry(c, a.id, { circuit: "Violet long" }, officer, today).entry.circuit, "Violet long", "the officer changes any");
  eq(H.removeEntry(c, a.id, bob).error, "forbidden", "another member cannot take one's entry back");
  eq(H.removeEntry(c, k.id, ann).removed, k.id, "the maker takes back the entry they made");
  eq(c.entries.length, 1, "one entry left");
}

// ---- sent: later changes flagged
{
  const c = collect();
  const a = H.addEntry(c, pAnne, { circuit: "Orange", card: "2045871" }, ann, today).entry;
  H.markSent(c, true, officer);
  ok(c.state === "sent" && c.sentBy === 9 && c.sentByName === "Claire Officier" && c.sentAt, "sent: who and when");
  const b = H.addEntry(c, pBob, { circuit: "Jaune", card: "123456" }, bob, today).entry;
  ok(b.afterSent && b.late, "an entry after sending is flagged (and late)");
  ok(H.editEntry(c, a.id, { circuit: "Jaune" }, ann, today).entry.changed, "a sent entry changed is flagged");
  const r = H.removeEntry(c, a.id, ann);
  ok(r.entry?.cancelled, "a sent entry taken back stays, cancelled");
  ok(c.entries.length === 2, "still in the list");
  const x = H.exportList(c);
  ok(x.checks.some((k) => k.code === "cancelled") && x.checks.some((k) => k.code === "afterSent"), "export lists the cancelled and the added after");
  ok(!x.rows.some((rr) => rr.id === a.id), "a cancelled entry is not exported");
  eq(H.removeEntry(c, a.id, officer, { purge: true }).removed, a.id, "the officer purges a cancelled entry");
  H.markSent(c, false, officer);
  eq(c.state, "open", "reopened");
}

// ---- export: order and checks
{
  const c = collect();
  H.addEntry(c, { kind: "member", uid: 5, first: "Zoé", last: "Abel", licence: "1", cat: "D16", card: "1111" }, { circuit: "Jaune" }, officer, today);
  H.addEntry(c, { kind: "member", uid: 6, first: "Marc", last: "Durand", licence: "2", cat: "H55", card: "" }, { circuit: "Violet long", card: "" }, officer, today);
  H.addEntry(c, { kind: "member", uid: 7, first: "Inès", last: "Bernard", licence: "3", cat: "D21", card: "3333" }, { circuit: "Violet long" }, officer, today);
  H.addEntry(c, { kind: "runner", runner: 4, first: "Tom", last: "Caron", licence: "", cat: "", card: "" }, { circuit: "Orange", card: "rent" }, officer, today);
  c.circuits = c.circuits.filter((x) => x.name !== "Jaune");                       // the officer dropped a circuit afterwards
  const x = H.exportList(c, "fr");
  eq(x.rows.map((r) => r.last), ["BERNARD", "DURAND", "CARON", "ABEL"], "rows by circuit order then name");
  eq(Object.keys(x.rows[0]).slice(1), ["licence", "last", "first", "cat", "circuit", "card"], "the federation form's order");
  eq(x.rows[2].card, "location", "a hired card says so");
  const codes = x.checks.map((k) => `${k.code}:${k.name}`).sort();
  eq(codes, ["card:Marc Durand", "cat:Tom Caron", "circuit:Zoé Abel", "licence:Tom Caron"], "checks: missing card, licence, category, unknown circuit");
  ok(x.csv.startsWith("﻿Licence;Nom;Prénom;Catégorie;Circuit;Puce\r\n"), "CSV: BOM, « ; », French header");
  ok(x.csv.includes("\r\n3;BERNARD;Inès;D21;Violet long;3333\r\n"), "CSV row");
  ok(H.exportList(c, "en").csv.includes("Last name") && H.exportList(c, "en").csv.includes(";hire\r\n"), "CSV in English");
  const q = collect(); H.addEntry(q, { kind: "member", uid: 8, first: 'Ana "La"', last: "Ruiz; Gil", licence: "9", cat: "D21", card: "1" }, { circuit: "Orange" }, officer, today);
  ok(H.exportList(q).csv.includes('"RUIZ; GIL";"Ana ""La"""'), "CSV quoting");
}

// ---- relay: availability
{
  const c = collect({ kind: "relay", circuits: [] });
  eq(H.addEntry(c, pAnne, { avail: "perhaps" }, ann, today).error, "avail", "relay: an availability is needed");
  H.addEntry(c, pAnne, { avail: "yes" }, ann, today);
  H.addEntry(c, pBob, { avail: "no" }, bob, today);
  eq(H.exportList(c).rows.map((r) => r.first), ["Anne"], "relay export: the available only");
  eq(H.collectMeta(c).n, "1", "relay count: the available");
}

// ---- directory: what each one shows
{
  const members = [{ uid: 1, first: "Anne", last: "Martin", cat: "D45", roles: [] }, { uid: 2, first: "Bruno", last: "Petit", cat: "H21", roles: ["manager"] }];
  const cards = {
    1: H.cleanCard({ phone: "06 11 22 33 44", showPhone: false, showMail: true, cards: [{ no: "2045871" }, { no: "123", def: true }], emergency: { name: "Paul", phone: "07" } }),
    2: H.cleanCard({ phone: "06 99", showPhone: true, showMail: false }),
  };
  const email = { 1: "anne@x.fr", 2: "bruno@x.fr" };
  const asBob = H.directoryRows(members, cards, { uid: 2, manager: false }, email);
  const anne = asBob.find((r) => r.uid === 1), bobRow = asBob.find((r) => r.uid === 2);
  ok(anne.mail === "anne@x.fr" && anne.phone === undefined, "e-mail shown, phone hidden as chosen");
  ok(anne.emergency === undefined, "the person to call is not shown to a member");
  eq(anne.cards, ["2045871", "123"], "card numbers shown");
  ok(bobRow.mail === "bruno@x.fr", "one sees one's own e-mail even hidden");
  ok(bobRow.officer === true, "officer tag");
  const asMgr = H.directoryRows(members, cards, { uid: 3, manager: true }, email);
  eq(asMgr.find((r) => r.uid === 1).emergency, { name: "Paul", phone: "07" }, "managers see the person to call");
  ok(asMgr.find((r) => r.uid === 2).mail === undefined, "a hidden e-mail stays hidden to managers");
  eq(H.defaultCard(cards[1]), "123", "the default card");
  eq(cards[1].cards.filter((c) => c.def).length, 1, "one default card");
}

// ---- messages and board rules
{
  eq(H.groupRights("all", { member: true }), { read: true, post: false }, "« all »: members read");
  eq(H.groupRights("all", { member: true, entries: true }), { read: true, post: true }, "« all »: officers write");
  eq(H.groupRights("committee", { member: true }), { read: false, post: false }, "committee: officers only");
  eq(H.groupRights("juniors", { member: true }), { read: true, post: true }, "juniors: every member");
  const d = { msgs: [] };
  for (let i = 0; i < 205; i++) H.postMessage(d, { text: `m${i}` }, ann);
  ok(d.msgs.length === 200 && d.msgs[0].text === "m5", "the last 200 kept");
  eq(H.removeMessage(d, d.msgs[0].id, bob).error, "forbidden", "one cannot remove another's message");
  const board = H.emptyBoard();
  const ad = H.addAd(board, { title: "Boussole", text: "25 €" }, ann).ad;
  eq(H.removeAd(board, ad.id, bob).error, "forbidden", "one cannot remove another's ad");
  eq(H.removeAd(board, ad.id, { ...bob, manager: true }).removed, ad.id, "a manager removes any ad");
  const c = collect(); c.id = "abcdefgh";
  const off = H.addEntry(c, pAnne, { circuit: "Orange", options: { seats: 2, from: "Nemours" } }, ann, today).entry;
  H.addEntry(c, pBob, { circuit: "Orange", options: { need: true, from: "Fontainebleau" } }, bob, today);
  H.askSeat(board, c.id, off.id, bob);
  const cs = H.carshare([c], board, 2, today);
  ok(cs.length === 1 && cs[0].offers[0].left === 1 && cs[0].offers[0].mine && cs[0].needs[0].name === "Bruno Petit", "car-sharing from the entries");
}

// ---- concurrent writers, account deletion (on the in-memory R2)
{
  const env = { BUCKET: fakeR2() };
  const c = collect();
  const key = H.keyOf(42, "collect", c.id);
  await env.BUCKET.put(key, JSON.stringify(c), { customMetadata: H.collectMeta(c) });
  const people = Array.from({ length: 12 }, (_, i) => ({ kind: "member", uid: 100 + i, first: `P${i}`, last: `N${i}`, licence: String(500 + i), cat: "H21", card: "" }));
  const res = await Promise.all(people.map((p) => H.mutateJson(env, key, (doc) => H.addEntry(doc, p, { circuit: "Orange" }, { uid: p.uid, name: p.first }, today), null, H.collectMeta)));
  ok(res.every((r) => !r.error), "twelve writers at once: none lost (" + res.filter((r) => r.error).map((r) => r.error).join(",") + ")");
  const saved = await H.readJson(env, key);
  eq(saved.entries.length, 12, "twelve entries kept");
  eq((await env.BUCKET.get(key)).customMetadata.n, "12", "summary in the custom metadata");
  const dup = await Promise.all([0, 1, 2].map(() => H.mutateJson(env, key, (doc) => H.addEntry(doc, people[0], { circuit: "Jaune" }, officer, today))));
  eq(dup.filter((r) => r.error === "already").length, 3, "the same person three times at once: refused");

  // account deletion
  await env.BUCKET.put(H.keyOf(42, "cards", 101), JSON.stringify(H.emptyCard()));
  await env.BUCKET.put(`clubhub/42/photos/101`, "x");
  await env.BUCKET.put(H.keyOf(42, "cards", 102), JSON.stringify(H.emptyCard()));
  await H.mutateJson(env, key, (doc) => H.addEntry(doc, pKid, { circuit: "Jaune" }, { uid: 101, name: "P1" }, today));
  const b = H.emptyBoard(); H.addAd(b, { title: "x" }, { uid: 101, name: "P1" }); H.addAd(b, { title: "y" }, ann);
  await env.BUCKET.put("clubhub/42/board.json", JSON.stringify(b));
  const m = { msgs: [] }; H.postMessage(m, { text: "hello" }, { uid: 101, name: "P1" });
  await env.BUCKET.put(H.keyOf(42, "messages", "juniors"), JSON.stringify(m));
  await H.forgetUser(env, 101);
  ok(!env.BUCKET.store.has(H.keyOf(42, "cards", 101)) && !env.BUCKET.store.has("clubhub/42/photos/101"), "deleted: card and photo");
  ok(env.BUCKET.store.has(H.keyOf(42, "cards", 102)), "others' cards stay");
  const after = await H.readJson(env, key);
  ok(!after.entries.some((e) => e.uid === 101), "deleted: own entries to come");
  const kid = after.entries.find((e) => e.first === "Léo");
  ok(kid && kid.by === 0 && kid.byName === "", "an entry made for another stays, unsigned");
  eq((await H.readJson(env, "clubhub/42/board.json")).ads.map((a) => a.title), ["y"], "deleted: own ads");
  const msg = (await H.readJson(env, H.keyOf(42, "messages", "juniors"))).msgs[0];
  ok(msg.text === "hello" && msg.uid === 0 && msg.name === "" && msg.former, "messages stay as « ancien membre »");
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);

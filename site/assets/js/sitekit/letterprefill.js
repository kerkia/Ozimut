// docs/sites/design.md « Newsletter » › « The letter that writes itself » — a draft issue made from what Ozimut knows of the
// club over a period: its podiums, its records, the coming competitions and trainings (the next 6 weeks), the newest album and
// the site's articles of the period. Pure: the server (functions/_lib/newsletter.js prefillRoute) gives it the site's live data
// (sitedata.js liveData: the site's own rules already applied — minors shortened, hidden runners dropped) or a demo's demoData,
// and the builder makes or fills a draft with what it returns. Nothing is ever sent from here.
//
// prefillLetter(site, data, o) -> { period: { from, to }, title, intro, sections: [Section], posts: [id], album: id | "",
//   agenda: false, counts: { podiums, races, records, agenda, trainings, posts, album } }
//   data = { results, records, agenda, trainings, albums } (schema.LIVE's shapes), o = { from, to, today ("YYYY-MM-DD"),
//   origin, base, lang, posts: [{ id, at, state? }] (the site's published articles) }
//   Section = { id, kind: "podiums"|"records"|"agenda"|"trainings", title, html } — rich text the club rewrites (issue.sections).
import { esc, href, t, fmtDate } from "./util.js";

export const SECTION_KINDS = ["podiums", "records", "agenda", "trainings", "text"];
export const AHEAD_DAYS = 42;                     // « the next 6 weeks »
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const arr = (x) => (Array.isArray(x) ? x : []);
export const dayPlus = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayOf = (v) => String(v || "").slice(0, 10);

/**
 * The default period: since the day after the last issue sent when that is within the last full month or since, else the last
 * full month. lastSent: an ISO time or "", today: "YYYY-MM-DD" (Paris). -> { from, to } (days, both included).
 */
export function defaultPeriod(lastSent, today) {
  const first = `${today.slice(0, 7)}-01`;
  const prevLast = dayPlus(first, -1), prevFirst = `${prevLast.slice(0, 7)}-01`;
  const s = dayOf(lastSent);
  if (DAY.test(s) && s >= prevFirst && s < today) return { from: dayPlus(s, 1), to: today };
  return { from: prevFirst, to: prevLast };
}
/** A period from the builder's fields, else the default; from ≤ to, at most a year. */
export function cleanPeriod(p, lastSent, today) {
  const d = defaultPeriod(lastSent, today);
  let from = DAY.test(String(p?.from || "")) ? p.from : d.from, to = DAY.test(String(p?.to || "")) ? p.to : d.to;
  if (from > to) [from, to] = [to, from];
  if (from < dayPlus(to, -366)) from = dayPlus(to, -366);
  return { from, to };
}

// never an anonymised runner, never one the club hides; a minor as « Prénom N. » unless the club shows full names
const ANON = /^\s*(coureur anonyme|anonymous runner|anonymer läufer|corredor anónimo)/i;
function personName(x, R, key = "name") {
  const name = String(x?.[key] || "");
  if (!name || ANON.test(name)) return null;
  if ((x.id && R.hidden.has(String(x.id))) || (x.rid && R.hidden.has(String(x.rid)))) return null;
  return x.minor && !R.full && x.short ? String(x.short) : name;
}

/** The draft: see the head of this file. */
export function prefillLetter(site, data = {}, o = {}) {
  const lang = o.lang || site?.lang || "fr", origin = o.origin || "https://ozimut.com", base = o.base || "";
  const today = DAY.test(String(o.today || "")) ? o.today : new Date().toISOString().slice(0, 10);
  const { from, to } = cleanPeriod({ from: o.from, to: o.to }, "", today);
  const ahead = dayPlus(today, AHEAD_DAYS);
  const pd = site?.settings?.publicData || {};
  const R = { full: pd.minors === "full", hidden: new Set(arr(site?.settings?.hidden).map(String)) };
  const inPeriod = (d) => DAY.test(dayOf(d)) && dayOf(d) >= from && dayOf(d) <= to;
  // an absolute address for a mail (an "ozimut:" link through sitekit/ozlinks.js, a site path under the origin)
  const abs = (h) => {
    const u = h ? href(h, { lang, base, site }) : "";
    return /^https?:\/\//i.test(u) ? u : u.startsWith("/") && !u.startsWith("//") ? `${origin}${u}` : "";
  };
  const a = (h, text) => { const u = abs(h); return u ? `<a href="${esc(u)}">${esc(text)}</a>` : esc(text); };
  const short = (d) => fmtDate(d, lang, "short");
  const sections = [];
  const add = (kind, html) => sections.push({ id: kind, kind, title: t(lang, `nl.pf.${kind}`), html });

  // the podiums of the period, by race (a place on the circuit: the digest's `podium`; a demo's lines without it, places 1-3)
  const races = arr(data.results).filter((r) => r && inPeriod(r.date));
  const flagged = races.some((r) => arr(r.rows).some((x) => x && "podium" in x));
  const isPod = (x) => (flagged ? x.podium === true : !x.status && +x.place >= 1 && +x.place <= 3 && !!(x.circuit || x.cat));
  let nPod = 0, nRaces = 0;
  const raceHtml = races.slice().sort((p, q) => String(p.date).localeCompare(String(q.date))).map((r) => {
    const lines = arr(r.rows).filter((x) => x && isPod(x)).map((x) => ({ x, name: personName(x, R) })).filter((y) => y.name)
      .sort((p, q) => (+p.x.place || 9) - (+q.x.place || 9));
    if (!lines.length) return "";
    nRaces++; nPod += lines.length;
    const where = [short(r.date), r.place].filter(Boolean).join(" · ");
    return `<p><strong>${a(r.href, r.race || "")}</strong>${where ? ` · ${esc(where)}` : ""}</p><ul>`
      + lines.slice(0, 20).map(({ x, name }) => `<li>${esc(t(lang, `nl.pf.p${Math.min(3, Math.max(1, +x.place || 3))}`))} ${a(x.rid ? `ozimut:runner:${x.rid}` : "", name)}`
        + `${x.circuit || x.cat ? ` · ${esc(x.circuit || x.cat)}` : ""}</li>`).join("") + `</ul>`;
  }).filter(Boolean).slice(0, 12);
  if (raceHtml.length) add("podiums", raceHtml.join(""));

  // the season's records as they stand
  const recs = arr(data.records).map((x) => (x && x.who ? { ...x, who: personName({ ...x, name: x.who }, R) } : x)).filter((x) => x && x.label && x.value && x.who !== null);
  if (recs.length) add("records", `<ul>${recs.slice(0, 10).map((x) => `<li><strong>${esc(x.label)}</strong> · ${esc(x.value)}${x.who ? ` · ${esc(x.who)}` : ""}</li>`).join("")}</ul>`);

  // the coming competitions of the next 6 weeks, the club's own first, the national ones marked
  const comps = arr(data.agenda).filter((x) => x && !x.cancelled && !["training", "social"].includes(x.kind) && DAY.test(dayOf(x.date))
    && dayOf(x.end || x.date) >= today && dayOf(x.date) <= ahead)
    .sort((p, q) => (q.organised ? 1 : 0) - (p.organised ? 1 : 0) || String(p.date).localeCompare(String(q.date))).slice(0, 12);
  if (comps.length) add("agenda", `<ul>${comps.map((x) => {
    const tags = [x.organised ? t(lang, "nl.pf.own") : "", ["Nat.", "Int."].includes(x.level) ? t(lang, "nl.pf.national") : ""].filter(Boolean);
    return `<li><strong>${esc(short(x.date))}</strong> ${a(x.href || x.oz, x.name || "")}${x.place ? ` · ${esc(x.place)}` : ""}`
      + `${tags.length ? ` <em>(${esc(tags.join(", "))})</em>` : ""}</li>`;
  }).join("")}</ul>`);

  // the coming trainings: their title and day only (the newsletter may go beyond the club's members)
  const trs = arr(data.trainings).filter((x) => x && !x.past && DAY.test(dayOf(x.date)) && dayOf(x.date) >= today && dayOf(x.date) <= ahead)
    .sort((p, q) => String(p.date).localeCompare(String(q.date))).slice(0, 10);
  if (trs.length) add("trainings", `<ul>${trs.map((x) => `<li><strong>${esc(short(x.date))}</strong> ${a(x.href, x.title || "")}</li>`).join("")}</ul>`);

  // the newest public album of the period, the site's articles of the period
  const album = arr(data.albums).filter((x) => x && !x.members && x.id && inPeriod(x.date)).sort((p, q) => String(q.date).localeCompare(String(p.date)))[0];
  const posts = arr(o.posts).filter((p) => p && p.id && (!p.state || p.state === "published") && inPeriod(p.at))
    .sort((p, q) => String(q.at).localeCompare(String(p.at))).slice(0, 6).map((p) => p.id);

  const month = from.slice(8) === "01" && to === dayPlus(`${dayPlus(from, 32).slice(0, 7)}-01`, -1);
  const title = month ? t(lang, "nl.pf.titleMonth", { month: fmtDate(from, lang, "monthyear") })
    : t(lang, "nl.pf.titleRange", { from: fmtDate(from, lang, "short"), to: fmtDate(to, lang, "full") });
  const intro = `<p>${esc(t(lang, "nl.pf.hello"))}</p><p>${esc(t(lang, "nl.pf.intro", { from: fmtDate(from, lang, "full"), to: fmtDate(to, lang, "full") }))}</p>`;
  return { period: { from, to }, title, intro, sections, posts, album: album ? String(album.id) : "", agenda: false,
    counts: { podiums: nPod, races: nRaces, records: recs.length, agenda: comps.length, trainings: trs.length, posts: posts.length, album: album ? 1 : 0 } };
}

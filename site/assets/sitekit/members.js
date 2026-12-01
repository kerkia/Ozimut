/* Ozimut club sites — the members' area (docs/sites/design.md « The members' area »). A plain deferred script.
 *
 * The page (sitekit/membershell.js) gives <script type="application/json" id="members-data">:
 *   { org, cc, lang, base, demo, signedIn, member, section, texts: { "mem.*": … }, icons: { name: "<svg…>" }, name }
 * Real mode talks to /api/clubhub/<org>/… (functions/api/clubhub/[[path]].js, its header lists the routes) with the session
 * cookie, and to /api/trainings for the trainings. DEMO mode (the site document has `demo` and `demoData.members`, which
 * render.js passes in site-data as `members`) runs the same screens on that fixture in the browser, nothing sent:
 *
 *   demoData.members = {
 *     org: { id, name, cc },  today: "YYYY-MM-DD" (the demo's « now »),  me: "<member id>" (the member signed in),
 *     rights: { entries, site, manage }            (the officer's view is offered in the demo whatever they say),
 *     members:  [{ id, first, last, sex: "H"|"D", cat, licence, cards: [{ no, label, def }], mail?, phone?, showMail, showPhone,
 *                  roles?: ["manager"|"organiser"|"treasurer"|"webmaster"…], junior?, emergency?: { name, phone }, color? }],
 *     runners:  [{ id, first, last, licence, cat, card }]          « Mes coureurs » of `me` (family members without account)
 *     collects: [{ id, race: { name, date, end?, place, discipline, level, url? }, kind: "race"|"relay", circuits: [{ name, km?, note? }],
 *                  deadline, clubDeadline, prices?: { adult, young, rent, lodging, meal }, options: { carshare, lodging, meal },
 *                  note, onOzimut?, state: "open"|"closed"|"sent", sentAt?, sentByName?, byName,
 *                  entries: [{ id, kind, uid (member id, "" for a runner), runner?, first, last, licence, cat, circuit, card, rent?,
 *                              options: { seats?, from?, need?, lodging?, meal? }, remark, avail? (relay: yes|maybe|no), by (member id),
 *                              byName, at, late?, sent?, afterSent?, changed?, cancelled?, payer? }] }],
 *     past:     [{ id, name, date, state, kind, n }]                older collections, listed only
 *     agenda:   [{ id, date, name, place, discipline, level, deadline }]   what the officer may open a collection from
 *     races:    [{ id, agendaId, date, name, place, discipline, level, organised }]   the club's own calendar's, offered first
 *     trainings:[{ id, date, time, title, place, lat?, lon?, coach?, note?, going: [member ids] }]
 *     docs:     [{ id, title, kind: "ag"|"report"|"rules"|"forms"|"other", name, type, size, at, by }]
 *     board:    { ads: [{ id, uid, name, title, text, at }], seats: [{ collect, entry, uid, name, at }] }
 *     messages: { all: [{ id, uid, name, text, at }], juniors: […], competitors: […], committee: […] }
 *   }
 */
(function () {
  "use strict";
  const node = document.getElementById("members-data");
  if (!node) return;
  let D;
  try { D = JSON.parse(node.textContent || "{}"); } catch (e) { return; }
  // the org's id: the shell's (ctx.org), else what render.js puts in site-data
  if (!D.org) { try { D.org = (JSON.parse((document.getElementById("site-data") || {}).textContent || "{}") || {}).org || ""; } catch (e) { /* none */ } }
  const root = document.querySelector("[data-members]");
  const main = document.getElementById("mh-main");
  if (!root || !main || !D.member) { bindSignin(); return; }

  // ---- small helpers -------------------------------------------------------------------------------------------------------
  const Oz = window.OzSite || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => (s == null ? "" : String(s)).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = D.texts || {};
  const t = (k, v) => { let s = T[k]; if (s == null) s = k; if (v) s = s.replace(/\{(\w+)\}/g, (m, x) => (v[x] == null ? m : String(v[x]))); return s; };
  const tn = (k, n, v) => t(`${k}.${n === 1 || (D.lang === "fr" && n === 0) ? "one" : "other"}`, Object.assign({ n }, v || {}));
  const ic = (n, cls) => (D.icons && D.icons[n] ? D.icons[n].replace("<svg", `<svg${cls ? ` style="${cls}"` : ""}`) : "");
  const LOC = { fr: "fr-FR", en: "en-GB", de: "de-DE", es: "es-ES" }[D.lang] || "fr-FR";
  const fmts = {};
  const dfmt = (o) => { const k = JSON.stringify(o); return fmts[k] || (fmts[k] = new Intl.DateTimeFormat(LOC, Object.assign({ timeZone: "UTC" }, o))); };
  const dayOf = (iso) => new Date(String(iso).slice(0, 10) + "T12:00:00Z");
  const fdate = (iso, style) => {
    if (!iso) return "";
    const d = dayOf(iso);
    if (style === "long") return dfmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
    if (style === "short") return dfmt({ day: "numeric", month: "short" }).format(d);
    return dfmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
  };
  const ftime = (iso) => { try { const d = new Date(iso); return new Intl.DateTimeFormat(LOC, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(d); } catch (e) { return ""; } };
  const parisToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  const daysBetween = (a, b) => Math.round((dayOf(b) - dayOf(a)) / 864e5);
  const euro = (n) => new Intl.NumberFormat(LOC, { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(n || 0);
  const fold = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const ageOfCat = (cat) => { const n = Number(String(cat || "").replace(/^[A-Za-z]+/, "")); return Number.isFinite(n) && n > 0 ? n : 99; };
  const initials = (a, b) => ((String(a || "")[0] || "") + (String(b || "").replace(/^(Le|La|De|Du|Da|Van|Von)\s+/i, "")[0] || "")).toUpperCase();
  const store = { get(k) { try { return sessionStorage.getItem("ozm." + k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem("ozm." + k, v); } catch (e) { /* none */ } } };
  function toast(msg, kind) {
    if (Oz.toast) { try { Oz.toast(msg, kind); return; } catch (e) { /* ours */ } }
    let box = $(".mh-toasts");
    if (!box) { box = document.createElement("div"); box.className = "mh-toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); }
    const el = document.createElement("div");
    el.className = "mh-toast" + (kind ? " is-" + kind : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }
  const fail = (e) => toast(t("mem.err." + (e && e.code)) !== "mem.err." + (e && e.code) ? t("mem.err." + e.code) : t("mem.err.any"), "bad");

  // ---- dialogs (never the browser's alert or confirm) --------------------------------------------------------------------
  let dlg = null, lastFocus = null;
  function openDialog(title, body, foot, wide) {
    closeDialog();
    lastFocus = document.activeElement;
    dlg = document.createElement("div");
    dlg.className = "mh-dlg";
    dlg.innerHTML = `<div class="mh-dlg-box${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="mh-dlg-t"><div class="mh-dlg-h"><h2 id="mh-dlg-t">${title}</h2>`
      + `<button type="button" class="mh-x" data-close aria-label="${esc(t("mem.close"))}">${ic("close")}</button></div><div class="mh-dlg-b">${body}</div>`
      + (foot ? `<div class="mh-dlg-f">${foot}</div>` : "") + `</div>`;
    document.body.appendChild(dlg);
    document.documentElement.classList.add("mh-locked");
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) closeDialog(); });
    const f = dlg.querySelector("input, select, textarea, button:not([data-close])");
    if (f) setTimeout(() => f.focus(), 30);
    return dlg;
  }
  function closeDialog() {
    if (!dlg) return;
    dlg.remove(); dlg = null;
    document.documentElement.classList.remove("mh-locked");
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { /* gone */ }
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dlg) closeDialog(); });
  function confirmBox(msg, okLabel) {
    return new Promise((res) => {
      const d = openDialog(esc(t("mem.confirm")), `<p>${esc(msg)}</p>`, `<button type="button" class="mh-btn" data-close>${esc(t("mem.cancel"))}</button><button type="button" class="mh-btn pri" data-ok>${esc(okLabel)}</button>`);
      let done = false;
      d.querySelector("[data-ok]").addEventListener("click", () => { done = true; closeDialog(); res(true); });
      const obs = new MutationObserver(() => { if (!document.body.contains(d)) { obs.disconnect(); if (!done) res(false); } });
      obs.observe(document.body, { childList: true });
    });
  }

  // ---- the data: the server, or the demo's fixture --------------------------------------------------------------------------
  const API = D.demo ? demoApi() : realApi();

  function realApi() {
    const base = "/api/clubhub/" + encodeURIComponent(D.org);
    async function call(method, path, body, raw) {
      const opt = { method, credentials: "same-origin", headers: {} };
      if (raw) { opt.body = raw.body; Object.assign(opt.headers, raw.headers || {}); }
      else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
      const r = await fetch((path.startsWith("/api/") ? "" : base) + path, opt);
      let j = null;
      try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) { const er = new Error(j && j.error || String(r.status)); er.code = j && j.error || String(r.status); er.data = j; throw er; }
      return j || {};
    }
    const cc = () => String((S.org && S.org.cc) || D.cc || "FR").toLowerCase();
    return {
      me: () => call("GET", "/me"),
      card: () => call("GET", "/card"),
      saveCard: (b) => call("PUT", "/card", b),
      photo: (blob) => call("PUT", "/card/photo", undefined, { body: blob, headers: { "Content-Type": blob.type } }),
      delPhoto: () => call("DELETE", "/card/photo"),
      photoUrl: (uid, v) => `${base}/photo/${encodeURIComponent(uid)}${v ? "?v=" + encodeURIComponent(v) : ""}`,
      directory: () => call("GET", "/directory").then((x) => x.members),
      runners: () => call("GET", "/runners").then((x) => x.runners).catch(() => []),
      collects: () => call("GET", "/collect"),
      createCollect: (b) => call("POST", "/collect", b).then((x) => x.collect),
      updateCollect: (id, b) => call("PUT", `/collect/${id}`, b).then((x) => x.collect),
      deleteCollect: (id) => call("DELETE", `/collect/${id}?force=1`),
      addEntry: (id, b) => call("POST", `/collect/${id}/entries`, b).then((x) => x.entry),
      editEntry: (id, eid, b) => call("PUT", `/collect/${id}/entries/${eid}`, b).then((x) => x.entry),
      delEntry: (id, eid, purge) => call("DELETE", `/collect/${id}/entries/${eid}${purge ? "?purge=1" : ""}`),
      exportList: (id) => call("GET", `/collect/${id}/export`),
      csv: (id) => ({ href: `${base}/collect/${id}/export?format=csv&lang=${D.lang}` }),
      sent: (id, on) => call("POST", `/collect/${id}/sent`, { on }),
      races: () => call("GET", "/races").then((x) => x.races || []),
      docs: () => call("GET", "/docs"),
      uploadDoc: (file, title, kind) => call("POST", "/docs", undefined, { body: file, headers: { "Content-Type": file.type || "application/octet-stream",
        "X-File-Name": encodeURIComponent(file.name), "X-Title": encodeURIComponent(title || ""), "X-Kind": encodeURIComponent(kind || "other") } }),
      docUrl: (id) => `${base}/docs/${id}`,
      delDoc: (id) => call("DELETE", `/docs/${id}`),
      board: () => call("GET", "/board"),
      addAd: (b) => call("POST", "/board", b),
      delAd: (id) => call("DELETE", `/board/ad/${id}`),
      seat: (c, e) => call("POST", "/board", { seat: { collect: c, entry: e } }),
      unseat: (c, e) => call("DELETE", `/board/seat/${c}/${e}`),
      groups: () => call("GET", "/messages").then((x) => x.groups),
      messages: (g) => call("GET", `/messages/${g}`),
      post: (g, text) => call("POST", `/messages/${g}`, { text }),
      delMsg: (g, id) => call("DELETE", `/messages/${g}/${id}`),
      // the club's trainings: Coach › « Entraînements »' own list (api/trainings), the coming ones the member sees
      async trainings() {
        const x = await call("GET", "/api/trainings");
        const today = x.today || parisToday(), club = fold(S.org && S.org.name);
        let list = (x.sessions || []).filter((s) => s.date >= today && !s.lazy && !s.locked);
        const ours = list.filter((s) => club && fold(s.club) && (club.includes(fold(s.club)) || fold(s.club).includes(club)));
        if (ours.length) list = ours;
        return list.map((s) => ({ id: s.id, date: s.date, time: s.time || "", title: s.title, place: s.place || "", lat: s.lat, lon: s.lon, note: s.note || "",
          url: s.url || "", open: s.open !== false, analysis: s.analysis || "",
          people: (s.people || []).map((p) => ({ id: p.id, name: p.name, mine: !!p.mine })), n: (s.people || []).length }));
      },
      async come(s, on) {
        if (on) await call("POST", `/api/trainings/${s.id}/join`, { name: S.me.name, club: (S.org && S.org.name) || "" });
        else { const p = s.people.find((x) => x.mine); if (p) await call("POST", `/api/trainings/${s.id}/leave`, { pid: p.id }); }
      },
      async agenda() {
        const r = await fetch(`/data/${cc()}/agenda.json`, { credentials: "same-origin" });
        if (!r.ok) return [];
        const j = await r.json();
        const today = parisToday();
        return (j.events || []).filter((e) => e.kind === "c" && e.id && e.date >= today && !/relais/i.test(e.epr || "")).slice(0, 2000).map((e) => ({
          id: String(e.id), date: e.date, end: e.end || "", name: e.name, place: [e.place, e.dep].filter(Boolean).join(" · "), discipline: e.epr || e.spec || "",
          level: e.groupe || "", deadline: (e.reg && e.reg.close) || "", url: (e.reg && e.reg.url) || "" }));
      },
    };
  }

  function demoApi() {
    let F;
    const KEY = "demo." + (D.org || "x");
    try { F = JSON.parse(store.get(KEY) || "null"); } catch (e) { F = null; }
    if (!F) {
      // the fixture: render.js puts the site's demoData.members in site-data as `members`
      let sd = Oz.data || null;
      if (!sd || !sd.members) { try { sd = JSON.parse((document.getElementById("site-data") || {}).textContent || "{}"); } catch (e) { sd = {}; } }
      F = JSON.parse(JSON.stringify(D.fixture || sd.members || {}));
    }
    F.members = F.members || [];
    F.collects = F.collects || []; F.board = F.board || { ads: [], seats: [] }; F.messages = F.messages || {}; F.docs = F.docs || [];
    const save = () => store.set(KEY, JSON.stringify(F));
    const today = F.today || parisToday();
    const ok = (v) => Promise.resolve(JSON.parse(JSON.stringify(v === undefined ? {} : v)));
    const no = (code) => { const e = new Error(code); e.code = code; return Promise.reject(e); };
    const rid = () => Math.random().toString(36).slice(2, 10);
    const meM = () => F.members.find((m) => m.id === F.me) || F.members[0];
    const nameM = (m) => `${m.first} ${m.last}`;
    const rights = { member: true, entries: true, site: true, manage: true, organise: true };
    const collect = (id) => F.collects.find((c) => c.id === id);
    const stateOf = (c) => ((c.race.end || c.race.date) < today ? "past" : c.state);
    const lateNow = (c) => c.state !== "open" || (!!c.clubDeadline && today > c.clubDeadline);
    const keys = (p) => [p.licence ? "l" + p.licence : "", p.uid ? "u" + p.uid : "", "n" + fold(p.first + " " + p.last)].filter((x) => x.length > 1);
    const person = (who) => {
      if (!who || who === "me") { const m = meM(); return { kind: "self", uid: m.id, first: m.first, last: m.last, licence: m.licence, cat: m.cat, card: defCard(m) }; }
      if (who.runner) { const r = (F.runners || []).find((x) => String(x.id) === String(who.runner)); return r && { kind: "runner", runner: r.id, uid: "", first: r.first, last: r.last, licence: r.licence || "", cat: r.cat || "", card: r.card || "" }; }
      if (who.member) { const m = F.members.find((x) => x.id === who.member); return m && { kind: "member", uid: m.id, first: m.first, last: m.last, licence: m.licence, cat: m.cat, card: defCard(m) }; }
      return null;
    };
    const defCard = (m) => ((m.cards || []).find((c) => c.def) || (m.cards || [])[0] || {}).no || "";
    const fields = (c, b, p) => {
      const f = { remark: String(b.remark || "").slice(0, 400) };
      if (c.kind === "relay") { if (!["yes", "maybe", "no"].includes(b.avail)) return { error: "avail" }; return Object.assign(f, { avail: b.avail, circuit: "", card: "", rent: false, options: {} }); }
      const hit = (c.circuits || []).find((x) => fold(x.name) === fold(b.circuit));
      if (c.circuits.length && !hit) return { error: "circuit" };
      if (!b.circuit) return { error: "circuit" };
      f.circuit = hit ? hit.name : String(b.circuit).slice(0, 40);
      f.rent = b.card === "rent";
      f.card = f.rent ? "" : /^\d{3,10}$/.test(String(b.card || "")) ? String(b.card) : b.card === undefined ? p.card || "" : "";
      const o = b.options || {}, opts = {};
      if (c.options.carshare) { if (o.seats) opts.seats = Math.min(8, Math.max(1, Number(o.seats))); else if (o.need) opts.need = true; if (opts.seats || opts.need) opts.from = String(o.from || "").slice(0, 60); }
      if (c.options.lodging && o.lodging) opts.lodging = true;
      if (c.options.meal && o.meal) opts.meal = true;
      f.options = opts;
      return f;
    };
    const mayTouch = () => true;          // the demo signs in its officer: the page decides what to offer
    const HEAD = { fr: ["Licence", "Nom", "Prénom", "Catégorie", "Circuit", "Puce"], en: ["Licence", "Last name", "First name", "Category", "Course", "Card"],
      de: ["Lizenz", "Nachname", "Vorname", "Kategorie", "Bahn", "Chip"], es: ["Licencia", "Apellido", "Nombre", "Categoría", "Recorrido", "Pinza"] };
    const exportList = (c) => {
      const order = (c.circuits || []).map((x) => x.name);
      const live = c.entries.filter((e) => !e.cancelled && (c.kind !== "relay" || e.avail === "yes"));
      const pos = (e) => { const i = order.indexOf(e.circuit); return i < 0 ? 999 : i; };
      live.sort((a, b) => pos(a) - pos(b) || fold(a.last).localeCompare(fold(b.last)) || fold(a.first).localeCompare(fold(b.first)));
      const rows = live.map((e) => ({ id: e.id, licence: e.licence || "", last: String(e.last).toUpperCase(), first: e.first, cat: e.cat || "", circuit: e.circuit || "", card: e.rent ? t("mem.rentShort") : e.card || "" }));
      const checks = [];
      for (const e of live) {
        const name = e.first + " " + e.last;
        if (c.kind !== "relay" && !e.card && !e.rent) checks.push({ id: e.id, code: "card", name });
        if (!e.licence) checks.push({ id: e.id, code: "licence", name });
        if (c.kind !== "relay" && order.length && !order.includes(e.circuit)) checks.push({ id: e.id, code: "circuit", name, circuit: e.circuit });
        if (!e.cat) checks.push({ id: e.id, code: "cat", name });
        if (e.late) checks.push({ id: e.id, code: "late", name });
        if (e.afterSent) checks.push({ id: e.id, code: "afterSent", name });
        if (e.changed) checks.push({ id: e.id, code: "changed", name });
      }
      c.entries.filter((e) => e.cancelled).forEach((e) => checks.push({ id: e.id, code: "cancelled", name: e.first + " " + e.last }));
      return { rows, checks };
    };
    const carshare = () => F.collects.filter((c) => c.kind !== "relay" && stateOf(c) !== "past").map((c) => {
      const offers = [], needs = [];
      c.entries.filter((e) => !e.cancelled).forEach((e) => {
        if (e.options && e.options.seats) {
          const asked = F.board.seats.filter((s) => s.collect === c.id && s.entry === e.id);
          offers.push({ entry: e.id, uid: e.uid, name: e.first + " " + e.last, seats: e.options.seats, left: Math.max(0, e.options.seats - asked.length), from: e.options.from || "", asked: asked.map((s) => s.name), mine: asked.some((s) => s.uid === F.me) });
        } else if (e.options && e.options.need) needs.push({ entry: e.id, uid: e.uid, name: e.first + " " + e.last, from: e.options.from || "" });
      });
      return { collect: c.id, race: c.race, offers, needs };
    }).filter((x) => x.offers.length || x.needs.length).sort((a, b) => a.race.date.localeCompare(b.race.date));
    const groupRights = (g) => ({ read: true, post: true, id: g });
    return {
      me: () => { const m = meM(); return ok({ org: F.org, me: { uid: m.id, first: m.first, last: m.last, name: nameM(m), licence: m.licence, cat: m.cat, card: defCard(m), emergency: !!m.emergency }, rights, groups: ["all", "juniors", "competitors", "committee"].map(groupRights) }); },
      card: () => { const m = meM(); return ok({ card: { phone: m.phone || "", mail: m.mail || "", showMail: !!m.showMail, showPhone: !!m.showPhone, sex: m.sex === "D" ? "F" : "M", cards: m.cards || [], emergency: m.emergency || null, photo: m.photo || "" }, account: { first: m.first, last: m.last, licence: m.licence, cat: m.cat, email: m.mail || "", birthYear: m.birthYear || null } }); },
      saveCard: (b) => { const m = meM(); Object.assign(m, { phone: b.phone, mail: b.mail, showMail: b.showMail, showPhone: b.showPhone, cards: b.cards, emergency: b.emergency && (b.emergency.name || b.emergency.phone) ? b.emergency : null }); save(); return ok({ card: b }); },
      photo: (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => { meM().photo = r.result; save(); res({ photo: "1" }); }; r.readAsDataURL(blob); }),
      delPhoto: () => { meM().photo = ""; save(); return ok(); },
      photoUrl: (uid) => (F.members.find((m) => m.id === uid) || {}).photo || "",
      directory: () => ok(F.members.map((m) => ({ uid: m.id, first: m.first, last: m.last, cat: m.cat || "", officer: !!(m.roles && m.roles.length), roles: m.roles || [], junior: ageOfCat(m.cat) <= 20,
        photo: !!m.photo, cards: (m.cards || []).map((c) => c.no), mail: m.showMail || m.id === F.me ? m.mail : undefined, phone: m.showPhone || m.id === F.me ? m.phone : undefined, emergency: m.emergency || undefined, color: m.color }))
        .sort((a, b) => fold(a.last).localeCompare(fold(b.last)) || fold(a.first).localeCompare(fold(b.first)))),
      runners: () => ok(F.runners || []),
      collects: () => ok({ collects: F.collects.slice().sort((a, b) => a.race.date.localeCompare(b.race.date)), past: F.past || [], today }),
      createCollect: (b) => { const c = Object.assign({ id: rid(), state: "open", entries: [], byName: nameM(meM()), created: new Date().toISOString() }, b); c.circuits = c.circuits || []; c.options = c.options || {}; F.collects.push(c); save(); return ok(c); },
      updateCollect: (id, b) => { const c = collect(id); if (!c) return no("not found"); Object.assign(c, b); save(); return ok(c); },
      deleteCollect: (id) => { F.collects = F.collects.filter((c) => c.id !== id); save(); return ok(); },
      addEntry: (id, b) => {
        const c = collect(id); if (!c) return no("not found");
        if (stateOf(c) === "past") return no("past");
        const p = person(b.who); if (!p) return no("who");
        const k = new Set(keys(p));
        const had = c.entries.find((e) => !e.cancelled && keys(e).some((x) => k.has(x)));
        if (had) { const er = new Error("already"); er.code = "already"; er.data = { entry: had.id }; return Promise.reject(er); }
        const f = fields(c, b, p); if (f.error) return no(f.error);
        const m = meM();
        const e = Object.assign({ id: rid(), kind: p.kind, uid: p.uid, runner: p.runner || "", first: p.first, last: p.last, licence: p.licence, cat: p.cat || b.cat || "" }, f,
          { by: m.id, byName: nameM(m), at: new Date().toISOString() });
        if (lateNow(c)) e.late = true;
        if (c.sentAt || c.state === "sent") e.afterSent = true;
        c.entries.push(e); save(); return ok(e);
      },
      editEntry: (id, eid, b) => {
        const c = collect(id), e = c && c.entries.find((x) => x.id === eid);
        if (!e) return no("not found");
        if (!mayTouch(e)) return no("forbidden");
        const f = fields(c, Object.assign({ card: e.rent ? "rent" : e.card }, b), e); if (f.error) return no(f.error);
        Object.assign(e, f);
        if (!e.cat && b.cat) e.cat = b.cat;
        if (e.sent) e.changed = true;
        if (b.late === false) delete e.late;
        save(); return ok(e);
      },
      delEntry: (id, eid, purge) => {
        const c = collect(id), i = c ? c.entries.findIndex((x) => x.id === eid) : -1;
        if (i < 0) return no("not found");
        if (c.entries[i].sent && !purge) c.entries[i].cancelled = new Date().toISOString(); else c.entries.splice(i, 1);
        save(); return ok();
      },
      exportList: (id) => ok(exportList(collect(id))),
      csv: (id) => {
        const x = exportList(collect(id));
        const cell = (v) => { const s = String(v == null ? "" : v); return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        const csv = "﻿" + [HEAD[D.lang] || HEAD.fr].concat(x.rows.map((r) => [r.licence, r.last, r.first, r.cat, r.circuit, r.card])).map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
        return { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), name: `inscriptions-${collect(id).race.date}.csv` };
      },
      sent: (id, on) => { const c = collect(id); if (on) { c.state = "sent"; c.sentAt = new Date().toISOString(); c.sentByName = nameM(meM()); c.entries = c.entries.filter((e) => !e.cancelled); c.entries.forEach((e) => { e.sent = true; delete e.afterSent; delete e.changed; }); } else c.state = "open"; save(); return ok({ state: c.state }); },
      docs: () => ok({ docs: F.docs.slice().sort((a, b) => String(b.at).localeCompare(String(a.at))), may: true }),
      uploadDoc: (file, title, kind) => { F.docs.unshift({ id: rid(), title: title || file.name, kind: kind || "other", name: file.name, type: file.type, size: file.size, at: new Date().toISOString(), by: nameM(meM()), local: URL.createObjectURL(file) }); save(); return ok(); },
      docUrl: (id) => { const d = F.docs.find((x) => x.id === id); return d && d.local ? d.local : ""; },
      delDoc: (id) => { F.docs = F.docs.filter((d) => d.id !== id); save(); return ok(); },
      board: () => ok({ ads: F.board.ads, carshare: carshare() }),
      addAd: (b) => { if (!b.title) return no("title"); F.board.ads.unshift({ id: rid(), uid: F.me, name: nameM(meM()), title: b.title, text: b.text || "", at: new Date().toISOString() }); save(); return ok(); },
      delAd: (id) => { F.board.ads = F.board.ads.filter((a) => a.id !== id); save(); return ok(); },
      seat: (c, e) => { F.board.seats.push({ collect: c, entry: e, uid: F.me, name: nameM(meM()), at: new Date().toISOString() }); save(); return ok(); },
      unseat: (c, e) => { F.board.seats = F.board.seats.filter((s) => !(s.collect === c && s.entry === e && s.uid === F.me)); save(); return ok(); },
      groups: () => ok(["all", "juniors", "competitors", "committee"].map((g) => { const l = F.messages[g] || []; return Object.assign(groupRights(g), { n: l.length, last: l[l.length - 1] || null }); })),
      messages: (g) => ok({ msgs: F.messages[g] || [], post: true }),
      post: (g, text) => { (F.messages[g] = F.messages[g] || []).push({ id: rid(), uid: F.me, name: nameM(meM()), text, at: new Date().toISOString() }); save(); return ok(); },
      delMsg: (g, id) => { F.messages[g] = (F.messages[g] || []).filter((m) => m.id !== id); save(); return ok(); },
      trainings: () => ok((F.trainings || []).filter((s) => s.date >= today).map((s) => ({ id: s.id, date: s.date, time: s.time, title: s.title, place: s.place, lat: s.lat, lon: s.lon, note: s.note || "", coach: s.coach || "",
        open: true, people: (s.going || []).map((id) => { const m = F.members.find((x) => x.id === id) || {}; return { id, name: (m.first || "") + " " + (m.last || ""), mine: id === F.me }; }), n: (s.going || []).length }))),
      come: (s, on) => { const x = (F.trainings || []).find((y) => y.id === s.id); if (x) { x.going = (x.going || []).filter((id) => id !== F.me); if (on) x.going.push(F.me); save(); } return ok(); },
      agenda: () => ok(F.agenda || []),
      races: () => ok(F.races || []),
      reset: () => { store.set(KEY, ""); location.reload(); },
      today,
    };
  }

  // ---- state and navigation -------------------------------------------------------------------------------------------------
  const SECTIONS = ["", "inscriptions", "entrainements", "annuaire", "profil", "documents", "annonces", "messages", "photos"];
  const S = { sec: SECTIONS.includes(D.section) ? D.section : "", me: null, rights: {}, org: null, groups: [], collects: null, past: [], today: parisToday(),
    runners: null, dir: null, card: null, sel: store.get("sel") || "", circF: "", officer: store.get("officer") === "1", annQ: "", annCat: "", annF: "all", chan: "all" };
  const officer = () => !!(S.rights.entries && S.officer);
  const isMine = (e) => S.me && (String(e.uid) === String(S.me.uid) || String(e.by) === String(S.me.uid));
  const mayTouch = (e) => officer() || isMine(e);
  const stateOf = (c) => ((c.race.end || c.race.date) < S.today ? "past" : c.state);
  const lateNow = (c) => c.state !== "open" || (!!c.clubDeadline && S.today > c.clubDeadline);
  const href = (sec) => `${D.base || ""}/membres${sec ? "/" + sec : ""}${D.keep ? "?" + D.keep : ""}`;

  function go(sec, push) {
    S.sec = sec;
    $$(".mh-nav a").forEach((a) => { if (a.dataset.sec === sec) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (push) history.pushState({ sec }, "", href(sec));
    draw();
    if (push) { main.focus({ preventScroll: true }); const top = root.getBoundingClientRect().top + window.scrollY - 70; if (window.scrollY > top) window.scrollTo({ top, behavior: "smooth" }); }
  }
  root.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-sec]");
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(a.dataset.sec, true); }
  });
  window.addEventListener("popstate", (e) => { const s = e.state && e.state.sec; go(SECTIONS.includes(s) ? s : D.section || "", false); });

  function head(title, lede, right) {
    return `<div class="mh-head"><div class="mh-head-t"><h1>${title}</h1>${lede ? `<p>${lede}</p>` : ""}</div>${right ? `<div class="mh-head-r">${right}</div>` : ""}</div>`;
  }
  const loading = () => { main.innerHTML = `<div class="mh-loading" aria-busy="true"><span class="mh-spin"></span>${esc(t("mem.loading"))}</div>`; };
  const errBox = (e) => `<div class="mh-card mh-empty">${esc(t("mem.err." + (e && e.code)) !== "mem.err." + (e && e.code) ? t("mem.err." + e.code) : t("mem.err.any"))}</div>`;
  const badge = (txt, kind) => `<span class="mh-badge${kind ? " " + kind : ""}">${txt}</span>`;
  const empty = (txt) => `<div class="mh-empty">${esc(txt)}</div>`;

  async function ensure(what) {
    if (what === "collects" && !S.collects) { const x = await API.collects(); S.collects = x.collects || []; S.past = x.past || []; if (x.today) S.today = x.today; }
    if (what === "runners" && !S.runners) S.runners = await API.runners();
    if (what === "dir" && !S.dir) S.dir = await API.directory();
    if (what === "card" && !S.card) S.card = await API.card();
  }
  const refreshCollects = async () => { S.collects = null; await ensure("collects"); };

  async function draw() {
    const sec = S.sec;
    $$(".mh-nav a").forEach((a) => { if (a.dataset.sec === sec) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    loading();
    try {
      if (sec === "") await drawDash();
      else if (sec === "inscriptions") await drawRaces();
      else if (sec === "entrainements") await drawTrainings();
      else if (sec === "annuaire") await drawDirectory();
      else if (sec === "profil") await drawProfile();
      else if (sec === "documents") await drawDocs();
      else if (sec === "annonces") await drawBoard();
      else if (sec === "messages") await drawMessages();
      else if (sec === "photos") await drawPhotos();
    } catch (e) { if (sec === S.sec) main.innerHTML = errBox(e); }
  }
  // « Photos » (docs/sites/design.md « Albums »): its own script, memberphotos.js beside this one, loaded the first time
  let photosMod = null;
  async function drawPhotos() {
    if (!photosMod) photosMod = new Promise((res, rej) => {
      if (window.OzMemberPhotos) { res(window.OzMemberPhotos); return; }
      const me = $('script[src*="/members.js"]');
      const s = document.createElement("script");
      s.src = me ? me.src.replace("/members.js", "/memberphotos.js") : "/assets/sitekit/memberphotos.js";
      s.onload = () => (window.OzMemberPhotos ? res(window.OzMemberPhotos) : rej(new Error("load")));
      s.onerror = () => { photosMod = null; rej(new Error("load")); };
      document.head.appendChild(s);
    });
    const mod = await photosMod;
    if (S.sec === "photos") await mod.draw(main, { D, t, tn, esc, ic, head, empty, errBox, toast, fdate, isCurrent: () => S.sec === "photos" });
  }

  // ---- dashboard ------------------------------------------------------------------------------------------------------------
  const dateBox = (iso) => { const d = dayOf(iso); return `<span class="mh-date"><small>${esc(dfmt({ weekday: "short" }).format(d))}</small><b>${d.getUTCDate()}</b><small>${esc(dfmt({ month: "short" }).format(d))}</small></span>`; };
  const until = (iso) => { const n = daysBetween(S.today, iso); return n < 0 ? t("mem.rel.past") : n === 0 ? t("mem.rel.today") : n === 1 ? t("mem.rel.tomorrow") : t("mem.rel.in", { n }); };
  const myEntryIn = (c) => c.entries.find((e) => !e.cancelled && String(e.uid) === String(S.me.uid));
  const madeByMe = (c) => c.entries.filter((e) => !e.cancelled && String(e.by) === String(S.me.uid) && String(e.uid) !== String(S.me.uid));

  async function drawDash() {
    await ensure("collects");
    const [tr, groups] = await Promise.all([API.trainings().catch(() => []), API.groups().catch(() => [])]);
    if (S.sec !== "") return;
    const coming = S.collects.filter((c) => stateOf(c) !== "past");
    const todo = [];
    for (const c of coming) {
      const mine = myEntryIn(c);
      if (c.kind === "relay" && !mine) todo.push([ic("users"), t("mem.todo.relay", { race: esc(c.race.name) }), t("mem.todo.relayText"), c.id, t("mem.answer")]);
      else if (c.kind !== "relay" && !mine && c.state === "open" && c.clubDeadline && daysBetween(S.today, c.clubDeadline) <= 14 && daysBetween(S.today, c.clubDeadline) >= 0)
        todo.push([ic("flag"), t("mem.todo.race", { race: esc(c.race.name), when: esc(until(c.clubDeadline)) }), esc(fdate(c.race.date, "long") + " · " + (c.race.place || "")), c.id, t("mem.signMe")]);
    }
    if (!S.me.emergency) todo.push([ic("alert"), t("mem.todo.emergency"), t("mem.todo.emergencyText"), "#profil", t("mem.myProfile")]);
    if (!S.me.card) todo.push([ic("control"), t("mem.todo.card"), t("mem.todo.cardText"), "#profil", t("mem.myProfile")]);
    const todoHtml = todo.length ? todo.map((x) => `<div class="mh-li"><span class="mh-ic">${x[0]}</span><div class="mh-li-b"><b>${x[1]}</b><small>${x[2]}</small></div>`
      + (x[3][0] === "#" ? `<a class="mh-btn sm" href="${esc(href(x[3].slice(1)))}" data-sec="${esc(x[3].slice(1))}">${esc(x[4])}</a>` : `<button type="button" class="mh-btn sm pri" data-open-race="${esc(x[3])}">${esc(x[4])}</button>`) + `</div>`).join("")
      : empty(t("mem.todo.none"));
    const races = coming.slice(0, 6).map((c) => {
      const mine = myEntryIn(c), others = madeByMe(c);
      let st = mine ? (c.kind === "relay" ? badge(esc(t("mem.avail." + mine.avail)), mine.avail === "yes" ? "ok" : "") : badge(esc(t("mem.entered", { circuit: mine.circuit })), "ok") + (mine.sent ? badge(esc(t("mem.sentToFed")), "info") : badge(esc(t("mem.waitingSend")))))
        : badge(esc(c.kind === "relay" ? t("mem.availToGive") : c.state === "open" ? t("mem.notEntered") : t("mem.listSent")), c.kind === "relay" ? "warn" : "");
      if (others.length) st += badge(esc(others.map((e) => e.first + " · " + (e.circuit || t("mem.avail." + e.avail))).join(", ")), "info");
      return `<div class="mh-li">${dateBox(c.race.date)}<div class="mh-li-b"><b>${esc(c.race.name)}</b><small>${esc([c.race.level, c.race.place].filter(Boolean).join(" · "))}</small><div class="mh-badges">${st}</div></div>`
        + `<button type="button" class="mh-btn sm ghost" data-open-race="${esc(c.id)}" aria-label="${esc(t("mem.open"))} ${esc(c.race.name)}">${ic("arrow")}</button></div>`;
    }).join("") || empty(t("mem.noRaces"));
    const sess = tr.slice(0, 4).map((s) => trainingLine(s, true)).join("") || empty(t("mem.noTrainings"));
    const last = groups.filter((g) => g.read && g.last).sort((a, b) => String(b.last.at).localeCompare(String(a.last.at))).slice(0, 3);
    const msgs = last.length ? `<div class="mh-grid3">${last.map((g) => `<a class="mh-msgcard" href="${esc(href("messages"))}" data-sec="messages" data-chan="${esc(g.id)}"><small>${esc(t("mem.group." + g.id))}</small><b>${esc(g.last.name || t("mem.former"))} · ${esc(ftime(g.last.at))}</b><p>${esc(g.last.text.slice(0, 220))}</p></a>`).join("")}</div>` : empty(t("mem.noMessages"));
    main.innerHTML = head(esc(t("mem.hello", { name: S.me.first || S.me.name })), esc(t("mem.dash.lede")))
      + `<div class="mh-cols"><section class="mh-card mh-accent"><div class="mh-card-h"><h2>${esc(t("mem.todo"))}</h2>${todo.length ? badge(String(todo.length), "warn") : ""}</div>${todoHtml}</section>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.myRaces"))}</h2><a class="mh-link" href="${esc(href("inscriptions"))}" data-sec="inscriptions">${esc(t("mem.all"))}</a></div>${races}</section>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.myTrainings"))}</h2><a class="mh-link" href="${esc(href("entrainements"))}" data-sec="entrainements">${esc(t("mem.all"))}</a></div><div data-trainings>${sess}</div></section></div>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.lastMessages"))}</h2><a class="mh-link" href="${esc(href("messages"))}" data-sec="messages">${esc(t("mem.nav.messages"))}</a></div>${msgs}</section>`;
    bindTrainings(main, tr);
    $$("[data-open-race]", main).forEach((b) => b.addEventListener("click", () => { S.sel = b.dataset.openRace; store.set("sel", S.sel); go("inscriptions", true); }));
    $$("[data-chan]", main).forEach((a) => a.addEventListener("click", () => { S.chan = a.dataset.chan; }));
  }

  // ---- race sign-ups ----------------------------------------------------------------------------------------------------------
  async function drawRaces() {
    await ensure("collects");
    if (S.sec !== "inscriptions") return;
    const coming = S.collects.filter((c) => stateOf(c) !== "past");
    const recent = S.collects.filter((c) => stateOf(c) === "past");
    if (!S.collects.some((c) => c.id === S.sel)) S.sel = (coming.find((c) => c.state === "open") || coming[0] || {}).id || "";
    const seg = S.rights.entries ? `<div class="mh-seg" role="group" aria-label="${esc(t("mem.view"))}"><button type="button" data-officer="0" aria-pressed="${!S.officer}">${esc(t("mem.viewMember"))}</button><button type="button" data-officer="1" aria-pressed="${S.officer}">${esc(t("mem.viewOfficer"))}</button></div>` : "";
    const card = (c) => {
      const n = c.entries.filter((e) => !e.cancelled && (c.kind !== "relay" || e.avail === "yes")).length, mine = myEntryIn(c), st = stateOf(c);
      return `<button type="button" class="mh-race${S.sel === c.id ? " sel" : ""}" data-pick="${esc(c.id)}" aria-pressed="${S.sel === c.id}">${dateBox(c.race.date)}<span class="mh-race-b"><b>${esc(c.race.name)}</b>`
        + `<small>${esc([c.race.level, c.race.place].filter(Boolean).join(" · "))}</small><span class="mh-badges">${deadlineBadge(c)}${badge(esc(c.kind === "relay" ? tn("mem.nAvail", n) : tn("mem.nEntered", n)), "")}`
        + `${mine ? badge(ic("check") + esc(c.kind === "relay" ? t("mem.avail." + mine.avail) : mine.circuit), "ok") : ""}${st === "past" ? badge(esc(t("mem.state.past"))) : ""}</span></span></button>`;
    };
    const officerAdd = officer() ? `<section class="mh-card mh-officer" id="mh-open"><div class="mh-card-h"><h2>${esc(t("mem.off.openTitle"))}</h2>${badge(esc(t("mem.viewOfficer")), "warn")}</div>`
      + `<p class="mh-small">${esc(t("mem.off.openText"))}</p><div class="mh-row"><label class="mh-fl grow"><span class="mh-sr">${esc(t("mem.search"))}</span><input class="mh-in" type="search" id="mh-agq" placeholder="${esc(t("mem.off.agendaSearch"))}" autocomplete="off"></label>`
      + `<button type="button" class="mh-btn" data-free>${ic("plus")} ${esc(t("mem.off.free"))}</button></div><div id="mh-ag" class="mh-aglist"></div></section>` : "";
    main.innerHTML = head(esc(t("mem.races.title")), esc(t("mem.races.lede")), seg) + officerAdd
      + (coming.length ? `<div class="mh-races">${coming.map(card).join("")}</div>` : empty(t("mem.noRaces")))
      + `<div id="mh-detail" class="mh-detail"></div>`
      + (recent.length || S.past.length ? `<details class="mh-past"><summary>${esc(t("mem.pastCollects"))}</summary><div class="mh-races">${recent.map(card).join("")}</div>`
        + (S.past.length ? `<ul class="mh-plain">${S.past.map((p) => `<li>${esc(fdate(p.date, "short"))} · ${esc(p.name)} · ${esc(p.kind === "relay" ? tn("mem.nAvail", p.n) : tn("mem.nEntered", p.n))}</li>`).join("")}</ul>` : "") + `</details>` : "");
    $$("[data-officer]", main).forEach((b) => b.addEventListener("click", () => { S.officer = b.dataset.officer === "1"; store.set("officer", S.officer ? "1" : "0"); drawRaces(); }));
    $$("[data-pick]", main).forEach((b) => b.addEventListener("click", () => { S.sel = b.dataset.pick; S.circF = ""; store.set("sel", S.sel); drawRaces().then(() => { const d = $("#mh-detail"); if (d) d.scrollIntoView({ behavior: "smooth", block: "start" }); }); }));
    if (officer()) bindAgenda();
    drawDetail();
  }
  function deadlineBadge(c) {
    const st = stateOf(c);
    if (st === "sent") return badge(esc(t("mem.state.sent")), "info");
    if (st === "closed") return badge(esc(t("mem.state.closed")));
    if (st === "past") return "";
    if (!c.clubDeadline) return badge(esc(t("mem.state.open")), "ok");
    const n = daysBetween(S.today, c.clubDeadline);
    return n < 0 ? badge(esc(t("mem.state.lateOnly")), "warn") : badge(esc(t("mem.clubClose", { when: until(c.clubDeadline) })), n <= 5 ? "warn" : "ok");
  }

  // the club's coming calendar races (the site's agenda block's rules: those it organises, the national ones, its département's)
  // first, then the whole agenda by search; picking one fills the form, its agenda id kept (the site's calendar then shows the count)
  const DISC_KEY = { For: "mem.disc.For", Spr: "mem.disc.Spr", VTT: "mem.disc.VTT", Ski: "mem.disc.Ski", Raid: "mem.disc.Raid" };
  async function bindAgenda() {
    const box = $("#mh-ag"), q = $("#mh-agq");
    const [club, all] = await Promise.all([(API.races ? API.races() : Promise.resolve([])).catch(() => []), API.agenda().catch(() => [])]);
    const byId = new Map((all || []).map((a) => [String(a.id), a]));
    const mine = (club || []).map((r) => {
      const ag = r.agendaId ? byId.get(String(r.agendaId)) : null;
      return Object.assign({ end: "", url: "" }, ag || { id: String(r.id), date: r.date, end: r.end || "", name: r.name, place: r.place || "",
        discipline: DISC_KEY[r.discipline] ? t(DISC_KEY[r.discipline]) : r.discipline || "", level: r.level || "", deadline: r.deadline || "", url: r.url || "" },
        { agendaId: String(r.agendaId || ""), club: true, organised: !!r.organised });
    });
    const clubIds = new Set(mine.map((a) => String(a.id)));
    const list = mine.concat((all || []).filter((a) => !clubIds.has(String(a.id))).map((a) => Object.assign({ agendaId: String(a.id) }, a)));
    const have = new Set(S.collects.flatMap((c) => [String(c.race.id || ""), String(c.race.agendaId || "")]).filter(Boolean));
    const row = (a) => `<div class="mh-li"><span class="mh-badge">${esc(fdate(a.date, "short"))}</span><div class="mh-li-b"><b>${esc(a.name)}</b><small>${esc([a.place, a.level].filter(Boolean).join(" · "))}${a.deadline ? " · " + esc(t("mem.fedClose", { date: fdate(a.deadline, "short") })) : ""}</small>`
      + (a.organised ? `<span class="mh-badges">${badge(esc(t("mem.off.organised")), "info")}</span>` : "") + `</div>`
      + `<button type="button" class="mh-btn sm" data-ag="${esc(a.id)}">${esc(t("mem.off.openOne"))}</button></div>`;
    const show = () => {
      const s = fold(q.value).trim();
      const free = (a) => !have.has(String(a.id)) && !(a.agendaId && have.has(String(a.agendaId)));
      const ours = mine.filter(free);
      const hits = s ? list.filter((a) => free(a) && fold(a.name + " " + a.place).includes(s)).slice(0, 30) : (ours.length ? ours.slice(0, 12) : list.filter(free).slice(0, 6));
      box.innerHTML = (!s && ours.length ? `<p class="mh-small"><b>${esc(t("mem.off.clubRaces"))}</b></p>` : "") + hits.map(row).join("") || empty(t(list.length ? "mem.off.noneFound" : "mem.off.noAgenda"));
      $$("[data-ag]", box).forEach((b) => b.addEventListener("click", () => collectForm(null, list.find((a) => String(a.id) === b.dataset.ag))));
    };
    q.addEventListener("input", show);
    show();
    $("[data-free]", main).addEventListener("click", () => collectForm(null, null));
  }

  const PRESET = ["Violet long", "Violet moyen", "Violet court", "Orange long", "Orange court", "Jaune", "Bleu", "Vert"];
  function collectForm(c, ag) {
    const r = c ? c.race : ag ? { id: ag.id, agendaId: ag.agendaId || "", name: ag.name, date: ag.date, end: ag.end || "", place: ag.place, discipline: ag.discipline, level: ag.level, url: ag.url || "" } : { name: "", date: "", place: "" };
    const dl = c ? c.deadline : ag ? ag.deadline || "" : "";
    let cd = c ? c.clubDeadline : "";
    if (!c && dl) { const d = dayOf(dl); d.setUTCDate(d.getUTCDate() - 3); cd = d.toISOString().slice(0, 10); }
    const circ = c ? c.circuits.map((x) => x.name + (x.km ? " | " + x.km : "")).join("\n") : "";
    const p = (c && c.prices) || {}, o = (c && c.options) || { carshare: true };
    const num = (n, v) => `<label class="mh-fl"><span>${esc(t("mem.price." + n))}</span><input class="mh-in" inputmode="decimal" name="p_${n}" value="${v == null ? "" : esc(v)}"></label>`;
    const body = `<form class="mh-form" id="mh-cf">`
      + `<label class="mh-fl"><span>${esc(t("mem.f.race"))}</span><input class="mh-in" name="name" required value="${esc(r.name)}"></label>`
      + `<div class="mh-f2"><label class="mh-fl"><span>${esc(t("mem.f.date"))}</span><input class="mh-in" type="date" name="date" required value="${esc(r.date)}"></label><label class="mh-fl"><span>${esc(t("mem.f.end"))}</span><input class="mh-in" type="date" name="end" value="${esc(r.end || "")}"></label></div>`
      + `<label class="mh-fl"><span>${esc(t("mem.f.place"))}</span><input class="mh-in" name="place" value="${esc(r.place || "")}"></label>`
      + `<div class="mh-f2"><label class="mh-fl"><span>${esc(t("mem.f.level"))}</span><input class="mh-in" name="level" value="${esc(r.level || "")}"></label><label class="mh-fl"><span>${esc(t("mem.f.discipline"))}</span><input class="mh-in" name="discipline" value="${esc(r.discipline || "")}"></label></div>`
      + `<div class="mh-seg" role="group" aria-label="${esc(t("mem.f.kind"))}"><button type="button" data-kind="race" aria-pressed="${!c || c.kind !== "relay"}">${esc(t("mem.f.kindRace"))}</button><button type="button" data-kind="relay" aria-pressed="${!!c && c.kind === "relay"}">${esc(t("mem.f.kindRelay"))}</button></div>`
      + `<label class="mh-fl" data-only="race"><span>${esc(t("mem.f.circuits"))} <small>${esc(t("mem.f.circuitsHelp"))}</small></span><textarea class="mh-in" name="circuits" rows="5">${esc(circ)}</textarea></label>`
      + `<button type="button" class="mh-btn sm ghost" data-only="race" data-preset>${esc(t("mem.f.preset"))}</button>`
      + `<div class="mh-f2"><label class="mh-fl"><span>${esc(t("mem.f.clubDeadline"))}</span><input class="mh-in" type="date" name="clubDeadline" value="${esc(cd)}"></label><label class="mh-fl"><span>${esc(t("mem.f.fedDeadline"))}</span><input class="mh-in" type="date" name="deadline" value="${esc(dl)}"></label></div>`
      + `<fieldset class="mh-fs" data-only="race"><legend>${esc(t("mem.f.options"))}</legend><label class="mh-ck"><input type="checkbox" name="carshare"${o.carshare !== false ? " checked" : ""}> ${esc(t("mem.f.carshare"))}</label>`
      + `<label class="mh-ck"><input type="checkbox" name="lodging"${o.lodging ? " checked" : ""}> ${esc(t("mem.f.lodging"))}</label><label class="mh-ck"><input type="checkbox" name="meal"${o.meal ? " checked" : ""}> ${esc(t("mem.f.meal"))}</label>`
      + `<label class="mh-ck"><input type="checkbox" name="onOzimut"${c && c.onOzimut ? " checked" : ""}> ${esc(t("mem.f.onOzimut"))}</label></fieldset>`
      + `<fieldset class="mh-fs" data-only="race"><legend>${esc(t("mem.f.prices"))}</legend><div class="mh-f3">${num("adult", p.adult)}${num("young", p.young)}${num("rent", p.rent)}${num("lodging", p.lodging)}${num("meal", p.meal)}</div></fieldset>`
      + `<label class="mh-fl"><span>${esc(t("mem.f.note"))}</span><textarea class="mh-in" name="note" rows="3">${esc((c && c.note) || "")}</textarea></label></form>`;
    const d = openDialog(esc(c ? t("mem.off.edit") : t("mem.off.openTitle")), body,
      `<button type="button" class="mh-btn" data-close>${esc(t("mem.cancel"))}</button><button type="button" class="mh-btn pri" data-save>${esc(c ? t("mem.save") : t("mem.off.create"))}</button>`, true);
    let kind = c && c.kind === "relay" ? "relay" : "race";
    const sync = () => { $$("[data-kind]", d).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind))); $$("[data-only]", d).forEach((x) => { x.hidden = x.dataset.only !== kind; }); };
    $$("[data-kind]", d).forEach((b) => b.addEventListener("click", () => { kind = b.dataset.kind; sync(); }));
    sync();
    $("[data-preset]", d).addEventListener("click", () => { const ta = d.querySelector("[name=circuits]"); if (!ta.value.trim()) ta.value = PRESET.join("\n"); else ta.value += "\n" + PRESET.join("\n"); });
    $("[data-save]", d).addEventListener("click", async () => {
      const f = $("#mh-cf", d), v = (n) => (f.elements[n] ? f.elements[n].value.trim() : "");
      if (!v("name") || !v("date")) { toast(t("mem.err.race"), "bad"); return; }
      const nb = (n) => { const x = v("p_" + n).replace(",", "."); return x === "" ? null : Number(x); };
      const b = { race: { id: r.id || "", agendaId: r.agendaId || "", name: v("name"), date: v("date"), end: v("end"), place: v("place"), level: v("level"), discipline: v("discipline"), url: r.url || "" }, kind,
        circuits: kind === "relay" ? [] : v("circuits").split(/\n+/).map((l) => l.split("|")).filter((x) => x[0].trim()).map((x) => ({ name: x[0].trim(), km: (x[1] || "").trim() })),
        deadline: v("deadline"), clubDeadline: v("clubDeadline"), note: v("note"), onOzimut: !!f.elements.onOzimut.checked,
        options: { carshare: f.elements.carshare.checked, lodging: f.elements.lodging.checked, meal: f.elements.meal.checked },
        prices: { adult: nb("adult"), young: nb("young"), rent: nb("rent"), lodging: nb("lodging"), meal: nb("meal") } };
      try {
        const saved = c ? await API.updateCollect(c.id, b) : await API.createCollect(b);
        closeDialog(); toast(t(c ? "mem.off.saved" : "mem.off.created"), "ok");
        S.sel = saved.id; store.set("sel", S.sel); await refreshCollects(); drawRaces();
      } catch (e) { fail(e); }
    });
  }

  function drawDetail() {
    const box = $("#mh-detail");
    const c = S.collects.find((x) => x.id === S.sel);
    if (!box || !c) { if (box) box.innerHTML = ""; return; }
    const st = stateOf(c), live = c.entries.filter((e) => !e.cancelled);
    const mine = myEntryIn(c);
    const facts = [
      c.clubDeadline ? `<div><dt>${esc(t("mem.clubDeadline"))}</dt><dd>${esc(fdate(c.clubDeadline, "long"))}</dd></div>` : "",
      c.deadline ? `<div><dt>${esc(t("mem.fedDeadline"))}</dt><dd>${esc(fdate(c.deadline, "long"))}</dd></div>` : "",
      c.sentAt ? `<div><dt>${esc(t("mem.sentAt"))}</dt><dd>${esc(t("mem.sentBy", { when: ftime(c.sentAt), who: c.sentByName || "" }))}</dd></div>` : "",
      c.prices && (c.prices.adult != null || c.prices.young != null) ? `<div><dt>${esc(t("mem.fee"))}</dt><dd>${esc([c.prices.adult != null ? t("mem.feeAdult", { p: euro(c.prices.adult) }) : "", c.prices.young != null ? t("mem.feeYoung", { p: euro(c.prices.young) }) : "",
        c.prices.lodging != null && c.options.lodging ? t("mem.feeLodging", { p: euro(c.prices.lodging) }) : "", c.prices.meal != null && c.options.meal ? t("mem.feeMeal", { p: euro(c.prices.meal) }) : ""].filter(Boolean).join(" · "))}</dd></div>` : "",
    ].join("");
    let actions;
    if (st === "past") actions = `<p class="mh-small">${esc(t("mem.racePast"))}</p>`;
    else if (c.kind === "relay") actions = "";
    else {
      const late = lateNow(c);
      actions = `<button type="button" class="mh-btn ${late ? "flag" : "pri"}" data-entry="me">${esc(mine ? t("mem.editMine") : late ? t("mem.lateRequest") : t("mem.signMe"))}</button>`
        + `<button type="button" class="mh-btn" data-entry="runner">${esc(t("mem.signRunner"))}</button><button type="button" class="mh-btn" data-entry="member">${esc(t("mem.signMember"))}</button>`
        + (late ? `<p class="mh-small mh-warn">${esc(t(c.state === "sent" ? "mem.lateSent" : "mem.lateText"))}</p>` : "");
    }
    const ozNote = c.onOzimut ? `<p class="mh-note">${ic("info")} ${esc(t("mem.onOzimut"))}${c.race.url ? ` <a href="${esc(c.race.url)}">${esc(t("mem.onOzimutLink"))}</a>` : ""}</p>` : "";
    let html = `<section class="mh-card mh-race-card"><div class="mh-rhead"><div><span class="mh-kicker">${esc(fdate(c.race.date, "long"))}${c.race.end && c.race.end !== c.race.date ? " – " + esc(fdate(c.race.end, "long")) : ""}</span>`
      + `<h2>${esc(c.race.name)}</h2><p class="mh-muted">${esc([c.race.place, c.race.level, c.race.discipline].filter(Boolean).join(" · "))}</p>${c.note ? `<p class="mh-pre">${esc(c.note)}</p>` : ""}${ozNote}</div>`
      + `<div class="mh-rside">${deadlineBadge(c)}<dl class="mh-dl">${facts}</dl></div></div><div class="mh-actions">${actions}</div></section>`;
    if (c.kind === "relay") html += relayHtml(c);
    if (officer()) html += officerHtml(c);
    // the list
    const counts = {};
    live.forEach((e) => { counts[e.circuit] = (counts[e.circuit] || 0) + 1; });
    const order = c.circuits.map((x) => x.name);
    const filt = S.circF && counts[S.circF] ? S.circF : "";
    const rows = c.entries.filter((e) => !filt || e.circuit === filt).sort((a, b) => (order.indexOf(a.circuit) + 1 || 99) - (order.indexOf(b.circuit) + 1 || 99) || fold(a.last).localeCompare(fold(b.last)));
    const optB = (e) => {
      const o = e.options || {}, out = [];
      if (o.seats) out.push(badge(ic("car") + esc(t("mem.seatsFrom", { n: o.seats, from: o.from || "?" })), "ok"));
      if (o.need) out.push(badge(ic("car") + esc(t("mem.needFrom", { from: o.from || "?" })), "info"));
      if (o.lodging) out.push(badge(esc(t("mem.lodging"))));
      if (o.meal) out.push(badge(esc(t("mem.meal"))));
      if (e.late) out.push(badge(esc(t("mem.late")), "warn"));
      if (e.afterSent) out.push(badge(esc(t("mem.afterSent")), "warn"));
      if (e.changed) out.push(badge(esc(t("mem.changed")), "warn"));
      if (e.cancelled) out.push(badge(esc(t("mem.cancelled")), "bad"));
      if (e.payer === "club") out.push(badge(esc(t("mem.clubPays")), "ok"));
      return out.join("");
    };
    const byWho = (e) => (String(e.by) === String(e.uid) && e.uid ? (isMine(e) ? t("mem.byYou") : t(/^[DFW]/.test(e.cat || "") ? "mem.bySelfF" : "mem.bySelf")) : String(e.by) === String(S.me.uid) ? t("mem.byYou") : e.byName || "—");
    const tr = rows.map((e) => `<tr class="${isMine(e) ? "mine" : ""}${e.cancelled ? " off" : ""}"><td class="nm"><b>${esc(e.first)} ${esc(e.last)}</b>${e.kind === "runner" ? `<small>${esc(t("mem.runnerTag"))}</small>` : ""}</td><td>${esc(e.cat || "—")}</td>`
      + (c.kind === "relay" ? `<td>${badge(esc(t("mem.avail." + e.avail)), e.avail === "yes" ? "ok" : e.avail === "no" ? "bad" : "warn")}</td>` : `<td>${esc(e.circuit)}</td><td class="mono">${e.rent ? esc(t("mem.rentShort")) : e.card ? esc(e.card) : `<span class="mh-bad">${esc(t("mem.cardMissing"))}</span>`}</td>`)
      + `<td>${esc(byWho(e))}</td><td><span class="mh-badges">${optB(e)}</span></td><td class="rm">${esc(e.remark || "")}</td>`
      + `<td class="act">${mayTouch(e) && !e.cancelled && (st !== "past" || officer()) ? `<button type="button" class="mh-btn sm ghost" data-edit="${esc(e.id)}">${esc(t("mem.edit"))}</button>` : ""}${officer() && e.cancelled ? `<button type="button" class="mh-btn sm ghost" data-purge="${esc(e.id)}">${esc(t("mem.off.purge"))}</button>` : ""}</td></tr>`).join("");
    const counters = c.kind === "relay" ? "" : `<div class="mh-counters" role="group" aria-label="${esc(t("mem.filterCircuit"))}"><button type="button" data-cf="" aria-pressed="${!filt}">${esc(t("mem.all"))} <b>${live.length}</b></button>`
      + order.filter((n) => counts[n]).concat(Object.keys(counts).filter((n) => !order.includes(n))).map((n) => `<button type="button" data-cf="${esc(n)}" aria-pressed="${filt === n}">${esc(n)} <b>${counts[n]}</b></button>`).join("") + `</div>`;
    html += `<section class="mh-card"><div class="mh-card-h"><h2>${esc(c.kind === "relay" ? tn("mem.nAnswers", live.length) : tn("mem.nEntered", live.length))}</h2></div>${counters}`
      + `<div class="mh-tw"><table class="mh-t"><thead><tr><th>${esc(t("mem.col.runner"))}</th><th>${esc(t("mem.col.cat"))}</th>${c.kind === "relay" ? `<th>${esc(t("mem.col.avail"))}</th>` : `<th>${esc(t("mem.col.circuit"))}</th><th>${esc(t("mem.col.card"))}</th>`}`
      + `<th>${esc(t("mem.col.by"))}</th><th>${esc(t("mem.col.options"))}</th><th>${esc(t("mem.col.remark"))}</th><th><span class="mh-sr">${esc(t("mem.actions"))}</span></th></tr></thead>`
      + `<tbody>${tr || `<tr><td colspan="8">${empty(t("mem.nobodyYet"))}</td></tr>`}</tbody></table></div></section>`;
    box.innerHTML = html;
    $$("[data-entry]", box).forEach((b) => b.addEventListener("click", () => entrySheet(c, b.dataset.entry === "me" ? (mine ? { edit: mine } : { who: "me" }) : { mode: b.dataset.entry })));
    $$("[data-edit]", box).forEach((b) => b.addEventListener("click", () => entrySheet(c, { edit: c.entries.find((e) => e.id === b.dataset.edit) })));
    $$("[data-purge]", box).forEach((b) => b.addEventListener("click", async () => { try { await API.delEntry(c.id, b.dataset.purge, true); await refreshCollects(); drawRaces(); } catch (e) { fail(e); } }));
    $$("[data-cf]", box).forEach((b) => b.addEventListener("click", () => { S.circF = b.dataset.cf; drawDetail(); }));
    $$("[data-avail]", box).forEach((b) => b.addEventListener("click", () => setAvail(c, b.dataset.avail)));
    if (officer()) bindOfficer(c, box);
  }

  // relay: each one's availability (oneself and « Mes coureurs »)
  function relayHtml(c) {
    const people = [{ key: "me", name: t("mem.you"), cat: S.me.cat }].concat((S.runners || []).map((r) => ({ key: "r" + r.id, name: r.first, cat: r.cat || "" })));
    const cur = (p) => c.entries.find((e) => !e.cancelled && (p.key === "me" ? String(e.uid) === String(S.me.uid) : String(e.runner) === p.key.slice(1)));
    const cnt = (k) => c.entries.filter((e) => !e.cancelled && e.avail === k).length;
    return `<section class="mh-card"><div class="mh-split"><div><h2>${esc(t("mem.relay.mine"))}</h2>`
      + people.map((p) => { const e = cur(p); return `<div class="mh-avail"><span><b>${esc(p.name)}</b> <small>${esc(p.cat || "")}</small></span><div class="mh-seg sm" role="group" aria-label="${esc(t("mem.relay.availOf", { name: p.name }))}">`
        + ["yes", "maybe", "no"].map((k) => `<button type="button" data-avail="${esc(p.key)}:${k}" aria-pressed="${!!e && e.avail === k}">${esc(t("mem.avail." + k))}</button>`).join("") + `</div></div>`; }).join("")
      + `<p class="mh-small">${esc(t("mem.relay.text"))}</p></div><div><h2>${esc(t("mem.relay.club"))}</h2><div class="mh-kf"><div><b>${cnt("yes")}</b><span>${esc(t("mem.avail.yes"))}</span></div><div><b>${cnt("maybe")}</b><span>${esc(t("mem.avail.maybe"))}</span></div><div><b>${cnt("no")}</b><span>${esc(t("mem.avail.no"))}</span></div></div></div></div></section>`;
  }
  async function setAvail(c, v) {
    const [key, avail] = v.split(":");
    const who = key === "me" ? "me" : { runner: key.slice(1) };
    const had = c.entries.find((e) => !e.cancelled && (key === "me" ? String(e.uid) === String(S.me.uid) : String(e.runner) === key.slice(1)));
    try {
      if (had) await API.editEntry(c.id, had.id, { avail, remark: had.remark || "" });
      else await API.addEntry(c.id, { who, avail });
      await refreshCollects(); drawRaces(); toast(t("mem.saved"), "ok");
    } catch (e) { fail(e); }
  }

  // the entries officer: checks, export, sent
  function officerHtml(c) {
    const live = c.entries.filter((e) => !e.cancelled);
    let costs = "";
    if (c.prices && (c.prices.adult != null || c.prices.young != null)) {
      let club = 0, runners = 0;
      for (const e of live) {
        if (c.kind === "relay") continue;
        const base = (ageOfCat(e.cat) <= 18 ? c.prices.young : c.prices.adult) || 0;
        const extra = (e.rent ? c.prices.rent || 0 : 0) + (e.options && e.options.lodging ? c.prices.lodging || 0 : 0) + (e.options && e.options.meal ? c.prices.meal || 0 : 0);
        if (e.payer === "club") { club += base; runners += extra; } else runners += base + extra;
      }
      costs = `<div><h3>${esc(t("mem.off.costs"))}</h3><div class="mh-li sm"><span class="grow">${esc(t("mem.off.costClub"))}</span><b class="mono">${esc(euro(club))}</b></div>`
        + `<div class="mh-li sm"><span class="grow">${esc(t("mem.off.costRunners"))}</span><b class="mono">${esc(euro(runners))}</b></div><div class="mh-li sm"><span class="grow"><b>${esc(t("mem.off.costTotal"))}</b></span><b class="mono">${esc(euro(club + runners))}</b></div></div>`;
    }
    const st = stateOf(c);
    return `<section class="mh-card mh-officer"><div class="mh-card-h"><h2>${esc(t("mem.off.title"))}</h2>${st === "sent" ? badge(esc(t("mem.sentBy", { when: ftime(c.sentAt), who: c.sentByName || "" })), "info") : c.deadline ? badge(esc(t("mem.off.sendBefore", { date: fdate(c.deadline, "short") })), "warn") : ""}</div>`
      + `<div class="mh-split"><div><h3>${esc(t("mem.off.checks"))}</h3><div id="mh-checks">${empty(t("mem.loading"))}</div></div>${costs}</div>`
      + `<div class="mh-actions"><button type="button" class="mh-btn pri" data-export>${ic("download")} ${esc(t("mem.off.export"))}</button>`
      + (st === "sent" ? `<button type="button" class="mh-btn" data-sent="0">${esc(t("mem.off.unsend"))}</button>` : `<button type="button" class="mh-btn" data-sent="1">${ic("check")} ${esc(t("mem.off.markSent"))}</button>`)
      + (c.state === "open" ? `<button type="button" class="mh-btn ghost" data-state="closed">${esc(t("mem.off.close"))}</button>` : c.state === "closed" ? `<button type="button" class="mh-btn ghost" data-state="open">${esc(t("mem.off.reopen"))}</button>` : "")
      + `<button type="button" class="mh-btn ghost" data-cedit>${ic("pen")} ${esc(t("mem.off.edit"))}</button><button type="button" class="mh-btn ghost mh-danger" data-cdel>${esc(t("mem.off.delete"))}</button></div>`
      + `<p class="mh-small">${esc(t(c.onOzimut ? "mem.off.ozText" : "mem.off.fedText"))}</p><div id="mh-export"></div></section>`;
  }
  async function bindOfficer(c, box) {
    let x = null;
    try { x = await API.exportList(c.id); } catch (e) { x = { rows: [], checks: [] }; }
    const chk = $("#mh-checks", box);
    if (chk) chk.innerHTML = x.checks.length ? x.checks.map((k) => `<div class="mh-li sm"><span class="mh-ic warn">${ic(k.code === "late" || k.code === "afterSent" || k.code === "changed" ? "clock" : "alert")}</span><div class="mh-li-b"><b>${esc(t("mem.chk." + k.code))}</b><small>${esc(k.name)}${k.circuit ? " · " + esc(k.circuit) : ""}</small></div>`
      + (k.code === "late" ? `<button type="button" class="mh-btn sm" data-accept="${esc(k.id)}">${esc(t("mem.off.accept"))}</button>` : k.code !== "cancelled" ? `<button type="button" class="mh-btn sm ghost" data-edit2="${esc(k.id)}">${esc(t("mem.edit"))}</button>` : "") + `</div>`).join("")
      : `<p class="mh-ok">${ic("check")} ${esc(t("mem.off.allGood"))}</p>`;
    $$("[data-accept]", box).forEach((b) => b.addEventListener("click", async () => { try { await API.editEntry(c.id, b.dataset.accept, { late: false }); await refreshCollects(); drawRaces(); } catch (e) { fail(e); } }));
    $$("[data-edit2]", box).forEach((b) => b.addEventListener("click", () => entrySheet(c, { edit: c.entries.find((e) => e.id === b.dataset.edit2) })));
    $("[data-export]", box).addEventListener("click", () => {
      const ex = $("#mh-export", box);
      if (ex.innerHTML) { ex.innerHTML = ""; return; }
      const csv = API.csv(c.id);
      const tsv = x.rows.map((r) => [r.licence, r.last, r.first, r.cat, r.circuit, r.card].join("\t")).join("\n");
      ex.innerHTML = `<div class="mh-row"><b class="mh-small">${esc(t("mem.off.order"))}</b><span class="grow"></span><button type="button" class="mh-btn sm" data-copy>${esc(t("mem.off.copy"))}</button>`
        + `<a class="mh-btn sm" href="${esc(csv.href)}" download="${esc(csv.name || "")}">${ic("download")} CSV</a></div><div class="mh-tw"><table class="mh-t mono"><thead><tr><th>${esc(t("mem.col.licence"))}</th><th>${esc(t("mem.col.last"))}</th><th>${esc(t("mem.col.first"))}</th><th>${esc(t("mem.col.cat"))}</th><th>${esc(t("mem.col.circuit"))}</th><th>${esc(t("mem.col.card"))}</th></tr></thead><tbody>`
        + x.rows.map((r) => `<tr><td>${esc(r.licence || "—")}</td><td>${esc(r.last)}</td><td>${esc(r.first)}</td><td>${esc(r.cat)}</td><td>${esc(r.circuit)}</td><td>${esc(r.card || "—")}</td></tr>`).join("") + `</tbody></table></div>`;
      $("[data-copy]", ex).addEventListener("click", async () => { try { await navigator.clipboard.writeText(tsv); toast(t("mem.off.copied"), "ok"); } catch (e) { toast(t("mem.err.any"), "bad"); } });
    });
    $$("[data-sent]", box).forEach((b) => b.addEventListener("click", async () => { try { await API.sent(c.id, b.dataset.sent === "1"); await refreshCollects(); drawRaces(); toast(t(b.dataset.sent === "1" ? "mem.off.sentDone" : "mem.off.unsentDone"), "ok"); } catch (e) { fail(e); } }));
    $$("[data-state]", box).forEach((b) => b.addEventListener("click", async () => { try { await API.updateCollect(c.id, { state: b.dataset.state }); await refreshCollects(); drawRaces(); } catch (e) { fail(e); } }));
    $("[data-cedit]", box).addEventListener("click", () => collectForm(c, null));
    $("[data-cdel]", box).addEventListener("click", async () => {
      if (!(await confirmBox(t("mem.off.deleteAsk", { race: c.race.name, n: c.entries.length }), t("mem.off.delete")))) return;
      try { await API.deleteCollect(c.id); S.sel = ""; await refreshCollects(); drawRaces(); } catch (e) { fail(e); }
    });
  }

  // the entry sheet: for oneself, one of « Mes coureurs », another member
  async function entrySheet(c, opt) {
    await Promise.all([ensure("runners").catch(() => { S.runners = []; }), ensure("card").catch(() => null)]);
    const ed = opt.edit || null;
    const E = { mode: ed ? (String(ed.uid) === String(S.me.uid) ? "me" : ed.kind === "runner" ? "runner" : "member") : opt.who === "me" ? "me" : opt.mode || "me",
      who: null, q: "", circuit: ed ? ed.circuit : "", card: ed ? (ed.rent ? "rent" : ed.card) : null, other: "", cov: ed && ed.options ? (ed.options.seats ? "offer" : ed.options.need ? "seek" : "none") : "none",
      seats: (ed && ed.options && ed.options.seats) || 2, from: (ed && ed.options && ed.options.from) || "", lodging: !!(ed && ed.options && ed.options.lodging), meal: !!(ed && ed.options && ed.options.meal), remark: ed ? ed.remark || "" : "", cat: "" };
    if (E.mode === "member" && !S.dir) { try { await ensure("dir"); } catch (e) { S.dir = []; } }
    if (ed) E.who = { label: ed.first + " " + ed.last, cat: ed.cat, cards: ed.card ? [ed.card] : [], licence: ed.licence };
    else if (E.mode === "me") E.who = meWho();
    if (opt.member) { const m = (S.dir || []).find((x) => String(x.uid) === String(opt.member)); if (m) { E.mode = "member"; E.who = memberWho(m); } }
    const late = lateNow(c);
    const d = openDialog("", "", "", true);
    const box = d.querySelector(".mh-dlg-box");
    function meWho() { const cards = S.card && S.card.card ? S.card.card.cards.map((x) => x.no) : S.me.card ? [S.me.card] : []; return { key: "me", label: S.me.name, cat: S.me.cat, licence: S.me.licence, cards, def: S.me.card }; }
    function memberWho(m) { return { key: "m" + m.uid, uid: m.uid, label: m.first + " " + m.last, cat: m.cat, cards: m.cards || [], def: (m.cards || [])[0] || "" }; }
    function runnerWho(r) { return { key: "r" + r.id, runner: r.id, label: r.first + " " + r.last, cat: r.cat || "", licence: r.licence, cards: r.card ? [r.card] : [], def: r.card || "" }; }
    function paint() {
      const w = E.who;
      let whoHtml = "";
      if (!ed) {
        whoHtml = `<div class="mh-seg" role="group" aria-label="${esc(t("mem.sheet.who"))}">${["me", "runner", "member"].map((m) => `<button type="button" data-mode="${m}" aria-pressed="${E.mode === m}">${esc(t("mem.sheet." + m))}</button>`).join("")}</div>`;
        if (E.mode === "runner") whoHtml += `<div class="mh-pills">${(S.runners || []).map((r) => `<button type="button" data-runner="${esc(r.id)}" aria-pressed="${!!w && w.key === "r" + r.id}">${esc(r.first + " " + r.last)}${r.cat ? " · " + esc(r.cat) : ""}</button>`).join("") || `<span class="mh-small">${esc(t("mem.sheet.noRunners"))}</span>`}</div>`
          + `<p class="mh-small">${esc(t("mem.sheet.runnersHelp"))} <a href="/#/mes-inscriptions">${esc(t("mem.sheet.runnersLink"))}</a></p>`;
        if (E.mode === "member") {
          const q = fold(E.q).trim();
          const res = q ? (S.dir || []).filter((m) => String(m.uid) !== String(S.me.uid) && fold(m.first + " " + m.last).includes(q)).slice(0, 8) : [];
          whoHtml += `<label class="mh-fl"><span>${esc(t("mem.sheet.find"))}</span><input class="mh-in" id="mh-q" value="${esc(E.q)}" autocomplete="off" placeholder="${esc(t("mem.sheet.findPh"))}"></label>`
            + `<div class="mh-pills" id="mh-res">${res.map((m) => `<button type="button" data-member="${esc(m.uid)}" aria-pressed="${!!w && w.key === "m" + m.uid}">${esc(m.first + " " + m.last)}${m.cat ? " · " + esc(m.cat) : ""}</button>`).join("")}${q && !res.length ? `<span class="mh-small">${esc(t("mem.sheet.noneFound"))}</span>` : ""}</div>`;
        }
      }
      let body = `<div class="mh-form">${whoHtml}`;
      if (w) {
        body += `<div class="mh-person"><span class="mh-av">${esc(initials(...w.label.split(" ")))}</span><div><b>${esc(w.label)}</b><small>${esc([w.cat ? t("mem.catIs", { cat: w.cat }) : t("mem.catUnknown"), w.licence ? t("mem.licenceIs", { lic: w.licence }) : ""].filter(Boolean).join(" · "))}</small></div></div>`;
        if (!ed && entryOf(c, w)) body += `<p class="mh-small mh-warn">${esc(t("mem.sheet.already"))}</p>`;
        if (!w.cat && c.kind !== "relay") body += `<label class="mh-fl"><span>${esc(t("mem.sheet.cat"))}</span><input class="mh-in" id="mh-cat" maxlength="8" value="${esc(E.cat)}" placeholder="H21"></label>`;
        if (c.kind === "relay") {
          body += `<div><b class="mh-lab">${esc(t("mem.col.avail"))}</b><div class="mh-seg" role="group">${["yes", "maybe", "no"].map((k) => `<button type="button" data-av="${k}" aria-pressed="${E.avail === k}">${esc(t("mem.avail." + k))}</button>`).join("")}</div></div>`;
        } else {
          body += `<fieldset class="mh-fs"><legend>${esc(t("mem.col.circuit"))}</legend>` + (c.circuits.length
            ? `<div class="mh-circs">${c.circuits.map((x) => `<label class="mh-circ"><input type="radio" name="mh-circ" value="${esc(x.name)}"${E.circuit === x.name ? " checked" : ""}><span><b>${esc(x.name)}</b>${x.km ? `<small>${esc(x.km)}</small>` : ""}${x.note ? `<small>${esc(x.note)}</small>` : ""}</span></label>`).join("")}</div>`
            : `<input class="mh-in" id="mh-circ-free" value="${esc(E.circuit)}" placeholder="${esc(t("mem.sheet.circuitPh"))}">`) + `</fieldset>`;
          if (E.card === null) E.card = w.def || (w.cards || [])[0] || "";
          const owned = (w.cards || []).filter(Boolean);
          const isOther = E.card && E.card !== "rent" && !owned.includes(E.card);
          body += `<div><b class="mh-lab">${esc(t("mem.col.card"))}</b><div class="mh-pills">${owned.map((n) => `<button type="button" data-card="${esc(n)}" aria-pressed="${E.card === n}">${esc(n)}</button>`).join("")}`
            + `<button type="button" data-card="rent" aria-pressed="${E.card === "rent"}">${esc(t("mem.sheet.rent"))}${c.prices && c.prices.rent != null ? " (+" + esc(euro(c.prices.rent)) + ")" : ""}</button><button type="button" data-card="other" aria-pressed="${isOther || E.card === "other"}">${esc(t("mem.sheet.otherCard"))}</button></div>`
            + (isOther || E.card === "other" ? `<input class="mh-in narrow" id="mh-card" inputmode="numeric" placeholder="${esc(t("mem.sheet.cardPh"))}" value="${esc(isOther ? E.card : E.other)}">` : "")
            + (!owned.length ? `<p class="mh-small mh-warn">${esc(t("mem.sheet.noCard"))}</p>` : "") + `</div>`;
          if (c.options.carshare) body += `<div><b class="mh-lab">${esc(t("mem.sheet.carshare"))}</b><div class="mh-seg" role="group">${["none", "offer", "seek"].map((k) => `<button type="button" data-cov="${k}" aria-pressed="${E.cov === k}">${esc(t("mem.sheet.cov." + k))}</button>`).join("")}</div>`
            + (E.cov !== "none" ? `<div class="mh-f2">${E.cov === "offer" ? `<label class="mh-fl"><span>${esc(t("mem.sheet.seats"))}</span><select class="mh-in" id="mh-seats">${[1, 2, 3, 4, 5, 6].map((n) => `<option${E.seats === n ? " selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}<label class="mh-fl"><span>${esc(t("mem.sheet.from"))}</span><input class="mh-in" id="mh-from" value="${esc(E.from)}"></label></div>` : "") + `</div>`;
          if (c.options.lodging || c.options.meal) body += `<fieldset class="mh-fs"><legend>${esc(t("mem.sheet.stay"))}</legend>${c.options.lodging ? `<label class="mh-ck"><input type="checkbox" id="mh-lodge"${E.lodging ? " checked" : ""}> ${esc(t("mem.f.lodging"))}${c.prices && c.prices.lodging != null ? " (" + esc(euro(c.prices.lodging)) + ")" : ""}</label>` : ""}`
            + `${c.options.meal ? `<label class="mh-ck"><input type="checkbox" id="mh-meal"${E.meal ? " checked" : ""}> ${esc(t("mem.f.meal"))}${c.prices && c.prices.meal != null ? " (" + esc(euro(c.prices.meal)) + ")" : ""}</label>` : ""}</fieldset>`;
        }
        body += `<label class="mh-fl"><span>${esc(t("mem.col.remark"))} <small>${esc(t("mem.sheet.remarkHelp"))}</small></span><textarea class="mh-in" id="mh-rem" rows="2" maxlength="400">${esc(E.remark)}</textarea></label>`;
        if (late && !ed) body += `<p class="mh-small mh-warn">${ic("alert")} ${esc(t(c.state === "sent" ? "mem.lateSent" : "mem.lateText"))}</p>`;
      }
      body += `</div>`;
      box.innerHTML = `<div class="mh-dlg-h"><div><h2 id="mh-dlg-t">${esc(ed ? t("mem.sheet.editTitle") : t("mem.sheet.title"))} — ${esc(c.race.name)}</h2><small class="mh-muted">${esc(fdate(c.race.date, "long"))}</small></div><button type="button" class="mh-x" data-close aria-label="${esc(t("mem.close"))}">${ic("close")}</button></div>`
        + `<div class="mh-dlg-b">${body}</div><div class="mh-dlg-f">${ed && mayTouch(ed) ? `<button type="button" class="mh-btn ghost mh-danger" data-del>${esc(t("mem.sheet.remove"))}</button>` : ""}<span class="grow"></span>`
        + `<button type="button" class="mh-btn" data-close>${esc(t("mem.cancel"))}</button><button type="button" class="mh-btn pri" data-ok${w ? "" : " disabled"}>${esc(ed ? t("mem.save") : late ? t("mem.sheet.sendLate") : t("mem.sheet.ok"))}</button></div>`;
      bind();
    }
    const keep = () => {
      const g = (id) => box.querySelector("#" + id);
      if (g("mh-q")) E.q = g("mh-q").value;
      const r = box.querySelector("input[name=mh-circ]:checked"); if (r) E.circuit = r.value;
      if (g("mh-circ-free")) E.circuit = g("mh-circ-free").value.trim();
      if (g("mh-card")) E.other = g("mh-card").value.trim();
      if (g("mh-seats")) E.seats = Number(g("mh-seats").value);
      if (g("mh-from")) E.from = g("mh-from").value.trim();
      if (g("mh-lodge")) E.lodging = g("mh-lodge").checked;
      if (g("mh-meal")) E.meal = g("mh-meal").checked;
      if (g("mh-rem")) E.remark = g("mh-rem").value;
      if (g("mh-cat")) E.cat = g("mh-cat").value.trim();
    };
    function bind() {
      $$("[data-mode]", box).forEach((b) => b.addEventListener("click", async () => { keep(); E.mode = b.dataset.mode; E.who = E.mode === "me" ? meWho() : null; E.card = null;
        if (E.mode === "member" && !S.dir) { try { await ensure("dir"); } catch (e) { S.dir = []; } } paint(); }));
      $$("[data-runner]", box).forEach((b) => b.addEventListener("click", () => { keep(); E.who = runnerWho(S.runners.find((r) => String(r.id) === b.dataset.runner)); E.card = null; paint(); }));
      $$("[data-member]", box).forEach((b) => b.addEventListener("click", () => { keep(); E.who = memberWho(S.dir.find((m) => String(m.uid) === b.dataset.member)); E.card = null; paint(); }));
      const q = box.querySelector("#mh-q");
      if (q) q.addEventListener("input", () => { E.q = q.value; const pos = q.selectionStart; paint(); const q2 = box.querySelector("#mh-q"); q2.focus(); q2.setSelectionRange(pos, pos); });
      $$("[data-card]", box).forEach((b) => b.addEventListener("click", () => { keep(); E.card = b.dataset.card; paint(); if (E.card === "other") { const i = box.querySelector("#mh-card"); if (i) i.focus(); } }));
      $$("[data-cov]", box).forEach((b) => b.addEventListener("click", () => { keep(); E.cov = b.dataset.cov; paint(); }));
      $$("[data-av]", box).forEach((b) => b.addEventListener("click", () => { keep(); E.avail = b.dataset.av; paint(); }));
      const ok = box.querySelector("[data-ok]");
      if (ok) ok.addEventListener("click", submit);
      const del = box.querySelector("[data-del]");
      if (del) del.addEventListener("click", async () => { try { await API.delEntry(c.id, ed.id); closeDialog(); toast(t("mem.sheet.removed"), "ok"); await refreshCollects(); draw(); } catch (e) { fail(e); } });
    }
    async function submit() {
      keep();
      const w = E.who;
      if (!w) return;
      const b = { remark: E.remark };
      if (c.kind === "relay") { if (!E.avail) { toast(t("mem.err.avail"), "bad"); return; } b.avail = E.avail; }
      else {
        if (!E.circuit) { toast(t("mem.err.circuit"), "bad"); return; }
        b.circuit = E.circuit;
        b.card = E.card === "other" ? E.other : E.card || "";
        b.options = E.cov === "offer" ? { seats: E.seats, from: E.from } : E.cov === "seek" ? { need: true, from: E.from } : {};
        if (E.lodging) b.options.lodging = true;
        if (E.meal) b.options.meal = true;
        if (E.cat) b.cat = E.cat;
      }
      try {
        if (ed) await API.editEntry(c.id, ed.id, b);
        else await API.addEntry(c.id, Object.assign(b, { who: w.key === "me" ? "me" : w.runner ? { runner: w.runner } : { member: w.uid } }));
        closeDialog();
        toast(t(ed ? "mem.sheet.saved" : late ? "mem.sheet.lateDone" : "mem.sheet.done", { name: w.label.split(" ")[0], circuit: b.circuit || t("mem.avail." + b.avail) }), "ok");
        await refreshCollects(); draw();
      } catch (e) {
        if (e.code === "already") toast(t("mem.sheet.already"), "bad"); else fail(e);
      }
    }
    if (ed && c.kind === "relay") E.avail = ed.avail;
    paint();
  }
  const entryOf = (c, w) => c.entries.find((e) => !e.cancelled && (w.key === "me" ? String(e.uid) === String(S.me.uid) : w.runner ? String(e.runner) === String(w.runner) : String(e.uid) === String(w.uid)));

  // ---- trainings ----------------------------------------------------------------------------------------------------------------
  function trainingLine(s, compact) {
    const mine = s.people.some((p) => p.mine);
    const names = s.people.filter((p) => !p.mine).slice(0, 4).map((p) => String(p.name).split(" ")[0]);
    const route = s.lat != null && s.lon != null ? `https://www.openstreetmap.org/directions?to=${s.lat}%2C${s.lon}` : s.place ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(s.place)}` : "";
    return `<div class="mh-li${compact ? "" : " mh-tr"}">${dateBox(s.date)}<div class="mh-li-b"><b>${esc(s.title)}</b><small>${esc([s.time, s.place, s.coach].filter(Boolean).join(" · "))}</small>`
      + (!compact && s.note ? `<p class="mh-small">${esc(s.note)}</p>` : "")
      + `<small class="mh-muted">${esc(tn("mem.nGoing", s.n))}${names.length ? " · " + esc(names.join(", ")) + (s.n > names.length + (mine ? 1 : 0) ? "…" : "") : ""}</small>`
      + (!compact && route ? `<a class="mh-link" href="${esc(route)}" rel="noopener" target="_blank">${ic("pin")} ${esc(t("mem.route"))}</a>` : "") + `</div>`
      + (s.open ? `<button type="button" class="mh-btn sm${mine ? " pri" : ""}" data-come="${esc(s.id)}" aria-pressed="${mine}">${mine ? ic("check") + " " : ""}${esc(t("mem.coming"))}</button>` : "") + `</div>`;
  }
  function bindTrainings(scope, list) {
    $$("[data-come]", scope).forEach((b) => b.addEventListener("click", async () => {
      const s = list.find((x) => x.id === b.dataset.come), on = b.getAttribute("aria-pressed") !== "true";
      b.disabled = true;
      try { await API.come(s, on); toast(t(on ? "mem.comeYes" : "mem.comeNo"), "ok"); draw(); } catch (e) { b.disabled = false; fail(e); }
    }));
  }
  async function drawTrainings() {
    const list = await API.trainings();
    if (S.sec !== "entrainements") return;
    main.innerHTML = head(esc(t("mem.nav.trainings")), esc(t("mem.trainings.lede")))
      + `<section class="mh-card">${list.map((s) => trainingLine(s, false)).join("") || empty(t("mem.noTrainings"))}</section>`;
    bindTrainings(main, list);
  }

  // ---- directory ---------------------------------------------------------------------------------------------------------------
  const avatar = (m, cls) => (m.photo ? `<img class="mh-av ${cls || ""}" alt="" loading="lazy" src="${esc(API.photoUrl(m.uid, m.photo))}">` : `<span class="mh-av ${cls || ""}" aria-hidden="true">${esc(initials(m.first, m.last))}</span>`);
  async function drawDirectory() {
    await ensure("dir");
    if (S.sec !== "annuaire") return;
    const cats = Array.from(new Set(S.dir.map((m) => m.cat).filter(Boolean))).sort((a, b) => a[0].localeCompare(b[0]) || ageOfCat(a) - ageOfCat(b));
    main.innerHTML = head(esc(t("mem.nav.directory")), esc(tn("mem.dir.lede", S.dir.length)))
      + `<div class="mh-row mh-filters"><label class="mh-fl grow"><span class="mh-sr">${esc(t("mem.search"))}</span><input class="mh-in" type="search" id="mh-dq" placeholder="${esc(t("mem.dir.search"))}" value="${esc(S.annQ)}"></label>`
      + `<label class="mh-fl"><span class="mh-sr">${esc(t("mem.col.cat"))}</span><select class="mh-in" id="mh-dc"><option value="">${esc(t("mem.dir.allCats"))}</option>${cats.map((c) => `<option${S.annCat === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>`
      + `<div class="mh-pills" role="group">${["all", "officers", "juniors"].map((f) => `<button type="button" data-df="${f}" aria-pressed="${S.annF === f}">${esc(t("mem.dir.f." + f))}</button>`).join("")}</div></div>`
      + `<p class="mh-small" id="mh-dn"></p><div class="mh-wall" id="mh-wall"></div>`;
    const wall = () => {
      const q = fold(S.annQ).trim();
      const list = S.dir.filter((m) => (S.annF === "all" || (S.annF === "officers" && m.officer) || (S.annF === "juniors" && m.junior)) && (!S.annCat || m.cat === S.annCat) && (!q || fold(m.first + " " + m.last).includes(q)));
      $("#mh-dn").textContent = tn("mem.nMembers", list.length);
      $("#mh-wall").innerHTML = list.map((m) => `<button type="button" class="mh-mem" data-mem="${esc(m.uid)}">${avatar(m, "lg")}<b>${esc(m.first)} ${esc(m.last)}</b><small>${esc(m.cat || "")}${m.officer ? " · " + esc(t("mem.dir.officer")) : ""}</small></button>`).join("") || empty(t("mem.dir.none"));
      $$("[data-mem]", main).forEach((b) => b.addEventListener("click", () => memberCard(S.dir.find((m) => String(m.uid) === b.dataset.mem))));
    };
    $("#mh-dq").addEventListener("input", (e) => { S.annQ = e.target.value; wall(); });
    $("#mh-dc").addEventListener("change", (e) => { S.annCat = e.target.value; wall(); });
    $$("[data-df]", main).forEach((b) => b.addEventListener("click", () => { S.annF = b.dataset.df; $$("[data-df]", main).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); wall(); }));
    wall();
  }
  async function memberCard(m) {
    await ensure("collects").catch(() => null);
    const hidden = `<span class="mh-muted">${ic("lock")} ${esc(t("mem.dir.hidden"))}</span>`;
    const row = (k, v) => `<div class="mh-kv"><span>${esc(k)}</span><span>${v}</span></div>`;
    const open = (S.collects || []).find((c) => c.state === "open" && c.kind !== "relay" && stateOf(c) !== "past" && !c.entries.some((e) => !e.cancelled && String(e.uid) === String(m.uid)));
    const races = (S.collects || []).filter((c) => stateOf(c) !== "past").map((c) => [c, c.entries.find((e) => !e.cancelled && String(e.uid) === String(m.uid))]).filter((x) => x[1]);
    const roles = (m.roles || []).map((r) => t("mem.role." + r)).join(", ");
    const body = `<div class="mh-person big">${avatar(m, "xl")}<div><b>${esc(m.first)} ${esc(m.last)}</b><small>${esc([m.cat, roles].filter(Boolean).join(" · "))}</small></div></div>`
      + row(t("mem.col.card"), m.cards && m.cards.length ? `<span class="mono">${esc(m.cards.join(", "))}</span>` : `<span class="mh-muted">${esc(t("mem.none"))}</span>`)
      + row(t("mem.mail"), m.mail ? `<a href="mailto:${esc(m.mail)}">${esc(m.mail)}</a>` : hidden)
      + row(t("mem.phone"), m.phone ? `<a href="tel:${esc(m.phone.replace(/\s/g, ""))}">${esc(m.phone)}</a>` : hidden)
      + (m.emergency ? row(t("mem.emergency"), esc(m.emergency.name + " " + (m.emergency.phone || ""))) : "")
      + row(t("mem.dir.races"), races.map(([c, e]) => esc(c.race.name) + (e.circuit ? " (" + esc(e.circuit) + ")" : "")).join(", ") || `<span class="mh-muted">${esc(t("mem.none"))}</span>`);
    const d = openDialog(esc(t("mem.dir.card")), body, (open && String(m.uid) !== String(S.me.uid) ? `<button type="button" class="mh-btn pri" data-sign>${esc(t("mem.dir.signTo", { race: open.race.name }))}</button>` : "") + `<button type="button" class="mh-btn" data-close>${esc(t("mem.close"))}</button>`);
    const sb = d.querySelector("[data-sign]");
    if (sb) sb.addEventListener("click", () => { closeDialog(); entrySheet(open, { mode: "member", member: m.uid }); });
  }

  // ---- profile ----------------------------------------------------------------------------------------------------------------------
  async function drawProfile() {
    S.card = null;
    await Promise.all([ensure("card"), ensure("runners").catch(() => { S.runners = []; })]);
    if (S.sec !== "profil") return;
    const { card, account } = S.card;
    const C = JSON.parse(JSON.stringify(card));
    const vis = (id, on) => `<label class="mh-ck mh-vis"><input type="checkbox" id="${id}"${on ? " checked" : ""}> ${esc(t("mem.prof.visible"))}</label>`;
    const photo = card.photo ? (D.demo ? card.photo : API.photoUrl(S.me.uid, card.photo)) : "";
    main.innerHTML = head(esc(t("mem.nav.profile")), esc(t("mem.prof.lede")))
      + `<form id="mh-pf" class="mh-cols2"><section class="mh-card mh-accent"><div class="mh-card-h"><h2>${esc(t("mem.prof.account"))}</h2></div>`
      + `<div class="mh-person big">${photo ? `<img class="mh-av xl" alt="" src="${esc(photo)}">` : `<span class="mh-av xl">${esc(initials(account.first, account.last))}</span>`}<div><b>${esc(account.first)} ${esc(account.last)}</b><small>${esc([account.cat, account.licence ? t("mem.licenceIs", { lic: account.licence }) : ""].filter(Boolean).join(" · "))}</small></div></div>`
      + `<div class="mh-kv"><span>${esc(t("mem.sheet.cat"))}</span><span>${esc(account.cat || t("mem.catUnknown"))}</span></div><div class="mh-kv"><span>${esc(t("mem.col.licence"))}</span><span>${esc(account.licence || "—")}</span></div>`
      + `<p class="mh-small">${esc(t("mem.prof.fromAccount"))}</p>`
      + (!account.cat ? `<label class="mh-fl"><span>${esc(t("mem.prof.sex"))}</span><select class="mh-in" id="pf-sex"><option value="">—</option><option value="F"${C.sex === "F" ? " selected" : ""}>${esc(t("mem.prof.sexF"))}</option><option value="M"${C.sex === "M" ? " selected" : ""}>${esc(t("mem.prof.sexM"))}</option></select></label>` : "")
      + `<div class="mh-row"><label class="mh-btn sm">${ic("camera")} ${esc(t(photo ? "mem.prof.photoChange" : "mem.prof.photoAdd"))}<input type="file" accept="image/*" id="pf-photo" hidden></label>${photo ? `<button type="button" class="mh-btn sm ghost" id="pf-nophoto">${esc(t("mem.prof.photoRemove"))}</button>` : ""}</div>`
      + `<p class="mh-small">${esc(t("mem.prof.photoText"))}</p></section>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.prof.contact"))}</h2></div><div class="mh-form">`
      + `<label class="mh-fl"><span>${esc(t("mem.mail"))}</span><input class="mh-in" type="email" id="pf-mail" value="${esc(C.mail || "")}" placeholder="${esc(account.email || "")}" autocomplete="email"></label><small class="mh-small">${esc(t("mem.prof.mailHelp"))}</small>${vis("pf-vmail", C.showMail)}`
      + `<label class="mh-fl"><span>${esc(t("mem.phone"))}</span><input class="mh-in" type="tel" id="pf-phone" value="${esc(C.phone || "")}" autocomplete="tel"></label>${vis("pf-vphone", C.showPhone)}`
      + `<div class="mh-f2"><label class="mh-fl"><span>${esc(t("mem.emergency"))}</span><input class="mh-in" id="pf-en" value="${esc((C.emergency && C.emergency.name) || "")}" placeholder="${esc(t("mem.prof.emergencyPh"))}"></label>`
      + `<label class="mh-fl"><span>${esc(t("mem.prof.emergencyPhone"))}</span><input class="mh-in" type="tel" id="pf-ep" value="${esc((C.emergency && C.emergency.phone) || "")}"></label></div><small class="mh-small">${esc(t("mem.prof.emergencyHelp"))}</small></div></section>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.prof.cards"))}</h2></div><div id="pf-cards"></div><div class="mh-row"><input class="mh-in narrow" id="pf-newcard" inputmode="numeric" placeholder="${esc(t("mem.sheet.cardPh"))}"><input class="mh-in narrow" id="pf-newlabel" placeholder="${esc(t("mem.prof.cardLabel"))}"><button type="button" class="mh-btn sm" id="pf-add">${ic("plus")} ${esc(t("mem.add"))}</button></div></section>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.prof.runners"))}</h2></div><p class="mh-small">${esc(t("mem.prof.runnersText"))}</p>`
      + ((S.runners || []).map((r) => `<div class="mh-li sm"><span class="mh-av">${esc(initials(r.first, r.last))}</span><div class="mh-li-b"><b>${esc(r.first)} ${esc(r.last)}</b><small>${esc([r.cat, r.card ? t("mem.cardIs", { no: r.card }) : ""].filter(Boolean).join(" · "))}</small></div></div>`).join("") || empty(t("mem.sheet.noRunners")))
      + `<a class="mh-link" href="/#/mes-inscriptions">${esc(t("mem.sheet.runnersLink"))}</a></section>`
      + `<div class="mh-savebar"><span class="mh-small">${esc(t("mem.prof.account2"))} <a href="/#/reglages">${esc(t("mem.prof.settings"))}</a></span><button type="submit" class="mh-btn pri">${esc(t("mem.prof.save"))}</button></div></form>`;
    const drawCards = () => {
      $("#pf-cards").innerHTML = C.cards.map((x, i) => `<div class="mh-li sm"><span class="mh-ic mono">SI</span><div class="mh-li-b"><b class="mono">${esc(x.no)}</b><small>${esc(x.label || "")}</small></div>`
        + `<label class="mh-ck"><input type="radio" name="pf-def" data-def="${i}"${x.def ? " checked" : ""}> ${esc(t("mem.prof.default"))}</label><button type="button" class="mh-btn sm ghost" data-rmcard="${i}" aria-label="${esc(t("mem.remove"))} ${esc(x.no)}">${ic("close")}</button></div>`).join("") || empty(t("mem.prof.noCard"));
      $$("[data-def]", main).forEach((r) => r.addEventListener("change", () => { C.cards.forEach((x, i) => { x.def = i === Number(r.dataset.def); }); }));
      $$("[data-rmcard]", main).forEach((b) => b.addEventListener("click", () => { C.cards.splice(Number(b.dataset.rmcard), 1); if (C.cards.length && !C.cards.some((x) => x.def)) C.cards[0].def = true; drawCards(); }));
    };
    drawCards();
    $("#pf-add").addEventListener("click", () => {
      const no = $("#pf-newcard").value.trim();
      if (!/^\d{3,10}$/.test(no)) { toast(t("mem.err.card"), "bad"); return; }
      if (C.cards.some((x) => x.no === no) || C.cards.length >= 5) return;
      C.cards.push({ no, label: $("#pf-newlabel").value.trim(), def: !C.cards.length });
      $("#pf-newcard").value = ""; $("#pf-newlabel").value = ""; drawCards();
    });
    $("#pf-photo").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { const blob = await shrink(f, 480); await API.photo(blob); toast(t("mem.saved"), "ok"); S.dir = null; drawProfile(); } catch (er) { fail(er); }
    });
    const np = $("#pf-nophoto");
    if (np) np.addEventListener("click", async () => { try { await API.delPhoto(); S.dir = null; drawProfile(); } catch (er) { fail(er); } });
    $("#mh-pf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = { mail: $("#pf-mail").value.trim(), phone: $("#pf-phone").value.trim(), showMail: $("#pf-vmail").checked, showPhone: $("#pf-vphone").checked, cards: C.cards,
        emergency: { name: $("#pf-en").value.trim(), phone: $("#pf-ep").value.trim() } };
      if ($("#pf-sex")) b.sex = $("#pf-sex").value;
      try {
        await API.saveCard(b);
        S.dir = null; S.me.emergency = !!(b.emergency.name || b.emergency.phone); S.me.card = (b.cards.find((x) => x.def) || b.cards[0] || {}).no || "";
        toast(t("mem.prof.saved"), "ok");
      } catch (er) { fail(er); }
    });
  }
  /** A photo made small in the browser: a square JPEG of `px`. */
  function shrink(file, px) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(img.width, img.height), cv = document.createElement("canvas");
        cv.width = cv.height = Math.min(px, s);
        cv.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob((b) => (b ? res(b) : rej(new Error("type"))), "image/jpeg", 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(Object.assign(new Error("type"), { code: "type" })); };
      img.src = url;
    });
  }

  // ---- documents -------------------------------------------------------------------------------------------------------------------
  const KINDS = ["ag", "report", "rules", "forms", "other"];
  const size = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " Mo" : Math.max(1, Math.round(n / 1024)) + " ko").replace(".", D.lang === "en" ? "." : ",").replace(/Mo|ko/, (u) => t(u === "Mo" ? "mem.mb" : "mem.kb"));
  async function drawDocs() {
    const x = await API.docs();
    if (S.sec !== "documents") return;
    const may = x.may && (D.demo || S.rights.site || S.rights.manage);
    const by = {};
    x.docs.forEach((d) => { (by[d.kind] = by[d.kind] || []).push(d); });
    const list = KINDS.filter((k) => by[k]).map((k) => `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.doc.k." + k))}</h2></div>`
      + by[k].map((d) => { const url = API.docUrl(d.id); return `<div class="mh-li"><span class="mh-ic">${ic("file")}</span><div class="mh-li-b"><b>${esc(d.title)}</b><small>${esc([String(d.name || "").split(".").pop().toUpperCase(), d.size ? size(d.size) : "", d.at ? fdate(d.at, "short") : "", d.by].filter(Boolean).join(" · "))}</small></div>`
        + (url ? `<a class="mh-btn sm" href="${esc(url)}" download="${esc(d.name || "")}" aria-label="${esc(t("mem.download"))} ${esc(d.title)}">${ic("download")}</a>` : `<span class="mh-small mh-muted">${esc(t("mem.demoNoFile"))}</span>`)
        + (may ? `<button type="button" class="mh-btn sm ghost" data-rmdoc="${esc(d.id)}" aria-label="${esc(t("mem.remove"))} ${esc(d.title)}">${ic("close")}</button>` : "") + `</div>`; }).join("") + `</section>`).join("");
    const up = may ? `<section class="mh-card mh-officer"><div class="mh-card-h"><h2>${esc(t("mem.doc.add"))}</h2></div><form class="mh-form" id="mh-up"><input class="mh-in" type="file" id="up-file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv">`
      + `<div class="mh-f2"><label class="mh-fl"><span>${esc(t("mem.doc.title"))}</span><input class="mh-in" id="up-title"></label><label class="mh-fl"><span>${esc(t("mem.doc.kind"))}</span><select class="mh-in" id="up-kind">${KINDS.map((k) => `<option value="${k}">${esc(t("mem.doc.k." + k))}</option>`).join("")}</select></label></div>`
      + `<small class="mh-small">${esc(t("mem.doc.help"))}</small><button type="submit" class="mh-btn pri">${ic("plus")} ${esc(t("mem.doc.send"))}</button></form></section>` : "";
    main.innerHTML = head(esc(t("mem.nav.docs")), esc(t("mem.doc.lede"))) + `<div class="mh-cols2">${list || `<section class="mh-card">${empty(t("mem.doc.none"))}</section>`}${up}</div>`;
    $$("[data-rmdoc]", main).forEach((b) => b.addEventListener("click", async () => {
      if (!(await confirmBox(t("mem.doc.removeAsk"), t("mem.remove")))) return;
      try { await API.delDoc(b.dataset.rmdoc); drawDocs(); } catch (e) { fail(e); }
    }));
    const f = $("#mh-up");
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const file = $("#up-file").files[0];
      if (!file) return;
      if (file.size > 20 * 1024 * 1024) { toast(t("mem.err.size"), "bad"); return; }
      const btn = f.querySelector("[type=submit]"); btn.disabled = true;
      try { await API.uploadDoc(file, $("#up-title").value.trim(), $("#up-kind").value); toast(t("mem.doc.sent"), "ok"); drawDocs(); } catch (er) { btn.disabled = false; fail(er); }
    });
  }

  // ---- car-sharing and small ads ------------------------------------------------------------------------------------------------
  async function drawBoard() {
    const x = await API.board();
    if (S.sec !== "annonces") return;
    const cars = x.carshare.map((r) => `<section class="mh-card"><div class="mh-card-h"><h2>${esc(r.race.name)} · ${esc(fdate(r.race.date, "short"))}</h2>${badge(esc(tn("mem.board.seatsLeft", r.offers.reduce((a, o) => a + o.left, 0))), "ok")}${badge(esc(tn("mem.board.seeking", r.needs.length)), "info")}</div>`
      + r.offers.map((o) => `<div class="mh-li"><span class="mh-ic ok">${ic("car")}</span><div class="mh-li-b"><b>${esc(String(o.uid) === String(S.me.uid) ? t("mem.you") : o.name)}</b><small>${esc(t("mem.board.offer", { n: o.left, from: o.from || "?" }))}${o.asked.length ? " · " + esc(t("mem.board.asked", { names: o.asked.join(", ") })) : ""}</small></div>`
        + (String(o.uid) === String(S.me.uid) ? badge(esc(t("mem.board.yourCar"))) : o.mine ? `<button type="button" class="mh-btn sm pri" data-unseat="${esc(r.collect)}:${esc(o.entry)}">${ic("check")} ${esc(t("mem.board.asking"))}</button>`
          : o.left ? `<button type="button" class="mh-btn sm" data-seat="${esc(r.collect)}:${esc(o.entry)}">${esc(t("mem.board.ask"))}</button>` : badge(esc(t("mem.board.full")))) + `</div>`).join("")
      + r.needs.map((n) => `<div class="mh-li"><span class="mh-ic info">${ic("users")}</span><div class="mh-li-b"><b>${esc(String(n.uid) === String(S.me.uid) ? t("mem.you") : n.name)}</b><small>${esc(t("mem.board.need", { from: n.from || "?" }))}</small></div></div>`).join("") + `</section>`).join("");
    const ads = x.ads.map((a) => `<div class="mh-li"><div class="mh-li-b"><b>${esc(a.title)}</b>${a.text ? `<p class="mh-small">${esc(a.text)}</p>` : ""}<small class="mh-muted">${esc(a.name || t("mem.former"))} · ${esc(fdate(a.at, "short"))}</small></div>`
      + (String(a.uid) === String(S.me.uid) || S.rights.manage ? `<button type="button" class="mh-btn sm ghost" data-rmad="${esc(a.id)}" aria-label="${esc(t("mem.remove"))}">${ic("close")}</button>` : "") + `</div>`).join("");
    main.innerHTML = head(esc(t("mem.nav.board")), esc(t("mem.board.lede")))
      + `<div class="mh-cols2"><div><h2 class="mh-h2">${esc(t("mem.board.cars"))}</h2>${cars || `<section class="mh-card">${empty(t("mem.board.noCars"))}</section>`}</div>`
      + `<section class="mh-card"><div class="mh-card-h"><h2>${esc(t("mem.board.ads"))}</h2></div>${ads || empty(t("mem.board.noAds"))}`
      + `<form class="mh-form mh-sep" id="mh-ad"><label class="mh-fl"><span>${esc(t("mem.board.adTitle"))}</span><input class="mh-in" id="ad-t" required maxlength="100"></label><label class="mh-fl"><span>${esc(t("mem.board.adText"))}</span><textarea class="mh-in" id="ad-d" rows="3" maxlength="800"></textarea></label>`
      + `<button type="submit" class="mh-btn pri">${esc(t("mem.board.publish"))}</button></form></section></div>`;
    $$("[data-seat]", main).forEach((b) => b.addEventListener("click", async () => { const [c, e] = b.dataset.seat.split(":"); try { await API.seat(c, e); toast(t("mem.board.asked1"), "ok"); drawBoard(); } catch (er) { fail(er); } }));
    $$("[data-unseat]", main).forEach((b) => b.addEventListener("click", async () => { const [c, e] = b.dataset.unseat.split(":"); try { await API.unseat(c, e); drawBoard(); } catch (er) { fail(er); } }));
    $$("[data-rmad]", main).forEach((b) => b.addEventListener("click", async () => { try { await API.delAd(b.dataset.rmad); drawBoard(); } catch (er) { fail(er); } }));
    $("#mh-ad").addEventListener("submit", async (e) => { e.preventDefault(); try { await API.addAd({ title: $("#ad-t").value.trim(), text: $("#ad-d").value.trim() }); toast(t("mem.board.published"), "ok"); drawBoard(); } catch (er) { fail(er); } });
  }

  // ---- messages -------------------------------------------------------------------------------------------------------------------
  async function drawMessages() {
    const groups = (await API.groups()).filter((g) => g.read);
    if (S.sec !== "messages") return;
    if (!groups.some((g) => g.id === S.chan)) S.chan = (groups[0] || {}).id || "all";
    const g = groups.find((x) => x.id === S.chan) || { id: S.chan, post: false };
    const x = await API.messages(S.chan);
    if (S.sec !== "messages") return;
    const feed = x.msgs.map((m) => { const me = String(m.uid) === String(S.me.uid); return `<div class="mh-msg${me ? " me" : ""}"><span class="mh-av sm" aria-hidden="true">${esc(m.name ? initials(...m.name.split(" ")) : "–")}</span>`
      + `<div class="mh-bub"><div class="mh-mwho"><b>${esc(m.name || t("mem.former"))}</b> <time>${esc(ftime(m.at))}</time>${me || S.rights.manage ? `<button type="button" class="mh-x sm" data-rmmsg="${esc(m.id)}" aria-label="${esc(t("mem.remove"))}">${ic("close")}</button>` : ""}</div><p>${esc(m.text)}</p></div></div>`; }).join("");
    main.innerHTML = head(esc(t("mem.nav.messages")), esc(t("mem.msg.lede")))
      + `<div class="mh-chat"><div class="mh-chans" role="tablist">${groups.map((x2) => `<button type="button" role="tab" data-ch="${esc(x2.id)}" aria-selected="${x2.id === S.chan}"><b>${esc(t("mem.group." + x2.id))}</b><small>${esc(t("mem.group." + x2.id + ".sub"))}</small></button>`).join("")}</div>`
      + `<div class="mh-feedbox"><div class="mh-feed" id="mh-feed">${feed || empty(t("mem.msg.none"))}</div>`
      + (g.post ? `<form id="mh-mf" class="mh-mf"><label class="mh-sr" for="mh-mi">${esc(t("mem.msg.your"))}</label><textarea class="mh-in" id="mh-mi" rows="2" maxlength="2000" placeholder="${esc(t("mem.msg.to", { group: t("mem.group." + S.chan) }))}"></textarea><button class="mh-btn pri" type="submit">${ic("arrow")}<span class="mh-sr">${esc(t("mem.msg.send"))}</span></button></form>`
        : `<p class="mh-small mh-muted mh-pad">${esc(t("mem.msg.readOnly"))}</p>`) + `</div></div>`;
    const f = $("#mh-feed"); if (f) f.scrollTop = f.scrollHeight;
    $$("[data-ch]", main).forEach((b) => b.addEventListener("click", () => { S.chan = b.dataset.ch; drawMessages(); }));
    $$("[data-rmmsg]", main).forEach((b) => b.addEventListener("click", async () => { try { await API.delMsg(S.chan, b.dataset.rmmsg); drawMessages(); } catch (er) { fail(er); } }));
    const mf = $("#mh-mf");
    if (mf) {
      const ta = $("#mh-mi");
      ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) mf.requestSubmit(); });
      mf.addEventListener("submit", async (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v) return; try { await API.post(S.chan, v); drawMessages(); } catch (er) { fail(er); } });
    }
  }

  // ---- start ---------------------------------------------------------------------------------------------------------------------
  function bindSignin() {
    document.querySelectorAll("[data-signin]").forEach((a) => a.addEventListener("click", () => {
      // the app goes back to the page asked for after the sign-in (app.js reads « ocn.after »)
      try { sessionStorage.setItem("ocn.after", location.pathname + location.search); } catch (e) { /* none */ }
    }));
  }
  (async function start() {
    history.replaceState({ sec: S.sec }, "", location.href);
    loading();
    try {
      const x = await API.me();
      if (!x.rights || !x.rights.member) { main.innerHTML = `<div class="mh-card mh-empty">${esc(t("mem.notMember", { club: (x.org && x.org.name) || "" }))}</div>`; return; }
      S.me = x.me; S.rights = x.rights; S.org = x.org; S.groups = x.groups || [];
      if (D.demo) { S.rights = Object.assign({}, x.rights, { entries: true, site: true }); if (store.get("officer") == null) S.officer = false; if (API.today) S.today = API.today; }
      const who = $(".mh-who b");
      if (who) who.textContent = S.me.name;
      if (D.demo) {
        const r = $("[data-demo-reset]");
        if (r) r.addEventListener("click", () => API.reset());
      }
      draw();
    } catch (e) {
      main.innerHTML = e && e.code === "unauthorised" ? `<div class="mh-card mh-empty">${esc(t("mem.signinAgain"))}</div>` : errBox(e);
    }
  })();
})();

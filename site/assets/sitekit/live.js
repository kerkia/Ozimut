/* docs/sites/design.md — the live blocks' interactions on a public club site (blocks/live.js, committee.js, event.js mark
   their HTML with data-lv* attributes). A plain deferred script: filters and « voir plus », the agenda's month view, tabs,
   the locator maps (a marker and its sheet or card light each other), the clubs' finder, « Je viens » on trainings
   (demo: in the page; real: POST /api/trainings/<event>/join), the equipment grid, training courses, volunteers, rides,
   and — on a demo site — the live blocks ticking. Uses window.OzSite (site.js) when it is there. */
(function () {
  "use strict";
  var S = window.OzSite || {};
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var siteData = (function () {
    if (S.data && typeof S.data === "object") return S.data;
    var el = document.getElementById("site-data");
    try { return el ? JSON.parse(el.textContent || "{}") : {}; } catch (e) { return {}; }
  })();
  var DEMO = !!(siteData.demo || (S.state && S.state.demo));
  var lang = document.documentElement.lang || "fr";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function toast(msg) {
    if (!msg) return;
    if (typeof S.toast === "function") { S.toast(msg); return; }
    var t = document.getElementById("lv-toast");
    if (!t) {
      t = document.createElement("div"); t.id = "lv-toast"; t.setAttribute("role", "status");
      t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(92vw,34rem);padding:.75rem 1rem;border-radius:10px;"
        + "background:var(--ink);color:var(--bg);box-shadow:var(--shadow-lg);z-index:99;font-size:.95rem;transition:opacity .2s";
      document.body.appendChild(t);
    }
    t.textContent = msg; t.style.opacity = "1";
    clearTimeout(t._h); t._h = setTimeout(function () { t.style.opacity = "0"; }, 3800);
  }
  function texts(el) {
    var box = el && el.closest("[data-texts]");
    try { return box ? JSON.parse(box.getAttribute("data-texts")) : {}; } catch (e) { return {}; }
  }
  var fill = function (s, v) { return String(s || "").replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? m : v[k]; }); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* the page only */ } },
  };

  // ---- filters, search, « voir plus » ----------------------------------------------------------------------------------
  function matches(row, f) {
    if (!f || f === "all") return true;
    var d = row.dataset, i = f.indexOf(":"), k = i > 0 ? f.slice(0, i) : f, v = i > 0 ? f.slice(i + 1) : "";
    if (k === "k") return d.kind === v;
    if (k === "d") return d.disc === v;
    if (k === "l") return (d.levels || "").split("|").indexOf(v) >= 0;
    if (k === "jun") return "jun" in d;
    if (k === "vet") return "vet" in d;
    if (k === "pmr") return "pmr" in d;
    if (k === "w" || k === "m") return d.sex === k;
    return true;
  }
  function refresh(box) {
    var chip = box.querySelector(".lv-chips:not(.lv-cls) [aria-pressed='true'][data-f]");
    var f = chip ? chip.getAttribute("data-f") : "all";
    var club = box.querySelector("[data-lv-club]"), cat = box.querySelector("[data-lv-cat]"), q = box.querySelector("[data-lv-q]");
    var cv = club ? club.value : "", av = cat ? cat.value : "", qv = q ? q.value.trim().toLowerCase() : "";
    var filtering = f !== "all" || cv || av || qv;
    var month = box.getAttribute("data-cur-month") || "", day = box.getAttribute("data-day") || "";
    var expanded = box.hasAttribute("data-expanded");
    var shown = 0;
    $$("[data-lv-row]", box).forEach(function (row) {
      var ok = matches(row, f) && (!cv || row.dataset.club === cv) && (!av || row.dataset.cat === av)
        && (!qv || (row.dataset.q || row.textContent.toLowerCase()).indexOf(qv) >= 0);
      if (ok && month && row.dataset.date) {
        var a = row.dataset.date, b = row.dataset.end || a;
        ok = day ? a <= day && b >= day : a.slice(0, 7) <= month && b.slice(0, 7) >= month;
      }
      if (ok && row.hasAttribute("data-lv-more") && !filtering && !expanded) ok = false;
      row.hidden = !ok;
      if (ok) shown++;
      // the locator's markers follow their cards
      var id = row.getAttribute("data-lv-sheet");
      if (id) $$('.lv-mk[data-id="' + cssEsc(id) + '"]', box).forEach(function (m) { m.classList.toggle("lv-off", !ok); });
    });
    var none = box.querySelector("[data-lv-none]");
    if (none) none.hidden = shown > 0;
    var more = box.querySelector("[data-lv-showmore]");
    if (more) more.closest(".lv-morebar").hidden = filtering || expanded;
    // one month heading per month still shown (agenda list)
    var last = "";
    $$(".lv-ag-item", box).forEach(function (it) {
      var h = it.querySelector(".lv-ag-month");
      if (!h || it.hidden) return;
      var m = (it.dataset.date || "").slice(0, 7);
      h.hidden = m === last; last = m;
    });
  }
  var cssEsc = function (s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, "\\$&"); };
  var boxOf = function (el) { return el.closest("[data-lv]") || el.closest(".b-in") || document.body; };

  document.addEventListener("click", function (e) {
    var t = e.target;
    var chip = t.closest(".lv-chips:not(.lv-cls) [data-f]");
    if (chip) {
      var group = chip.parentNode;
      $$("[data-f]", group).forEach(function (b) { b.setAttribute("aria-pressed", String(b === chip)); });
      refresh(boxOf(chip)); return;
    }
    var more = t.closest("[data-lv-showmore]");
    if (more) { var bx = boxOf(more); bx.setAttribute("data-expanded", ""); refresh(bx); return; }
    var cal = t.closest("[data-cal]");
    if (cal) { stepMonth(cal, +cal.getAttribute("data-cal")); return; }
    var dayb = t.closest(".lv-cal-d[data-day]");
    if (dayb) { pickDay(dayb); return; }
    var tab = t.closest("[data-lv-tab]");
    if (tab) { showTab(tab); return; }
    var cls = t.closest("[data-lv-cls]");
    if (cls) { showCls(cls); return; }
    var join = t.closest("[data-lv-join]");
    if (join) { onJoin(join); return; }
    var cell = t.closest("[data-lv-cell]");
    if (cell) { pickCell(cell); return; }
    var fmb = t.closest("[data-lv-fmbtn]");
    if (fmb) { var f = fmb.closest(".lv-fm").querySelector("[data-lv-fmform]"); f.hidden = !f.hidden; fmb.setAttribute("aria-expanded", String(!f.hidden)); if (!f.hidden) { var i = f.querySelector("input"); if (i) i.focus(); } return; }
    var vol = t.closest("[data-lv-vol]");
    if (vol) { onVolunteer(vol); return; }
    var ride = t.closest("[data-lv-ride]");
    if (ride) { toast(ride.closest("[data-msg]") && ride.closest("[data-msg]").getAttribute("data-msg")); return; }
    var cancel = t.closest("[data-lv-cancel]");
    if (cancel) { var fm = cancel.closest(".lv-joinform"); if (fm) fm.remove(); return; }
    var mk = t.closest(".lv-mk[data-id]");
    if (mk) { locate(mk.closest("[data-lv='locator']") || boxOf(mk), mk.getAttribute("data-id"), "map"); return; }
    var pick = t.closest("[data-lv-pick]");
    if (pick) { locate(boxOf(pick), pick.getAttribute("data-lv-pick"), "list"); return; }
    var card = t.closest("[data-lv='locator'] [data-lv-sheet]");
    if (card && !t.closest("a,button,input,select")) { locate(boxOf(card), card.getAttribute("data-lv-sheet"), "card"); }
  });
  document.addEventListener("input", function (e) { if (e.target.matches("[data-lv-q]")) refresh(boxOf(e.target)); });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.matches("[data-lv-club],[data-lv-cat]")) refresh(boxOf(t));
    else if (t.matches("[data-lv-sort]")) sortRows(t);
    else if (t.matches("[data-lv-town]")) findClub(t);
  });
  // a list's order (the members' maps, blocks/doma.js): newest, oldest, by title, by runner — every row shown again
  function sortRows(sel) {
    var box = boxOf(sel), list = box.querySelector("[data-lv-sorted]"), k = sel.value;
    if (!list) return;
    var rows = $$("[data-lv-row]", list), by = function (r, a) { return r.getAttribute(a) || ""; };
    rows.sort(function (a, b) {
      if (k === "old") return by(a, "data-date").localeCompare(by(b, "data-date"));
      if (k === "title") return by(a, "data-title").localeCompare(by(b, "data-title"), lang);
      if (k === "runner") return by(a, "data-club").localeCompare(by(b, "data-club"), lang) || by(b, "data-date").localeCompare(by(a, "data-date"));
      return by(b, "data-date").localeCompare(by(a, "data-date"));
    });
    rows.forEach(function (r) { list.appendChild(r); });
    box.setAttribute("data-expanded", "");
    refresh(box);
  }
  document.addEventListener("keydown", function (e) {
    var mk = e.target.closest && e.target.closest(".lv-mk[data-id]");
    if (mk && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); locate(mk.closest("[data-lv='locator']") || boxOf(mk), mk.getAttribute("data-id"), "map"); return; }
    var tab = e.target.closest && e.target.closest("[data-lv-tab]");
    if (tab && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      var all = $$("[data-lv-tab]", tab.parentNode), i = all.indexOf(tab) + (e.key === "ArrowRight" ? 1 : -1);
      var nx = all[(i + all.length) % all.length]; nx.focus(); showTab(nx);
    }
  });

  // ---- agenda: month view ----------------------------------------------------------------------------------------------
  function initAgenda(box) {
    var first = box.querySelector(".lv-cal:not([hidden])");
    if (first) { box.setAttribute("data-cur-month", first.getAttribute("data-month")); navState(box); }
  }
  function navState(box) {
    var cals = $$(".lv-cal", box), cur = box.getAttribute("data-cur-month");
    cals.forEach(function (c, i) {
      c.hidden = c.getAttribute("data-month") !== cur;
      var p = c.querySelector("[data-cal='-1']"), n = c.querySelector("[data-cal='1']");
      if (p) p.disabled = i === 0;
      if (n) n.disabled = i === cals.length - 1;
    });
  }
  function stepMonth(btn, d) {
    var box = boxOf(btn), cals = $$(".lv-cal", box), cur = box.getAttribute("data-cur-month");
    var i = cals.findIndex(function (c) { return c.getAttribute("data-month") === cur; }) + d;
    if (i < 0 || i >= cals.length) return;
    box.setAttribute("data-cur-month", cals[i].getAttribute("data-month"));
    box.removeAttribute("data-day");
    $$(".lv-cal-d.sel", box).forEach(function (x) { x.classList.remove("sel"); });
    dayLabel(box, "");
    navState(box); refresh(box);
    var nb = cals[i].querySelector("[data-cal='" + d + "']");
    if (nb && !nb.disabled) nb.focus(); else cals[i].querySelector(".lv-ib:not([disabled])").focus();
  }
  function pickDay(b) {
    var box = boxOf(b), d = b.getAttribute("data-day"), same = box.getAttribute("data-day") === d;
    $$(".lv-cal-d.sel", box).forEach(function (x) { x.classList.remove("sel"); });
    if (same) box.removeAttribute("data-day"); else { box.setAttribute("data-day", d); b.classList.add("sel"); }
    dayLabel(box, same ? "" : d);
    refresh(box);
    var list = box.querySelector("[data-lv-list]");
    if (!same && list && list.getBoundingClientRect().top > window.innerHeight * 0.7) list.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }
  function dayLabel(box, d) {
    var l = box.querySelector("[data-lv-daylabel]");
    if (!l) return;
    if (!d) { l.hidden = true; return; }
    var tx = texts(box), p = d.split("-");
    var words = new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])));
    l.textContent = fill(tx.day || "{d}", { d: words }); l.hidden = false;
  }

  // ---- tabs --------------------------------------------------------------------------------------------------------------
  function showTab(tab) {
    var list = tab.parentNode, box = list.parentNode, i = tab.getAttribute("data-lv-tab");
    $$("[data-lv-tab]", list).forEach(function (b) { b.setAttribute("aria-selected", String(b === tab)); b.tabIndex = b === tab ? 0 : -1; });
    $$(":scope > [data-lv-panel]", box).forEach(function (p) { p.hidden = p.getAttribute("data-lv-panel") !== i; });
  }
  function showCls(b) {
    var panel = b.closest("[data-lv-panel]") || boxOf(b), j = b.getAttribute("data-lv-cls");
    $$("[data-lv-cls]", b.parentNode).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    $$("[data-lv-clsbox]", panel).forEach(function (x) { x.hidden = x.getAttribute("data-lv-clsbox") !== j; });
  }

  // ---- the locators: a marker, its list button, its sheet or card ------------------------------------------------------
  function locate(box, id, from) {
    var sheets = $$(".lv-sheets [data-lv-sheet]", box);
    $$(".lv-mk.on", box).forEach(function (m) { m.classList.remove("on"); });
    $$('.lv-mk[data-id="' + cssEsc(id) + '"]', box).forEach(function (m) { m.classList.add("on"); });
    $$("[data-lv-pick]", box).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lv-pick") === id)); });
    if (sheets.length) {
      sheets.forEach(function (s) { s.hidden = s.getAttribute("data-lv-sheet") !== id; });
      var sh = sheets.find(function (s) { return !s.hidden; });
      if (sh && from !== "card" && window.innerWidth < 900) sh.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
      return;
    }
    $$("[data-lv-sheet]", box).forEach(function (c) { c.classList.toggle("on", c.getAttribute("data-lv-sheet") === id); });
    var card = box.querySelector('[data-lv-sheet="' + cssEsc(id) + '"]');
    if (card && from === "map") card.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }
  function hover(e, on) {
    var t = e.target.closest && e.target.closest(".lv-mk[data-id], [data-lv='locator'] [data-lv-sheet], [data-lv-pick]");
    if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
    var box = t.closest("[data-lv='locator']");
    if (!box) return;
    var id = t.getAttribute("data-id") || t.getAttribute("data-lv-sheet") || t.getAttribute("data-lv-pick");
    $$('.lv-mk[data-id="' + cssEsc(id) + '"], [data-lv-sheet="' + cssEsc(id) + '"]:not(.lv-sheet), [data-lv-pick="' + cssEsc(id) + '"]', box)
      .forEach(function (x) { x.classList.toggle("hl", on); });
  }
  document.addEventListener("mouseover", function (e) { hover(e, true); });
  document.addEventListener("mouseout", function (e) { hover(e, false); });
  document.addEventListener("focusin", function (e) { if (e.target.closest && e.target.closest(".lv-mk")) hover(e, true); });
  document.addEventListener("focusout", function (e) { if (e.target.closest && e.target.closest(".lv-mk")) hover(e, false); });

  function findClub(sel) {
    var box = boxOf(sel), opt = sel.selectedOptions[0], out = box.querySelector("[data-lv-found]");
    if (!opt || !opt.value) { if (out) out.textContent = ""; return; }
    var x = +opt.getAttribute("data-x"), y = +opt.getAttribute("data-y"), best = null, bd = Infinity;
    $$(".lv-club[data-x]", box).forEach(function (c) {
      var d = Math.hypot(+c.getAttribute("data-x") - x, +c.getAttribute("data-y") - y);
      if (d < bd) { bd = d; best = c; }
    });
    if (!best) return;
    var name = best.querySelector("h3"), town = best.querySelector(".lv-club-h .lv-small");
    if (out) out.textContent = fill(out.getAttribute("data-tpl"), { club: name ? name.textContent : "", town: town ? town.textContent.trim() : "" });
    locate(box, best.getAttribute("data-lv-sheet"), "map");
  }

  // ---- « Je viens » ----------------------------------------------------------------------------------------------------
  function whoUpdate(btn, delta, me) {
    var box = btn.closest("[data-lv-tr], .lv-nu-c") || btn.parentNode;
    var who = box.querySelector("[data-lv-who]");
    if (!who) return;
    var tx = texts(btn), n = Math.max(0, (+who.getAttribute("data-count") || 0) + delta);
    who.setAttribute("data-count", n);
    var names = []; try { names = JSON.parse(who.getAttribute("data-names") || "[]"); } catch (e) { /* none */ }
    if (me) names = [tx.you || "—"].concat(names);
    var cnt = who.querySelector(".lv-cnt");
    if (cnt) cnt.textContent = fill(n === 1 || (lang === "fr" && n === 0) ? tx.one : tx.other, { n: n });
    var faces = who.querySelector(".lv-faces");
    if (me) {
      if (!faces) { faces = document.createElement("span"); faces.className = "lv-faces"; faces.setAttribute("aria-hidden", "true"); cnt.after(faces); }
      var i = document.createElement("i"); i.className = "lv-me"; i.textContent = (tx.you || "?").charAt(0).toUpperCase(); faces.prepend(i);
    } else { var m = who.querySelector(".lv-me"); if (m) m.remove(); }
    var nm = who.querySelector(".lv-names");
    if (nm && me) nm.textContent = (tx.you || "") + ", " + nm.textContent;
    else if (nm && tx.you && nm.textContent.indexOf(tx.you + ", ") === 0) nm.textContent = nm.textContent.slice(tx.you.length + 2);
  }
  function setJoined(btn, on) {
    var tx = texts(btn);
    btn.setAttribute("aria-pressed", String(on));
    btn.innerHTML = on ? '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l4.5 4.5 10.5-10.5"/></svg>' : "";
    btn.appendChild(document.createTextNode(on ? tx.joined : (btn.getAttribute("data-label") || tx.join)));
  }
  function visitorKey() {
    var k = store.get("ocn.ct.key", "");
    if (!/^[A-Za-z0-9]{16,64}$/.test(k)) {
      var a = new Uint8Array(32); (window.crypto || window.msCrypto).getRandomValues(a);
      k = Array.prototype.map.call(a, function (b) { return "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]; }).join("");
      store.set("ocn.ct.key", k);
    }
    return k;
  }
  function onJoin(btn) {
    var ev = btn.getAttribute("data-lv-join"), on = btn.getAttribute("aria-pressed") === "true", tx = texts(btn);
    if (DEMO) {
      setJoined(btn, !on); whoUpdate(btn, on ? -1 : 1, !on);
      toast(on ? tx.left : tx.ok); return;
    }
    if (on) {
      var pid = store.get("ocn.site.joined." + ev, "");
      if (!pid) { location.href = "/#/entrainements?e=" + encodeURIComponent(ev); return; }
      api(ev, "leave", { pid: pid }).then(function () { store.set("ocn.site.joined." + ev, ""); setJoined(btn, false); whoUpdate(btn, -1, false); toast(tx.left); })
        .catch(function () { toast(tx.err); });
      return;
    }
    var host = btn.parentNode, form = host.querySelector(".lv-joinform");
    if (form) { form.remove(); return; }
    var who = store.get("ocn.ct.who", {}) || {};
    form = document.createElement("form");
    form.className = "lv-joinform";
    form.innerHTML = '<input name="name" maxlength="64" required autocomplete="name"><input name="club" maxlength="80">'
      + '<p class="lv-acts"><button class="lv-btn lv-btn-sm lv-btn-accent" type="submit"></button><button class="lv-btn lv-btn-sm lv-btn-ghost" type="button" data-lv-cancel></button></p><p class="lv-msg" role="status"></p>';
    form.name.placeholder = tx.name || ""; form.name.setAttribute("aria-label", tx.name || ""); form.name.value = who.name || "";
    form.club.placeholder = tx.club || ""; form.club.setAttribute("aria-label", tx.club || ""); form.club.value = who.club || "";
    form.querySelector("[type=submit]").textContent = tx.send || "OK";
    form.querySelector("[data-lv-cancel]").textContent = tx.cancel || "×";
    btn.after(form); form.name.focus();
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = form.querySelector(".lv-msg"), name = form.name.value.trim(), club = form.club.value.trim();
      msg.classList.add("bad");
      if (name.split(/\s+/).filter(Boolean).length < 2) { msg.textContent = tx.fullname; form.name.focus(); return; }
      var sb = form.querySelector("[type=submit]"); sb.disabled = true;
      api(ev, "join", { name: name, club: club, note: "" }).then(function (j) {
        store.set("ocn.ct.who", { name: name, club: club });
        var mine = j && j.session && (j.session.people || []).filter(function (p) { return p.name === name && p.mine !== false; });
        if (mine && mine.length && mine[0].id) store.set("ocn.site.joined." + ev, mine[0].id);
        form.remove(); setJoined(btn, true); whoUpdate(btn, 1, true); toast(tx.ok);
      }).catch(function (err) {
        sb.disabled = false;
        var c = err && err.code;
        if (c === "guest" || c === "forbidden" || c === "key") {
          msg.innerHTML = ""; var a = document.createElement("a"); a.href = "/#/entrainements?e=" + encodeURIComponent(ev); a.textContent = tx.guest; msg.appendChild(a);
        } else msg.textContent = c === "fullname" ? tx.fullname : c === "already" ? tx.already : tx.err;
      });
    });
  }
  function api(ev, what, body) {
    var headers = { "Content-Type": "application/json" };
    try { headers["X-Training-Key"] = visitorKey(); } catch (e) { /* no crypto: the server answers « key » */ }
    return fetch("/api/trainings/" + encodeURIComponent(ev) + "/" + what, { method: "POST", credentials: "same-origin", headers: headers, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) { var e = new Error(j.error || r.status); e.code = j.error || String(r.status); throw e; }
          return j;
        });
      });
  }

  // ---- committees: equipment, training courses --------------------------------------------------------------------------
  function pickCell(cell) {
    var box = boxOf(cell), form = box.querySelector("[data-lv-gearform]");
    $$(".lv-cell.sel", box).forEach(function (x) { x.classList.remove("sel"); });
    cell.classList.add("sel");
    if (!form) return;
    form.item.value = cell.getAttribute("data-item"); form.week.value = cell.getAttribute("data-week");
    form.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
    form.club.focus();
  }
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.matches("[data-lv-gearform]")) {
      e.preventDefault();
      var out = f.querySelector(".lv-form-out");
      out.classList.remove("bad"); out.hidden = false;
      if (!DEMO) { out.textContent = f.getAttribute("data-real"); return; }
      var box = boxOf(f), cell = box.querySelector('[data-lv-cell][data-item="' + cssEsc(f.item.value) + '"][data-week="' + cssEsc(f.week.value) + '"]');
      if (!cell) { out.classList.add("bad"); out.textContent = f.getAttribute("data-busy"); return; }
      var span = document.createElement("span"); span.className = "lv-cell taken"; span.textContent = f.club.value.trim().slice(0, 8);
      cell.replaceWith(span); out.textContent = f.getAttribute("data-ok");
    } else if (f.matches("[data-lv-fmform]")) {
      e.preventDefault();
      var o = f.querySelector(".lv-form-out"); o.hidden = false;
      if (!DEMO) { o.textContent = f.closest("[data-real]").getAttribute("data-real"); return; }
      var fm = f.closest(".lv-fm"), tk = fm.querySelector("[data-lv-taken]");
      if (tk) {
        tk.textContent = +tk.textContent + 1;
        var m = fm.querySelector(".lv-meter i"), all = +(tk.parentNode.textContent.match(/\/(\d+)/) || [0, 0])[1];
        if (m && all) m.style.width = Math.min(100, Math.round(+tk.textContent / all * 100)) + "%";
      }
      o.textContent = f.getAttribute("data-ok");
      f.querySelector("[type=submit]").disabled = true;
    }
  });

  // ---- event sites: volunteers ----------------------------------------------------------------------------------------
  function onVolunteer(b) {
    var box = boxOf(b);
    if (!DEMO) { toast(box.getAttribute("data-real")); return; }
    var on = b.getAttribute("aria-pressed") !== "true", h = +b.getAttribute("data-have") + (on ? 1 : -1), n = +b.getAttribute("data-need");
    b.setAttribute("aria-pressed", String(on)); b.setAttribute("data-have", h);
    b.querySelector("[data-lv-have]").textContent = h;
    b.querySelector(".lv-meter i").style.width = Math.round(Math.min(1, h / n) * 100) + "%";
    b.querySelector(".lv-cell-a").textContent = on ? box.getAttribute("data-me") : b.getAttribute("data-label-me") || b.querySelector(".lv-cell-a").getAttribute("data-was") || b.querySelector(".lv-cell-a").textContent;
    var miss = box.querySelector("[data-lv-missing]");
    if (miss) miss.textContent = Math.max(0, +miss.textContent.replace(/\D/g, "") + (on ? -1 : 1));
    if (on) toast(box.getAttribute("data-ok"));
  }
  $$("[data-lv-vol] .lv-cell-a").forEach(function (a) { a.setAttribute("data-was", a.textContent); });

  // ---- the live blocks, ticking on a demo site ------------------------------------------------------------------------
  var pad = function (n) { return String(n).padStart(2, "0"); };
  function parseT(s) { var p = String(s || "").split(":").map(Number); if (p.some(isNaN) || p.length < 2) return null; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
  function fmtT(v) { var h = Math.floor(v / 3600), m = Math.floor(v % 3600 / 60), s = v % 60; return (h ? h + ":" + pad(m) : m) + ":" + pad(s); }
  function tickLive(box) {
    var clk = box.querySelector("[data-lv-clock]"), c = parseT(clk && clk.textContent);
    if (c == null) return;
    var labels = {}; try { labels = JSON.parse(box.getAttribute("data-labels") || "{}"); } catch (e) { /* none */ }
    var tick = 0;
    setInterval(function () {
      tick++; c++;
      clk.textContent = pad(Math.floor(c / 3600) % 24) + ":" + pad(Math.floor(c % 3600 / 60)) + ":" + pad(c % 60);
      var out = $$("[data-lv-runner][data-state='out']", box);
      out.forEach(function (r) { var td = r.querySelector("[data-lv-t]"), v = parseT(td.textContent); if (v != null) td.textContent = fmtT(v + 1); });
      if (tick % 9 === 4 && out.length) pass(out[Math.floor(Math.random() * out.length)], labels.radio, false);
      if (tick % 23 === 0 && out.length) pass(out[0], labels.finish, true);
      if (tick % 31 === 0) {
        var w = box.querySelector("[data-lv-runner][data-state='wait']");
        if (w) { setState(w, "out", labels.out); w.querySelector("[data-lv-t]").textContent = "0:00"; bump(box, "[data-lv-out]", 1); }
      }
    }, 1000);
    function pass(r, where, finish) {
      var now = clk.textContent, name = r.querySelector("td b").textContent;
      var li = document.createElement("li"); li.className = "fresh";
      li.innerHTML = '<span class="num"></span><b></b><span></span>';
      li.children[0].textContent = now; li.children[1].textContent = name; li.children[2].textContent = where || "";
      var feed = box.querySelector("[data-lv-feed]");
      $$(".fresh", feed).forEach(function (x) { x.classList.remove("fresh"); });
      feed.prepend(li);
      while (feed.children.length > 8) feed.lastChild.remove();
      r.classList.remove("lv-flash"); void r.offsetWidth; r.classList.add("lv-flash");
      if (finish) {
        setState(r, "done", labels.done);
        r.querySelector("[data-lv-at]").textContent = now.slice(0, 5);
        bump(box, "[data-lv-out]", -1); bump(box, "[data-lv-done]", 1);
        var body = r.parentNode; body.prepend(r);
      }
    }
  }
  function setState(r, st, label) {
    r.setAttribute("data-state", st);
    var b = r.querySelector(".lv-rs"); b.className = "lv-rs rs-" + st;
    b.innerHTML = st === "out" ? '<i class="lv-pulse"></i>' : ""; b.appendChild(document.createTextNode(label || st));
  }
  function bump(box, sel, d) { var e = box.querySelector(sel); if (e) e.textContent = Math.max(0, (+e.textContent || 0) + d); }

  // ---- start ----------------------------------------------------------------------------------------------------------
  function start() {
    $$("[data-lv='agenda'][data-view='month']").forEach(initAgenda);
    $$("[data-lv-tab]").forEach(function (b) { b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1; });
    if (DEMO) $$("[data-lv='live']").forEach(tickLive);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

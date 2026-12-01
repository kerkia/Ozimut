/* docs/sites/design.md — the public club site's script. Plain script, no modules, no dependency.
   window.OzSite is defined first: live.js and members.js (loaded after this file, deferred) use it.
     OzSite.data          the page's <script id="site-data"> (state, demo flags, live data, texts)
     OzSite.on(evt, fn)   listen to the site's events: "ready", "state", "structure"; OzSite.emit(evt, detail)
     OzSite.toast(msg)    a short message at the window's bottom
     OzSite.qs(sel, root) / OzSite.qsa(sel, root)
     OzSite.state         { theme: "light"|"dark"|null, structure: bool }
     OzSite.t(key)        one of the few texts the page carries (data.texts)
     OzSite.link(url)     a site address with the demo's ?etat= / ?vue= / ?lang= kept
   Data attributes it drives: [data-menu] [data-theme-toggle] [data-lightbox="<group>"] (+ data-caption)
   [data-tabs="<id>"] (role=tab buttons with aria-controls) [data-filter="<group>"] (chips, value in data-value; items
   carry data-<group>="v1 v2" and are hidden when they do not match; "*" shows all) [data-countdown="<iso>"] [data-contact]
   [data-embed] (video) [data-amap] (locator map: markers [data-mk] and legend items) [data-structure] (demo bar). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var data = {};
  try { var el = doc.getElementById("site-data"); if (el) data = JSON.parse(el.textContent || "{}"); } catch (e) { data = {}; }
  var handlers = {};
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };
  var OzSite = window.OzSite = {
    data: data,
    state: { theme: store.get("ozsite.theme"), structure: false },
    on: function (evt, fn) { (handlers[evt] = handlers[evt] || []).push(fn); },
    emit: function (evt, detail) { (handlers[evt] || []).forEach(function (fn) { try { fn(detail); } catch (e) { setTimeout(function () { throw e; }); } }); },
    qs: function (sel, r) { return (r || doc).querySelector(sel); },
    qsa: function (sel, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(sel)); },
    t: function (k) { return (data.texts && data.texts[k]) || k; },
    toast: function (msg, ms) {
      var old = doc.querySelector(".oz-toast"); if (old) old.remove();
      var n = doc.createElement("div"); n.className = "oz-toast"; n.setAttribute("role", "status"); n.textContent = msg;
      doc.body.appendChild(n);
      setTimeout(function () { n.remove(); }, ms || 3200);
    },
    link: function (url) {
      if (!data.keep || !url || /^(https?:|mailto:|#)/.test(url)) return url;
      return url + (url.indexOf("?") < 0 ? "?" : "&") + data.keep;
    },
  };
  var $ = OzSite.qs, $$ = OzSite.qsa;

  /* ---- header: height, menu, sticky shadow ------------------------------------------------------------------- */
  var hd = $("[data-header]");
  function measure() {
    if (!hd) return;
    root.style.setProperty("--hd-h", Math.round(hd.getBoundingClientRect().bottom > 0 ? hd.getBoundingClientRect().height : 68) + "px");
    var db = $("[data-demobar]"); if (db) root.style.setProperty("--db-h", db.offsetHeight + "px");
  }
  measure();
  window.addEventListener("resize", measure);
  var burger = $("[data-menu]");
  function closeMenu() {
    if (!hd || !hd.classList.contains("nav-open")) return;
    hd.classList.remove("nav-open"); doc.body.classList.remove("nav-lock");
    if (burger) burger.setAttribute("aria-expanded", "false");
  }
  if (burger && hd) {
    burger.addEventListener("click", function () {
      var open = !hd.classList.contains("nav-open");
      measure();
      hd.classList.toggle("nav-open", open); doc.body.classList.toggle("nav-lock", open);
      burger.setAttribute("aria-expanded", String(open));
      if (open) { var a = $("#site-nav a"); if (a) a.focus(); }
    });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (hd.classList.contains("nav-open")) { closeMenu(); burger.focus(); } } });
    $$("#site-nav a").forEach(function (a) { a.addEventListener("click", closeMenu); });
  }

  /* ---- an image that does not load gives way to the themed placeholder: never a broken image --------------- */
  function broken(img) { var ph = img.closest && img.closest(".ph"); if (ph) { ph.classList.add("ph-broken"); img.parentNode.removeChild(img); } else img.style.visibility = "hidden"; }
  doc.addEventListener("error", function (e) { if (e.target && e.target.tagName === "IMG") broken(e.target); }, true);
  $$("img").forEach(function (im) { if (im.complete && !im.naturalWidth && im.getAttribute("src")) broken(im); });

  /* ---- light / dark ------------------------------------------------------------------------------------------- */
  function systemDark() { return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function currentDark() {
    var t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    var mode = root.getAttribute("data-mode");
    return mode === "dark" || (mode !== "light" && systemDark());
  }
  $$("[data-theme-toggle]").forEach(function (b) {
    b.setAttribute("aria-pressed", String(currentDark()));
    b.addEventListener("click", function () {
      var dark = !currentDark();
      root.setAttribute("data-theme", dark ? "dark" : "light");
      store.set("ozsite.theme", dark ? "dark" : "light");
      OzSite.state.theme = dark ? "dark" : "light";
      b.setAttribute("aria-pressed", String(dark));
      OzSite.emit("theme", OzSite.state.theme);
    });
  });

  /* ---- the demo bar: structure, state, member view ------------------------------------------------------------ */
  var sb = $("[data-structure]");
  if (sb) {
    var on = store.get("ozsite.structure") === "1";
    var setS = function (v, say) {
      root.classList.toggle("show-structure", v); sb.setAttribute("aria-pressed", String(v));
      OzSite.state.structure = v; store.set("ozsite.structure", v ? "1" : null);
      if (v && say) OzSite.toast(OzSite.t("core.demo.structureOn"), 4800);
      OzSite.emit("structure", v);
    };
    setS(on, false);
    sb.addEventListener("click", function () { setS(!OzSite.state.structure, true); });
  }
  // on demo sites, the simulated state and view follow every link of the site
  if (data.demo && data.keep && data.base) {
    $$('a[href^="' + data.base + '"]').forEach(function (a) {
      if (a.closest("[data-demobar]") || a.closest(".langs")) return;
      var h = a.getAttribute("href");
      if (!/[?&](etat|vue)=/.test(h)) a.setAttribute("href", OzSite.link(h.replace(/[?&]lang=[a-z]{2}/, "")));
    });
  }

  /* ---- tabs ------------------------------------------------------------------------------------------------------ */
  $$("[data-tabs]").forEach(function (list) {
    var tabs = $$("[role=tab]", list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var sel = t === tab; t.setAttribute("aria-selected", String(sel)); t.tabIndex = sel ? 0 : -1;
        var p = doc.getElementById(t.getAttribute("aria-controls")); if (p) p.hidden = !sel;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, j = k === "ArrowRight" ? i + 1 : k === "ArrowLeft" ? i - 1 : k === "Home" ? 0 : k === "End" ? tabs.length - 1 : -1;
        if (j < 0 && k !== "ArrowLeft") return;
        e.preventDefault(); select(tabs[(j + tabs.length) % tabs.length], true);
      });
    });
  });

  /* ---- filters: chips [data-filter=g][data-value=v] over items [data-g="v1 v2"] -------------------------------- */
  $$("[data-filter]").forEach(function (box) {
    var g = box.getAttribute("data-filter");
    var scope = box.closest(".b") || doc;
    var chips = $$("[data-value]", box);
    function apply(v) {
      chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c.getAttribute("data-value") === v)); });
      var shown = 0;
      $$("[data-" + g + "]", scope).forEach(function (it) {
        if (it === box || box.contains(it)) return;
        var ok = v === "*" || (" " + it.getAttribute("data-" + g) + " ").indexOf(" " + v + " ") >= 0;
        it.hidden = !ok; if (ok) shown++;
      });
      var none = $("[data-filter-empty=" + g + "]", scope); if (none) none.hidden = shown > 0;
      OzSite.emit("filter", { group: g, value: v, shown: shown });
    }
    chips.forEach(function (c) {
      if (c.tagName === "SELECT") { c.addEventListener("change", function () { apply(c.value); }); return; }
      c.addEventListener("click", function () { apply(c.getAttribute("data-value")); });
    });
    var start = chips.filter(function (c) { return c.getAttribute("aria-pressed") === "true"; })[0];
    if (start) apply(start.getAttribute("data-value"));
  });

  /* ---- lightbox ------------------------------------------------------------------------------------------------ */
  var lb = null, lbItems = [], lbAt = 0, lbBack = null;
  function lbShow(i) {
    lbAt = (i + lbItems.length) % lbItems.length;
    var a = lbItems[lbAt];
    lb.querySelector("img").src = a.getAttribute("href");
    lb.querySelector("img").alt = (a.querySelector("img") || {}).alt || "";
    lb.querySelector(".lb-cap").textContent = a.getAttribute("data-caption") || "";
  }
  function lbClose() { if (!lb) return; lb.remove(); lb = null; doc.body.style.overflow = ""; if (lbBack) lbBack.focus(); }
  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-lightbox]");
    if (!a || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    lbItems = $$('a[data-lightbox="' + a.getAttribute("data-lightbox") + '"]'); lbBack = a;
    lb = doc.createElement("div"); lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true");
    var svg = function (d) { return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    lb.innerHTML = '<img alt=""><p class="lb-cap"></p>'
      + '<button type="button" class="lb-close" aria-label="' + OzSite.t("core.close") + '">' + svg("M6 6l12 12M18 6L6 18") + "</button>"
      + (lbItems.length > 1 ? '<button type="button" class="lb-prev" aria-label="' + OzSite.t("core.prev") + '">' + svg("M15 6l-6 6 6 6") + "</button>"
        + '<button type="button" class="lb-next" aria-label="' + OzSite.t("core.next") + '">' + svg("M9 6l6 6-6 6") + "</button>" : "");
    doc.body.appendChild(lb); doc.body.style.overflow = "hidden";
    lb.querySelector(".lb-close").addEventListener("click", lbClose);
    var p = lb.querySelector(".lb-prev"), n = lb.querySelector(".lb-next");
    if (p) p.addEventListener("click", function () { lbShow(lbAt - 1); });
    if (n) n.addEventListener("click", function () { lbShow(lbAt + 1); });
    lb.addEventListener("click", function (ev) { if (ev.target === lb) lbClose(); });
    lbShow(lbItems.indexOf(a));
    lb.querySelector(".lb-close").focus();
  });
  doc.addEventListener("keydown", function (e) {
    if (!lb) return;
    if (e.key === "Escape") lbClose();
    else if (e.key === "ArrowLeft") lbShow(lbAt - 1);
    else if (e.key === "ArrowRight") lbShow(lbAt + 1);
    else if (e.key === "Tab") { var f = $$("button", lb); if (f.length) { e.preventDefault(); var i = f.indexOf(doc.activeElement); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }
  });

  /* ---- video: the player only when asked -------------------------------------------------------------------- */
  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-embed]");
    if (!a) return;
    e.preventDefault();
    var f = doc.createElement("iframe");
    f.src = a.getAttribute("data-embed"); f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
    f.title = a.getAttribute("aria-label") || "";
    a.replaceWith(f);
  });

  /* ---- countdowns -------------------------------------------------------------------------------------------- */
  var cds = $$("[data-countdown]");
  if (cds.length) {
    var tick = function () {
      cds.forEach(function (c) {
        var left = Math.max(0, Math.floor((Date.parse(c.getAttribute("data-countdown")) - Date.now()) / 1000));
        var cells = $(".cd-cells", c), done = $(".cd-done", c);
        if (!left) { if (cells) cells.hidden = true; if (done) done.hidden = false; return; }
        var v = { d: Math.floor(left / 86400), h: Math.floor(left % 86400 / 3600), m: Math.floor(left % 3600 / 60), s: left % 60 };
        $$("[data-cd]", c).forEach(function (b) { var k = b.getAttribute("data-cd"); b.textContent = (v[k] < 10 ? "0" : "") + v[k]; });
      });
    };
    tick(); setInterval(tick, 1000);
  }

  /* ---- locator maps: a marker and its legend item light together --------------------------------------------- */
  $$("[data-amap]").forEach(function (m) {
    function set(i, on) { $$('[data-mk="' + i + '"]', m).forEach(function (x) { x.classList.toggle("on", on); }); }
    $$("[data-mk]", m).forEach(function (x) {
      var i = x.getAttribute("data-mk");
      x.addEventListener("mouseenter", function () { set(i, true); });
      x.addEventListener("mouseleave", function () { set(i, false); });
      x.addEventListener("focus", function () { set(i, true); });
      x.addEventListener("blur", function () { set(i, false); });
    });
  });

  /* ---- the contact form -------------------------------------------------------------------------------------- */
  $$("form[data-contact]").forEach(function (f) {
    var msg = $(".form-msg", f);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      var say = function (k, ok) { if (msg) { msg.textContent = OzSite.t(k); msg.className = "form-msg " + (ok ? "ok" : "err"); } };
      // a demo site, or a private preview (data-demo="preview"): nothing is sent
      if (f.hasAttribute("data-demo")) { say(f.getAttribute("data-demo") === "preview" ? "core.contact.preview" : "core.contact.demo", true); f.classList.add("sent"); return; }
      var body = {};
      new FormData(f).forEach(function (v, k) { body[k] = v; });
      if (body.website) return;                                   // a robot filled the hidden field
      body.lang = data.lang;
      var btn = $("button[type=submit]", f); if (btn) btn.disabled = true;
      fetch(f.getAttribute("action") || "/api/sites/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" })
        .then(function (r) { if (!r.ok) throw new Error(String(r.status)); say("core.contact.sent", true); f.classList.add("sent"); })
        .catch(function () { say("core.contact.error", false); if (btn) btn.disabled = false; if (window.turnstile) try { window.turnstile.reset(); } catch (x) { /* none */ } });
    });
  });

  /* ---- copy buttons: [data-copy="text"] ------------------------------------------------------------------------- */
  doc.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-copy]");
    if (!b || !navigator.clipboard) return;
    navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function () { OzSite.toast(OzSite.t("core.copied"), 1600); });
  });

  OzSite.emit("ready", data);
})();

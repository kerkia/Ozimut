/* docs/sites/design.md « Shop » — the club's shop on its public site, in the browser. Plain script, no modules, after site.js.
   It reads the block's data (.shop-data[data-shop]: the catalogue with its pictures' addresses, the texts, the site's flags)
   and draws: a product's window (pictures, variant, quantity), the basket (a drawer, kept in localStorage per site), the
   checkout (hand-over, contact, remark, consent; an account's own name and address, or a visitor's with Turnstile when the
   club takes visitors' orders), the confirmation with the order's number, and « Mes commandes » for a signed-in buyer.
   Prices shown are the catalogue's; the server prices the order again from its own catalogue (api/clubshop).
   A demo site, a private preview and the builder's preview send nothing: the confirmation says so. */
(function () {
  "use strict";
  var doc = document;
  var root = doc.querySelector("[data-shop-root]");
  if (!root) return;
  var D = {};
  try { D = JSON.parse(root.querySelector(".shop-data").getAttribute("data-shop") || "{}"); } catch (e) { return; }
  var shop = D.shop || { products: [] };
  var LOC = { fr: "fr-FR", en: "en-GB", de: "de-DE", es: "es-ES" }[D.lang] || "fr-FR";
  var offline = D.demo || D.preview || D.builder || !D.org;
  var me = { signedIn: !!(D.demo && D.member), member: !!D.member, name: "", email: "" };
  if (D.demo && D.member && shop.demoMe) { me.name = shop.demoMe.name || ""; me.email = shop.demoMe.email || ""; }
  var KEY = "ozshop." + (D.site || "site");
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
    set: function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  function T(k, v) {
    var s = (D.texts && D.texts[k]) || k;
    if (v) s = s.replace(/\{(\w+)\}/g, function (m, x) { return v[x] == null ? m : String(v[x]); });
    return s;
  }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(c) {
    var n = (Number(c) || 0) / 100;
    try { return new Intl.NumberFormat(LOC, { style: "currency", currency: "EUR", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); }
    catch (e) { return n.toFixed(2) + " €"; }
  }
  function paras(s) { return s ? String(s).split(/\n\s*\n/).map(function (p) { return "<p>" + h(p.trim()).replace(/\n/g, "<br>") + "</p>"; }).join("") : ""; }
  function toast(m) { if (window.OzSite) window.OzSite.toast(m); }
  function day(d) { try { return new Date(d + "T12:00:00Z").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return d; } }
  var ICON = {
    x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    minus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    cart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.5l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6.3"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>',
    check: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>',
  };

  // ---- the catalogue -------------------------------------------------------------------------------------------------------
  function prod(id) { return (shop.products || []).filter(function (p) { return p.id === id; })[0] || null; }
  function variant(p, vid) { return p && p.variants ? p.variants.filter(function (v) { return v.id === vid; })[0] || null : null; }
  function unit(p, v) { return v && v.price != null ? v.price : p.price; }
  function leftOf(p, v) { var x = v ? v.left : (p.variants && p.variants.length ? null : p.left); return typeof x === "number" ? x : null; }
  function mayOrder(p) { return !p.members || me.member; }

  // ---- the basket ---------------------------------------------------------------------------------------------------------
  var cart = [];
  function loadCart() {
    var c = store.get(KEY);
    cart = (Array.isArray(c) ? c : []).filter(function (l) {
      var p = prod(l.p);
      if (!p) return false;
      if (p.variants && p.variants.length) return !!variant(p, l.v);
      return !l.v;
    }).map(function (l) { return { p: l.p, v: l.v || "", q: Math.max(1, Math.min(99, Math.round(l.q) || 1)) }; });
  }
  function saveCart() { store.set(KEY, cart.length ? cart : null); counts(); }
  function total() { return cart.reduce(function (s, l) { var p = prod(l.p); return s + (p ? unit(p, variant(p, l.v)) * l.q : 0); }, 0); }
  function qtyIn(pid, vid) { return cart.reduce(function (s, l) { return s + (l.p === pid && (l.v || "") === (vid || "") ? l.q : 0); }, 0); }
  var floatBtn = null;
  function counts() {
    var n = cart.reduce(function (s, l) { return s + l.q; }, 0);
    Array.prototype.forEach.call(doc.querySelectorAll("[data-shop-count]"), function (x) { x.textContent = String(n); x.classList.toggle("on", n > 0); });
    if (!floatBtn) {
      floatBtn = doc.createElement("button");
      floatBtn.type = "button"; floatBtn.className = "shop-float"; floatBtn.setAttribute("data-shop-cart", "");
      doc.body.appendChild(floatBtn);
    }
    floatBtn.innerHTML = ICON.cart + '<span class="shop-float-n">' + n + "</span><span class=\"shop-float-t\">" + h(money(total())) + "</span>";
    floatBtn.setAttribute("aria-label", T("shop.cart.title") + " · " + n);
    floatBtn.hidden = n === 0;
  }

  // ---- windows: one overlay at a time ---------------------------------------------------------------------------------------
  var ov = null, back = null;
  function close() {
    if (!ov) return;
    ov.remove(); ov = null; doc.body.classList.remove("shop-lock");
    if (back && back.focus) back.focus();
  }
  function open(cls, html) {
    if (ov) { ov.remove(); ov = null; } else back = doc.activeElement;
    var tst = doc.querySelector(".oz-toast"); if (tst && cls === "shop-ov-drawer") tst.remove();   // (it would cover the drawer's button)
    ov = doc.createElement("div");
    ov.className = "shop-ov " + cls;
    ov.innerHTML = html;
    doc.body.appendChild(ov); doc.body.classList.add("shop-lock");
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    Array.prototype.forEach.call(ov.querySelectorAll("[data-x]"), function (b) { b.addEventListener("click", close); });
    var f = ov.querySelector("[data-focus]") || ov.querySelector("button, input, select, textarea");
    if (f) f.focus();
    return ov;
  }
  doc.addEventListener("keydown", function (e) {
    if (!ov) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "Tab") {
      var f = Array.prototype.filter.call(ov.querySelectorAll("button, input, select, textarea, a[href]"), function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return;
      var i = f.indexOf(doc.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });

  // ---- a product's window ------------------------------------------------------------------------------------------------------
  function productWin(id) {
    var p = prod(id);
    if (!p) return;
    var vs = p.variants || [];
    var cur = { v: "", q: 1, img: 0 };
    var firstOk = vs.filter(function (v) { return v.left !== 0; })[0];
    if (vs.length) cur.v = firstOk ? firstOk.id : "";
    var imgs = p.images || [];
    var w = open("shop-ov-dlg", '<div class="shop-dlg" role="dialog" aria-modal="true" aria-labelledby="shop-dlg-t">'
      + '<button type="button" class="shop-x" data-x aria-label="' + h(T("shop.close")) + '">' + ICON.x + "</button>"
      + '<div class="shop-gal"><span class="ph shop-main">' + (imgs[0] ? '<img src="' + h(imgs[0]) + '" alt="">' : "") + "</span>"
      + (imgs.length > 1 ? '<div class="shop-thumbs">' + imgs.map(function (u, i) { return '<button type="button" data-img="' + i + '" aria-pressed="' + (i === 0) + '"><img src="' + h(u) + '" alt=""></button>'; }).join("") + "</div>" : "")
      + "</div><div class=\"shop-info\"><h3 id=\"shop-dlg-t\">" + h(p.name) + "</h3>"
      + (p.cat ? '<p class="shop-cat">' + h(p.cat) + "</p>" : "")
      + '<p class="shop-dlg-price" data-price></p>'
      + (p.desc ? '<div class="shop-desc">' + paras(p.desc) + "</div>" : "")
      + (vs.length ? '<fieldset class="shop-vars"><legend>' + h(T("shop.variant")) + '</legend><div class="shop-var-list">'
        + vs.map(function (v) {
          return '<label class="shop-var' + (v.left === 0 ? " is-out" : "") + '"><input type="radio" name="shopvar" value="' + h(v.id) + '"' + (v.left === 0 ? " disabled" : "") + (v.id === cur.v ? " checked" : "") + ">"
            + "<span>" + h(v.label) + (v.price != null && v.price !== p.price ? ' <small>' + h(money(v.price)) + "</small>" : "") + "</span></label>";
        }).join("") + "</div></fieldset>" : "")
      + '<div class="shop-qty" role="group" aria-label="' + h(T("shop.qty")) + '"><span>' + h(T("shop.qty")) + '</span>'
      + '<button type="button" data-q="-1" aria-label="' + h(T("shop.less")) + '">' + ICON.minus + '</button><output data-qv>1</output>'
      + '<button type="button" data-q="1" aria-label="' + h(T("shop.more")) + '">' + ICON.plus + "</button></div>"
      + '<p class="shop-stock" data-stock></p>'
      + '<button type="button" class="btn btn-primary btn-lg shop-add" data-add data-focus>' + h(T("shop.add")) + "</button>"
      + (!mayOrder(p) ? '<p class="shop-note-m">' + h(T("shop.membersOnly")) + "</p>" : "")
      + "</div></div>");
    function sync() {
      var v = variant(p, cur.v), left = leftOf(p, v), have = qtyIn(p.id, cur.v);
      var max = Math.max(0, Math.min(99, (left == null ? 99 : left) - have));
      if (cur.q > max) cur.q = Math.max(1, max);
      w.querySelector("[data-qv]").textContent = String(cur.q);
      w.querySelector("[data-price]").textContent = money(unit(p, v) * cur.q);
      var st = w.querySelector("[data-stock]");
      st.textContent = left === 0 || (vs.length && !v) ? T("shop.soldOut") : left != null && left <= 5 ? T("shop.left", { n: left }) : "";
      w.querySelector("[data-add]").disabled = !mayOrder(p) || max < 1 || (vs.length > 0 && !v) || !shop.open;
      w.querySelector('[data-q="-1"]').disabled = cur.q <= 1;
      w.querySelector('[data-q="1"]').disabled = cur.q >= max;
    }
    Array.prototype.forEach.call(w.querySelectorAll('input[name="shopvar"]'), function (r) { r.addEventListener("change", function () { cur.v = r.value; cur.q = 1; sync(); }); });
    Array.prototype.forEach.call(w.querySelectorAll("[data-q]"), function (b) { b.addEventListener("click", function () { cur.q = Math.max(1, cur.q + Number(b.getAttribute("data-q"))); sync(); }); });
    Array.prototype.forEach.call(w.querySelectorAll("[data-img]"), function (b) {
      b.addEventListener("click", function () {
        var i = Number(b.getAttribute("data-img"));
        w.querySelector(".shop-main").innerHTML = '<img src="' + h(imgs[i]) + '" alt="">';
        Array.prototype.forEach.call(w.querySelectorAll("[data-img]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      });
    });
    w.querySelector("[data-add]").addEventListener("click", function () {
      var found = cart.filter(function (l) { return l.p === p.id && (l.v || "") === cur.v; })[0];
      if (found) found.q = Math.min(99, found.q + cur.q); else cart.push({ p: p.id, v: cur.v, q: cur.q });
      saveCart(); toast(T("shop.added")); close();
    });
    sync();
  }

  // ---- the drawer: basket, checkout, confirmation, my orders --------------------------------------------------------------------
  function drawer(title, body, foot) {
    return open("shop-ov-drawer", '<aside class="shop-drawer" role="dialog" aria-modal="true" aria-labelledby="shop-dr-t">'
      + '<header class="shop-dr-head"><h3 id="shop-dr-t">' + h(title) + '</h3><button type="button" class="shop-x" data-x aria-label="' + h(T("shop.close")) + '">' + ICON.x + "</button></header>"
      + '<div class="shop-dr-body">' + body + "</div>" + (foot ? '<footer class="shop-dr-foot">' + foot + "</footer>" : "") + "</aside>");
  }
  function cartView() {
    if (!cart.length) { drawer(T("shop.cart.title"), '<p class="shop-empty">' + h(T("shop.cart.empty")) + "</p>"); return; }
    var rows = cart.map(function (l, i) {
      var p = prod(l.p), v = variant(p, l.v), left = leftOf(p, v);
      return '<li class="shop-line"><span class="ph shop-line-img">' + (p.images && p.images[0] ? '<img src="' + h(p.images[0]) + '" alt="">' : "") + "</span>"
        + '<div class="shop-line-txt"><b>' + h(p.name) + "</b>" + (v ? "<span>" + h(v.label) + "</span>" : "") + '<span class="muted">' + h(money(unit(p, v))) + "</span></div>"
        + '<div class="shop-qty sm"><button type="button" data-l="' + i + '" data-d="-1" aria-label="' + h(T("shop.less")) + '">' + ICON.minus + "</button><output>" + l.q + "</output>"
        + '<button type="button" data-l="' + i + '" data-d="1" aria-label="' + h(T("shop.more")) + '"' + (left != null && l.q >= left ? " disabled" : "") + ">" + ICON.plus + "</button></div>"
        + '<b class="shop-line-tot">' + h(money(unit(p, v) * l.q)) + '</b><button type="button" class="shop-rm" data-rm="' + i + '">' + h(T("shop.remove")) + "</button></li>";
    }).join("");
    var w = drawer(T("shop.cart.title"), '<ul class="shop-lines">' + rows + "</ul>" + (!shop.open ? '<p class="shop-flag">' + h(T("shop.closed")) + "</p>" : ""),
      '<div class="shop-total"><span>' + h(T("shop.total")) + "</span><b>" + h(money(total())) + "</b></div>"
      + '<button type="button" class="btn btn-primary btn-lg" data-go' + (shop.open ? "" : " disabled") + ">" + h(T("shop.order")) + "</button>");
    Array.prototype.forEach.call(w.querySelectorAll("[data-d]"), function (b) {
      b.addEventListener("click", function () {
        var l = cart[Number(b.getAttribute("data-l"))]; if (!l) return;
        l.q = Math.max(1, Math.min(99, l.q + Number(b.getAttribute("data-d")))); saveCart(); cartView();
      });
    });
    Array.prototype.forEach.call(w.querySelectorAll("[data-rm]"), function (b) { b.addEventListener("click", function () { cart.splice(Number(b.getAttribute("data-rm")), 1); saveCart(); cartView(); }); });
    var go = w.querySelector("[data-go]"); if (go) go.addEventListener("click", checkout);
  }
  function signinLink() {
    return '<a class="btn btn-primary" href="/#/compte" data-signin>' + h(T("shop.signin.go")) + "</a>";
  }
  var widget = null;
  function checkout() {
    var blocked = "";
    if (shop.members && !me.member) blocked = me.signedIn ? T("shop.notMember") : T("shop.signin");
    else if (!me.signedIn && !shop.guests) blocked = T("shop.signin");
    if (blocked) {
      var w0 = drawer(T("shop.checkout"), '<div class="shop-signin"><p>' + h(blocked) + "</p>" + (!me.signedIn ? signinLink() : "") + "</div>",
        '<button type="button" class="btn btn-ghost" data-back>' + h(T("shop.back")) + "</button>");
      w0.querySelector("[data-back]").addEventListener("click", cartView);
      var a = w0.querySelector("[data-signin]");
      if (a) a.addEventListener("click", function () { try { sessionStorage.setItem("ocn.after", location.pathname + location.search); } catch (e) { /* none */ } });
      return;
    }
    var dl = shop.delivery || [];
    var dlHtml = (dl.length || shop.other) ? '<fieldset class="shop-dl"><legend>' + h(T("shop.delivery")) + "</legend>"
      + dl.map(function (d, i) {
        return '<label class="shop-radio"><input type="radio" name="dl" value="' + h(d.id) + '"' + (i === 0 ? " checked" : "") + " required><span><b>" + h(d.label) + "</b>"
          + (d.date ? "<small>" + h(day(d.date)) + "</small>" : "") + (d.note ? "<small>" + h(d.note) + "</small>" : "") + "</span></label>";
      }).join("")
      + (shop.other ? '<label class="shop-radio"><input type="radio" name="dl" value="other"' + (dl.length ? "" : " checked") + "><span><b>" + h(T("shop.delivery.other")) + "</b></span></label>"
        + '<label class="fld shop-other"' + (dl.length ? " hidden" : "") + '><span>' + h(T("shop.delivery.otherText")) + '</span><input name="dltext" maxlength="200"></label>' : "")
      + "</fieldset>" : "";
    var who = me.signedIn
      ? '<p class="shop-as">' + h(T("shop.as", { name: me.name, email: me.email })) + "</p>"
        + '<label class="fld"><span>' + h(T("shop.phone")) + '</span><input name="phone" type="tel" autocomplete="tel" maxlength="30"></label>'
      : '<div class="fld-row"><label class="fld"><span>' + h(T("shop.name")) + '</span><input name="name" autocomplete="name" required maxlength="100"></label>'
        + '<label class="fld"><span>' + h(T("shop.email")) + '</span><input name="email" type="email" autocomplete="email" required maxlength="200"></label></div>'
        + '<label class="fld"><span>' + h(T("shop.phone")) + '</span><input name="phone" type="tel" autocomplete="tel" maxlength="30"></label>';
    var w = drawer(T("shop.checkout"), '<form class="shop-form" novalidate>'
      + '<ul class="shop-sum">' + cart.map(function (l) { var p = prod(l.p), v = variant(p, l.v); return "<li><span>" + l.q + " × " + h(p.name) + (v ? " · " + h(v.label) : "") + "</span><b>" + h(money(unit(p, v) * l.q)) + "</b></li>"; }).join("")
      + '<li class="shop-sum-tot"><span>' + h(T("shop.total")) + "</span><b>" + h(money(total())) + "</b></li></ul>"
      + dlHtml + who
      + '<label class="fld"><span>' + h(T("shop.note")) + '</span><textarea name="note" rows="3" maxlength="1000"></textarea></label>'
      + (shop.message ? '<div class="shop-says"><b>' + h(T("shop.clubSays")) + "</b>" + paras(shop.message) + "</div>" : "")
      + '<label class="shop-check"><input type="checkbox" name="consent" required><span>' + h(T("shop.consent")) + "</span></label>"
      + '<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>'
      + (!me.signedIn && D.turnstile && !offline ? '<div class="shop-ts" data-ts></div>' : "")
      + '<p class="form-msg" role="status" aria-live="polite" data-msg></p></form>',
      '<button type="button" class="btn btn-ghost" data-back>' + h(T("shop.back")) + "</button>"
      + '<button type="button" class="btn btn-primary btn-lg" data-send>' + h(T("shop.send", { total: money(total()) })) + "</button>"
      + '<p class="shop-nopay">' + h(T("shop.noPay")) + "</p>");
    var f = w.querySelector("form");
    w.querySelector("[data-back]").addEventListener("click", cartView);
    Array.prototype.forEach.call(f.querySelectorAll('input[name="dl"]'), function (r) {
      r.addEventListener("change", function () { var o = f.querySelector(".shop-other"); if (o) o.hidden = f.querySelector('input[name="dl"]:checked').value !== "other"; });
    });
    var ts = f.querySelector("[data-ts]");
    widget = null;
    if (ts) {
      var tries = 0;
      (function mount() {
        if (window.turnstile && window.turnstile.render) { try { widget = window.turnstile.render(ts, { sitekey: D.turnstile }); } catch (e) { widget = null; } return; }
        if (tries++ < 40) setTimeout(mount, 250);
      })();
    }
    var send = w.querySelector("[data-send]");
    send.addEventListener("click", function () { submit(f, send); });
    f.addEventListener("submit", function (e) { e.preventDefault(); submit(f, send); });
  }
  function say(f, k, v) { var m = f.querySelector("[data-msg]"); m.textContent = T(k, v); m.className = "form-msg err"; m.scrollIntoView({ block: "nearest" }); }
  function submit(f, btn) {
    var fd = new FormData(f), body = {};
    if (fd.get("website")) return;
    var dl = fd.get("dl");
    if ((shop.delivery || []).length || shop.other) {
      if (!dl) return say(f, "shop.err.delivery");
      if (dl === "other") { var tx = String(fd.get("dltext") || "").trim(); if (!tx) return say(f, "shop.err.delivery"); body.delivery = { text: tx }; }
      else body.delivery = { id: dl };
    }
    if (!me.signedIn) {
      body.name = String(fd.get("name") || "").trim(); body.email = String(fd.get("email") || "").trim();
      if (body.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) return say(f, "shop.err.fields");
    }
    if (!fd.get("consent")) return say(f, "shop.err.consent");
    body.phone = String(fd.get("phone") || "").trim();
    body.note = String(fd.get("note") || "").trim();
    body.consent = true; body.lang = D.lang; body.site = D.site; body.expect = total();
    body.lines = cart.map(function (l) { return { product: l.p, variant: l.v, qty: l.q }; });
    if (offline) { done({ number: "DEMO-" + new Date().getFullYear() + "-" + String(Math.floor(Math.random() * 9000) + 1000), total: body.expect, demo: true }); return; }
    if (widget !== null && window.turnstile) { try { body.token = window.turnstile.getResponse(widget); } catch (e) { /* none */ } }
    btn.disabled = true;
    fetch("/api/clubshop/" + D.org + "/order", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        btn.disabled = false;
        if (x.ok && x.j.demo) return done({ number: "DEMO", total: body.expect, demo: true });
        if (x.ok && x.j.order) return done(x.j.order);
        var e = x.j.error || "other";
        if (widget !== null && window.turnstile) try { window.turnstile.reset(widget); } catch (er) { /* none */ }
        if (e === "stock") { var p = prod(x.j.product); return say(f, "shop.err.stock", { n: x.j.left, name: p ? p.name : "" }); }
        if (e === "changed") { refresh(); return say(f, "shop.err.changed", { total: money(x.j.total) }); }
        if (e === "gone" || e === "variant") { cart = cart.filter(function (l) { return l.p !== x.j.product; }); saveCart(); refresh(); return say(f, "shop.err.gone"); }
        if (e === "account" || e === "members") return checkout();
        say(f, ["delivery", "consent", "fields", "turnstile", "rate", "closed"].indexOf(e) >= 0 ? "shop.err." + e : "shop.err.other");
      })
      .catch(function () { btn.disabled = false; say(f, "shop.err.other"); });
  }
  function done(o) {
    var lines = cart.slice();
    cart = []; saveCart();
    if (o.demo && D.demo) {
      var mine = store.get(KEY + ".demo") || [];
      mine.unshift({ number: o.number, at: new Date().toISOString(), state: "new", total: o.total,
        lines: lines.map(function (l) { var p = prod(l.p), v = variant(p, l.v); return { name: p.name, variantLabel: v ? v.label : "", qty: l.q, total: unit(p, v) * l.q }; }) });
      store.set(KEY + ".demo", mine.slice(0, 10));
    }
    drawer(T("shop.done.title"), '<div class="shop-done">' + ICON.check + "<p><b>" + h(T("shop.done.number", { number: o.number })) + "</b></p>"
      + "<p>" + h(o.demo ? T(D.demo ? "shop.done.demo" : "shop.done.preview") : T("shop.done.text")) + "</p>"
      + (shop.message ? '<div class="shop-says"><b>' + h(T("shop.clubSays")) + "</b>" + paras(shop.message) + "</div>" : "") + "</div>",
      '<button type="button" class="btn btn-primary" data-x>' + h(T("shop.close")) + "</button>");
  }
  function mineView() {
    var w = drawer(T("shop.mine"), '<div class="shop-mine" data-list><p class="muted">…</p></div>');
    var list = w.querySelector("[data-list]");
    var draw = function (orders) {
      if (!orders.length) { list.innerHTML = '<p class="shop-empty">' + h(T("shop.mine.none")) + "</p>"; return; }
      list.innerHTML = orders.map(function (o) {
        var d = o.delivery || {};
        return '<article class="shop-order"><header><b>' + h(o.number) + '</b><span class="tag shop-st st-' + h(o.state) + '">' + h(T("shop.state." + o.state)) + "</span></header>"
          + '<p class="muted">' + h(new Date(o.at).toLocaleDateString(LOC, { day: "numeric", month: "long", year: "numeric" })) + "</p>"
          + '<ul class="shop-sum">' + (o.lines || []).map(function (l) { return "<li><span>" + l.qty + " × " + h(l.name) + (l.variantLabel ? " · " + h(l.variantLabel) : "") + "</span><b>" + h(money(l.total)) + "</b></li>"; }).join("")
          + '<li class="shop-sum-tot"><span>' + h(T("shop.total")) + "</span><b>" + h(money(o.total)) + "</b></li></ul>"
          + (d.label || d.text ? "<p><b>" + h(T("shop.delivery")) + "</b> " + h([d.label, d.date ? day(d.date) : "", d.text].filter(Boolean).join(" · ")) + "</p>" : "")
          + (o.payment ? "<p><b>" + h(T("shop.mine.payment")) + "</b> " + h(o.payment) + "</p>" : "")
          + (o.state === "new" && o.id ? '<button type="button" class="btn btn-ghost btn-sm" data-cancel="' + h(o.id) + '">' + h(T("shop.mine.cancel")) + "</button>" : "")
          + "</article>";
      }).join("");
      Array.prototype.forEach.call(list.querySelectorAll("[data-cancel]"), function (b) {
        b.addEventListener("click", function () {
          b.disabled = true;
          fetch("/api/clubshop/" + D.org + "/mine/" + b.getAttribute("data-cancel") + "/cancel", { method: "POST", credentials: "same-origin" })
            .then(function (r) { if (!r.ok) throw new Error(String(r.status)); toast(T("shop.mine.cancelled")); refresh(); mineView(); })
            .catch(function () { b.disabled = false; toast(T("shop.err.other")); });
        });
      });
    };
    if (offline) { draw(store.get(KEY + ".demo") || []); return; }
    fetch("/api/clubshop/" + D.org + "/mine", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (j) { draw(j.orders || []); })
      .catch(function () { list.innerHTML = '<p class="shop-empty">' + h(T("shop.err.other")) + "</p>"; });
  }

  // ---- the catalogue and the visitor, read again (the page may be a few minutes old) ------------------------------------------
  function refresh() {
    if (offline) return Promise.resolve();
    return fetch("/api/clubshop/" + D.org + "/catalogue", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (j) {
        var base = "/" + String(D.site || "");
        if (j.shop) {
          j.shop.products = (j.shop.products || []).map(function (p) { p.images = (p.images || []).map(function (f) { return /^\//.test(f) ? f : base + "/_shop/" + f; }); return p; });
          shop = j.shop;
        }
        if (j.me) me = j.me;
        mineBtn();
        loadCart(); saveCart();
        Array.prototype.forEach.call(doc.querySelectorAll(".shop-card[data-p]"), function (c) {
          var p = prod(c.getAttribute("data-p"));
          var out = !p || (p.variants && p.variants.length ? p.variants.every(function (v) { return v.left === 0; }) : p.left === 0);
          c.classList.toggle("is-out", out);
        });
      })
      .catch(function () { /* the page's own catalogue stays */ });
  }
  function mineBtn() { Array.prototype.forEach.call(doc.querySelectorAll("[data-shop-mine]"), function (b) { b.hidden = !me.signedIn; }); }

  doc.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-shop-open],[data-shop-cart],[data-shop-mine]");
    if (!t) return;
    e.preventDefault();
    if (t.hasAttribute("data-shop-open")) productWin(t.getAttribute("data-shop-open"));
    else if (t.hasAttribute("data-shop-cart")) cartView();
    else mineView();
  });
  loadCart(); counts(); mineBtn();
  refresh();
  window.OzShop = { open: productWin, cart: cartView, mine: mineView, state: function () { return { cart: cart, me: me, shop: shop }; } };
})();

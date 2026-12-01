/* docs/sites/design.md « Newsletter » — the subscription form of a club site's « newsletter » block (sitekit/blocks/newsletter.js):
   POST /api/sites/subscribe { site, mail, topics, lang, token } — or { site, account: true } for a signed-in member of the club.
   The form's own data-t-* attributes carry its messages in the site's language. A demo site or a private preview (data-demo)
   sends nothing. Plain script, loaded by the pages that hold the block (render.js). */
(function () {
  "use strict";
  var forms = document.querySelectorAll("form[data-nl]");
  Array.prototype.forEach.call(forms, function (f) {
    var msg = f.querySelector(".form-msg");
    var say = function (k, ok) { if (msg) { msg.textContent = f.getAttribute("data-t-" + k) || ""; msg.className = "form-msg " + (ok ? "ok" : "err"); } };
    var busy = function (on) { Array.prototype.forEach.call(f.querySelectorAll("button"), function (b) { b.disabled = on; }); };
    var send = function (body) {
      busy(true);
      fetch(f.getAttribute("action") || "/api/sites/subscribe", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          if (x.r.ok) { say(body.account ? "sentmember" : "sent", true); f.classList.add("sent"); return; }
          say(x.r.status === 429 ? "rate" : x.j && x.j.error === "fields" ? "bad" : "error", false); busy(false);
          if (window.turnstile) try { window.turnstile.reset(); } catch (e) { /* none */ }
        })
        .catch(function () { say("error", false); busy(false); });
    };
    var demo = function () {
      if (!f.hasAttribute("data-demo")) return false;
      say(f.getAttribute("data-demo") === "preview" ? "preview" : "demo", true); f.classList.add("sent"); return true;
    };
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      if (demo()) return;
      var fd = new FormData(f);
      if (fd.get("website")) return;                       // a robot filled the hidden field
      send({ site: f.getAttribute("data-site"), mail: String(fd.get("mail") || "").trim(), topics: fd.getAll("topics"),
        lang: f.getAttribute("data-lang"), token: fd.get("cf-turnstile-response") || "" });
    });
    var acc = f.querySelector("[data-nl-account]");
    if (acc) acc.addEventListener("click", function () {
      if (demo()) return;
      var fd = new FormData(f);
      send({ site: f.getAttribute("data-site"), account: true, topics: fd.getAll("topics"), lang: f.getAttribute("data-lang") });
    });
  });
})();

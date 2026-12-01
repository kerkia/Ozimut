/* Ozimut club sites — the members' area's « Photos » (docs/sites/design.md « Albums »). A plain script, loaded by members.js the
 * first time the section opens: window.OzMemberPhotos.draw(main, h), h = members.js's helpers ({ D, t, tn, esc, ic, head, empty,
 * errBox, toast, fdate, isCurrent }).
 * A member adds photos from a phone or a computer to one of the club's open albums (functions/api/clubalbums/[[path]].js): each
 * photo is made here first — 3 200 px at most, its viewing copy at 2 000 px and its thumbnail at 480 px, re-encoded as JPEG, so
 * the camera's EXIF (its GPS position among it) is never sent —, then waits for the club's photographer to publish it. The
 * section also lists one's photos still waiting and the albums. DEMO mode (site-data's `members.albums`): nothing is sent, the
 * photos stay in this page. */
(function () {
  "use strict";
  const MAIN = 3200, VIEW = 2000, THUMB = 480;
  const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), type, q));
  async function bitmapOf(file) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) {
      const u = URL.createObjectURL(file);
      try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    }
  }
  function scaled(src, max) {
    const k = Math.min(1, max / Math.max(src.width, src.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  async function prepare(file) {
    const bmp = await bitmapOf(file);
    const m = scaled(bmp, MAIN);
    const out = { w: m.width, h: m.height, main: await toBlob(m, "image/jpeg", 0.88) };
    out.view = Math.max(m.width, m.height) > VIEW ? await toBlob(scaled(m, VIEW), "image/jpeg", 0.85) : null;
    out.thumb = await toBlob(scaled(m, THUMB), "image/jpeg", 0.8);
    if (bmp.close) bmp.close();
    return out;
  }

  // ---- the data: the server, or the demo's fixture -----------------------------------------------------------------------------
  const DEMO = { albums: null, mine: [] };
  function demoAlbums() {
    if (!DEMO.albums) {
      let sd = {};
      try { sd = JSON.parse((document.getElementById("site-data") || {}).textContent || "{}"); } catch (e) { sd = {}; }
      DEMO.albums = ((sd.members || {}).albums || []).map((a) => Object.assign({}, a));
    }
    return DEMO.albums;
  }
  function api(D) {
    if (D.demo) {
      return {
        list: async () => ({ albums: demoAlbums(), may: { manage: false } }),
        mine: async () => DEMO.mine.slice(),
        send: async (album, p, opts) => { DEMO.mine.unshift({ album: album.id, title: album.title, url: URL.createObjectURL(p.thumb), caption: opts.caption || "", at: new Date().toISOString() }); return { status: "pending" }; },
        thumb: (x) => x.url || x.cover || "",
      };
    }
    const base = "/api/clubalbums/" + encodeURIComponent(D.org);
    async function call(method, path, body, headers) {
      const r = await fetch(base + path, { method, credentials: "same-origin", headers: Object.assign(body instanceof Blob ? { "Content-Type": body.type } : body ? { "Content-Type": "application/json" } : {}, headers || {}),
        body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined });
      let j = null; try { j = await r.json(); } catch (e) { j = null; }
      if (!r.ok) { const er = new Error(j && j.error || String(r.status)); er.code = String(j && j.error || r.status).replace(/\s+/g, "_"); throw er; }
      return j || {};
    }
    return {
      list: () => call("GET", ""),
      // one's photos still waiting, in the open albums (the albums list says which hold pending photos to moderators only, so
      // the open ones are read: a dozen at most)
      mine: async (albums) => {
        const out = [];
        for (const a of albums.filter((x) => x.state === "open").slice(0, 12)) {
          try { const x = await call("GET", "/" + a.id); for (const p of x.album.photos) if (p.mine && p.status === "pending") out.push({ album: a.id, title: a.title, sha: p.sha, caption: p.caption, at: p.at }); }
          catch (e) { /* skip */ }
        }
        return out;
      },
      send: async (album, p, opts) => {
        const h = { "X-Width": String(p.w), "X-Height": String(p.h), "X-Caption": encodeURIComponent(opts.caption || ""), "X-Credit": encodeURIComponent(opts.credit || "") };
        if (opts.minors) h["X-Minors"] = "1";
        let ph;
        try { ph = (await call("POST", "/" + album.id + "/photos", p.main, h)).photo; }
        catch (e) { if (e.code === "already") return { status: "already" }; throw e; }
        if (p.view) await call("PUT", "/" + album.id + "/photos/" + ph.sha + "/view", p.view).catch(() => null);
        await call("PUT", "/" + album.id + "/photos/" + ph.sha + "/thumb", p.thumb).catch(() => null);
        return { status: ph.status };
      },
      drop: (x) => call("DELETE", "/" + x.album + "/photos/" + x.sha),
      thumb: (x) => (x.sha ? base + "/" + x.album + "/photos/" + x.sha + "/thumb" : x.appCover || x.cover ? base + "/" + x.id + "/photos/" + (x.appCover || x.cover) + "/thumb" : ""),
    };
  }

  async function draw(main, h) {
    const { D, t, tn, esc, head, empty, errBox, toast, fdate, isCurrent } = h;
    const A = api(D);
    const L = await A.list();
    if (!isCurrent()) return;
    const albums = (L.albums || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const open = albums.filter((a) => a.state === "open");
    let mine = [];
    try { mine = await A.mine(albums); } catch (e) { mine = []; }
    if (!isCurrent()) return;
    const site = (a) => `${D.base || ""}/albums/${encodeURIComponent(a.id)}${D.keep ? "?" + D.keep : ""}`;
    const pic = (u) => (u ? `<img src="${esc(u)}" alt="" loading="lazy">` : `<span class="mp-noimg"></span>`);
    main.innerHTML = head(esc(t("mem.nav.photos")), esc(t("mem.ph.lede")))
      + `<div class="mh-cols2"><section class="mh-card mp-add"><h2>${esc(t("mem.ph.add"))}</h2>`
      + (open.length ? `<form class="mp-form">
          <label class="mh-fl"><span>${esc(t("mem.ph.album"))}</span><select class="mh-in" name="album">${open.map((a) => `<option value="${esc(a.id)}">${esc(a.title)}${a.date ? " · " + esc(fdate(a.date, "short")) : ""}</option>`).join("")}</select></label>
          <div class="mp-pick"><label class="mh-btn pri">${esc(t("mem.ph.choose"))}<input type="file" name="files" accept="image/*" multiple hidden></label>
            <label class="mh-btn">${esc(t("mem.ph.camera"))}<input type="file" name="cam" accept="image/*" capture="environment" hidden></label></div>
          <label class="mh-fl"><span>${esc(t("mem.ph.caption"))}</span><input class="mh-in" name="caption" maxlength="300" placeholder="${esc(t("mem.ph.caption.ph"))}"></label>
          <label class="mh-fl"><span>${esc(t("mem.ph.credit"))}</span><input class="mh-in" name="credit" maxlength="80" placeholder="${esc(t("mem.ph.credit.ph"))}"></label>
          <label class="mh-ck"><input type="checkbox" name="minors"> ${esc(t("mem.ph.minors"))}</label>
          <p class="mh-small">${esc(t(D.demo ? "mem.ph.demo" : "mem.ph.how"))}</p>
          <div class="mp-up" aria-live="polite"></div></form>` : empty(t("mem.ph.noOpen")))
      + `</section><section class="mh-card"><h2>${esc(t("mem.ph.mine"))}</h2>`
      + (mine.length ? `<ul class="mp-mine">${mine.map((x, i) => `<li>${pic(A.thumb(x))}<div><b>${esc(x.title)}</b><small>${esc(x.caption || "")}</small>`
          + `<small class="mp-wait">${esc(t("mem.ph.waiting"))}</small></div>${A.drop ? `<button type="button" class="mh-link" data-drop="${i}">${esc(t("mem.ph.remove"))}</button>` : ""}</li>`).join("")}</ul>`
        : empty(t("mem.ph.mine.none")))
      + `</section></div>`
      + `<section class="mh-card"><h2>${esc(t("mem.ph.albums"))}</h2>`
      + (albums.length ? `<div class="mp-grid">${albums.map((a) => `<a class="mp-alb" href="${esc(site(a))}">${pic(A.thumb(a))}<b>${esc(a.title)}</b>`
          + `<small>${esc([a.date ? fdate(a.date, "long") : "", tn("mem.ph.count", Number(a.published) || 0), a.state === "open" ? t("mem.ph.open") : ""].filter(Boolean).join(" · "))}</small></a>`).join("")}</div>`
        : empty(t("mem.ph.none")))
      + `</section>`;

    const form = main.querySelector(".mp-form");
    if (form) {
      const up = form.querySelector(".mp-up");
      const go = async (files) => {
        files = Array.from(files || []).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
        if (!files.length) return;
        const album = open.find((a) => a.id === form.album.value) || open[0];
        const opts = { caption: form.caption.value.trim(), credit: form.credit.value.trim(), minors: form.minors.checked };
        up.innerHTML = `<progress max="${files.length}" value="0"></progress><span class="mh-small" data-s></span>`;
        const bar = up.querySelector("progress"), s = up.querySelector("[data-s]");
        let done = 0, bad = 0, dup = 0, pub = 0;
        for (const f of files) {
          s.textContent = t("mem.ph.sending", { done: done + 1, total: files.length });
          try { const r = await A.send(album, await prepare(f), opts); if (r.status === "already") dup++; else if (r.status === "published") pub++; }
          catch (e) { bad++; if (e.code === "quota" || e.code === "closed") { toast(t("mem.ph.err." + e.code), "bad"); break; } }
          done++; bar.value = done;
        }
        const msg = bad ? t("mem.ph.failed", { n: bad }) : pub === files.length ? t("mem.ph.published") : dup ? t("mem.ph.dups", { n: dup }) : t("mem.ph.sent");
        toast(msg, bad ? "bad" : "ok");
        if (isCurrent()) await draw(main, h);
      };
      form.files.addEventListener("change", (e) => go(e.target.files));
      form.cam.addEventListener("change", (e) => go(e.target.files));
    }
    main.querySelectorAll("[data-drop]").forEach((b) => b.addEventListener("click", async () => {
      const x = mine[Number(b.dataset.drop)];
      try { if (D.demo) DEMO.mine = DEMO.mine.filter((y) => y !== x); else await A.drop(x); await draw(main, h); }
      catch (e) { main.insertAdjacentHTML("afterbegin", errBox(e)); }
    }));
  }

  window.OzMemberPhotos = { draw, prepare };
})();

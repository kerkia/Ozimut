// docs/sites/design.md — the HTML allowlist of the club sites' « rich » fields and articles. It works without a DOM (a
// small tokenizer): the serving Function cleans on write and again on render, the builder in the browser alike.
// Kept: the tags of TAGS with the attributes of ATTRS; links http(s), mailto and #anchors (rel="noopener", a new tab for
// another site); images whose src is a site upload (/…/_img/…), a file of the repository (/assets/sites/…) or https.
// Dropped with their content: script, style, iframe, object, svg, math, template, … Everything else: the tag goes, its
// text stays. No style, no event handler, no id.

const TAGS = new Set(["p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li", "blockquote",
  "figure", "figcaption", "img", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "hr", "span", "div",
  "sub", "sup", "small", "mark", "code", "pre"]);
const VOID = new Set(["br", "hr", "img"]);
const DROP = new Set(["script", "style", "iframe", "object", "embed", "svg", "math", "template", "noscript", "textarea",
  "select", "button", "form", "title", "head", "frame", "frameset", "applet", "audio", "video", "canvas", "xmp", "noembed"]);
const ATTRS = {
  a: ["href", "title"], img: ["src", "alt", "width", "height", "title"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"],
  ol: ["start"], blockquote: [], table: [],
};
const CLASSED = new Set(["p", "span", "div", "figure", "table", "blockquote"]);
export const CLASSES = ["lead", "note", "small", "muted", "center", "right", "box", "callout", "tag", "wide", "two-col"];
const MAP_TAG = { b: "strong", i: "em" };
const AUTO = { li: ["li"], p: ["p"], tr: ["tr", "td", "th"], td: ["td", "th"], th: ["td", "th"] };

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", colon: ":", tab: "\t", newline: "\n" };
function decode(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
    }
    const v = NAMED[e.toLowerCase()];
    return v == null ? m : v;
  });
}
const escText = (s) => String(s).replace(/&(?!(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// A URL is kept only in its clean, decoded form.
function safeHref(v) {
  const u = decode(v).replace(/[\u0000- \u007f-\u009f]/g, "");
  if (!u) return null;
  if (u.startsWith("#")) return u;
  if (/^(https?:\/\/|mailto:)/i.test(u)) return u;
  if (u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/\\")) return u;
  return null;
}
function safeSrc(v) {
  const u = decode(v).replace(/[\u0000- \u007f-\u009f]/g, "");
  if (/^https:\/\//i.test(u)) return u;
  if (/^\/assets\/sites\/[^?#]*$/.test(u) && !u.includes("..")) return u;
  if (/^\/[a-z0-9][a-z0-9-]*(\/[a-z0-9-]+)?\/_img\/[A-Za-z0-9_.-]+$/.test(u)) return u;
  return null;
}

function attrsOf(tag, raw) {
  const allowed = ATTRS[tag] || [];
  const out = {};
  const re = /([^\s"'>\/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const k = m[1].toLowerCase();
    let v = m[2] == null ? "" : m[2];
    if (v[0] === '"' || v[0] === "'") v = v.slice(1, -1);
    if (k === "class" && CLASSED.has(tag)) {
      const cls = decode(v).split(/\s+/).filter((c) => CLASSES.includes(c));
      if (cls.length) out.class = cls.join(" ");
      continue;
    }
    if (!allowed.includes(k)) continue;
    if (k === "href") { const h = safeHref(v); if (h != null) out.href = h; continue; }
    if (k === "src") { const s = safeSrc(v); if (s != null) out.src = s; continue; }
    if (["width", "height", "colspan", "rowspan", "start"].includes(k)) {
      const n = parseInt(decode(v), 10);
      if (n > 0 && n < 10000) out[k] = String(n);
      continue;
    }
    if (k === "scope") { const s = decode(v).toLowerCase(); if (["row", "col", "rowgroup", "colgroup"].includes(s)) out.scope = s; continue; }
    out[k] = decode(v).slice(0, 300);
  }
  if (tag === "a" && out.href) {
    out.rel = "noopener";
    if (/^https?:\/\//i.test(out.href)) { out.target = "_blank"; out.rel = "noopener noreferrer"; }
  }
  if (tag === "img") {
    if (!out.src) return null;
    if (out.alt == null) out.alt = "";
    out.loading = "lazy";
  }
  return out;
}
const attrStr = (o) => Object.entries(o).map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("");

// sanitize(html) → the cleaned HTML.
export function sanitize(html) {
  const src = String(html ?? "");
  let out = "";
  const stack = [];
  let i = 0, dropUntil = null;
  const re = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<![^>]*>?|<\?[^>]*>?|<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/g;
  let m;
  while ((m = re.exec(src))) {
    const text = src.slice(i, m.index);
    i = re.lastIndex;
    if (!dropUntil && text) out += escText(text);
    const whole = m[0];
    if (!m[1]) continue;                                           // comment, doctype, processing instruction
    const tag = m[1].toLowerCase(), closing = whole[1] === "/";
    if (dropUntil) {
      if (closing && tag === dropUntil) dropUntil = null;
      continue;
    }
    if (DROP.has(tag)) { if (!closing && !m[3]) dropUntil = tag; continue; }
    const name = MAP_TAG[tag] || tag;
    if (!TAGS.has(name)) continue;
    if (closing) {
      let at = -1;
      for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === name) { at = k; break; }
      if (at < 0) continue;
      while (stack.length > at) out += `</${stack.pop().out}>`;
      continue;
    }
    const a = attrsOf(name, m[2] || "");
    if (a == null) continue;
    if (VOID.has(name)) { out += `<${name}${attrStr(a)}>`; continue; }
    // an open <li>, <p>, <tr>, <td> is closed by its next sibling
    const top = stack[stack.length - 1];
    if (top && AUTO[name] && AUTO[name].includes(top.name)) out += `</${stack.pop().out}>`;
    if (name === "a" && !a.href) { stack.push({ name, out: "span" }); out += "<span>"; continue; }
    stack.push({ name, out: name });
    out += `<${name}${attrStr(a)}>`;
  }
  if (!dropUntil) {
    const rest = src.slice(i);
    // an unfinished tag at the end (« <img src=x onerror=… » without its ») is text: escaped
    out += escText(rest);
  }
  while (stack.length) out += `</${stack.pop().out}>`;
  return out;
}

// plainText(html) → the text alone (summaries, descriptions, the feed), whitespace collapsed.
export function plainText(html, max = 0) {
  let s = String(html ?? "")
    .replace(/<(script|style|template|svg|noscript)[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|figcaption)\s*>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "");
  s = decode(s).replace(/\s+/g, " ").trim();
  if (max && s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return s;
}

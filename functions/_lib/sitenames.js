// The clubs' sites' names (docs/sites/design.md « Addresses »): what may be ozimut.com/<name>. Kept apart from _lib/sites.js so
// that the login gate (_middleware.js) can ask it without importing the sites' storage (and its imports, which import the gate).
import { RESERVED, SLUG } from "../../site/assets/js/sitekit/schema.js";

// schema.RESERVED, plus the first segments the app serves that it does not list yet (`push`: the push worker's scope,
// sw-push.js). Keep them in step: a first segment the app serves must never be a site's name.
export const EXTRA_RESERVED = ["push", "well-known", "functions", "node_modules", "null", "undefined"];
export const RESERVED_SET = new Set([...RESERVED, ...EXTRA_RESERVED]);

/** May `name` be a site's address (its form, and not one of the app's own words)? */
export const siteName = (name) => SLUG.test(String(name || "")) && !RESERVED_SET.has(String(name));

/** Is a canonical path (lower case, decoded) a public site's (its first segment a site's name)? */
export function isSitePath(path) {
  const first = String(path || "").split("/")[1] || "";
  return siteName(first);
}

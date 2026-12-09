// The courses a course setting hands over to its event's timing (owner, 2026-12-09; _lib/handover.js): written into the Orga
// event's Chronoz log (« e<event id> », _lib/chronolog.js) by the server station `ozimut`, as Chronoz's own import of an IOF XML
// CourseData would (chrono/model.js importSet): the controls by their code, a course or class of the same name updated, never
// doubled. Every station — the site's « Chrono » tab, the desktop app — gets them at its next sync. Only names, lengths, climbs and
// control codes: no position, no map.

import { append, opsSince, readMeta } from "./chronolog.js";
import { STATION, logOf, startItem } from "./entrychrono.js";

const A = "abcdefghjkmnpqrstuvwxyz23456789";
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => A[b % A.length]).join("");
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cmp = (a, b) => a.t - b.t || (a.s < b.s ? -1 : a.s > b.s ? 1 : 0) || a.n - b.n;
const ROWS = 400;

/**
 * `set` { courses: [{ name, length, climb, controls: [codes] }], classes: [{ name, course }] } written to the event's log (started
 * when it has none). `ev` the Orga event's row. -> { courses, classes, controls } written; throws « chrono busy » when the log stayed
 * busy (to try again).
 */
export async function pushCourses(env, ev, set) {
  const log = logOf(ev.id);
  const { meta } = await readMeta(env, log);
  const fresh = !((meta.n || 0) > 0);
  const course = new Map(), cls = new Map(), codes = new Set();
  if (!fresh) {
    const { ops } = await opsSince(env, log, {});
    for (const o of ops.sort(cmp)) {
      const rows = o.k === "put" ? [[o.c, o.id, o.p]] : o.k === "many" && Array.isArray(o.rows) ? o.rows : [];
      for (const [c, id0, p] of rows) {
        const id = String(id0);
        if (c === "controls") { if (p === null) codes.delete(Number(id)); else codes.add(Number(id)); continue; }
        const map = c === "courses" ? course : c === "classes" ? cls : null;
        if (!map) continue;
        if (p === null) { for (const [k, v] of map) if (v === id) map.delete(k); continue; }
        if (p && p.name != null) { for (const [k, v] of map) if (v === id) map.delete(k); map.set(norm(p.name), id); }
      }
    }
  }
  const rows = [], did = { courses: 0, classes: 0, controls: 0 };
  const control = (n) => { if (Number.isFinite(n) && n > 0 && !codes.has(n)) { codes.add(n); rows.push(["controls", String(n), {}]); did.controls++; } };
  const courseIds = new Map();
  for (const c of set.courses || []) {
    const name = String(c.name || "").slice(0, 60);
    if (!name) continue;
    const ctrl = (c.controls || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    ctrl.forEach(control);
    const id = course.get(norm(name)) || newId();
    course.set(norm(name), id); courseIds.set(norm(name), id);
    const p = { name, controls: ctrl };
    if (Number.isFinite(c.length) && c.length > 0) p.length = Math.round(c.length);
    if (Number.isFinite(c.climb) && c.climb >= 0) p.climb = Math.round(c.climb);
    rows.push(["courses", id, p]); did.courses++;
  }
  for (const k of set.classes || []) {
    const name = String(k.name || "").slice(0, 60), cid = courseIds.get(norm(k.course));
    if (!name || !cid) continue;
    const id = cls.get(norm(name)) || newId();
    cls.set(norm(name), id);
    rows.push(["classes", id, { name, course: cid }]); did.classes++;
  }
  if (!rows.length) return did;
  const items = fresh ? [startItem(ev)] : [];
  for (let i = 0; i < rows.length; i += ROWS) items.push({ k: "many", rows: rows.slice(i, i + ROWS) });
  const got = await append(env, log, STATION, items, { by: "Compoz" });
  if (!got) throw new Error("chrono busy");
  return did;
}

// The map's contours read into the computed routes' relief off the page's thread (routeplan.js reliefGrid; 2026-12-11): the
// routes are now computed in the background from the analysis's opening, and the reading — a few seconds on a large map —
// froze the page while it ran. The same refineGrid as the page's, on the map's own pixels (an ImageBitmap of the image).
import { refineGrid } from "./contours.js";

self.onmessage = (e) => {
  const { bitmap, grid, W, H, mPerPx, opts } = e.data;
  let r = null, error = null;
  try { r = refineGrid(bitmap, grid, W, H, mPerPx, opts); } catch (err) { error = String(err?.message || err); }
  try { bitmap.close?.(); } catch (err) { /* gone */ }
  self.postMessage({ r, error }, r?.z ? [r.z.buffer] : []);
};

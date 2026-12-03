"""Set the courses of a « Virtually » map (build.py first): py course.py <race> [seed] [seconds a course]
Six courses a map, at FFCO's colour levels (owner, 2026-11-11): Bleu, Jaune, Orange court, Orange long, Violet court and
Violet long (« MD » / « LD » dropped from the names, owner 2026-11-12), written as `courses` into pkg/race.json, with a review picture for each (course_review_<id>.png beside pkg/).

The levels follow FFCO's and the IOF's course-setting habits, measured on the package's own ground classes:
- Bleu (owner, 2026-12-03): run on the visible tracks only (paths, tracks, roads), every control on one or seen from it (a junction,
  or a feature within 10 m, or 25 m over open or white ground with no rise between), each leg followed along the tracks and measured
  there; Jaune: every control off the paths and hidden from them, within 40 m of a linear element (any path, a stream, a wall or
  fence, a cliff, a distinct vegetation boundary, water's or marsh's edge) and hidden from it, the legs' straight lines near those
  elements. Both take small clearings and thickets read on the ground classes as more sites; a level found nowhere is set again
  with its `relax` changes, one after the other;
  `py course.py <race> [seed] [seconds] --only blue,yellow` sets those levels again, the map's last control, finish and other courses kept;
- Orange: any distinct point feature, legs of a medium (MD) or long (LD) distance;
- Violet court (MD): many short legs on detailed ground, the sites away from the paths rewarded;
- Violet long (LD): long legs, the ones whose straight line crosses slow or impassable ground (a route choice) rewarded.
Everywhere: no dog-legs, no legs crossing or running close, controls 60 m apart at least, nothing in impassable or very slow
ground, the finish near the start. The last control is easy whatever the level (owner, 2026-11-26: « there is always a last
control very close to the arrival, easy to find for all categories, usually on a trail, and a balisage from it to the arrival »):
a path junction, else a site within 5 m of a path; the finish LAST_FIN m from it, the straight way between them runnable (the game
tapes it and the map draws it as a marked route). One last control (code LAST_CODE) and one finish for all the map's courses (owner,
the same day: « that last control, hence last leg, is always the same for all courses »), near the map's middle; every course's start
within LAST_FROM_START m of that finish. games/vcourse.js has the same rule. A course's length is its straight legs', its climb the ground's rises along them."""
import json, math, os, sys, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

race_id = sys.argv[1]
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 7
BUDGET = float(sys.argv[3]) if len(sys.argv) > 3 else 60.0
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
P = Path(os.environ.get("VIRTUAL_DATA") or Path(__import__("paths").DATA_DIR) / "virtual") / race_id / "pkg"
R = json.load(open(P / "race.json")); F = json.load(open(P / "feats.json"))
cls = np.array(Image.open(P / "cls.png")); H, W = cls.shape
hp = np.array(Image.open(P / "h.png").convert("RGB")).astype(np.float32)
height = R["base"] + (hp[..., 0] * 256 + hp[..., 1]) / 100.0
CL = R["classes"]; C = {n: i for i, n in enumerate(CL)}
speed = np.array(R["speed"], np.float32)[cls]
bad = speed < 0.35
near_bad = distance_transform_edt(~bad) < 8
inside = distance_transform_edt(cls != C["outside"])
pathy = np.isin(cls, [C[k] for k in ("path", "track", "road", "small_path")])
hand = pathy | (cls == C["stream"])
d_hand = distance_transform_edt(~hand)                      # metres to the nearest handrail (the grid is 1 m)

# ---- Bleu and Jaune (owner, 2026-12-03: « too difficult ») ---------------------------------------------------------------
# Bleu: run on the visible tracks only (paths, tracks, roads: not the small, less distinct paths), every control seen from the
# track (a junction, or a feature within SEE_NEAR m of it with nothing hiding it), each leg followed along the tracks.
# Jaune: never on a track nor seen from one, but always close to a linear element (any path, a stream, a wall or fence, a cliff,
# a distinct vegetation boundary, the edge of water or marsh): within YELLOW_LIN m of it, hidden from it.
# games/vcourse.js has the same rules.
SEE_NEAR, SEE_FAR, SEE_SPEED, SEE_BUMP = 10, 25, 0.75, 1.2    # in sight: within 10 m; or within 25 m over open or white ground, no rise
YELLOW_TRACK, YELLOW_LIN = 15, 40
from scipy.ndimage import binary_opening, binary_dilation, label
vis = np.isin(cls, [C[k] for k in ("path", "track", "road")])
d_vis, vis_i = distance_transform_edt(~vis, return_indices=True)
d_all, all_i = distance_transform_edt(~pathy, return_indices=True)


def _edge(mask, min_area):
    """The outer edge of a mask's patches of min_area m² or more, small specks taken out first (a distinct boundary only)."""
    m = binary_opening(mask, iterations=3)
    lab, n = label(m)
    if not n:
        return np.zeros_like(mask)
    keep = np.bincount(lab.ravel()) >= min_area; keep[0] = False
    m = keep[lab]
    return binary_dilation(m) & ~m


lin = hand | np.isin(cls, [C["cliff"], C["rockstep"]])
lin |= _edge(np.isin(cls, [C[k] for k in ("open", "open_t", "cultivated", "rough", "rough_t")]), 1500)
lin |= _edge(np.isin(cls, [C[k] for k in ("walk", "walk_vis", "fight")]), 1500)
lin |= _edge(np.isin(cls, [C[k] for k in ("water", "marsh", "marsh_x", "shallow")]), 300)
_li = Image.fromarray(lin.astype(np.uint8)); _ld = ImageDraw.Draw(_li)
for w_ in F.get("walls", []):
    if w_.get("kind") != "powerline" and len(w_.get("pts", [])) >= 2:
        _ld.line([tuple(p) for p in w_["pts"]], fill=1, width=1)
lin = np.array(_li, bool)
d_lin, lin_i = distance_transform_edt(~lin, return_indices=True)


def visible(a, b):
    """Is b seen from a: near, or not too far over open or white ground with no rise of the ground between."""
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    if d <= SEE_NEAR:
        return True
    if d > SEE_FAR:
        return False
    xs, zs = along(a, b)
    if (speed[zs, xs] < SEE_SPEED).any():
        return False
    hs = height[zs, xs]; chord = np.linspace(hs[0] + 1.0, hs[-1] + 1.0, len(hs))
    return bool((hs - chord).max() <= SEE_BUMP)


def nearest(idx, x, z):
    return float(idx[1][int(z), int(x)]), float(idx[0][int(z), int(x)])

# ---- the levels ----------------------------------------------------------------------------------------------------------
# n controls, target km, leg lengths (m), the sites' and the legs' distance to a handrail (m; None: any), what is rewarded;
# `sites` the Bleu's or the Jaune's own sites, `track` the legs run along the visible tracks (their length measured there),
# `line` on the linear elements (`lin`) rather than the handrails; `relax` (games/vcourse.js's): a level found nowhere is tried again with
# these changes one after the other — `net` "all" the Bleu on every path, `ratio` its way against the straight line, `sep` how close
# two legs not following each other may run, `yl` / `yt` the Jaune's YELLOW_LIN / YELLOW_TRACK, `seen` its controls seen allowed
LEVELS = [
    {"id": "blue", "n": 8, "km": 2.2, "leg": (120, 400), "site": None, "line": None, "sites": "blue", "track": True, "reward": "easy",
     "relax": [{"net": "all"}, {"net": "all", "leg": (80, 400), "ratio": 1.8, "sep": 15},
               {"net": "all", "n": 6, "km": 1.6, "leg": (70, 400), "ratio": 2, "sep": 0}]},
    {"id": "yellow", "n": 10, "km": 3.0, "leg": (150, 420), "site": None, "line": (45, 110), "lin": True, "sites": "yellow", "reward": "easy",
     "relax": [{"yl": 60, "line": (60, 150)}, {"yl": 60, "yt": 12, "line": (70, 180), "n": 9},
               {"yl": 80, "yt": 12, "line": (90, 220), "n": 8, "km": 2.6, "sep": 25, "seen": True}]},
    {"id": "orange_md", "n": 12, "km": 3.4, "leg": (140, 420), "site": None, "line": None, "reward": "features"},
    {"id": "orange_ld", "n": 10, "km": 5.0, "leg": (280, 800), "site": None, "line": None, "reward": "choice"},
    {"id": "violet_md", "n": 15, "km": 4.0, "leg": (140, 450), "site": None, "line": None, "reward": "hard"},
    {"id": "violet_ld", "n": 13, "km": 7.0, "leg": (300, 1150), "site": None, "line": None, "reward": "choice"},
]

LAST_FROM_START, LAST_FIN, LAST_CODE = 350, (60, 150), 100            # games/vcourse.js LAST

# ---- the control sites ---------------------------------------------------------------------------------------------------
GOOD = {"boulder": 1.0, "bigboulder": 1.3, "cluster": 1.0, "knoll": 1.2, "eknoll": 1.1, "depression": 1.2, "pit": 1.0,
        "rockpit": 1.0, "rockface": 1.2, "cairn": 0.9, "mini": 1.0, "vegspec": 0.8, "bigtree": 0.9, "manmade": 0.9, "tower": 0.8,
        "waterhole": 1.0, "cave": 1.0, "landform": 0.8, "junction": 1.0}
ok_ground = lambda x, z: (60 < x < W - 60 and 60 < z < H - 60 and not near_bad[int(z), int(x)] and speed[int(z), int(x)] >= 0.6
                          and cls[int(z), int(x)] != C["outside"])
# a rock face's control stands at its foot, beside the rock it describes: the 8 m kept from slow or impassable ground does not
# apply to it (lidarrace.py's cliff sites, 2026-11-14), only the ground it stands on
ok_foot = lambda x, z: (60 < x < W - 60 and 60 < z < H - 60 and speed[int(z), int(x)] >= 0.6 and cls[int(z), int(x)] != C["outside"])
sites = [(f["x"], f["z"], f["k"]) for f in F["features"] if (ok_foot if f["k"] == "rockface" else ok_ground)(f["x"], f["z"])]


def junctions():
    """Path junctions: path cells (every 6 m) where a ring of 8 m around them meets the paths three times or more."""
    zs, xs = np.nonzero(pathy[::6, ::6]); xs = xs * 6.0; zs = zs * 6.0
    keep = (xs > 60) & (xs < W - 60) & (zs > 60) & (zs < H - 60)
    xs, zs = xs[keep], zs[keep]
    a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    rx = (xs[:, None] + 8 * np.cos(a)[None]).astype(int).clip(0, W - 1); rz = (zs[:, None] + 8 * np.sin(a)[None]).astype(int).clip(0, H - 1)
    ring = pathy[rz, rx]
    arms = (ring & ~np.roll(ring, 1, axis=1)).sum(1)
    out = [(float(x), float(z), "junction") for x, z, n in zip(xs, zs, arms) if n >= 3 and ok_ground(x, z)]
    # one per junction: drop those within 15 m of one kept
    kept = []
    for p in out:
        if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 15 for q in kept):
            kept.append(p)
    return kept


sites += junctions()
# distinct sites only: a feature with another of its kind within 12 m is ambiguous
xy = np.array([[s[0], s[1]] for s in sites]); kd = cKDTree(xy)
sites = [s for i, s in enumerate(sites) if sum(1 for j in kd.query_ball_point(xy[i], 12) if j != i and sites[j][2] == s[2]) == 0]
XY = np.array([[s[0], s[1]] for s in sites]); KIND = [s[2] for s in sites]
N_FEAT = len(XY)


def patches():
    """More sites for the Bleu and the Jaune, read on the ground classes (a map from the LiDAR has few point features off the
    paths): small clearings in the forest (ISCD 4.4) and small thickets in runnable forest (4.5, the flag at its edge)."""
    from scipy.ndimage import binary_dilation as dil, label as lab_
    out = []
    openm = np.isin(cls, [C[k] for k in ("open", "open_t", "rough", "rough_t", "cultivated")])
    forestm = np.isin(cls, [C[k] for k in ("forest", "slow", "slow_vis", "walk", "walk_vis", "fight")])
    greenm = np.isin(cls, [C[k] for k in ("walk", "walk_vis", "fight")])
    whitem = speed >= 0.6
    for mask, kind, around, amin, amax in ((openm, "clearing", forestm, 40, 800), (greenm, "thicket", whitem & ~greenm, 40, 600)):
        lab, n = lab_(mask)
        if not n:
            continue
        sizes = np.bincount(lab.ravel())
        for k in np.nonzero((sizes >= amin) & (sizes <= amax))[0]:
            if k == 0:
                continue
            zz, xx = np.nonzero(lab == k)
            z0, z1, x0, x1 = max(0, zz.min() - 7), min(H, zz.max() + 8), max(0, xx.min() - 7), min(W, xx.max() + 8)
            m = lab[z0:z1, x0:x1] == k
            ring = dil(m, iterations=6) & ~m
            if around[z0:z1, x0:x1][ring].mean() < 0.7:
                continue
            cx, cz = xx.mean(), zz.mean()
            if kind == "clearing":
                j = np.argmin((xx - cx) ** 2 + (zz - cz) ** 2); x, z = float(xx[j]) + 0.5, float(zz[j]) + 0.5
            else:                                          # the thicket's edge, a metre out, nearest its middle
                rz, rx = np.nonzero(dil(m) & ~m); rz = rz + z0; rx = rx + x0
                j = np.argmin((rx - cx) ** 2 + (rz - cz) ** 2); x, z = float(rx[j]) + 0.5, float(rz[j]) + 0.5
            if 60 < x < W - 60 and 60 < z < H - 60 and speed[int(z), int(x)] >= 0.6:
                out.append((x, z, kind))
    return [q for q in out if np.hypot(XY[:, 0] - q[0], XY[:, 1] - q[1]).min() > 15]


_extra = patches()
if _extra:
    XY = np.vstack([XY, [[q[0], q[1]] for q in _extra]]); KIND += [q[2] for q in _extra]
EXTRA = np.arange(len(XY)) >= N_FEAT                   # the Bleu's and the Jaune's only: the other levels' sites unchanged
SITE_HAND = d_hand[XY[:, 1].astype(int), XY[:, 0].astype(int)]
print(race_id, "candidate sites", N_FEAT, "junctions", sum(1 for k in KIND if k == "junction"), "clearings and thickets", len(_extra), flush=True)
pr, pc = np.nonzero(pathy & ~near_bad & (inside > 200))


def pick_end():
    """The map's last control and finish, shared by all its courses: a path junction (else a site within 5 m of a path) near the
    map's middle, the finish LAST_FIN m from it on a runnable straight way."""
    r = np.random.default_rng(SEED * 100 + 99)
    dc = np.hypot(XY[:, 0] - W / 2, XY[:, 1] - H / 2) * r.uniform(0.75, 1.25, len(XY))
    kinds_ = np.array(KIND)
    order = [i for i in np.argsort(dc) if kinds_[i] == "junction"] + [i for i in np.argsort(dc) if kinds_[i] != "junction" and SITE_HAND[i] <= 5 and not EXTRA[i]]
    for i in order[:200]:
        lc = (float(XY[i, 0]), float(XY[i, 1]))
        for _ in range(60):
            a = r.uniform(0, 2 * math.pi); rr = r.uniform(*LAST_FIN)
            q = (lc[0] + rr * math.cos(a), lc[1] + rr * math.sin(a))
            if not (60 < q[0] < W - 60 and 60 < q[1] < H - 60) or speed[int(q[1]), int(q[0])] < 0.6:
                continue
            imp, slow, _, _ = line_stats(lc, q)
            if imp == 0 and slow <= 0.15:
                return int(i), lc, q
    return None


def seg_cross(a, b, c, d):
    def o(p, q, r):
        return np.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
    return o(a, b, c) != o(a, b, d) and o(c, d, a) != o(c, d, b)


def seg_dist(a, b, c, d):
    """Least distance between segments ab and cd."""
    def pd(p, q, r):
        qx, qy = r[0] - q[0], r[1] - q[1]; L = qx * qx + qy * qy
        t = 0 if L == 0 else max(0, min(1, ((p[0] - q[0]) * qx + (p[1] - q[1]) * qy) / L))
        return math.hypot(p[0] - q[0] - t * qx, p[1] - q[1] - t * qy)
    if seg_cross(a, b, c, d):
        return 0.0
    return min(pd(a, c, d), pd(b, c, d), pd(c, a, b), pd(d, a, b))


def along(a, b):
    n = int(max(abs(b[0] - a[0]), abs(b[1] - a[1]))) + 1
    return np.linspace(a[0], b[0], n).astype(int).clip(0, W - 1), np.linspace(a[1], b[1], n).astype(int).clip(0, H - 1)


def line_stats(a, b):
    """The straight line's share on impassable ground and on slow ground, its mean and largest distance to a handrail."""
    xs, zs = along(a, b)
    s = speed[zs, xs]; d = d_hand[zs, xs]
    return float((s < 0.05).mean()), float((s < 0.6).mean()), float(d.mean()), float(d.max())


def climb(a, b):
    xs, zs = along(a, b)
    h = height[zs, xs][::5]
    dh = np.diff(h)
    return float(dh[dh > 0].sum())


def lin_stats(a, b):
    """The straight line's mean and largest distance to a linear element (the Jaune's)."""
    xs, zs = along(a, b)
    d = d_lin[zs, xs]
    return float(d.mean()), float(d.max())


# the Bleu's sites: on a visible track or seen from it; the Jaune's: off every path, hidden from it and from the linear element
# it is close to
BLUE_OK = np.zeros(len(XY), bool); YELLOW_OK = np.zeros(len(XY), bool); _YOK = {}
for i, (x, z) in enumerate(XY):
    zi, xi = int(z), int(x)
    if KIND[i] == "junction":
        BLUE_OK[i] = d_vis[zi, xi] <= 3
        continue
    if d_vis[zi, xi] <= SEE_NEAR or (d_vis[zi, xi] <= SEE_FAR and visible(nearest(vis_i, x, z), (x, z))):
        BLUE_OK[i] = True
    if d_all[zi, xi] >= YELLOW_TRACK and d_lin[zi, xi] <= YELLOW_LIN and not visible(nearest(lin_i, x, z), (x, z)) \
            and not visible(nearest(all_i, x, z), (x, z)):
        YELLOW_OK[i] = True
print("Bleu sites", int(BLUE_OK.sum()), "Jaune sites", int(YELLOW_OK.sum()), flush=True)


def yellow_ok(L):
    """The Jaune's sites under a level's relaxation (`yl`, `yt`, `seen`; games/vcourse.js `yok`)."""
    lm, tm, seen = L.get("yl", YELLOW_LIN), L.get("yt", YELLOW_TRACK), L.get("seen", False)
    if (lm, tm, seen) == (YELLOW_LIN, YELLOW_TRACK, False):
        return YELLOW_OK
    key = (lm, tm, seen, len(XY))
    if key not in _YOK:
        out = np.zeros(len(XY), bool)
        for i, (x, z) in enumerate(XY):
            zi, xi = int(z), int(x)
            out[i] = KIND[i] != "junction" and d_all[zi, xi] >= tm and d_lin[zi, xi] <= lm and (seen or (
                not visible(nearest(lin_i, x, z), (x, z)) and not visible(nearest(all_i, x, z), (x, z))))
        _YOK[key] = out
    return _YOK[key]

# the visible tracks as a network of 2 m cells; a leg of the Bleu is the shortest way along them between the cells nearest its ends
import heapq
TS = 2
NX2, NZ2 = (W + TS - 1) // TS, (H + TS - 1) // TS
_vp = np.zeros((NZ2 * TS, NX2 * TS), bool); _vp[:H, :W] = vis
V2 = _vp.reshape(NZ2, TS, NX2, TS).any(axis=(1, 3))
_ap = np.zeros((NZ2 * TS, NX2 * TS), bool); _ap[:H, :W] = pathy
V2_VIS, V2_ALL = V2, _ap.reshape(NZ2, TS, NX2, TS).any(axis=(1, 3))
NET_ALL = False


def use_net(every_path):
    """The Bleu's network: the visible tracks, or (a relaxation) every path."""
    global V2, NET_ALL
    V2, NET_ALL = (V2_ALL if every_path else V2_VIS), every_path
    _TREE.clear()
_TREE = {}
_NB = [(-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0), (-1, -1, math.sqrt(2)), (1, -1, math.sqrt(2)), (-1, 1, math.sqrt(2)), (1, 1, math.sqrt(2))]


def tcell(p):
    """The track cell a point is run from (its nearest visible track), and how far it lies from it."""
    x, z = nearest(all_i if NET_ALL else vis_i, p[0], p[1])
    return (int(z) // TS) * NX2 + int(x) // TS, float((d_all if NET_ALL else d_vis)[int(p[1]), int(p[0])])


def tree(c0, limit):
    """Metres along the tracks from cell c0 to every cell within limit (kept: the Bleu asks the same sources again)."""
    got = _TREE.get(c0)
    if got and got[0] >= limit:
        return got[1]
    dist_ = {c0: 0.0}; q = [(0.0, c0)]
    while q:
        g, c = heapq.heappop(q)
        if g > dist_.get(c, 1e18) or g > limit:
            continue
        cz, cx = divmod(c, NX2)
        for dx, dz, w in _NB:
            mx, mz = cx + dx, cz + dz
            if 0 <= mx < NX2 and 0 <= mz < NZ2 and V2[mz, mx]:
                m = mz * NX2 + mx; ng = g + w * TS
                if ng < dist_.get(m, 1e18):
                    dist_[m] = ng; heapq.heappush(q, (ng, m))
    _TREE[c0] = (limit, dist_)
    return dist_


def track_leg(a, b, limit):
    """The way from a to b along the visible tracks (m; None: none within limit)."""
    ca, da = tcell(a); cb, db = tcell(b)
    g = tree(ca, limit).get(cb)
    return None if g is None else g + da + db


ONLY = None
if "--only" in sys.argv:                       # set these levels again, the map's last control and finish kept (the others too)
    ONLY = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    _old = next(c for c in R["courses"] if any(k.get("code") == str(LAST_CODE) for k in c["controls"]))
    _lc = next(k for k in _old["controls"] if k.get("code") == str(LAST_CODE)); _fin = _old["controls"][-1]
    _d = np.hypot(XY[:, 0] - _lc["x"], XY[:, 1] - _lc["z"])
    if _d.min() > 3:                           # the last control is no site any more (sites read again): it is one all the same
        XY = np.vstack([XY, [[_lc["x"], _lc["z"]]]]); KIND.append(_lc.get("feature", "junction"))
        SITE_HAND = np.append(SITE_HAND, d_hand[int(_lc["z"]), int(_lc["x"])])
        BLUE_OK = np.append(BLUE_OK, False); YELLOW_OK = np.append(YELLOW_OK, False); EXTRA = np.append(EXTRA, False); _YOK.clear()
        _d = np.hypot(XY[:, 0] - _lc["x"], XY[:, 1] - _lc["z"])
    END = (int(_d.argmin()), (float(_lc["x"]), float(_lc["z"])), (float(_fin["x"]), float(_fin["z"])))
else:
    END = pick_end()
if END is None:
    sys.exit("no last control and finish found")
END_I, END_LC, END_FIN = END
_ds = np.hypot(pc - END_FIN[0], pr - END_FIN[1]); _dl = np.hypot(pc - END_LC[0], pr - END_LC[1])
pr, pc = pr[(_ds >= 40) & (_ds <= LAST_FROM_START) & (_dl >= 60)], pc[(_ds >= 40) & (_ds <= LAST_FROM_START) & (_dl >= 60)]
print("last control", KIND[END_I], [round(v) for v in END_LC], "finish", [round(v) for v in END_FIN],
      f"{math.hypot(END_FIN[0] - END_LC[0], END_FIN[1] - END_LC[1]):.0f} m", len(pr), "start cells", flush=True)


_vs = vis[pr, pc]
pr_v, pc_v = pr[_vs], pc[_vs]                  # the Bleu starts on a visible track


def leg_ok(L, a, b):
    """A leg's own test by the level: the Bleu's along the tracks (its length, else None), the Jaune's near the linear elements."""
    d = math.hypot(b[0] - a[0], b[1] - a[1])
    if L.get("track"):
        lo, hi = L["leg"]
        r = track_leg(a, b, hi * 1.6 + 60)
        if r is None or r > hi * 1.25 or r > L.get("ratio", 1.5) * d + 50:
            return None
        return r
    if L.get("lin"):
        m, mx = lin_stats(a, b)
        if m > L["line"][0] or mx > L["line"][1]:
            return None
    return d


def make(L, rng):
    lo, hi = L["leg"]
    sr, sc = (pr_v, pc_v) if L.get("track") and not NET_ALL else (pr, pc)
    if not len(sr):
        return None
    i0 = rng.integers(len(sr)); pts = [(float(sc[i0]), float(sr[i0]))]
    used = {END_I}; kinds = []; score = 0.0; legs = []; run = []
    for c_ in range(L["n"] - 1):
        last = pts[-1]
        d = np.hypot(XY[:, 0] - last[0], XY[:, 1] - last[1])
        ok = ((d > lo * 0.6) if L.get("track") else (d > lo)) & (d < hi)
        if L.get("sites"):
            ok &= BLUE_OK if L["sites"] == "blue" else yellow_ok(L)
        else:
            ok &= ~EXTRA
        if c_ == L["n"] - 2:                                          # within a leg of the shared last control
            e = np.hypot(XY[:, 0] - END_LC[0], XY[:, 1] - END_LC[1])
            ok &= (e >= max(60, lo * 0.4)) & (e <= hi)
        if L["site"] is not None:
            ok &= SITE_HAND <= L["site"]
        ok = np.nonzero(ok)[0]; rng.shuffle(ok)
        chosen = None
        for i in ok[:150]:
            if i in used:
                continue
            p = (XY[i, 0], XY[i, 1])
            if any(math.hypot(p[0] - q[0], p[1] - q[1]) < 60 for q in pts[1:]) or math.hypot(p[0] - END_LC[0], p[1] - END_LC[1]) < 60 \
                    or math.hypot(p[0] - END_FIN[0], p[1] - END_FIN[1]) < 40 or seg_dist(last, p, END_LC, END_FIN) < 30:
                continue
            if len(pts) >= 2:
                a1 = math.atan2(last[1] - pts[-2][1], last[0] - pts[-2][0]); a2 = math.atan2(p[1] - last[1], p[0] - last[0])
                if abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi) > math.radians(150):
                    continue                                          # a dog-leg
            if any(seg_dist(last, p, pts[j], pts[j + 1]) < L.get("sep", 40) for j in range(len(pts) - 2)):
                continue
            imp, slow, mean_h, max_h = line_stats(last, p)
            if imp > 0.25:
                continue
            if L["line"] and not L.get("lin") and (mean_h > L["line"][0] or max_h > L["line"][1]):
                continue
            r = leg_ok(L, last, p)
            if r is None or (L.get("track") and r < lo):
                continue
            chosen = (i, p, imp, slow, mean_h, r); break
        if chosen is None:
            return None
        i, p, imp, slow, mean_h, r = chosen
        used.add(i); pts.append(p); kinds.append(KIND[i]); legs.append(math.hypot(p[0] - last[0], p[1] - last[1])); run.append(r)
        rw = L["reward"]
        if rw == "easy" and L.get("track"):          # the Bleu: the tracks' way close to the straight line, junctions
            score += 1.0 - 2 * (r / max(legs[-1], 1) - 1) + (0.5 if KIND[i] == "junction" else 0)
        elif rw == "easy" and L.get("lin"):          # the Jaune: the linear elements close all along
            score += 1.0 - lin_stats(last, p)[0] / 60 + 0.3 * GOOD.get(KIND[i], 0.7)
        elif rw == "easy":
            score += 1.0 - mean_h / 100 + (0.5 if KIND[i] == "junction" else 0)
        elif rw == "features":
            score += GOOD.get(KIND[i], 0.7) + 0.4 * min(slow, 0.5)
        elif rw == "hard":
            score += GOOD.get(KIND[i], 0.7) + 0.3 * min(SITE_HAND[i], 120) / 120 - (0.6 if KIND[i] == "junction" else 0)
        else:                                                         # choice: long legs across slow or blocked ground
            score += GOOD.get(KIND[i], 0.7) + 1.2 * min(slow, 0.5) + 1.5 * min(imp, 0.2) + 0.6 * (legs[-1] > 0.6 * hi)
    # the last control: the map's own (END), reached by a usual leg; the finish: the map's own
    prev = pts[-1]; p = END_LC; dl = math.hypot(p[0] - prev[0], p[1] - prev[1])
    if dl < max(60, lo * 0.4) or dl > hi:
        return None
    if len(pts) >= 2:
        a1 = math.atan2(prev[1] - pts[-2][1], prev[0] - pts[-2][0]); a2 = math.atan2(p[1] - prev[1], p[0] - prev[0])
        if abs((a2 - a1 + math.pi) % (2 * math.pi) - math.pi) > math.radians(150):
            return None
    if any(seg_dist(prev, p, pts[j], pts[j + 1]) < L.get("sep", 40) for j in range(len(pts) - 2)) or line_stats(prev, p)[0] > 0.25:
        return None
    r = leg_ok(L, prev, p)
    if r is None:
        return None
    pts.append(p); kinds.append(KIND[END_I]); legs.append(dl); run.append(r)
    fin = END_FIN
    if fin is None:
        return None
    allp = pts + [fin]
    length = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(allp, allp[1:]))
    if L.get("track"):                               # the Bleu's length: the way run along the tracks
        length = sum(run) + math.hypot(fin[0] - p[0], fin[1] - p[1])
    span = (max(p[0] for p in allp) - min(p[0] for p in allp)) * (max(p[1] for p in allp) - min(p[1] for p in allp))
    score = score / L["n"] * 4 + 2.0 * len(set(kinds)) / len(kinds) - 8 * abs(length / 1000 - L["km"]) / L["km"] + 2 * span / (W * H)
    return score, allp, kinds, length


PAL = np.array([[235, 240, 228], [255, 222, 130], [250, 215, 130], [245, 205, 150], [235, 200, 145], [180, 225, 160], [195, 235, 175],
                [110, 195, 110], [150, 215, 140], [50, 150, 70], [160, 160, 160], [130, 130, 130], [40, 40, 40], [230, 150, 90],
                [80, 80, 80], [190, 190, 180], [150, 150, 140], [90, 160, 230], [210, 150, 90], [130, 190, 210], [70, 140, 200],
                [120, 180, 220], [20, 20, 20], [200, 40, 120], [230, 230, 120], [80, 150, 230], [60, 60, 60], [250, 250, 250],
                [10, 10, 10], [220, 170, 110]], np.uint8)
base = Image.fromarray(PAL[np.minimum(cls, len(PAL) - 1)]).convert("RGB")


def review(cid, allp):
    img = base.copy(); dr = ImageDraw.Draw(img)
    for a, b in zip(allp, allp[1:]):
        dr.line([a, b], fill=(200, 0, 160), width=3)
    for i, (x, z) in enumerate(allp):
        if i == 0:
            dr.polygon([(x, z - 22), (x - 19, z + 11), (x + 19, z + 11)], outline=(200, 0, 160), width=3)
        else:
            dr.ellipse([x - 18, z - 18, x + 18, z + 18], outline=(200, 0, 160), width=3)
            if i < len(allp) - 1:
                dr.text((x + 20, z - 20), str(i), fill=(200, 0, 160))
    img.save(P.parent / f"course_review_{cid}.png")


courses = []
for k, L in enumerate(LEVELS):
    if ONLY and L["id"] not in ONLY:
        old = next((c for c in R["courses"] if c["id"] == L["id"]), None)
        if old:
            courses.append(old)
        continue
    rng = np.random.default_rng(SEED * 100 + k)
    best, t0, tries = None, time.time(), 0
    while time.time() - t0 < BUDGET:
        tries += 1
        r = make(L, rng)
        if r and (best is None or r[0] > best[0]):
            best = r
    for fb in ([] if best else L.get("relax", [])):     # found nowhere: the level's relaxations, one after the other
        L2 = {**L, **fb}; use_net(fb.get("net") == "all"); t0 = time.time()
        while time.time() - t0 < BUDGET:
            tries += 1
            r = make(L2, rng)
            if r and (best is None or r[0] > best[0]):
                best = r
        use_net(False)
        if best:
            print(f"{L['id']}: found with {fb}", flush=True)
            break
    if best is None:
        print(f"{L['id']}: no course found in {tries} tries", flush=True)
        old = next((c for c in R["courses"] if c["id"] == L["id"]), None) if ONLY else None
        if old:
            print(f"{L['id']}: the course of before kept", flush=True); courses.append(old)
        continue
    score, allp, kinds, length = best
    up = sum(climb(a, b) for a, b in zip(allp, allp[1:]))
    legs = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(allp, allp[1:])]
    print(f"{L['id']}: {len(allp) - 2} controls, {length / 1000:.2f} km, climb {up:.0f} m, legs {min(legs):.0f}-{max(legs):.0f} m, "
          f"score {score:.2f}, {tries} tries, kinds {kinds}", flush=True)
    codes = list(range(31, 31 + len(kinds) - 1)); rng.shuffle(codes); codes.append(LAST_CODE)   # the shared last control's code
    ctl = [{"kind": "start", "x": round(allp[0][0], 1), "z": round(allp[0][1], 1)}]
    for (x, z), kd_, code in zip(allp[1:-1], kinds, codes):
        ctl.append({"kind": "control", "x": round(x, 1), "z": round(z, 1), "code": str(code), "feature": kd_})
    ctl.append({"kind": "finish", "x": round(allp[-1][0], 1), "z": round(allp[-1][1], 1)})
    courses.append({"id": L["id"], "controls": ctl, "length": round(length), "climb": int(round(up / 5.0) * 5)})
    review(L["id"], allp)

R.pop("course", None)
R["courses"] = courses
json.dump(R, open(P / "race.json", "w"), indent=1)
print("written", P / "race.json", len(courses), "courses")

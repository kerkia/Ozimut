"""The clubs' public digest (docs/sites/design.md « Live data »; owner, 2026-12-01): what a club's website at ozimut.com/<name>
shows by itself — its runners' last results, its ranking lines, its palmarès, its figures and records — computed once per build
from the files build_site and site_extras have just published, so that the serving Function reads one small file a club.

    <country folder>/clubsite/p<n>.json = { "<club code>": { name, asOf, publicFrom, weekend, results, ranking, palmares,
                                                           figures, records, season, organised } }

`n` = site_io.club_pack(code, PACKS) (functions/_lib/sitedata.js computes the same); the shapes are those of
site/assets/js/sitekit/schema.js LIVE, with these additions the server reads and never sends as they are:
  - every line naming a runner carries `id` (the published runner id, « fr123456 », to drop those in a site's
    settings.hidden) and `minor` (a category H/D 10-16, or one not known: the server shortens the name to `short`,
    « Prénom N. », unless the site's publicData.minors is "full");
  - `ranking` is { asOf, members: true, byTerrain: { For: { asOf, terrain, ranked, rows, progress, cup? }, Spr: … } }: the
    server picks the block's terrain, and serves it only to the club's signed-in members unless the site says "public";
  - palmarès `what` is a key (« champ.fmd », « relay.cfc1 »: the championship or relay competition, champs.py / relays.py
    keys) the site's texts name; a title of a season before the public period (`publicFrom`) keeps its name for members only;
  - `organised` (the « organisations » block, merged by sitedata.js with the club's Orga events and the agenda): the
    competitions the club organised — the federation's of the last ORG_SEASONS seasons (public copy), then the organisers'
    lists of the last WINDOW_DAYS days the federation has not published yet —, newest first, ORG_MAX at most:
    [{ id, key?, date, name, place, n, format, discipline, level?, href, splits? }] (`key`: the provisional results' key, which
    sitedata.js matches with an Orga event's race key).
  - `season` (the « season » block, owner 2026-12-02): the season's best women and men per discipline — the season is the
    calendar year of the data's day, the previous one before 1 April —, each runner's performance the mean of their best
    SEASON_BEST Ozimut race scores of the season (status ok, score > 0), SEASON_MIN scored races at least, counted for the
    club of their latest race of the season; forest and sprint, VTT and ski only when SEASON_EXTRA_MIN runners of the club
    have a performance there; SEASON_TOP a sex, ties by more races then name. Null when the club has none.

What may be used: the federation's results of the PUBLIC period only (France: the public copy <country>/pub/, the seasons FFCO
shows without a login; a country whose data is all public: its own folder), the organisers' lists as their public copy
publishes them (site/data/prov/pub/), club-level palmarès (champs.json, relays.json, cfc.json) and aggregates. Anonymised
runners (privacy.py: licence 9000000N, « Coureur anonyme … ») never appear. Deterministic: the day is the data's (meta's last
month-end point, the provisional index's generation), no network.

    py site_clubsite.py [--out site/data/fr] [--dest <folder>] [--selftest]

A club's « members » here are the runners whose last race of the last 12 months was for it (licence counts are not known).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

import privacy
from site_io import COURSE_GROUP, Courses, club_pack, dump, prune

ROOT = Path(__file__).parent
PACKS = 67                      # clubsite/p<n>.json: a prime, as build_site CLUB_PACKS (sitedata.js PACKS: keep them equal)
WINDOW_DAYS = 60                # results: the last 60 days…
MAX_RACES = 8                   # … the latest 8 races
WEEKEND_LINES = 40
RANK_ROWS = 400                 # a club's ranking lines kept per discipline (the largest clubs rank ~300)
FROM_YEAR = 2011                # palmarès: from the archive's first complete season
METHOD = "top6w"                # the published method (« méthode Ozimut »)
TERRAINS = ("For", "Spr", "VTT", "Ski")
ORG_SEASONS = 3                 # organised: the federation's competitions of the last 3 seasons…
ORG_MAX = 30                    # … and the organisers' recent lists, 30 at most
SEASON_BEST = 3                 # season: the mean of a runner's best 3 Ozimut scores…
SEASON_MIN = 2                  # … of 2 scored races at least
SEASON_TOP = 5                  # the best 5 women and 5 men a discipline (the block shows 3 by default)
SEASON_EXTRA_MIN = 6            # VTT and ski only when 6 of the club's runners have a performance there
PROV_TERRAIN = {"Forêt": "For", "Sprint": "Spr", "VTT": "VTT", "Ski": "Ski"}
R_CIRCID, R_COMP, R_CIRCUIT, R_DATE, R_TERRAIN, R_EPREUVE, R_GROUPE, R_CAT, R_CLUB, R_PLACE, R_NCIRC, R_TIME, R_STATUS = \
    0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13
R_SCORE = 22                    # data.js R.t6Score
C_LIC, C_PLACE, C_STATUS, C_CAT = 0, 1, 3, 4
RESULT_KINDS_NOT = {"startlist", "startfile", "registration", "announcement", "coursedata", "unparsed", "empty", "refused",
                    "platform"}


def _read(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    except (OSError, ValueError):
        return None


def club_code(club) -> str | None:
    m = re.match(r"^\s*(\d{4})[A-Z]*\s*$", str(club or ""))
    return m.group(1) if m else None


def _fold(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).lower()
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())


def cat_age(cat) -> int | None:
    m = re.match(r"^\s*[HDMWF]\s*(\d{1,2})\b", str(cat or ""), re.I)
    return int(m.group(1)) if m else None


def is_minor(cat) -> bool:
    """H/D 10-16, or a category not known (the name is then shortened: privacy first)."""
    a = cat_age(cat)
    return a is None or a <= 16


def anonymous(name, lic=None) -> bool:
    return privacy.is_pseudo(lic) or str(name or "").strip().lower().startswith(privacy.LABEL.lower())


def _cap(w: str) -> str:
    return "-".join("'".join(p[:1].upper() + p[1:].lower() for p in part.split("'")) for part in w.split("-"))


def split_name(name: str) -> tuple[str, str]:
    """(first names, surname) of a published name: « DUPONT Marie », « Marie Dupont », « Marie DUPONT »."""
    words = str(name or "").split()
    if not words:
        return "", ""
    upper = [w for w in words if len(re.sub(r"[^A-Za-zÀ-ÿ]", "", w)) > 1 and w == w.upper() and w != w.lower()]
    if upper and len(upper) < len(words):
        return " ".join(w for w in words if w not in upper), " ".join(upper)
    if upper:                                   # all in capitals: « DUPONT MARIE » — the federation's order, surname first
        return " ".join(words[1:]), words[0]
    return words[0], " ".join(words[1:])


def display(name: str) -> tuple[str, str]:
    """(« Marie Dupont », « Marie D. »)."""
    first, last = split_name(name)
    first = " ".join(_cap(w) for w in first.split())
    last = " ".join(_cap(w) for w in last.split())
    full = f"{first} {last}".strip()
    return full, (f"{first} {last[:1]}.".strip() if last else first)


def level_of(groupe: str, title: str) -> str | None:
    g = str(groupe or "").replace("Groupe ", "").strip()
    if g in ("A", "B1", "C1"):
        return "Nat."
    if g in ("B2", "C2", "C"):
        return "Rég."
    if g == "D":
        return "Dép." if "départ" in (title or "").lower() else "Rég."
    return None


def iso_week(day: str) -> tuple[int, int]:
    y, w, _ = date.fromisoformat(day).isocalendar()
    return y, w


def _week_before(wk: tuple[int, int]) -> tuple[int, int]:
    d = date.fromisocalendar(wk[0], wk[1], 1) - timedelta(days=7)
    y, w, _ = d.isocalendar()
    return y, w


def person(name, lic, cat, prefix) -> dict:
    full, short = display(name)
    out = {"name": full, "minor": is_minor(cat)}
    if out["minor"]:
        out["short"] = short
    if lic and str(lic).isdigit():
        out["id"] = f"{prefix}{lic}"
    return out


class Data:
    """A country's published files, as the digest reads them."""

    def __init__(self, out: Path, prov: Path | None):
        self.out = out
        pub = out / "pub"
        self.src = pub if (pub / "meta.json").exists() else out
        self.meta = _read(self.src / "meta.json") or {}
        full_meta = _read(out / "meta.json") or {}
        self.public_from = int(self.meta.get("public_from") or 0) or None
        self.cc = str(full_meta.get("country") or self.meta.get("country") or out.name).upper()
        self.prefix = self.cc.lower()
        self.club_names = {**((full_meta.get("names") or {}).get("clubs") or {})}
        months = self.meta.get("months") or full_meta.get("months") or []
        self.prov_dir = prov
        self.prov_index = _read(prov / "index.json") if prov else None
        gen = str((self.prov_index or {}).get("generated") or "")[:10]
        self.as_of = max([d for d in (months[-1] if months else "", gen) if d] or [date.today().isoformat()])
        self.comps = (_read(self.src / "competitions.json") or {}).get("rows", {})
        runners = _read(self.src / "runners.json") or {"cols": [], "rows": []}
        ix = {c: i for i, c in enumerate(runners["cols"])}
        self.runners = {}
        for r in runners["rows"]:
            lic = str(r[ix["licence"]])
            if anonymous(r[ix["nom"]], lic):
                continue
            self.runners[lic] = {"name": r[ix["nom"]], "sex": r[ix.get("sexe", 2)], "cat": r[ix["cat"]] if "cat" in ix else None,
                                 "club": r[ix["club"]] if "club" in ix else None}
        self.courses = Courses(self.src, self.meta.get("c_group") or COURSE_GROUP)


def club_aliases(d: Data) -> dict[str, str]:
    """A folded club name -> its code, from every list of names the site has (meta, relays' aliases, the directory)."""
    out: dict[str, str] = {}
    for code, name in d.club_names.items():
        out.setdefault(_fold(name), code)
    for code, names in ((_read(d.out / "relays.json") or {}).get("clubs") or {}).items():
        for n in names or []:
            out.setdefault(_fold(n), code)
    for lg in (_read(d.out / "clubdir.json") or {}).get("ligues") or []:
        for dp in lg.get("depts") or []:
            for c in dp.get("clubs") or []:
                if re.match(r"^\d{4}$", str(c.get("code") or "")):
                    out.setdefault(_fold(c.get("name")), str(c["code"]))
    out.pop("", None)
    return out


def club_of_list(row: dict, aliases: dict[str, str]) -> str | None:
    """The club of an organiser's result row: its number, else its name (a name the list cut short too)."""
    code = club_code(row.get("club_code")) or club_code(str(row.get("club_code") or "")[:4])
    if code:
        return code
    m = re.match(r"^\s*(\d{4})\b", str(row.get("club") or ""))
    if m:
        return m.group(1)
    f = _fold(row.get("club"))
    if not f:
        return None
    if f in aliases:
        return aliases[f]
    if len(f) >= 12:
        hits = {c for n, c in aliases.items() if n.startswith(f)}
        if len(hits) == 1:
            return hits.pop()
    return None


# ---- the results: the federation's (public period) and the organisers' lists ----------------------------------------------
def season_of(as_of: str) -> int:
    """The season the « season » block shows: the data day's calendar year, the previous one before 1 April."""
    y = int(as_of[:4])
    return y - 1 if as_of[5:10] < "04-01" else y


def official_results(d: Data, since: str):
    """Per club: { cid: [rows] } of its runners' races since `since`, and the season's per-runner stats for the records and
    figures; d.season_scores (lic -> terrain -> [(score, cid, day)]) and d.season_last (lic -> (day, club, cat)) for the
    « season » block. One pass over the runners' race files."""
    recent = defaultdict(lambda: defaultdict(list))            # club -> cid -> [(lic, row)]
    season = str(d.as_of[:4])
    year_ago = (date.fromisoformat(d.as_of) - timedelta(days=365)).isoformat()
    member = {}                                                # lic -> (last day, club, cat) over 12 months
    stats = defaultdict(lambda: defaultdict(lambda: {"races": 0, "podiums": 0, "weeks": set()}))   # club -> lic -> …
    per_season = defaultdict(lambda: defaultdict(dict))        # club -> season -> lic -> True (fallback for figures)
    best_season = str(season_of(d.as_of))
    d.season_scores = defaultdict(lambda: defaultdict(list))
    d.season_last = {}
    for f in sorted((d.src / "r").glob("*.json")):
        for lic, rows in (_read(f) or {}).items():
            if privacy.is_pseudo(lic) or lic not in d.runners:
                continue
            for r in rows:
                day, code, status = str(r[R_DATE]), club_code(r[R_CLUB]), r[R_STATUS]
                if not code or status == "nc" or day > d.as_of:
                    continue
                per_season[code][day[:4]][lic] = True
                if day[:4] == best_season and r[R_TERRAIN] in TERRAINS:
                    if lic not in d.season_last or day >= d.season_last[lic][0]:
                        d.season_last[lic] = (day, code, r[R_CAT])
                    sc = r[R_SCORE] if len(r) > R_SCORE else None
                    if status == "ok" and sc and sc > 0:
                        d.season_scores[lic][r[R_TERRAIN]].append((sc, r[R_COMP], day))
                if day >= since:
                    recent[code][r[R_COMP]].append((lic, r))
                if day > year_ago and (lic not in member or day >= member[lic][0]):
                    member[lic] = (day, code, r[R_CAT])
                if day[:4] == season:
                    s = stats[code][lic]
                    s["races"] += 1
                    s["weeks"].add(iso_week(day))
                    if status == "ok" and r[R_PLACE] and r[R_PLACE] <= 3 and (r[R_NCIRC] or 0) >= 4:
                        s["podiums"] += 1
    return recent, member, stats, per_season


def _cat_places(d: Data, cid) -> dict:
    """{(licence): (category place, finishers of the category on that circuit)} of a competition, from its results file (when
    there is one)."""
    res = d.courses.get(cid)
    out = {}
    for circ in (res or {}).get("circuits") or []:
        by = defaultdict(list)
        for r in circ.get("rows") or []:
            if r[C_STATUS] == "ok" and r[C_PLACE]:
                by[r[C_CAT]].append(r)
        for cat, rows in by.items():
            rows.sort(key=lambda r: r[C_PLACE])
            for i, r in enumerate(rows, start=1):
                out[str(r[C_LIC])] = (i, len(rows))
    return out


def official_race(d: Data, cid, items, prov_key: str | None) -> dict:
    c = d.comps.get(str(cid)) or []
    date_, title, where, groupe = (c[0], c[1], c[2], c[4]) if len(c) > 4 else (items[0][1][R_DATE], "", "", "")
    cats = _cat_places(d, cid)
    rows = []
    for lic, r in items:
        p = person(d.runners[lic]["name"], lic, r[R_CAT], d.prefix)
        cp = cats.get(str(lic))
        # a podium is a place on the circuit (owner, 2026-12-01: « only on circuits, not per category »), 4 finishers at least
        podium = r[R_STATUS] == "ok" and bool(r[R_PLACE]) and r[R_PLACE] <= 3 and (r[R_NCIRC] or 0) >= 4
        row = {**p, "place": r[R_PLACE] if r[R_STATUS] == "ok" else None, "cat": r[R_CAT] or "", "circuit": r[R_CIRCUIT] or "",
               "time": r[R_TIME] if r[R_STATUS] == "ok" else None, "status": r[R_STATUS]}
        if cp:
            row["catPlace"] = cp[0]
        sc = r[R_SCORE] if len(r) > R_SCORE else None
        if sc is not None:
            row["score"] = sc
        if podium:
            row["podium"] = True
        rows.append(row)
    rows.sort(key=lambda x: (x["place"] is None, x["place"] or 0, x["name"]))
    out = {"id": f"c{cid}", "date": date_, "race": title, "place": where, "rows": rows,
           "href": f"ozimut:results:{prov_key}" if prov_key else f"/#/courses?id={cid}", "src": "official"}
    lv = level_of(groupe, title)
    if lv:
        out["level"] = lv
    return out


def best_doc(race: dict) -> dict | None:
    docs = [x for x in race.get("docs") or [] if x.get("classes") and x.get("kind") not in RESULT_KINDS_NOT]
    return max(docs, key=lambda x: x.get("prio") or 0) if docs else None


def prov_results(d: Data, since: str, aliases: dict, official_ids: set) -> dict:
    """Per club: [race] of the organisers' lists (public copy) of the window, races the federation already published left out."""
    out = defaultdict(list)
    if not d.prov_index:
        return out
    by_name = defaultdict(dict)                     # club -> name key -> licence (the club's own runners)
    for lic, r in d.runners.items():
        code = club_code(r["club"])
        if code:
            by_name[code][privacy.name_key(r["name"])] = lic
    for race in d.prov_index.get("races") or []:
        cc = (race.get("country") or "FR").upper()
        day = str(race.get("date_iso") or "")
        if cc != d.cc or not race.get("results") or not (since <= day <= d.as_of):
            continue
        if race.get("ffco_id") is not None and str(race["ffco_id"]) in official_ids:
            continue
        body = _read(d.prov_dir / f"{race['key']}.json")
        doc = best_doc(body or {})
        if not doc:
            continue
        per = defaultdict(list)
        for k in doc["classes"]:
            for r in k.get("runners") or []:
                if anonymous(r.get("name")):
                    continue
                code = club_of_list(r, aliases)
                if not code:
                    continue
                cat = r.get("category") or (k.get("name") if cat_age(k.get("name")) is not None else None)
                lic = by_name.get(code, {}).get(privacy.name_key(r.get("name")))
                if lic and not cat:
                    cat = d.runners[lic]["cat"]
                status = r.get("status") or "ok"
                place = r.get("place") if status == "ok" else None
                n_ok = sum(1 for x in k.get("runners") or [] if (x.get("status") or "ok") == "ok")
                name = d.runners[lic]["name"] if lic else r.get("name")
                row = {**person(name, lic, cat, d.prefix), "place": place, "cat": cat or "",
                       "circuit": k.get("name") if doc.get("by") != "category" else "",
                       "time": r.get("time_s") if status == "ok" else None, "status": status}
                if place and place <= 3 and n_ok >= 4 and doc.get("by") != "category":     # circuit places only
                    row["podium"] = True
                per[code].append(row)
        for code, rows in per.items():
            rows.sort(key=lambda x: (x["place"] is None, x["place"] or 0, x["name"]))
            item = {"id": race["key"], "date": day, "race": race.get("name") or "", "place": race.get("place") or "",
                    "rows": rows, "href": f"ozimut:results:{race['key']}", "src": "organiser"}
            if race.get("cn"):
                item["cn"] = True
            out[code].append(item)
    return out


def weekend_of(races: list[dict]) -> dict | None:
    """The latest week the club's runners raced: its races, runners, podiums and lines."""
    if not races:
        return None
    wk = max(iso_week(r["date"]) for r in races)
    mine = [r for r in races if iso_week(r["date"]) == wk]
    days = sorted(r["date"] for r in mine)
    lines, people, podiums = [], set(), 0
    for r in mine:
        for x in r["rows"]:
            people.add(x.get("id") or x["name"])
            podiums += bool(x.get("podium"))
            line = {k: x[k] for k in ("name", "short", "minor", "id", "cat", "podium", "status", "time") if k in x}
            line["place"] = x.get("place")
            line["race"] = r["race"]
            lines.append(line)
    lines.sort(key=lambda x: (not x.get("podium"), x["place"] is None, x["place"] or 0, x["name"]))
    return {"label": days[0] if days[0] == days[-1] else f"{days[0]}/{days[-1]}", "from": days[0], "to": days[-1],
            "races": len(mine), "runners": len(people), "podiums": podiums, "lines": lines[:WEEKEND_LINES],
            "links": [{"label": r["race"], "href": r["href"]} for r in sorted(mine, key=lambda r: (r["date"], r["race"]))]}


# ---- the ranking ------------------------------------------------------------------------------------------------------------
def rankings(d: Data) -> dict:
    """club -> { terrain: { asOf, terrain, ranked, rows, progress } } at the latest month-end point of the published method."""
    seasons = d.meta.get("seasons") or []
    out = defaultdict(dict)
    if not seasons:
        return out
    y = seasons[-1]
    attr = _read(d.src / "snap" / f"attr_{y}.json") or {}
    for t in TERRAINS:
        snap = _read(d.src / "snap" / f"{METHOD}_{t}_{y}.json")
        if not snap or not snap.get("rows"):
            continue
        last = len(snap["months"]) - 1
        per = defaultdict(list)
        for row in snap["rows"]:
            lic = str(row[0])
            v = row[1 + last] if len(row) > 1 + last else None
            if not v or privacy.is_pseudo(lic) or lic not in d.runners:
                continue
            a = attr.get(lic)
            code = club_code(a[1]) if a else None
            if not code:
                continue
            prev = row[last] if last >= 1 else None
            per[code].append((lic, a[0], v, (v - prev) if prev else None))
        for code, rows in per.items():
            rows.sort(key=lambda x: (-x[2], x[0]))
            lines = []
            for i, (lic, cat, v, delta) in enumerate(rows[:RANK_ROWS], start=1):
                line = {**person(d.runners[lic]["name"], lic, cat, d.prefix), "rank": i, "cat": cat or "", "value": v}
                if delta:
                    line["delta"] = delta
                lines.append(line)
            prog = sorted((x for x in lines if (x.get("delta") or 0) > 0), key=lambda x: (-x["delta"], x["rank"]))[:5]
            out[code][t] = {"asOf": snap["months"][last], "terrain": t, "ranked": len(rows), "rows": lines,
                            "progress": [{k: x[k] for k in ("name", "short", "minor", "id", "cat", "delta") if k in x} for x in prog]}
    return out


def cups(d: Data) -> dict:
    cfc = _read(d.out / "cfc.json") or {}
    clubs = cfc.get("clubs") or {}
    seasons = cfc.get("seasons") or []
    if not seasons:
        return {}
    s = str(seasons[-1])
    of = sum(1 for v in clubs.values() if s in v)
    return {code: {"place": v[s][0], "of": of, "season": int(s)} for code, v in clubs.items() if s in v}


# ---- palmarès ---------------------------------------------------------------------------------------------------------------
def palmares(d: Data, from_year: int = FROM_YEAR) -> dict:
    out = defaultdict(lambda: {"titles": [], "relays": []})
    champs = _read(d.out / "champs.json") or {}
    for key, eds in (champs.get("editions") or {}).items():
        for year, ed in eds.items():
            if not str(year).isdigit() or int(year) < from_year:
                continue
            for cat, rows in (ed.get("cats") or {}).items():
                for r in rows or []:
                    place, lic, name, club, status = r[0], r[1], r[2], r[3], (r[5] if len(r) > 5 else "")
                    code = club_code(club)
                    if not code or not place or place > 3 or status == "hc" or anonymous(name, lic):
                        continue
                    out[code]["titles"].append({"year": int(year), "what": f"champ.{key}", "cat": cat, "medal": place,
                                                **{("who" if k == "name" else k): v for k, v in person(name, lic, cat, d.prefix).items()}})
    relays = _read(d.out / "relays.json") or {}
    for comp, years in (relays.get("rows") or {}).items():
        for year, rows in years.items():
            if not str(year).isdigit() or int(year) < from_year:
                continue
            best = {}
            for r in rows or []:
                code = club_code(r[2])
                if code and r[0] and (code not in best or r[0] < best[code][0]):
                    best[code] = r
            for code, r in best.items():
                out[code]["relays"].append({"year": int(year), "what": f"relay.{comp}", "place": r[0], "team": r[1]})
    for p in out.values():
        p["titles"].sort(key=lambda x: (-x["year"], x["medal"], x["what"], x["cat"], x["who"]))
        p["relays"].sort(key=lambda x: (-x["year"], x["place"], x["what"]))
    return out


# ---- figures and records ----------------------------------------------------------------------------------------------------
def band(cat) -> str | None:
    a = cat_age(cat)
    if a is None:
        return None
    lo = 20 if a == 21 else (a // 10) * 10
    return f"{lo}+" if lo >= 80 else f"{lo}-{lo + 9}"


def figures(d: Data, member: dict, ranked: dict, per_season: dict) -> dict:
    by_club = defaultdict(list)
    for lic, (_day, code, cat) in member.items():
        by_club[code].append((lic, cat))
    seasons_from_pyr = defaultdict(dict)
    for f in sorted((d.out / "pyramid").glob("*.json")):
        if not f.stem.isdigit():
            continue
        for cat, club, _flags, n in (_read(f) or {}).get("rows") or []:
            code = club_code(club)
            if code:
                seasons_from_pyr[code][int(f.stem)] = seasons_from_pyr[code].get(int(f.stem), 0) + n
    out = {}
    for code in set(by_club) | set(ranked) | set(seasons_from_pyr) | set(per_season):
        people = by_club.get(code, [])
        women = sum(1 for lic, cat in people if (d.runners[lic].get("sex") or str(cat or "")[:1]) in ("D", "F", "W"))
        juniors = sum(1 for _lic, cat in people if (cat_age(cat) or 99) <= 20)
        pyr = defaultdict(lambda: {"w": 0, "m": 0})
        for lic, cat in people:
            b = band(cat)
            if b:
                pyr[b]["w" if str(cat)[:1] in ("D", "F", "W") else "m"] += 1
        seasons = seasons_from_pyr.get(code) or {int(y): len(v) for y, v in per_season.get(code, {}).items()}
        out[code] = {"members": len(people), "juniors": juniors, "women": round(women / len(people), 3) if people else 0,
                     "ranked": len(ranked.get(code, set())),
                     "seasons": [{"year": y, "members": n} for y, n in sorted(seasons.items())],
                     "pyramid": [{"band": b, **v} for b, v in sorted(pyr.items(), key=lambda kv: int(re.match(r"\d+", kv[0]).group()))]}
    return out


def records(d: Data, stats: dict, latest_week: tuple[int, int]) -> dict:
    out = {}
    for code, per in stats.items():
        recs = []

        def top(key, value_of, label, keep=lambda lic: True):
            vals = [(value_of(s), lic) for lic, s in per.items() if keep(lic)]
            vals = [x for x in vals if x[0] > 0]
            if not vals:
                return
            best = max(v for v, _ in vals)
            for v, lic in sorted((x for x in vals if x[0] == best), key=lambda x: d.runners[x[1]]["name"])[:3]:
                r = d.runners[lic]
                recs.append({"label": label, "value": v, **{("who" if k == "name" else k): x
                                                            for k, x in person(r["name"], lic, r["cat"], d.prefix).items()}})

        def group(lic):
            r = d.runners[lic]
            cat = str(r.get("cat") or "")
            sex = "w" if (r.get("sex") or cat[:1]) in ("D", "F", "W") else "m"
            age = cat_age(cat)
            return f"{sex}{'21' if age is None or age >= 21 else 'y'}"

        # owner, 2026-12-01: no « weekends in a row »; the most podiums for women and men, 21 and over and under 21, apart
        top("races", lambda s: s["races"], "rec.races")
        for g in ("w21", "wy", "m21", "my"):
            top(g, lambda s: s["podiums"], f"rec.podiums_{g}", keep=lambda lic, g=g: group(lic) == g)
        if recs:
            out[code] = recs
    return out


def season_tops(d: Data) -> dict:
    """club -> the « season » block's data (the module's docstring, `season`)."""
    per = defaultdict(lambda: defaultdict(lambda: {"w": [], "m": []}))       # club -> terrain -> sex -> [line]
    for lic, by_t in getattr(d, "season_scores", {}).items():
        if lic not in d.season_last or lic not in d.runners:
            continue
        _day, code, cat = d.season_last[lic]
        r = d.runners[lic]
        sex = "w" if (r.get("sex") or str(cat or r.get("cat") or "")[:1]) in ("D", "F", "W") else "m"
        for t, scores in by_t.items():
            if len(scores) < SEASON_MIN:
                continue
            top = sorted(scores, key=lambda x: (-x[0], x[2]))
            best = top[:SEASON_BEST]
            line = {**person(r["name"], lic, cat, d.prefix), "cat": cat or "",
                    "value": int(round(sum(x[0] for x in best) / len(best))), "races": len(scores), "best": int(round(top[0][0]))}
            c = d.comps.get(str(top[0][1])) or []
            if len(c) > 1 and c[1]:
                line["bestRace"] = c[1]
            line["bestDate"] = top[0][2]
            per[code][t][sex].append(line)
    out = {}
    year = season_of(d.as_of)
    for code, terr in per.items():
        disc = []
        for t in TERRAINS:
            if t not in terr:
                continue
            g = terr[t]
            if t in ("VTT", "Ski") and len(g["w"]) + len(g["m"]) < SEASON_EXTRA_MIN:
                continue
            item = {"terrain": t}
            for sx in ("w", "m"):
                rows = sorted(g[sx], key=lambda x: (-x["value"], -x["races"], x["name"]))[:SEASON_TOP]
                item[sx] = [{"rank": i, **x} for i, x in enumerate(rows, start=1)]
            disc.append(item)
        if disc:
            out[code] = {"season": year, "asOf": d.as_of, "current": year == int(d.as_of[:4]), "disciplines": disc}
    return out


# ---- the competitions a club organised ----------------------------------------------------------------------------------------
def organised(d: Data, since: str, prov_key_of: dict[str, str]) -> dict[str, list]:
    """Per club: the competitions it organised (the module's docstring, `organised`). The federation's from the public copy's
    competitions.json (organizer « 7707 - NAME »), the organisers' lists of the provisional index whose federation id is not
    published (yet), each with its split analysis when the provisional results hold split times."""
    out: dict[str, list] = defaultdict(list)
    splits = {str(r["key"]) for r in (d.prov_index or {}).get("races") or [] if r.get("splits")}
    first = int(d.as_of[:4]) - ORG_SEASONS + 1
    for cid, c in d.comps.items():
        if len(c) < 9:
            continue
        day, title, where, organizer, groupe, epreuve, terrain, season, n = c[:9]
        code = club_code(str(organizer or "").split(" - ")[0])
        if not code or str(day) > d.as_of or int(season or str(day)[:4]) < first:
            continue
        key = prov_key_of.get(str(cid))
        it = {"id": f"c{cid}", "date": day, "name": title or "", "place": where or "", "n": n or 0, "format": epreuve or "",
              "discipline": terrain or "", "href": f"ozimut:race:{cid}"}
        if key:
            it["key"] = key
            if key in splits:
                it["splits"] = f"ozimut:splits:{key}"
        lv = level_of(groupe, title)
        if lv:
            it["level"] = lv
        out[code].append(it)
    for race in (d.prov_index or {}).get("races") or []:
        cc = (race.get("country") or "FR").upper()
        day, key = str(race.get("date_iso") or ""), str(race.get("key") or "")
        if cc != d.cc or not key or not race.get("results") or not (since <= day <= d.as_of):
            continue
        if race.get("ffco_id") is not None and str(race["ffco_id"]) in d.comps:
            continue                                  # the federation's line says it
        code = club_code(str(race.get("org") or "").split(" - ")[0])
        if not code:
            continue
        it = {"id": key, "key": key, "date": day, "name": race.get("name") or "", "place": race.get("place") or "",
              "n": race.get("runners") or 0, "format": race.get("epreuve") or "",
              "discipline": PROV_TERRAIN.get(str(race.get("terrain") or ""), ""), "href": f"ozimut:results:{key}"}
        if race.get("splits"):
            it["splits"] = f"ozimut:splits:{key}"
        out[code].append(it)
    for code in out:
        out[code] = sorted(out[code], key=lambda x: (x["date"], x["id"]), reverse=True)[:ORG_MAX]
    return out


# ---- the build --------------------------------------------------------------------------------------------------------------
def build(out: Path, prov: Path | None = None, dest: Path | None = None, verbose: bool = True) -> dict:
    """Write <dest or out>/clubsite/p<n>.json from a country's published folder `out`; -> what was written."""
    t0 = time.monotonic()
    out = Path(out)
    if prov is None:
        prov = out.parent / "prov" / "pub"
    dest = Path(dest) if dest else out
    d = Data(out, prov if prov.exists() else None)
    since = (date.fromisoformat(d.as_of) - timedelta(days=WINDOW_DAYS)).isoformat()
    aliases = club_aliases(d)
    recent, member, stats, per_season = official_results(d, since)
    prov_key_of = {}
    for r in (d.prov_index or {}).get("races") or []:
        if r.get("ffco_id") is not None:
            prov_key_of[str(r["ffco_id"])] = r["key"]
    official_ids = {str(cid) for per in recent.values() for cid in per}
    organisers = prov_results(d, since, aliases, official_ids | set(d.comps))
    ranks = rankings(d)
    ranked = {code: {x["id"] for t in per.values() for x in t["rows"] if "id" in x} for code, per in ranks.items()}
    cup = cups(d)
    palm = palmares(d)
    figs = figures(d, member, ranked, per_season)
    weeks = [iso_week(r[R_DATE]) for per in recent.values() for items in per.values() for _lic, r in items]
    latest_week = max(weeks) if weeks else iso_week(d.as_of)
    recs = records(d, stats, latest_week)
    orgd = organised(d, since, prov_key_of)
    seas = season_tops(d)
    codes = sorted(set(recent) | set(organisers) | set(ranks) | set(palm) | set(figs) | set(recs) | set(orgd) | set(seas))
    packs = defaultdict(dict)
    for code in codes:
        races = [official_race(d, cid, items, prov_key_of.get(str(cid))) for cid, items in recent.get(code, {}).items()]
        races += organisers.get(code, [])
        races.sort(key=lambda r: (r["date"], r["id"]), reverse=True)
        races = races[:MAX_RACES]
        terr = ranks.get(code) or {}
        if terr and code in cup:
            for v in terr.values():
                v["cup"] = cup[code]
        packs[club_pack(code, PACKS)][code] = {
            "name": d.club_names.get(code) or "", "asOf": d.as_of, "publicFrom": d.public_from,
            "weekend": weekend_of(races), "results": races,
            "ranking": {"members": True, "asOf": max((v["asOf"] for v in terr.values()), default=None), "byTerrain": terr},
            "palmares": palm.get(code) or {"titles": [], "relays": []},
            "figures": figs.get(code) or {"members": 0, "juniors": 0, "women": 0, "ranked": 0, "seasons": [], "pyramid": []},
            "records": recs.get(code) or [], "season": seas.get(code), "organised": orgd.get(code) or []}
    folder = dest / "clubsite"
    size = 0
    for n, body in sorted(packs.items()):
        size += dump(folder / f"p{n}.json", body)
    if folder.exists():
        prune(folder, {f"p{n}.json" for n in packs})
    held = {"clubs": len(codes), "files": len(packs), "bytes": size, "asOf": d.as_of, "s": round(time.monotonic() - t0, 1)}
    if verbose:
        print(f"  club sites' digest: {held}")
    return held


def safe_build(out: Path, **kw) -> dict | None:
    """build(), never a reason for the site's update to fail (the hourly runs): an error is printed and forgotten."""
    try:
        return build(out, **kw)
    except Exception as e:                       # noqa: BLE001 — logged, never raised
        print(f"  club sites' digest: not built ({type(e).__name__}: {e})")
        return None


# ---- the self-test: a generated pack against schema.js LIVE ------------------------------------------------------------------
def _keys(shape: str) -> set[str]:
    """The keys at the first level of the first { … } of a LIVE shape."""
    i = shape.find("{")
    depth, buf, keys = 0, "", set()
    for ch in shape[i:]:
        if ch in "{[(":
            depth += 1
            if depth == 1:
                continue
        if ch in "}])":
            depth -= 1
            if depth == 0:
                keys |= {m.group(1) for m in [re.match(r"\s*(\w+)\??", buf)] if m}
                break
        if depth == 1 and ch == ",":
            m = re.match(r"\s*(\w+)\??", buf)
            if m:
                keys.add(m.group(1))
            buf = ""
            continue
        if depth == 1:
            buf += ch
    return keys


def selftest(folder: Path) -> int:
    src = (ROOT / "site" / "assets" / "js" / "sitekit" / "schema.js").read_text(encoding="utf-8")
    live = dict(re.findall(r'^\s{2}(\w+):\s*"(.*)",\s*$', src.split("export const LIVE", 1)[1].split("};", 1)[0], re.M))
    need = {k: _keys(live[k]) for k in ("weekend", "results", "ranking", "palmares", "figures")}
    need["records"] = _keys(live["records"])
    need["resultRow"] = _keys(live["results"].split("rows:", 1)[1])
    need["rankRow"] = _keys(live["ranking"].split("rows:", 1)[1])
    need["title"] = _keys(live["palmares"].split("titles:", 1)[1])
    need["relay"] = _keys(live["palmares"].split("relays:", 1)[1])
    need["season"] = _keys(live["season"])
    need["seasonLine"] = _keys(live["season"].split("Line =", 1)[1])
    need["organised"] = {"id", "date", "name", "place", "n", "format", "discipline", "href"}     # the digest's own (docstring)
    # optional in the shapes (« key? ») or added by the server (sitedata.js: `byTerrain` is the digest's own ranking layout)
    optional = {"end", "level", "href", "theme", "note", "score", "status", "circuit", "delta", "cup", "who", "cat", "team", "byTerrain"}
    optional |= set(re.findall(r"(\w+)\?[:,}\s]", "".join(live.values())))
    bad, clubs = [], 0

    def check(where, obj, keys):
        miss = {k for k in keys - optional if k not in obj}
        if miss:
            bad.append(f"{where}: missing {sorted(miss)}")

    for f in sorted(folder.glob("p*.json")):
        for code, c in json.loads(f.read_text(encoding="utf-8")).items():
            clubs += 1
            if club_pack(code, PACKS) != int(f.stem[1:]):
                bad.append(f"{code}: in {f.name}")
            for k in ("name", "asOf", "weekend", "results", "ranking", "palmares", "figures", "records", "season", "organised"):
                if k not in c:
                    bad.append(f"{code}: no {k}")
            if c["weekend"]:
                check(f"{code} weekend", c["weekend"], need["weekend"])
            for r in c["results"]:
                check(f"{code} results", r, need["results"])
                for x in r["rows"]:
                    check(f"{code} result row", x, need["resultRow"])
                    if "id" in x and privacy.is_pseudo(x["id"][2:]):
                        bad.append(f"{code}: anonymised runner")
            for t, v in c["ranking"]["byTerrain"].items():
                check(f"{code} ranking {t}", v, need["ranking"])
                for x in v["rows"]:
                    check(f"{code} ranking row", x, need["rankRow"])
            for x in c["palmares"]["titles"]:
                check(f"{code} title", x, need["title"])
            for x in c["palmares"]["relays"]:
                check(f"{code} relay", x, need["relay"])
            check(f"{code} figures", c["figures"], need["figures"])
            for x in c["records"]:
                check(f"{code} record", x, need["records"])
            season_lines = []
            if c["season"]:
                check(f"{code} season", c["season"], need["season"])
                for g in c["season"]["disciplines"]:
                    if g["terrain"] not in TERRAINS:
                        bad.append(f"{code}: season terrain {g['terrain']}")
                    for sx in ("w", "m"):
                        rows = g.get(sx) or []
                        season_lines += rows
                        if len(rows) > SEASON_TOP or [x["value"] for x in rows] != sorted((x["value"] for x in rows), reverse=True):
                            bad.append(f"{code}: season {g['terrain']} {sx} not best first, {SEASON_TOP} at most")
                        for x in rows:
                            check(f"{code} season line", x, need["seasonLine"])
                            if x["races"] < SEASON_MIN:
                                bad.append(f"{code}: season line with {x['races']} races")
                            if "id" in x and privacy.is_pseudo(x["id"][2:]):
                                bad.append(f"{code}: anonymised runner in season")
            for x in c["organised"]:
                check(f"{code} organised", x, need["organised"])
                if not re.match(r"^ozimut:(race|results):", x["href"]) or ("splits" in x and not x["splits"].startswith("ozimut:splits:")):
                    bad.append(f"{code}: organised links {x['href']}")
            if len(c["organised"]) > ORG_MAX or [x["date"] for x in c["organised"]] != sorted((x["date"] for x in c["organised"]), reverse=True):
                bad.append(f"{code}: organised not newest first, {ORG_MAX} at most")
            for x in [y for r in c["results"] for y in r["rows"]] + c["records"] + season_lines:
                if x.get("minor") and not x.get("short"):
                    bad.append(f"{code}: a minor without a short name")
            if "Coureur anonyme" in json.dumps(c, ensure_ascii=False):
                bad.append(f"{code}: an anonymised runner's name")
    for b in bad[:30]:
        print("  FAIL", b)
    print(f"selftest: {clubs} clubs, {len(bad)} problems")
    return 1 if bad or not clubs else 0


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "site" / "data" / "fr", help="a country's published folder")
    ap.add_argument("--dest", type=Path, default=None, help="where clubsite/ is written (default: --out)")
    ap.add_argument("--prov", type=Path, default=None, help="the provisional results' public copy (default: <out>/../prov/pub)")
    ap.add_argument("--selftest", action="store_true", help="build, then check the packs' shapes against schema.js LIVE")
    a = ap.parse_args(argv)
    held = build(a.out, prov=a.prov, dest=a.dest)
    if a.selftest:
        return selftest((a.dest or a.out) / "clubsite")
    return 0 if held else 1


if __name__ == "__main__":
    sys.exit(main())

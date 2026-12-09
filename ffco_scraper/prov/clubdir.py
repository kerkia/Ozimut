"""The directory of France's clubs, committees and ligues with their websites (Stats › Clubs › « Annuaire », owner
2026-10-31): FFCO's structure pages on api.ffcorientation.fr — the list of ligues and committees (`/iframe/structures/`),
each ligue's page (`/iframe/ligues/<id>/`: its number, website and committees, and the clubs it holds directly) and each
committee's (`/iframe/comites/<id>/`: its département number, ligue, website and clubs). Numbers, names, websites and, since
2026-10-31 (owner), the contacts each page prints — its « Bureau » (the officers' names and roles), phone and e-mail, shown to
FFCO's licensees only (`contacts`, a file of its own the login gate keeps to them); never the postal address. A few pages a run, the
oldest first, each read again every week: a new website, a changed one or a new club shows within a week. A club found on
a committee's page that the club directory (races.read_directory) has not read yet is queued there at once, so its own
website comes at the next runs (its popup gives the club's contacts too). The site's files are France's `clubdir.json` and
`clubdir_contacts.json`, written by `build` when they changed."""

from __future__ import annotations

import html as htmlmod
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .races import DIR

SCHEMA = """
CREATE TABLE IF NOT EXISTS prov_struct (
  kind       TEXT NOT NULL,              -- 'ligue' | 'comite'
  id         INTEGER NOT NULL,           -- FFCO's own id (/iframe/ligues/<id>/)
  code       TEXT,                       -- 'AR' for a ligue, the département '01' for a committee
  name       TEXT,
  parent     INTEGER,                    -- a committee's ligue (its id)
  site       TEXT,                       -- the website the page gives ('' none)
  site_at    TEXT,                       -- when that website was first seen (a change resets it)
  contact    TEXT,                       -- JSON {bureau: [[name, role]], tel, email} as the page prints them; NULL = not read yet
  read_at    TEXT NOT NULL,              -- '' = never read
  seen_at    TEXT,                       -- last listed by FFCO (the structures' list or a ligue's page)
  PRIMARY KEY (kind, id)
);
CREATE TABLE IF NOT EXISTS prov_struct_club (
  id         INTEGER PRIMARY KEY,        -- the club directory's id (prov_club_dir.id)
  code       TEXT,                       -- FFCO club number '0109'
  name       TEXT,
  comite     INTEGER,                    -- the committee whose page lists it
  ligue      INTEGER,                    -- the ligue whose page lists it (directly, or through the committee)
  seen_at    TEXT NOT NULL
);
"""

EVERY_DAYS = 7          # a structure's page is read again after a week
FORGET_DAYS = 45        # a structure or club FFCO no longer lists leaves the directory after this


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _text(s: str) -> str:
    return re.sub(r"\s+", " ", htmlmod.unescape(re.sub(r"<[^>]+>", " ", s)).replace("\xa0", " ")).strip()


def _site(page: str) -> str:
    m = re.search(r"Site web(?:&nbsp;|\s)*:\s*<a href=\"([^\"]+)\"", page)
    return htmlmod.unescape(m.group(1)).strip() if m else ""


def _number(page: str) -> str | None:
    m = re.search(r"Num[ée]ro FFCO(?:&nbsp;|\s)*:\s*([0-9A-Za-z]{1,4})", page)
    return m.group(1).upper() if m else None


def _phone(s: str) -> str:
    """A French number written as France writes it: '+33614175471' -> '06 14 17 54 71'; anything else as given."""
    s = re.sub(r"\s+", " ", s).strip()
    d = re.sub(r"[^\d+]", "", s)
    if re.fullmatch(r"\+33\d{9}", d):
        d = "0" + d[3:]
    if re.fullmatch(r"0\d{9}", d):
        return " ".join(d[i:i + 2] for i in range(0, 10, 2))
    return s


def contact(page: str) -> dict:
    """The contacts a ligue's, committee's or club's page (or the club's popup) prints: its « Bureau » — [[name, role]] —,
    phone and e-mail; {} when it gives none. Never the postal address (« Siège social »)."""
    out = {}
    m = re.search(r"Bureau(?:&nbsp;|\s)*:(.*?)(?:<br\s*/?>|</p>)", page, re.S)
    if m:
        txt = _text(m.group(1))
        people = [[n.strip(" ,"), r.strip()] for n, r in re.findall(r"([^,()]+?)\s*\(([^)]*)\)", txt) if n.strip(" ,")]
        if not people:
            people = [[n.strip(), ""] for n in txt.split(",") if n.strip()]
        if people:
            out["bureau"] = people
    m = re.search(r"T[ée]l(?:&nbsp;|\s)*:\s*([^<]+)", page)
    if m and _text(m.group(1)):
        out["tel"] = _phone(_text(m.group(1)))
    m = re.search(r'href="mailto:([^"]+)"', page)
    if m:
        out["email"] = htmlmod.unescape(m.group(1)).strip()
    return out


def _links(page: str, kind: str) -> list[tuple[int, str]]:
    """(id, text) of the page's links to /iframe/<kind>/<id>/."""
    return [(int(i), _text(t)) for i, t in re.findall(rf'<a href="/iframe/{kind}/(\d+)/">(.*?)</a>', page, re.S)]


def _split(text: str) -> tuple[str | None, str]:
    """'0109 - O'BUGEY' -> ('0109', "O'BUGEY")."""
    m = re.match(r"\s*([0-9A-Za-z]{1,4})\s*-\s*(.*)", text)
    return (m.group(1).upper(), m.group(2).strip()) if m else (None, text.strip())


def parse_list(page: str) -> list[tuple[str, int, str | None, str]]:
    """The structures' page: [(kind, id, code, name)] from its two selects (committees with clubs, every ligue)."""
    out = []
    for name, kind in (("comite", "comite"), ("ligue", "ligue")):
        m = re.search(rf'<select name="{name}".*?</select>', page, re.S)
        for i, t in re.findall(r'<option value="(\d+)"[^>]*>(.*?)</option>', m.group(0) if m else "", re.S):
            code, nm = _split(_text(t))
            out.append((kind, int(i), code, nm))
    return out


def parse_page(page: str) -> dict:
    """A ligue's or a committee's page: its name, number, website, ligue (a committee's), committees (a ligue's) and clubs."""
    h1 = re.search(r"<h1>(.*?)</h1>", page, re.S)
    lig = _links(page, "ligues")
    return {"name": _text(h1.group(1)) if h1 else None, "code": _number(page), "site": _site(page), "contact": contact(page),
            "ligue": lig[0][0] if lig else None,
            "comites": [(i, *_split(t)) for i, t in _links(page, "comites")],
            "clubs": [(i, *_split(t)) for i, t in _links(page, "clubs")]}


def connect(con) -> None:
    con.executescript(SCHEMA)
    # columns added since the tables were made
    if "contact" not in {r[1] for r in con.execute("PRAGMA table_info(prov_struct)")}:
        con.execute("ALTER TABLE prov_struct ADD COLUMN contact TEXT")
    if "contact" not in {r[1] for r in con.execute("PRAGMA table_info(prov_club_dir)")}:
        con.execute("ALTER TABLE prov_club_dir ADD COLUMN contact TEXT")


def _set_site(con, kind: str, sid: int, site: str, stamp: str) -> bool:
    """Stores a structure's website; True when it changed (a new one, or another address)."""
    row = con.execute("SELECT site FROM prov_struct WHERE kind = ? AND id = ?", (kind, sid)).fetchone()
    old = row[0] if row else None
    if old == site:
        return False
    con.execute("UPDATE prov_struct SET site = ?, site_at = ? WHERE kind = ? AND id = ?", (site, stamp, kind, sid))
    return old is not None


def _club(con, cid: int, code: str | None, name: str, comite: int | None, ligue: int | None, stamp: str) -> None:
    con.execute("""INSERT INTO prov_struct_club (id, code, name, comite, ligue, seen_at) VALUES (?,?,?,?,?,?)
                   ON CONFLICT(id) DO UPDATE SET code = excluded.code, name = excluded.name,
                     comite = COALESCE(excluded.comite, prov_struct_club.comite), ligue = excluded.ligue,
                     seen_at = excluded.seen_at""",
                (cid, code.zfill(4) if code and code.isdigit() else code, name, comite, ligue, stamp))
    # a club the club directory has not read: its popup (and website) at the next runs
    con.execute("INSERT OR IGNORE INTO prov_club_dir (id, read_at) VALUES (?, '')", (cid,))


def read(con, f, per_run: int = 12) -> dict:
    """Reads FFCO's structure pages due (the list once a week, then a few pages a run, the oldest first).
    Returns {"read": pages read, "changed": websites changed or new}."""
    connect(con)
    stamp = _now()
    old = (datetime.now(timezone.utc) - timedelta(days=EVERY_DAYS)).isoformat()
    last = con.execute("SELECT v FROM prov_meta WHERE k = 'struct_list'").fetchone()
    got = {"read": 0, "changed": 0}
    if not last or last[0] < old:
        a = f.get(f"{DIR}/structures/", conditional=False)
        if a.status == 200:
            for kind, sid, code, name in parse_list(a.content.decode("utf-8", "replace")):
                con.execute("""INSERT INTO prov_struct (kind, id, code, name, read_at, seen_at) VALUES (?,?,?,?,'',?)
                               ON CONFLICT(kind, id) DO UPDATE SET seen_at = excluded.seen_at""",
                            (kind, sid, code, name, stamp))
            con.execute("INSERT OR REPLACE INTO prov_meta (k, v) VALUES ('struct_list', ?)", (stamp,))
            got["read"] += 1
    # the ligues first (their pages name the committees), then the committees; the first time (pages never read) all of
    # them at once, ~110 pages: the directory is only published complete (build); likewise once for the contacts
    # (2026-10-31: the pages read before kept none)
    if con.execute("SELECT 1 FROM prov_struct WHERE read_at = '' OR contact IS NULL LIMIT 1").fetchone():
        per_run = max(per_run, 150)
    due = con.execute("""SELECT kind, id FROM prov_struct WHERE read_at < ? OR contact IS NULL
                         ORDER BY kind = 'comite', read_at LIMIT ?""", (old, per_run)).fetchall()
    for kind, sid in due:
        if f.out_of_time():
            break
        a = f.get(f"{DIR}/{'ligues' if kind == 'ligue' else 'comites'}/{sid}/", conditional=False)
        if a.status == 404:            # gone: read again next week, forgotten once unlisted for FORGET_DAYS
            con.execute("UPDATE prov_struct SET read_at = ?, contact = COALESCE(contact, '{}') WHERE kind = ? AND id = ?",
                        (stamp, kind, sid))
            continue
        if a.status != 200:
            continue
        p = parse_page(a.content.decode("utf-8", "replace"))
        got["read"] += 1
        con.execute("UPDATE prov_struct SET code = COALESCE(?, code), name = COALESCE(?, name), parent = ?, read_at = ?, "
                    "contact = ? WHERE kind = ? AND id = ?",
                    (p["code"], p["name"], p["ligue"] if kind == "comite" else None, stamp,
                     json.dumps(p["contact"], ensure_ascii=False), kind, sid))
        got["changed"] += _set_site(con, kind, sid, p["site"], stamp)
        if kind == "ligue":
            for cid, code, name in p["comites"]:
                con.execute("""INSERT INTO prov_struct (kind, id, code, name, parent, read_at, seen_at)
                               VALUES ('comite',?,?,?,?,'',?)
                               ON CONFLICT(kind, id) DO UPDATE SET parent = excluded.parent, seen_at = excluded.seen_at""",
                            (cid, code, name, sid, stamp))
            for cid, code, name in p["clubs"]:          # clubs a ligue holds directly (no committee)
                _club(con, cid, code, name, None, sid, stamp)
        else:
            con.execute("UPDATE prov_struct SET seen_at = ? WHERE kind = 'comite' AND id = ?", (stamp, sid))
            for cid, code, name in p["clubs"]:
                _club(con, cid, code, name, sid, p["ligue"], stamp)
    read_ecoles(con, f)
    con.commit()
    return got


# ---- the clubs' orienteering schools (owner, 2026-12-04) ------------------------------------------------------------
# FFCO's JSON API (alpha, read-only, no login). Its list of schools is incomplete (2026-12-04: 136 entries, 76 clubs) while each
# club's own page gives its latest school (96 clubs): both are read, the list once a week, the clubs' pages a few a run.
API = "https://api.ffcorientation.fr/v1"
ECOLE_SEASONS = 2       # the last seasons shown: a season's labels come after its schools are declared (2026: all « Déclarée »)
ECOLE_PAGES = 30        # clubs' pages a run (~205 clubs: each read again within a week)


def _api_all(f, url) -> list | None:
    rows = []
    while url:
        a = f.get(url, conditional=False)
        if a.status != 200:
            return None
        try:
            d = json.loads(a.content.decode("utf-8"))
            rows += d["results"]
            url = d.get("next")
        except (ValueError, KeyError, TypeError):
            return None
    return rows


def _code(c: str) -> str:
    return c.zfill(4) if c.isdigit() else c


def read_ecoles(con, f, per_run: int = ECOLE_PAGES) -> int:
    """FFCO's « écoles de CO » by club, kept in prov_meta « ecoles_api »: {"list": {club: [[season, label], …]}, "at",
    "ids": {club: FFCO id}, "page": {club: {"e": [season, label] | null, "at"}}}, the label as FFCO writes it
    (« Déclarée », « Labellisée », « Homologuée »). Returns the number of requests made."""
    row = con.execute("SELECT v FROM prov_meta WHERE k = 'ecoles_api'").fetchone()
    try:
        st = json.loads(row[0]) if row else {}
    except ValueError:
        st = {}
    st.setdefault("page", {})
    week = (datetime.now(timezone.utc) - timedelta(days=EVERY_DAYS)).isoformat()
    n = 0
    if st.get("at", "") < week:
        eco, clubs = _api_all(f, f"{API}/ecoles?limit=1000"), _api_all(f, f"{API}/structures?type=club&limit=1000")
        n += 2
        if eco is not None and clubs is not None:
            by: dict[str, list] = {}
            for e in eco:
                code, label = ((e.get("club") or {}).get("code") or ""), ((e.get("label") or {}).get("nom") or "")
                if code and label and e.get("saison"):
                    by.setdefault(_code(code), []).append([int(e["saison"]), label])
            st.update(list=by, ids={_code(c["code"]): c["id"] for c in clubs if c.get("code")}, at=_now())
    due = sorted((st["page"].get(c, {}).get("at", ""), c) for c in st.get("ids", {}))
    for at, code in due[:per_run]:
        if at >= week or f.out_of_time():
            break
        a = f.get(f"{API}/structures/{st['ids'][code]}", conditional=False)
        n += 1
        if a.status == 404:
            st["page"][code] = {"e": None, "at": _now()}
            continue
        if a.status != 200:
            continue
        try:
            e = json.loads(a.content.decode("utf-8")).get("ecole") or None
        except ValueError:
            continue
        st["page"][code] = {"e": [int(e["saison"]), e["label"]] if e and e.get("saison") and e.get("label") else None, "at": _now()}
    st["page"] = {c: v for c, v in st["page"].items() if c in st.get("ids", {})}
    con.execute("INSERT OR REPLACE INTO prov_meta (k, v) VALUES ('ecoles_api', ?)", (json.dumps(st, ensure_ascii=False),))
    return n


def ecoles(con) -> dict:
    """{club: [[season, label], …]}, latest first, the last ECOLE_SEASONS seasons ({} before the first read)."""
    row = con.execute("SELECT v FROM prov_meta WHERE k = 'ecoles_api'").fetchone()
    try:
        st = json.loads(row[0]) if row else {}
    except ValueError:
        return {}
    by: dict[str, dict] = {}
    for code, v in (st.get("list") or {}).items():
        for season, label in v:
            by.setdefault(code, {})[season] = label
    for code, p in (st.get("page") or {}).items():
        if p.get("e"):
            by.setdefault(code, {})[p["e"][0]] = p["e"][1]           # the club's page: its latest season, as FFCO has it now
    top = max((s for v in by.values() for s in v), default=0)
    out = {}
    for code, v in by.items():
        keep = sorted(([s, l] for s, l in v.items() if s > top - ECOLE_SEASONS), reverse=True)
        if keep:
            out[code] = keep
    return out


# ---- the site's file -----------------------------------------------------------------------------------------
# today's ligue of each département (as site/assets/js/geo.js): a club FFCO's pages do not place is put by its number
REGION_DEPTS = {
    "AR": "01 03 07 15 26 38 42 43 63 69 73 74", "BF": "21 25 39 58 70 71 89 90", "BR": "22 29 35 56",
    "CE": "18 28 36 37 41 45", "CO": "20", "GE": "08 10 51 52 54 55 57 67 68 88", "HF": "02 59 60 62 80",
    "IF": "75 77 78 91 92 93 94 95", "NM": "14 27 50 61 76", "NA": "16 17 19 23 24 33 40 47 64 79 86 87",
    "OC": "09 11 12 30 31 32 34 46 48 65 66 81 82", "PL": "44 49 53 72 85", "PZ": "04 05 06 13 83 84",
    "OM": "96 97", "NC": "98",
}
DEPT_REGION = {d: r for r, ds in REGION_DEPTS.items() for d in ds.split()}
# hosts that are no club's own site (an event's agenda entry gives them: payments, registrations, the federation)
NOT_A_SITE = re.compile(r"helloasso\.|ffcorientation\.fr/?$|api\.ffcorientation|google\.com/forms|docs\.google|"
                        r"weezevent|billetweb|lien\.ffcorientation", re.I)


def _host(url: str | None) -> str:
    m = re.match(r"https?://(?:www\.)?([^/]+)", url or "", re.I)
    return m.group(1).lower() if m else ""


def _dept_of(code: str | None) -> str | None:
    """A club's département from its number ('0109' -> '01', '2A03' -> '20'), as FFCO numbers them."""
    if not code or len(code) < 4:
        return None
    d = code[:2].upper()
    return "20" if d in ("2A", "2B") else d if d.isdigit() else None


def directory(con, names: dict | None = None, depts: dict | None = None) -> dict:
    """The tree: ligues › départements › clubs, each with its website ('' = none found). `names`: the site's club
    names by number (meta.json), for the clubs FFCO's pages do not name; `depts`: the départements' names."""
    connect(con)
    names, depts = names or {}, depts or {}
    cut = (datetime.now(timezone.utc) - timedelta(days=FORGET_DAYS)).isoformat()
    ligues = {r["id"]: dict(r) for r in con.execute(
        "SELECT * FROM prov_struct WHERE kind = 'ligue' AND seen_at >= ? AND read_at != ''", (cut,))}
    comites = {r["id"]: dict(r) for r in con.execute(
        "SELECT * FROM prov_struct WHERE kind = 'comite' AND seen_at >= ? AND read_at != ''", (cut,))}
    struct_hosts = {_host(s["site"]) for s in [*ligues.values(), *comites.values()] if s["site"]}
    ffco_site = {r[0]: r[1] for r in con.execute("SELECT code, site FROM prov_club_dir WHERE code IS NOT NULL")}
    in_dir = set(ffco_site)
    agenda_site = {r[0]: r[1] for r in con.execute("SELECT code, site FROM prov_clubs WHERE length(code) = 4")}
    schools = ecoles(con)

    def club_site(code):
        s = ffco_site.get(code)
        if s and s.lower().startswith("http"):
            return s, "ffco"
        a = agenda_site.get(code)
        if a and not NOT_A_SITE.search(a) and _host(a) not in struct_hosts:
            return a, "agenda"
        return "", None

    lig_code = {i: (l["code"] or "").upper() for i, l in ligues.items()}
    tree: dict[str, dict] = {}                        # ligue code -> {code, name, site, depts: {dept: {…}}}

    def ligue_node(code):
        if code not in tree:
            l = next((x for x in ligues.values() if (x["code"] or "").upper() == code), None)
            tree[code] = {"code": code, "name": l["name"] if l else code, "site": (l or {}).get("site") or "",
                          "ffco": bool(l), "depts": {}}
        return tree[code]

    def dept_node(lcode, d, comite=None):
        lg = ligue_node(lcode)
        if d not in lg["depts"]:
            lg["depts"][d] = {"code": d, "name": depts.get(d) or (comite or {}).get("name") or d,
                              "cdco": comite is not None, "site": (comite or {}).get("site") or "", "clubs": {}}
        elif comite is not None and not lg["depts"][d]["cdco"]:
            lg["depts"][d].update(cdco=True, site=comite.get("site") or "")
        return lg["depts"][d]

    for l in ligues.values():
        ligue_node((l["code"] or "").upper())
    for c in comites.values():
        d = (c["code"] or "").zfill(2) if (c["code"] or "").isdigit() else (c["code"] or "")
        lcode = lig_code.get(c["parent"]) or DEPT_REGION.get(d)
        if lcode and d != "99":                       # (« CD Virtuel FFCO »: no département)
            dept_node(lcode, d, c)
    placed = set()
    for r in con.execute("SELECT * FROM prov_struct_club WHERE seen_at >= ?", (cut,)):
        code = r["code"]
        if not code or code in placed:
            continue
        c = comites.get(r["comite"]) if r["comite"] else None
        d = ((c["code"] or "").zfill(2) if c and (c["code"] or "").isdigit() else None) or _dept_of(code)
        lcode = lig_code.get(r["ligue"]) or (lig_code.get(c["parent"]) if c else None) or DEPT_REGION.get(d or "")
        if not lcode:
            continue
        site, src = club_site(code)
        node = dept_node(lcode, d or "", None)
        node["clubs"][code] = {"code": code, "name": r["name"] or names.get(code) or code, "site": site,
                               **({"src": src} if src == "agenda" else {}),
                               **({"ecole": schools[code]} if code in schools else {})}
        placed.add(code)
    # the club directory's clubs no structure page listed (its map lists clubs the committees' pages may not)
    for code in sorted(in_dir - placed):
        d = _dept_of(code)
        lcode = DEPT_REGION.get(d or "")
        if not lcode or not names.get(code):
            continue
        site, src = club_site(code)
        dept_node(lcode, d, None)["clubs"][code] = {"code": code, "name": names[code], "site": site,
                                                    **({"src": src} if src == "agenda" else {}),
                                                    **({"ecole": schools[code]} if code in schools else {})}
        placed.add(code)

    out = []
    for lg in sorted(tree.values(), key=lambda x: (x["code"] in ("NC", "OM"), x["name"])):
        ds = []
        for d in sorted(lg["depts"].values(), key=lambda x: x["code"]):
            d["clubs"] = sorted(d["clubs"].values(), key=lambda x: x["code"])
            if d["clubs"] or d["cdco"]:
                ds.append(d)
        if ds or lg["ffco"]:
            out.append({k: v for k, v in lg.items() if k != "ffco"} | {"depts": ds})
    clubs = [c for lg in out for d in lg["depts"] for c in d["clubs"]]
    cdcos = [d for lg in out for d in lg["depts"] if d["cdco"]]
    counts = {"ligues": len(out), "liguesSite": sum(1 for x in out if x["site"]),
              "cdco": len(cdcos), "cdcoSite": sum(1 for d in cdcos if d["site"]),
              "clubs": len(clubs), "clubsSite": sum(1 for c in clubs if c["site"]),
              "clubsAgenda": sum(1 for c in clubs if c.get("src") == "agenda"),
              "ecoles": sum(1 for c in clubs if c.get("ecole")),
              "ecolesLabel": sum(1 for c in clubs if any(l != "Déclarée" for _, l in c.get("ecole") or []))}
    return {"ligues": out, "counts": counts}


def contacts(con) -> dict:
    """The contacts FFCO prints, by the directory's keys: {"L": {ligue: c}, "D": {département: c}, "C": {club: c}}, each
    c = {bureau, tel, email} — the officers' names and roles, phone and e-mail (FFCO's licensees only: the login gate)."""
    connect(con)
    cut = (datetime.now(timezone.utc) - timedelta(days=FORGET_DAYS)).isoformat()
    out = {"L": {}, "D": {}, "C": {}}
    for r in con.execute("SELECT kind, code, contact FROM prov_struct WHERE seen_at >= ? AND contact IS NOT NULL", (cut,)):
        c, code = json.loads(r["contact"] or "{}"), (r["code"] or "").upper()
        if not c or not code:
            continue
        if r["kind"] == "ligue":
            out["L"][code] = c
        elif code != "99":
            out["D"][code.zfill(2) if code.isdigit() else code] = c
    for r in con.execute("SELECT code, contact FROM prov_club_dir WHERE code IS NOT NULL AND contact IS NOT NULL"):
        c = json.loads(r["contact"] or "{}")
        if c:
            out["C"][r["code"]] = c
    return supplement(out)


EXTRA = None     # the supplement's path; None = $CN_DATA_DIR/clubdir/extra.json


def supplement(out: dict, path: Path | None = None) -> dict:
    """Adds the clubs' own addresses the owner gathered (owner, 2026-12-09: a cc list of Île-de-France and the north's
    clubs), kept outside the repository — R2 `clubdir/extra.json`, copied by the workflow to $CN_DATA_DIR/clubdir/ —:
    {"C": {"7724": ["saepdof@laposte.net"], …}} (also "L", "D"). A structure's own addresses only, never a person's. An
    address fills an empty e-mail, else is listed under `more`; one FFCO already prints is left out."""
    if path is None:
        import paths
        path = EXTRA or paths.DATA_DIR / "clubdir" / "extra.json"
    try:
        extra = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return out
    for kind in ("L", "D", "C"):
        for code, mails in (extra.get(kind) or {}).items():
            c = dict(out[kind].get(code) or {})
            have = {(c.get("email") or "").lower()} | {m.lower() for m in c.get("more", [])}
            for m in mails if isinstance(mails, list) else [mails]:
                m = (m or "").strip()
                if not m or "@" not in m or m.lower() in have:
                    continue
                have.add(m.lower())
                if not c.get("email"):
                    c["email"] = m
                else:
                    c.setdefault("more", []).append(m)
            if c:
                out[kind][code] = c
    return out


def _write(path: Path, d: dict) -> bool:
    """Writes the file (with its date) when its content changed; True then."""
    try:
        before = json.loads(path.read_text(encoding="utf-8"))
        if {k: v for k, v in before.items() if k != "generated"} == d:
            return False
    except (OSError, ValueError):
        pass
    path.write_text(json.dumps({"generated": _now()} | d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return True


def build(con, fr: Path) -> bool:
    """Writes France's clubdir.json and clubdir_contacts.json (site/data/fr) when their content changed; True then."""
    if not fr.is_dir():
        return False
    try:
        meta = json.loads((fr / "meta.json").read_text(encoding="utf-8")).get("names", {})
    except (OSError, ValueError):
        meta = {}
    # not before every page listed was read once (a committee unread would leave its clubs without it)
    if con.execute("SELECT 1 FROM prov_struct WHERE read_at = '' LIMIT 1").fetchone():
        return False
    d = directory(con, meta.get("clubs"), meta.get("depts"))
    if not d["ligues"]:
        return False
    a = _write(fr / "clubdir.json", d)
    b = _write(fr / "clubdir_contacts.json", contacts(con))
    return a or b

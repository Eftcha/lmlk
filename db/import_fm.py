"""Build an SQL load file from the FileMaker full export (see docs/schema-design.md §4 and §6).

    python -I db/import_fm.py [export dir] [out.sql]

Defaults: export dir = ../FileMaker/FM2026/Full Export, out = db/out/import.sql.
Load the result with `npm run db:load` (scripts/load-sql.mjs). The file REPLACES all
excavation data in the database, so it is meant for the migration period only.

Every value the importer cannot place cleanly goes to legacy_import_issue (and to
review/import-issues.csv for Excel), with the original value, so nothing is silently lost.
Ids are UUIDv5 derived from the FileMaker keys, so re-running gives the same ids.
"""
import csv
import datetime as dt
import json
import re
import sys
import uuid
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from fmpxml import read_fmpxml  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
csv.field_size_limit(10**8)
EXPORT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent.parent / "FileMaker" / "FM2026" / "Full Export"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "out" / "import.sql"
REVIEW = HERE.parent / "review"

NS = uuid.UUID("6f1c7a52-6d2e-4f0e-9a4b-7a7a2e6b0001")


def uid(*parts):
    return str(uuid.uuid5(NS, "|".join(str(p) for p in parts)))


# ------------------------------------------------------------------ reading
def clean(v):
    # FileMaker writes line breaks inside a field as vertical tab (\x0b) in CSV.
    return (v or "").replace("\x0b", "\n").replace("\r\n", "\n").replace("\r", "\n").strip()


def load_csv(name):
    cols = [l.rstrip("\n").split("\t")[1] for l in open(HERE / "export-headers" / f"{name}.header.txt", encoding="utf-8")]
    with open(EXPORT / f"{name}.csv", encoding="utf-8", newline="") as fh:
        return [dict(zip(cols, (clean(v) for v in r))) for r in csv.reader(fh)]


def nonempty(r):
    return {k: v for k, v in r.items() if v and not k.startswith("_")}


issues = []


def issue(table, key, field, raw, text):
    issues.append((table, None if key is None else str(key)[:64], field and field[:64], raw, text[:190]))


# ------------------------------------------------------------------ value parsers
def season_of(v):
    m = re.match(r"\s*(?:20)?(\d{2})", v or "")
    if not m:
        return None
    s = int(m.group(1))
    return s if 10 <= s <= 40 else None


def area_of(v):
    v = (v or "").strip().upper()
    return v or None


def date_of(v, table, key, field):
    if not v:
        return None
    m = re.fullmatch(r"(\d{1,3})[/.\-\\](\d{1,2})[/.\-\\](\d{4})", v)
    if m:
        try:
            return dt.date(int(m.group(3)), int(m.group(2)), int(m.group(1))).isoformat()
        except ValueError:
            pass
    issue(table, key, field, v, "date not understood; left empty")
    return None


NUM = re.compile(r"-?(\d+\.?\d*|\.\d+)")


LEVEL_BLANK = {"-", "--", "---", "none", "n/a", "na", "?"}


def level_of(v, table, key, field, report=True):
    """Elevation in m a.s.l. Returns (number or None, raw text or None)."""
    if not v:
        return None, None
    s = v.replace(",", ".").strip()
    if s.lower() in LEVEL_BLANK or set(s) <= set("0.-"):
        return None, None  # '0', '000.00', '--': FileMaker placeholders for "no level"
    if NUM.fullmatch(s) and 200 <= float(s) <= 450:
        return f"{float(s):.3f}", None
    if re.fullmatch(r"\d{5}", s) and 20000 <= int(s) <= 45000:
        fixed = f"{int(s) / 100:.3f}"  # 31862 = 318.62 typed without the decimal point
        issue(table, key, field, v, f"decimal point missing; read as {float(fixed):g}")
        return fixed, None
    if report:
        issue(table, key, field, v, "level is not a plain elevation; kept as text" if table != "Baskets" else "level is not a plain elevation; left empty")
    return None, v


def int_of(v, table, key, field):
    if not v:
        return None
    if re.fullmatch(r"\d+", v):
        return int(v)
    issue(table, key, field, v, "not a whole number; left empty")
    return None


def yesno(v, table, key, field):
    if not v:
        return None
    u = v.upper()
    if u == "YES":
        return 1
    if u == "NO":
        return 0
    issue(table, key, field, v, "expected YES or NO; left empty")
    return None


def text(v, limit=None):
    if not v:
        return None
    return v[:limit] if limit else v


# ------------------------------------------------------------------ reference parsing (strat relations)
# Same rules as db/refparse_proto.py (docs §5), limited to locus/feature targets.
REF_PATTERNS = [
    re.compile(r"\bAZK\s*/\s*(?P<season>\d{1,4})\s*/\s*(?P<area>[A-Z]\d{0,2})\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I),
    re.compile(r"(?<![\d/])(?P<season>\d{2})\s*/\s*(?P<area>[A-Z]\d{0,2})\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I),
    re.compile(r"\b(?P<area>[A-Z]\d{1,2})\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b"),
    re.compile(r"\b(?P<season>\d{2})\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I),
    re.compile(r"(?<![A-Za-z\d/])(?P<kind>L|F|Locus|Loc\.|Feature|Feat\.)\s*\.?\s*-?\s*(?P<no>\d{1,3})(?![\d.]\d)", re.I),
]
BARE = re.compile(r"(?<![\d./A-Za-z])(?:(?P<season>\d{2})\s*/\s*)?(?P<no>\d{1,3})(?![\d.]\d)")
NOISE = {"none", "no", "non", "-", "--", "?", "n/a", "na", "undefined", "unknown", "nothing", "/", "."}


def find_refs(txt, season, area):
    taken = [False] * len(txt)
    out = []

    def claim(s, e, target):
        if any(taken[s:e]):
            return
        for i in range(s, e):
            taken[i] = True
        q = txt[e:e + 1] == "?"
        out.append((s, e + (1 if q else 0), target, q))

    for rx in REF_PATTERNS:
        for m in rx.finditer(txt):
            g = m.groupdict()
            kind = "locus" if g["kind"][0].upper() == "L" else "feature"
            no = int(g["no"])
            if kind == "feature" and len(g["no"]) < 3:
                continue  # grid square (F2, E4/F4), never a feature
            s = season_of(g.get("season")) if g.get("season") else season
            a = (g.get("area") or area or "").upper()
            claim(*m.span(), (kind, s, a, no))
    for m in BARE.finditer(txt):
        no = int(m.group("no"))
        if no == 0:
            continue
        s = int(m.group("season")) if m.group("season") else season
        claim(*m.span(), ("locus" if no < 500 else "feature", s, area, no))
    return sorted(out)


# ------------------------------------------------------------------ load sources
print(f"Reading {EXPORT}")
LOC = load_csv("Locus")
FEA = load_csv("Features")
BAS = load_csv("Baskets")
OBJ = load_csv("Objects")
TYP = load_csv("Types")
_, ABO = read_fmpxml(EXPORT / "Archaeobotany.xml")
SHERD_FIELDS, SHERDS = read_fmpxml(EXPORT / "Sherds.xml")
ABO = [{k: clean(v) for k, v in r.items()} for r in ABO]

rows = defaultdict(list)  # table -> list of dicts
seasons, areas = set(), set()

# ------------------------------------------------------------------ locus
loci = {}  # (season, area, no) -> id
locus_ctx = {}  # id -> (season, area)
for r in LOC:
    key_txt = r["LOCUS COMPLETE"]
    s, a, no = season_of(r["Season"]), area_of(r["AREA1"]), int_of(r["Locus number"], "Locus", key_txt, "Locus number")
    if s is None or a is None or no is None:
        issue("Locus", key_txt, None, json.dumps(nonempty(r), ensure_ascii=False), "locus has no season/area/number; not imported")
        continue
    k = (s, a, no)
    if k in loci:
        issue("Locus", key_txt, None, json.dumps(nonempty(r), ensure_ascii=False), "same season/area/number as another locus; not imported")
        continue
    lid = uid("locus", *k)
    loci[k] = lid
    locus_ctx[lid] = (s, a)
    seasons.add(s)
    areas.add(a)
    op, op_raw = level_of(r["Opening level"], "Locus", key_txt, "Opening level")
    cl, cl_raw = level_of(r["Closing level"], "Locus", key_txt, "Closing level")
    raw = "; ".join(x for x in (op_raw and f"opening: {op_raw}", cl_raw and f"closing: {cl_raw}") if x)
    faunal = r["Faunal"]
    rows["locus"].append(dict(
        id=lid, season_code=s, area_code=a, locus_no=no, square=text(r["Square"]),
        status={"-": "--"}.get(r["Status"], text(r["Status"])), locus_type=text(r["Type"]),
        complex=text(r["Complex"]), unit=text(r["Unit"]), soil_type=text(r["Soil Type"]),
        inclusions=text(r["Inclusions"]), quality=text(r["Quality"]), description=text(r["Description"]),
        short_description=text(r["Short Description"]), process_of_excavation=text(r["Process of excavation"]),
        context=text(r["Context"]), border_north=text(r["North"]), border_east=text(r["East"]),
        border_south=text(r["South"]), border_west=text(r["West"]),
        date_open=date_of(r["Date Open"], "Locus", key_txt, "Date Open"),
        date_close=date_of(r["Date Close"], "Locus", key_txt, "Date Close"),
        opening_level=op, closing_level=cl, levels_raw=raw or None,
        period=text(r["Period"]), stratum=None if r["Stratum"] in ("", "0") else r["Stratum"],
        phase=text(r["Phase"]), original_phase=text(r["ORIGINAL PHASE"]), final_locus_id=None,
        contemporary=text(r["contemporary"]),
        relevant_for_report=yesno(r["Relevant for Report 1"], "Locus", key_txt, "Relevant for Report 1"),
        has_pottery=yesno(r["Pottery"], "Locus", key_txt, "Pottery"),
        has_faunal=yesno(faunal, "Locus", key_txt, "Faunal"),
        other_finds=text(r["Otherr"]), context_report=text(r["Context report"]),
        objects_report=text(r["Objects report"]), comment_for_editing=text(r["Comment for editing"]),
        row_version=1,
    ))
    if r["Status"] not in ("", "+", "--", "-", "R", "W"):
        issue("Locus", key_txt, "Status", r["Status"], "status is not + / -- / R / W")
    if r["empty"]:
        issue("Locus", key_txt, "empty", r["empty"], "stray value in unused field 'empty'")
    if r["Stratum"] not in ("", "0"):
        issue("Locus", key_txt, "Stratum", r["Stratum"], "stratum value looks wrong; kept")

CODE = re.compile(r"AZK\s*/\s*(\d*)\s*/\s*([A-Za-z]\d*)\s*/\s*([LF])\s*(\d*)", re.I)


def code_key(v):
    m = CODE.fullmatch((v or "").strip())
    if not m or not m.group(4):
        return None
    return (season_of(m.group(1)), m.group(2).upper(), int(m.group(4))), m.group(3).upper()


def locus_refs(value, ctx):
    """Loci named in a short reference text ('AZK/12/W1/L171', '13/L220', 'AZK/14/S2/L356, 374')."""
    found = []
    for _, _, (kind, s, a, no), _ in find_refs(value, *ctx):
        if kind == "locus" and (s, a, no) in loci:
            found.append(loci[(s, a, no)])
    return found


# final locus (needs all loci first)
by_id = {x["id"]: x for x in rows["locus"]}
for r in LOC:
    if not r["Final Locus"] or not r["Locus number"].isdigit():
        continue
    k = (season_of(r["Season"]), area_of(r["AREA1"]), int(r["Locus number"]))
    lid = loci.get(k)
    if not lid:
        continue
    found = locus_refs(r["Final Locus"], k[:2])
    if found:
        by_id[lid]["final_locus_id"] = found[0]
        if len(set(found)) > 1:
            issue("Locus", r["LOCUS COMPLETE"], "Final Locus", r["Final Locus"], "several final loci named; linked to the first")
    else:
        issue("Locus", r["LOCUS COMPLETE"], "Final Locus", r["Final Locus"], "final locus not found (or is a feature)")

# ------------------------------------------------------------------ feature
features = {}  # (season, area, no) -> id   (dup_no 0 only)
feature_ctx = {}
feat_seen = defaultdict(list)
for r in FEA:
    key_txt = r["FEATURE COMPLETE"]
    m = CODE.fullmatch(key_txt)
    s = (season_of(m.group(1)) if m and m.group(1) else None) or season_of(r["Season"])
    if s is None and re.search(r"\d{4}$", r["open date"]):
        s = int(r["open date"][-2:])
        issue("Features", key_txt, "Season", "", f"season was empty; taken from the open date ({s})")
    a = area_of(r["AREA1"]) or (m and m.group(2).upper())
    no = int_of(r["Feature No"], "Features", key_txt, "Feature No") if r["Feature No"] else (int(m.group(4)) if m and m.group(4) else None)
    if s is None or a is None or no is None:
        issue("Features", key_txt, None, json.dumps(nonempty(r), ensure_ascii=False), "feature has no season/area/number; not imported")
        continue
    k = (s, a, no)
    sig = tuple(sorted(nonempty(r).items()))
    if sig in feat_seen[k]:
        issue("Features", key_txt, None, None, "exact duplicate record; second copy not imported")
        continue
    dup = len(feat_seen[k])
    feat_seen[k].append(sig)
    fid = uid("feature", *k, dup)
    if dup:
        issue("Features", key_txt, None, json.dumps(nonempty(r), ensure_ascii=False), f"feature number used twice; imported as duplicate #{dup}, check which is right")
    else:
        features[k] = fid
    feature_ctx[fid] = (s, a)
    seasons.add(s)
    areas.add(a)
    dug = None
    dug_txt = r["Dug as Locus"]
    # 'AZK/24/S1/L' with no number is FileMaker's auto-entered prefix: treated as empty.
    if dug_txt and not re.fullmatch(r"AZK\s*/\s*\d*\s*/\s*\w*\s*/\s*L\s*", dug_txt):
        found = locus_refs(dug_txt, (s, a))
        if found:
            dug = found[0]
            if len(set(found)) > 1:
                issue("Features", key_txt, "Dug as Locus", dug_txt, "several dug-as loci named; linked to the first")
        else:
            issue("Features", key_txt, "Dug as Locus", dug_txt, "dug-as locus not found")
    rows["feature"].append(dict(
        id=fid, season_code=s, area_code=a, feature_no=no, dup_no=dup, dug_as_locus_id=dug,
        square=text(r["Square"]), status=text(r["STATUS"]), feature_type=text(r["Type"]),
        complex=text(r["Complex"]), unit=text(r["Unit"]), floor_type=text(r["Type of floor"]),
        pit_type=text(r["Type of pit"]), building_technique=text(r["Building Technique"]),
        material=text(r["MATERIAL"]), binding=text(r["BINDING"]), foundations=text(r["FOUNDATIONS"]),
        delineation=text(r["Deliniation"]), course_min=text(r["COURSE_MIN"]), course_max=text(r["COURSE_MAX"]),
        stone_size=text(r["STONE SIZE"]), stone_height=text(r["STONE HIGHT"]), length=text(r["Length"]),
        width=text(r["Width"]), depth=text(r["Depth"]), diameter=text(r["Diameter"]),
        open_date=date_of(r["open date"], "Features", key_txt, "open date"),
        description=text(r["Description"]), short_description=text(r["Short description"]),
        period=text(r["Period"]), stratum=text(r["Stratum"]), phase=text(r["Phase"]),
        construction_phase=text(r["Construction Phase"]), original_phase=text(r["ORIGINAL PHASE"]),
        final_feature=text(r["Final feature"]),
        relevant_for_report=yesno(r["Relevant for Report 1"], "Features", key_txt, "Relevant for Report 1"),
        row_version=1,
    ))
    for n in range(1, 6):
        el_f, wt_f = f"ELEVATION{n}", "WAS TAKEN" if n == 1 else f"WAS TAKEN{n}"
        if not (r[el_f] or r[wt_f]):
            continue
        el, el_raw = level_of(r[el_f], "Features", key_txt, el_f)
        desc = r[wt_f] or ""
        if el_raw:
            desc = f"{desc} (elevation recorded as '{el_raw}')".strip()
        rows["feature_elevation"].append(dict(id=uid("fe", fid, n), feature_id=fid, seq=n, elevation=el,
                                              point_description=text(desc, 255), row_version=1))
    r["_id"], r["_ctx"] = fid, (s, a)

# ------------------------------------------------------------------ strat relations
LOCUS_REL = {"Loci above": "above", "Loci below": "below", "Loci adjoining": "adjoins", "Loci intersects": "intersects",
             "Loci intersected by": "intersected_by", "Loci equals": "equals", "Loci abutts": "abuts",
             "Loci abutted by": "abutted_by"}
FEATURE_REL = {"Abuts": "abuts", "Abutted by": "abutted_by", "Adjoining Features": "adjoins", "Adjoining Loci": "adjoins",
               "Bonds with": "bonds_with", "Equals": "equals", "Intersected by": "intersected_by", "Intersects": "intersects",
               "Loci above": "above", "Loci Below": "below", "Loci inside": "inside"}
by_area = defaultdict(list)
for (s, a, no), i in loci.items():
    by_area[("locus", a, no)].append(i)
for (s, a, no), i in features.items():
    by_area[("feature", a, no)].append(i)
rel_stats = Counter()


def add_relations(from_kind, from_id, ctx, field, rel, value):
    if not value:
        return
    refs = find_refs(value, *ctx)
    if not refs:
        if value.strip(" .").lower() not in NOISE:
            rows["strat_relation"].append(dict(id=uid("sr", from_id, field, value), from_kind=from_kind, from_id=from_id,
                                               relation=rel, to_kind=None, to_id=None, raw_text=value[:190],
                                               is_uncertain=1 if "?" in value else 0, row_version=1))
            rel_stats["text only"] += 1
        return
    for n, (s, e, (kind, season, area, no), q) in enumerate(refs):
        target = (loci if kind == "locus" else features).get((season, area, no))
        how = "exact"
        if not target:
            cands = by_area.get((kind, area, no), [])
            target = cands[0] if len(cands) == 1 else None
            how = "other season" if target else ("ambiguous" if cands else "not found")
        rel_stats[how] += 1
        rows["strat_relation"].append(dict(
            id=uid("sr", from_id, field, n, value), from_kind=from_kind, from_id=from_id, relation=rel,
            to_kind=kind, to_id=target, raw_text=None if how == "exact" else value[s:e][:190],
            is_uncertain=1 if q else 0, row_version=1))


for r in LOC:
    lid = loci.get((season_of(r["Season"]), area_of(r["AREA1"]), int(r["Locus number"]) if r["Locus number"].isdigit() else -1))
    if lid:
        for f, rel in LOCUS_REL.items():
            add_relations("locus", lid, locus_ctx[lid], f, rel, r[f])
for r in FEA:
    if "_id" in r:
        for f, rel in FEATURE_REL.items():
            add_relations("feature", r["_id"], r["_ctx"], f, rel, r[f])

# ------------------------------------------------------------------ basket
baskets = {}  # basket_no -> id (dup_no 0)
basket_ctx = {}  # id -> (season, area)
basket_locus = {}  # id -> locus id
bas_seen = defaultdict(list)
loci_by_season_no = defaultdict(list)
for (s, a, no), i in loci.items():
    loci_by_season_no[(s, no)].append((a, i))


def basket_locus_of(lt, area):
    """'121100' = season 12 + area digit(s) '1' (W1) + locus 100 (docs §4)."""
    if not re.fullmatch(r"\d{4,8}", lt or ""):
        return None, None
    s = int(lt[:2])
    rest = lt[2:]
    digits = re.sub(r"\D", "", area or "")
    if area and rest.startswith(digits) and len(rest) > len(digits):
        no = int(rest[len(digits):])
        if (s, area, no) in loci:
            return loci[(s, area, no)], area
    no = int(lt[-3:])
    if area and (s, area, no) in loci:
        return loci[(s, area, no)], area
    if not area:
        c = loci_by_season_no.get((s, no), [])
        if len(c) == 1:
            return c[0][1], c[0][0]
    return None, None


STATUS_OK = {"+", "--", "R", "W"}
for r in BAS:
    bno = r["Basket Number"]
    if not any(r.values()):
        continue
    if not bno:
        issue("Baskets", None, None, json.dumps(nonempty(r), ensure_ascii=False), "basket has no number; not imported")
        continue
    sig = tuple(sorted(nonempty(r).items()))
    if sig in bas_seen[bno]:
        issue("Baskets", bno, None, None, "exact duplicate record; second copy not imported")
        continue
    dup = len(bas_seen[bno])
    bas_seen[bno].append(sig)
    bid = uid("basket", bno, dup)
    if dup:
        issue("Baskets", bno, None, json.dumps(nonempty(r), ensure_ascii=False),
              f"basket number used twice; imported as duplicate #{dup} (links by number go to the first), check which is right")
    else:
        baskets[bno] = bid
    area = area_of(r["AREA1"])
    lid, larea = basket_locus_of(r["Locus number"], area)
    if not area and larea:
        area = larea
        issue("Baskets", bno, "AREA1", "", f"area was empty; taken from its locus ({larea})")
    s = season_of(r["SEASON"])
    if r["SEASON"] and (s is None or r["SEASON"] != f"{s}"):
        issue("Baskets", bno, "SEASON", r["SEASON"], f"season normalised to {s}")
    bdate = date_of(r["date"], "Baskets", bno, "date")
    if s is None and lid:
        s = locus_ctx[lid][0]
    if s is None and bdate:
        s = int(bdate[2:4])
        issue("Baskets", bno, "SEASON", "", f"season was empty; taken from the date ({s})")
    if not lid:
        issue("Baskets", bno, "Locus number", r["Locus number"], "locus not found; basket imported without a locus link")
    if s is None or area is None:
        issue("Baskets", bno, None, None, "basket still has no season or area after all fallbacks")
    seasons.add(s) if s else None
    areas.add(area) if area else None
    st = r["Status"]
    status = {"-": "--", "+\n+": "+"}.get(st, st) or None
    if status and status not in STATUS_OK:
        issue("Baskets", bno, "Status", st, "status is not + / -- / R / W; kept as entered")
    fl, _ = level_of(r["from level"], "Baskets", bno, "from level")
    tl, _ = level_of(r["Level"], "Baskets", bno, "Level")
    e, n, src = None, None, None
    if r["Easting totalstation"] and r["Northing totalstation"]:
        e, n, src = r["Easting totalstation"], r["Northing totalstation"], "total_station"
    elif r["Easting"] and r["Northing"] and r["Northing"] != "0":
        e, n, src = r["Easting"], r["Northing"], "manual"
    elif r["Easting"] or r["Northing"]:
        issue("Baskets", bno, "Easting/Northing", f"{r['Easting']} / {r['Northing']}", "incomplete coordinate pair; left empty")
    rows["basket"].append(dict(
        id=bid, basket_no=bno, dup_no=dup, locus_id=lid, parent_basket_id=None, season_code=s, area_code=area,
        square=text(r["SQUARE"]), basket_date=bdate, content=text(r["Content"], 80), status=status,
        comment=text(r["Comment"]), from_level=fl, to_level=tl, easting=e, northing=n, coord_source=src,
        general_quantity=int_of(r["Quant g."], "Baskets", bno, "Quant g."),
        legacy_locus_text=text(r["Locus number"], 40), row_version=1,
    ))
    basket_ctx[bid] = (s, area)
    basket_locus[bid] = lid
    for seq, (pf, qf) in enumerate((("Period 1", "Quant. 1"), ("Period 2", "Quant.2"), ("Period 3", "Quant.3"), ("Period 4", "Quant.4")), 1):
        if r[pf] or r[qf]:
            rows["basket_period_reading"].append(dict(id=uid("bpr", bid, seq), basket_id=bid, seq=seq, period=text(r[pf], 80),
                                                      quantity=int_of(r[qf], "Baskets", bno, qf), row_version=1))
    r["_id"] = bid

by_bid = {x["id"]: x for x in rows["basket"]}
for r in BAS:
    p = r.get("Related Pottery Basket")
    if "_id" in r and p:
        if p in baskets:
            by_bid[r["_id"]]["parent_basket_id"] = baskets[p]
        else:
            issue("Baskets", r["Basket Number"], "Related Pottery Basket", p, "parent basket not found")

# ------------------------------------------------------------------ pottery types
types = {}
for r in TYP:
    code = r["Type"]
    if not code:
        continue
    tid = uid("type", code)
    types[code] = tid
    rows["pottery_type"].append(dict(
        id=tid, type_code=code, general_type=text(r["General type"]), sub_type=text(r["Sub type"]),
        sub_sub_type=text(r["Sub sub type"]), main_feature=text(r["Main feature"]), vessel_class=text(r["Class"]),
        period=text(r["Period"]), rim=text(r["Rim"]), body=text(r["Body"]), base=text(r["Base"]),
        handle=text(r["Handle"]), decoration=text(r["Decoration"]), fabric=text(r["Fabric"]),
        slipped=text(r["Slipped"]), burnished=text(r["Burnished"]), measurements=text(r["Measurements"]),
        description=text(r["Description"]), references_text=text(r["References"]), row_version=1))

# ------------------------------------------------------------------ objects
locus_code = {i: f"AZK/{s}/{a}/L{no}" for (s, a, no), i in loci.items()}
obj_seen = defaultdict(list)
objects = []
for r in OBJ:
    if not any(r.values()):
        continue
    bno = r["Basket Number"]
    key_txt = r["Object number"] or bno
    bid = baskets.get(bno)
    if not bid:
        issue("Objects", key_txt, "Basket Number", bno, "basket not found; object imported without a basket link")
    serial = int_of(r["Serial Number"], "Objects", key_txt, "Serial Number")
    if serial is None:
        issue("Objects", key_txt, "Serial Number", r["Serial Number"], "object has no serial number")
    # Objects without a plain serial (hoard items such as 45769/1-2-10) are told apart by their full number.
    k = (bno, serial if serial is not None else r["Object number"])
    sig = tuple(sorted(nonempty(r).items()))
    if sig in obj_seen[k]:
        issue("Objects", key_txt, None, None, "exact duplicate record; second copy not imported")
        continue
    dup = len(obj_seen[k])
    obj_seen[k].append(sig)
    if dup:
        issue("Objects", key_txt, None, json.dumps(nonempty(r), ensure_ascii=False),
              f"object number used twice; imported as duplicate #{dup}, check which is right")
    oid = uid("object", bno, serial, dup) if serial is not None else uid("object", bno, k[1], dup)
    lvl, lvl_raw = level_of(r["Level"], "Objects", key_txt, "Level", report=False)
    desc = r["Object description"]
    for f in ("Located", "Period2"):
        if r[f]:
            desc = f"{desc}\n{'Located' if f == 'Located' else 'Period 2'}: {r[f]}".strip()
    t = r["Type"]
    if bid and r["Locus"] and basket_locus.get(bid) and locus_code.get(basket_locus[bid]) != r["Locus"].replace(" ", ""):
        issue("Objects", key_txt, "Locus", r["Locus"], f"object's locus differs from its basket's ({locus_code.get(basket_locus[bid])})")
    spatial = r["Relevant for spatial plan"]
    rows["find_object"].append(dict(
        id=oid, basket_id=bid, serial_no=serial, dup_no=dup,
        object_no=f"{bno}/{serial}" if serial is not None else (r["Object number"] or None),
        object_name=text(r["Object"]), pottery_type_id=types.get(t), type_text=None if t in types else text(t),
        material=text(r["Material"]), material_desc=text(r["Material desc."]), description=text(desc),
        period=text(r["Period"]), stratum=text(r["Stratum"]), level=lvl, level_raw=text(lvl_raw, 80),
        context=text(r["Context"]), diameter=text(r["Diameter"]), length=text(r["Length"]), width=text(r["Width"]),
        weight=text(r["Weight"]), measure_unit=text(r["Measure"].lower(), 10), weight_unit=text(r["Measures Weight"].lower(), 10),
        slipped=yesno(r["Slipped"], "Objects", key_txt, "Slipped"), burnished=text(r["Burnished"]),
        storage_location=text(r["Location"]), is_drawn=yesno(r["Drawn"], "Objects", key_txt, "Drawn"),
        is_pictured=yesno(r["Pictured"], "Objects", key_txt, "Pictured"),
        included_in_azekah_i=yesno(r["Included in Azekah I"], "Objects", key_txt, "Included in Azekah I"),
        taken_to_research=yesno(r["Taken to research"], "Objects", key_txt, "Taken to research"),
        relevant_for_spatial=1 if "YES" in spatial.upper() else (0 if spatial.upper() == "NO" else None),
        row_version=1))
    for n in range(1, 16):
        jb = r["Joining Bascket" if n == 1 else f"Joining Bascket {n}"]
        ll = r["Level locus" if n == 1 else f"Level locus {n}"]
        if jb or ll:
            jid = baskets.get(jb)
            rows["object_join"].append(dict(id=uid("oj", oid, n), object_id=oid, seq=n, joined_basket_id=jid,
                                             joined_basket_text=None if jid else text(jb, 190), level_locus=text(ll, 190),
                                             row_version=1))
    r["_id"] = oid
    r["_ctx"] = basket_ctx.get(bid, (None, None))

# ------------------------------------------------------------------ archaeobotany
for r in ABO:
    bid = baskets.get(r["Basket"])
    if not bid:
        issue("Archaeobotany", r["Basket"], "Basket", r["Basket"], "basket not found; sample not imported")
        continue
    aid = uid("archaeobotany", r["_recid"])
    snap = {k.lower(): r[k] for k in ("Area", "Square", "Locus", "Phase", "Period", "Context") if r.get(k)}
    rows["archaeobotany_sample"].append(dict(
        id=aid, basket_id=bid, recorded_snapshot=json.dumps(snap, ensure_ascii=False) if snap else None,
        sample_type=text(r["Type"]), species=text(r["Species"]), element=text(r["Element"]),
        subelement=text(r["Subelement"]), measurements=text(r["Measurments"]),
        c14_relevant=yesno(r["C14 relevant"], "Archaeobotany", r["Basket"], "C14 relevant"),
        c14_results=text(r["C14 results"]), finds_summary=text(r["ARCHAEOBOTANICAL FINDS"]),
        description=text(r["Description"]), row_version=1))
    r["_id"], r["_ctx"] = aid, basket_ctx[bid]

# ------------------------------------------------------------------ photos (referenced slots, docs §2a)
media = {}
link_seen = set()


def add_photo(value, etype, eid, ctx, seq, table, key, field):
    if not value:
        return
    if not re.search(r"\d{3}", value):
        issue(table, key, field, value, "photo field holds a note, not a photo name; not turned into a photo slot")
        return
    season, area = ctx
    norm = re.sub(r"[\s_\-]+", "", value).upper()
    mk = (season, norm)
    if mk not in media:
        media[mk] = uid("media", season, norm)
        rows["media"].append(dict(id=media[mk], file_status="referenced", kind="photo", photo_ref=value[:120],
                                  season_code=season, area_code=area, row_version=1))
    lk = (media[mk], etype, eid)
    if lk in link_seen:
        return
    link_seen.add(lk)
    rows["media_link"].append(dict(id=uid("ml", *lk), media_id=media[mk], entity_type=etype, entity_id=eid, seq=seq, row_version=1))


for r in LOC:
    k = (season_of(r["Season"]), area_of(r["AREA1"]), int(r["Locus number"]) if r["Locus number"].isdigit() else -1)
    if k in loci:
        for n in range(1, 5):
            add_photo(r[f"CONTACT{n}"], "locus", loci[k], k[:2], n, "Locus", r["LOCUS COMPLETE"], f"CONTACT{n}")
for r in FEA:
    if "_id" in r:
        for n in range(1, 5):
            add_photo(r[f"CONTACT{n}"], "feature", r["_id"], r["_ctx"], n, "Features", r["FEATURE COMPLETE"], f"CONTACT{n}")
for r in OBJ:
    if "_id" in r:
        for n, f in enumerate(("Contact number", "CONTACT2", "CONTACT3", "CONTACT4"), 1):
            add_photo(r[f], "object", r["_id"], r["_ctx"], n, "Objects", r["Object number"], f)
for r in ABO:
    if "_id" in r:
        for n in (1, 2):
            add_photo(r[f"# Picture {n}"], "archaeobotany", r["_id"], r["_ctx"], n, "Archaeobotany", r["Basket"], f"# Picture {n}")

# ------------------------------------------------------------------ sherd counting backup
for r in SHERDS:
    data = {name: clean(r.get(name, "")) for name, _ in SHERD_FIELDS}
    rows["legacy_record"].append(dict(fm_table="Sherd counting", fm_record_no=int(r["_recid"]),
                                      data=json.dumps(data, ensure_ascii=False)))

# ------------------------------------------------------------------ reference data
current = max(seasons)
rows["season"] = [dict(code=s, year=2000 + s, is_current=1 if s == current else 0) for s in sorted(seasons)]
rows["area"] = [dict(code=a, name=None) for a in sorted(areas)]
rows["legacy_import_issue"] = [dict(fm_table=t, fm_key=k, fm_field=f, raw_value=v, issue=i) for t, k, f, v, i in issues]

# ------------------------------------------------------------------ write SQL
ORDER = ["season", "area", "locus", "feature", "feature_elevation", "strat_relation", "basket", "basket_period_reading",
         "pottery_type", "find_object", "object_join", "archaeobotany_sample", "media", "media_link", "legacy_record",
         "legacy_import_issue"]
CLEAR = ["text_reference", "media_link", "media", "archaeobotany_sample", "object_join", "find_object", "pottery_type",
         "basket_period_reading", "basket", "strat_relation", "feature_elevation", "feature", "locus", "number_range",
         "value_list_item", "legacy_record", "legacy_import_issue", "change_log", "area", "season"]


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    s = str(v).replace("\\", "\\\\").replace("'", "''").replace("\n", "\\n").replace("\r", "\\r").replace("\x00", "\\0")
    return f"'{s}'"


OUT.parent.mkdir(parents=True, exist_ok=True)
with open(OUT, "w", encoding="utf-8", newline="\n") as fh:
    fh.write("-- Generated by db/import_fm.py. One statement per line. Replaces all excavation data.\n")
    fh.write("SET FOREIGN_KEY_CHECKS=0;\n")
    for t in CLEAR:
        fh.write(f"DELETE FROM {t};\n")
    for t in ORDER:
        data = rows[t]
        if not data:
            continue
        cols = list(data[0].keys())
        for i in range(0, len(data), 400):
            vals = ",".join("(" + ",".join(sql_val(r.get(c)) for c in cols) + ")" for r in data[i:i + 400])
            fh.write(f"INSERT INTO {t} ({','.join(cols)}) VALUES {vals};\n")
    fh.write("UPDATE sync_counter SET value = 1 WHERE id = 1;\n")
    fh.write("SET FOREIGN_KEY_CHECKS=1;\n")

REVIEW.mkdir(exist_ok=True)
with open(REVIEW / "import-issues.csv", "w", encoding="utf-8-sig", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["Table", "Record", "Field", "Value", "Issue"])
    for t, k, f, v, i in sorted(issues, key=lambda x: (x[0], x[4], x[1] or "")):
        w.writerow([t, k or "", f or "", (v or "")[:500], i])

print(f"Wrote {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)")
for t in ORDER:
    print(f"  {t:24} {len(rows[t]):7,}")
print("strat relations:", dict(rel_stats))
print(f"{len(issues):,} issues -> {REVIEW / 'import-issues.csv'}")
for (t, i), c in Counter((t, re.sub(r"\d+(\.\d+)?", "n", re.sub(r"\(.*?\)", "(…)", i))) for t, _, _, _, i in issues).most_common():
    print(f"  {c:6,}  {t}: {i}")

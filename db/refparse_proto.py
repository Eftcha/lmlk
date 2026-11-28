"""Prototype: find locus / feature / basket / object references inside free text
and resolve them against the real records, so the app can make them clickable.

Run:  python -I refparse_proto.py <dir with openpyxl> <AllLoci2026.xlsx> <AllBaskets2026.xlsx>
The production version will be a TypeScript port of the same rules (shared by the
UI and the importer that builds strat_relation).
"""
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, sys.argv[1])
import openpyxl  # noqa: E402

# ---------------------------------------------------------------- patterns
# Order matters: the most specific pattern wins and its span is consumed.
P = [
    # AZK/12/W1/L100, AZK/12/W1/F600
    ("full", re.compile(r"\bAZK\s*/\s*(?P<season>\d{1,2})\s*/\s*(?P<area>[A-Z]\d?)\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I)),
    # 16/E3/L279, 20/W1/L200 (season + area + number, no AZK prefix)
    ("season_area", re.compile(r"(?<![\d/])(?P<season>\d{2})\s*/\s*(?P<area>[A-Z]\d?)\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I)),
    # W1/F690, W1/L100 (area + number, season from context)
    ("area", re.compile(r"\b(?P<area>[A-Z]\d)\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b")),
    # 21/L276, 22/F879, 12/F501 (season + number, area from context)
    ("season", re.compile(r"\b(?P<season>\d{2})\s*/\s*(?P<kind>[LF])\s*\.?\s*(?P<no>\d{1,3})\b", re.I)),
    # object number 50083/1
    ("object", re.compile(r"(?<![\d./])(?P<basket>\d{5})\s*/\s*(?P<serial>\d{1,3})(?![\d./])")),
    # L117, L. 105, L 101, F518, Locus 105, Feature 600
    ("prefixed", re.compile(r"(?<![A-Za-z\d/])(?P<kind>L|F|Locus|Loc\.|Feature|Feat\.)\s*\.?\s*(?P<no>\d{1,3})(?![\d.]\d)", re.I)),
    # basket: 5-digit number, optional B./Basket prefix, not part of a decimal/date/coordinate
    # (some legacy basket numbers carry a decimal suffix: 78914.1)
    ("basket", re.compile(r"(?<![\d./,])(?:(?:B|Basket|Bsk)\s*\.?\s*#?\s*)?(?P<basket>\d{5}(?:\.\d{1,2})?)(?![\d]|[.,/]\d)", re.I)),
]
# In stratigraphic relation fields bare numbers are references too: "104, 109", "118?",
# and "12/118" = season 12, number 118.
BARE = re.compile(r"(?<![\d./A-Za-z])(?:(?P<season>\d{2})\s*/\s*)?(?P<no>\d{1,3})(?P<q>\?)?(?![\d.]\d)")
# Grid squares look like F2, E4, O7: an F/L followed by 1–2 digits right after a square
# word or inside "X9/F9" is a square, not a feature/locus. Features are numbered 500–999,
# so "F" + 1–2 digits is never treated as a feature.
MIN_FEATURE_DIGITS = 3

RELATION_FIELDS = {"Loci above", "Loci below", "Loci adjoining", "Loci intersects",
                   "Loci intersected by", "Loci equals", "Loci abutts", "Loci abutted by",
                   "North", "East", "South", "West", "Final Locus", "contemporary"}


def find_refs(text, ctx, relation_field=False):
    """Return list of (start, end, pattern, target) where target is a tuple key."""
    taken = [False] * len(text)
    out = []

    def claim(m, name, target):
        s, e = m.span()
        if any(taken[s:e]):
            return
        for i in range(s, e):
            taken[i] = True
        out.append((s, e, name, target))

    for name, rx in P:
        for m in rx.finditer(text):
            g = m.groupdict()
            if name == "object":
                target = ("object", int(g["basket"]), int(g["serial"]))
            elif name == "basket":
                target = ("basket", g["basket"])
            else:
                kind = g["kind"][0].upper()
                if kind == "F" and len(g["no"]) < MIN_FEATURE_DIGITS:
                    continue  # grid square such as F2 / E4/F4
                season = int(g.get("season") or ctx["season"] or 0)
                area = (g.get("area") or ctx["area"] or "").upper()
                target = ("locus" if kind == "L" else "feature", season, area, int(g["no"]))
            claim(m, name, target)
    if relation_field:
        for m in BARE.finditer(text):
            no = int(m.group("no"))
            kind = "locus" if no < 500 else "feature"
            season = int(m.group("season")) if m.group("season") else ctx["season"]
            claim(m, "bare", (kind, season, ctx["area"], no))
    return sorted(out)


def resolve(target, known, by_area):
    """Exact match first; otherwise, for a locus/feature written without its season,
    accept the only record with that number in the same area (any season)."""
    if target[0] == "feature":
        return ("exact", target) if 500 <= target[3] <= 999 else (None, None)
    if target in known:
        return ("exact", target)
    if target[0] == "locus":
        cands = by_area.get((target[0], target[2], target[3]), [])
        if len(cands) == 1:
            return ("other-season", cands[0])
        if len(cands) > 1:
            return ("ambiguous", None)
    return (None, None)


# ---------------------------------------------------------------- data
def rows(path):
    ws = openpyxl.load_workbook(path, read_only=True, data_only=True).worksheets[0]
    it = ws.iter_rows(values_only=True)
    hdr = [str(h) for h in next(it)]
    for r in it:
        yield dict(zip(hdr, r))


def s(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def season_of(v):
    m = re.match(r"\d{2}", s(v))
    return int(m.group()) if m else None


loci_path, baskets_path = sys.argv[2], sys.argv[3]
known = set()
texts = []  # (host, field, text, ctx)
for r in rows(loci_path):
    if not s(r.get("LOCUS COMPLETE")):
        continue
    ctx = {"season": season_of(r["Season"]), "area": s(r["AREA1"])}
    known.add(("locus", ctx["season"], ctx["area"], int(s(r["Locus number"]))))
    host = s(r["LOCUS COMPLETE"])
    for f in ("Description", "Process of excavation", "Short Description", "Soil Type",
              "Context", "Otherr", *RELATION_FIELDS):
        t = s(r.get(f))
        if t:
            texts.append((host, f, t, ctx))

basket_nos = []
for r in rows(baskets_path):
    b = s(r.get("Basket Number"))
    if not b or not s(r.get("AREA1")):
        continue
    known.add(("basket", b))
    basket_nos.append(b)
    ctx = {"season": season_of(r.get("SEASON")), "area": s(r.get("AREA1"))}
    t = s(r.get("Comment"))
    if t:
        texts.append(("B" + b, "Comment", t, ctx))
    for k in ("Object::Serial Number",):
        sn = s(r.get(k))
        if sn.isdigit() and b.isdigit():
            known.add(("object", int(b), int(sn)))

# Features are not in these exports; treat F refs as resolvable if format is valid (500–999).
plain = [b for b in basket_nos if b.isdigit()]
odd = [b for b in basket_nos if not b.isdigit()]
print(f"basket numbers: {len(basket_nos)}; integer {len(plain)} (min {min(map(int, plain))}, "
      f"max {max(map(int, plain))}, 5-digit {sum(len(b) == 5 for b in plain)}); "
      f"non-integer {len(odd)} e.g. {odd[:12]}")
print(f"texts scanned: {len(texts)}")

by_area = defaultdict(list)
for k in known:
    if k[0] == "locus":
        by_area[(k[0], k[2], k[3])].append(k)

stats = Counter()
outcome = Counter()
unresolved = defaultdict(Counter)
samples = defaultdict(list)
for host, field, text, ctx in texts:
    for s_, e_, name, target in find_refs(text, ctx, field in RELATION_FIELDS):
        kind = target[0]
        how, _ = resolve(target, known, by_area)
        ok = how in ("exact", "other-season")
        outcome[how or "not found"] += 1
        if how == "other-season" and len(samples[("other-season", True)]) < 6:
            samples[("other-season", True)].append(f"[{host} {field}] …{text[max(0, s_-25):e_+20]}…")
        stats[(name, kind, ok)] += 1
        if not ok:
            unresolved[(name, kind)][text[s_:e_]] += 1
        if len(samples[(name, ok)]) < 6:
            samples[(name, ok)].append(f"[{host} {field}] …{text[max(0, s_-25):e_+20]}… -> {target}")

tot = sum(outcome.values())
print("\nresolution outcome:", {k: f"{v} ({v / tot:.1%})" for k, v in outcome.most_common()})
print("\nmatches (pattern, kind, resolved): count")
for k, v in sorted(stats.items(), key=lambda kv: -kv[1]):
    print(f"  {k}: {v}")
print("\nunresolved examples:")
for k, c in unresolved.items():
    print(f"  {k}: {c.most_common(10)}")
print("\nsamples:")
for k, v in samples.items():
    print(" ", k)
    for x in v:
        print("     ", x.replace("\n", " "))

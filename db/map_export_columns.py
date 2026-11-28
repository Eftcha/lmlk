"""Work out which DDR field each column of a header-less FileMaker CSV export is.

FileMaker CSV exports have no header row. With "Move All" the columns follow the
field list order shown in the export dialog (by name by default). This script tries
candidate orders and scores each against the data types in the DDR (dates must look
like dates, numbers like numbers), then writes a header file per table.

Run: python -I map_export_columns.py <DDR.xml> <export dir> <out dir>
"""
import csv
import re
import sys
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

csv.field_size_limit(10**8)
sys.stdout.reconfigure(encoding="utf-8")
FILES = {"Baskets.csv": "Daily Baskets List", "Locus.csv": "Locus", "Features.csv": "Feature",
         "Objects.csv": "Object", "Types.csv": "Type", "Sherd counting.csv": "Sherd counting",
         "Archaeobotany.csv": "Archaeobotany"}

ddr, exp_dir, out_dir = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
root = ET.parse(ddr).getroot().find("File")
tables = {}
for bt in root.find("BaseTableCatalog"):
    tables[bt.get("name")] = {
        "records": int(bt.get("records")),
        "fields": [(f.get("name"), f.get("dataType"), f.get("fieldType"), int(f.get("id")))
                   for f in bt.find("FieldCatalog")],
    }


def key_casefold(f):
    return f[0].casefold()


def key_alnum(f):  # ignore spaces/punctuation (ICU-like "shifted" ordering)
    s = unicodedata.normalize("NFKD", f[0]).casefold()
    return (re.sub(r"[^0-9a-z]", "", s), s)


def key_natural(f):
    return [int(t) if t.isdigit() else t for t in re.split(r"(\d+)", f[0].casefold())]


ORDERS = {"by name": key_casefold, "by name (ignore punctuation)": key_alnum,
          "by name (natural numbers)": key_natural, "creation order": lambda f: f[3]}

DATE = re.compile(r"^\d{1,2}/\d{1,2}/\d{2,4}$")
NUM = re.compile(r"^-?\d+(\.\d+)?$")


def score(order, cols):
    good = bad = 0
    for (name, dtype, ftype, _), values in zip(order, cols):
        vals = [v for v in values if v.strip()]
        if not vals:
            continue
        if dtype == "Date":
            ok = sum(bool(DATE.match(v.strip())) for v in vals)
        elif dtype == "Number":
            ok = sum(bool(NUM.match(v.strip())) for v in vals)
        elif dtype == "Text":
            ok = len(vals) - sum(bool(DATE.match(v.strip())) for v in vals)  # text col full of dates = suspicious
        else:
            continue
        good += ok
        bad += len(vals) - ok
    return good / max(1, good + bad), bad


out_dir.mkdir(parents=True, exist_ok=True)
for fname, tname in FILES.items():
    path = exp_dir / fname
    if not path.exists():
        print(f"\n### {fname}: MISSING")
        continue
    with open(path, encoding="utf-8", newline="") as fh:
        rows = list(csv.reader(fh))
    ncols = {len(r) for r in rows}
    t = tables[tname]
    print(f"\n### {fname} → {tname}: rows {len(rows)} (DDR records {t['records']}), "
          f"columns {sorted(ncols)} (DDR fields {len(t['fields'])})")
    width = max(ncols)
    cols = [[r[i] if i < len(r) else "" for r in rows] for i in range(width)]
    results = []
    for oname, key in ORDERS.items():
        order = sorted(t["fields"], key=key)
        if len(order) != width:
            # containers / summaries may be excluded from export
            order = [f for f in order if f[1] not in ("Binary",) and f[2] != "Summary"]
        if len(order) != width:
            print(f"  {oname}: field count {len(order)} ≠ {width}, skipped")
            continue
        sc, bad = score(order, cols)
        results.append((sc, oname, order, bad))
        print(f"  {oname}: type agreement {sc:.4f} ({bad} mismatching values)")
    if not results:
        continue
    # Ties/near-ties are decided by the plain "by name" order, which was confirmed
    # for Baskets against the named Excel export (Quant g. vs Quant. 1 fill counts).
    sc, oname, order, bad = next(r for r in results if r[1] == "by name")
    print(f"  → using '{oname}'")
    with open(out_dir / (Path(fname).stem + ".header.txt"), "w", encoding="utf-8") as fh:
        for i, f in enumerate(order):
            fh.write(f"{i}\t{f[0]}\t{f[1]}\t{f[2]}\n")
    # show columns where the type check still fails, with sample values
    for (name, dtype, ftype, _), values in zip(order, cols):
        vals = [v.strip() for v in values if v.strip()]
        if not vals or dtype not in ("Date", "Number"):
            continue
        rx = DATE if dtype == "Date" else NUM
        badv = [v for v in vals if not rx.match(v)]
        if badv:
            print(f"    {name} ({dtype}): {len(badv)}/{len(vals)} non-{dtype.lower()} e.g. {badv[:5]}")

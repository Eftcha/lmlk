"""List baskets whose number has a decimal suffix (e.g. 78914.1) next to the
basket that already used the plain number (78914), for manual review.

Run:  python -I list_decimal_baskets.py <dir with openpyxl> <AllBaskets.xlsx> <out.csv>
"""
import csv
import re
import sys

sys.path.insert(0, sys.argv[1])
import openpyxl  # noqa: E402

FIELDS = ["Basket Number", "AREA1", "SEASON", "Locus number", "SQUARE", "date", "Content",
          "from level", "Level", "Related Pottery Basket", "Comment"]


def s(v):
    if v is None:
        return ""
    if hasattr(v, "strftime"):
        return v.strftime("%d/%m/%Y")
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def locus_code(r):
    m = re.fullmatch(r"(\d{2})\d*?(\d{3})", s(r.get("Locus number")))
    return f"AZK/{m.group(1)}/{s(r.get('AREA1'))}/L{int(m.group(2))}" if m else s(r.get("Locus number"))


ws = openpyxl.load_workbook(sys.argv[2], read_only=True, data_only=True).worksheets[0]
it = ws.iter_rows(values_only=True)
hdr = [str(h) for h in next(it)]
by_no = {}
for row in it:
    r = dict(zip(hdr, row))
    b = s(r.get("Basket Number"))
    if b and s(r.get("AREA1")) and b not in by_no:
        by_no[b] = r

decimals = sorted((b for b in by_no if not b.isdigit()), key=lambda x: float(x))
with open(sys.argv[3], "w", newline="", encoding="utf-8-sig") as fh:
    w = csv.writer(fh)
    w.writerow(["Pair", "Role", "Basket", "Area", "Season", "Locus", "Square", "Date", "Content",
                "From level", "Level", "Parent basket", "Comment"])
    for i, b in enumerate(decimals, 1):
        base = b.split(".")[0]
        for role, key in (("decimal", b), ("original", base)):
            r = by_no.get(key)
            if r is None:
                w.writerow([i, role, key, "", "", "", "", "", "(no basket with this number)"])
                continue
            w.writerow([i, role, key, s(r["AREA1"]), s(r["SEASON"]), locus_code(r), s(r["SQUARE"]),
                        s(r["date"]), s(r["Content"]), s(r["from level"]), s(r["Level"]),
                        s(r["Related Pottery Basket"]), s(r["Comment"])])
print(len(decimals), "decimal baskets;", sum(b.split('.')[0] in by_no for b in decimals), "have an original")

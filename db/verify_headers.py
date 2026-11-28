"""Cross-check inferred CSV headers against named Excel exports: for each Excel column
whose name is a field of the table, the CSV column must have the same non-empty values
for the same basket/locus/object key.

Run: python -I verify_headers.py <openpyxl dir> <csv> <header.txt> <xlsx> <key field>
"""
import csv
import sys

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, sys.argv[1])
import openpyxl  # noqa: E402

csv.field_size_limit(10**8)
csv_path, hdr_path, xlsx_path, key = sys.argv[2:6]
names = [line.split("\t")[1] for line in open(hdr_path, encoding="utf-8")]
rows = [dict(zip(names, r)) for r in csv.reader(open(csv_path, encoding="utf-8", newline=""))]


def norm(v):
    if v is None:
        return ""
    if hasattr(v, "strftime"):
        return v.strftime("%d/%m/%Y")
    if isinstance(v, float):
        v = int(v) if v.is_integer() else round(v, 6)
    s = str(v).strip()
    try:
        f = float(s)
        return str(int(f)) if f.is_integer() else str(round(f, 6))
    except ValueError:
        return " ".join(s.split())


by_key = {}
for r in rows:
    by_key.setdefault(norm(r[key]), r)
ws = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True).worksheets[0]
it = ws.iter_rows(values_only=True)
xh = [str(h) for h in next(it)]
check = [h for h in xh if h in names and h != key]
stats = {h: [0, 0, []] for h in check}
for xr in it:
    x = dict(zip(xh, xr))
    k = norm(x.get(key))
    r = by_key.get(k)
    if not k or r is None:
        continue
    for h in check:
        a, b = norm(x.get(h)), norm(r[h])
        if not a:
            continue
        stats[h][0] += 1
        if a == b:
            stats[h][1] += 1
        elif len(stats[h][2]) < 2:
            stats[h][2].append((k, a[:30], b[:30]))
bad = 0
for h, (n, ok, ex) in stats.items():
    flag = "OK " if n and ok / n > 0.97 else "!! "
    bad += flag == "!! "
    print(f"{flag}{h:28.28} {ok}/{n}" + (f"  e.g. {ex}" if ok != n else ""))
print(f"\n{len(check)} columns checked, {bad} suspicious")

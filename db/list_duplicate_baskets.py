"""List every basket number used by more than one basket record, for manual review.
Also counts what hangs off each number (objects, sub-baskets), because those link
by number only and cannot tell which of the duplicate records they belong to.

Run: python -I list_duplicate_baskets.py <export dir> <headers dir> <out.csv>
"""
import csv
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
csv.field_size_limit(10**8)
exp, hdrs, out = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]


def load(name):
    names = [l.split("\t")[1] for l in open(hdrs / f"{name}.header.txt", encoding="utf-8")]
    return [dict(zip(names, r)) for r in csv.reader(open(exp / f"{name}.csv", encoding="utf-8", newline=""))]


def locus_code(r):
    m = re.fullmatch(r"(\d{2})\d*?(\d{3})", r["Locus number"].strip())
    return f"AZK/{m.group(1)}/{r['AREA1'].strip()}/L{int(m.group(2))}" if m else r["Locus number"].strip()


baskets = load("Baskets")
objects = load("Objects")
groups = defaultdict(list)
for i, r in enumerate(baskets):
    b = r["Basket Number"].strip()
    if b:
        groups[b].append((i, r))
empty = sum(1 for r in baskets if not r["Basket Number"].strip())
dups = {b: g for b, g in groups.items() if len(g) > 1}
obj_count = Counter(o["Basket Number"].strip() for o in objects)
child_count = Counter(r["Related Pottery Basket"].strip() for r in baskets if r["Related Pottery Basket"].strip())

with open(out, "w", newline="", encoding="utf-8-sig") as fh:
    w = csv.writer(fh)
    w.writerow(["Basket", "Copy", "Same data?", "Area", "Season", "Locus", "Square", "Date", "Content",
                "From level", "Level", "Parent basket", "Comment", "Objects with this no.", "Sub-baskets with this no. as parent"])
    for b in sorted(dups, key=lambda x: float(x) if re.fullmatch(r"[\d.]+", x) else 1e9):
        g = dups[b]
        sig = {tuple(v for k, v in r.items()) for _, r in g}
        same = "identical" if len(sig) == 1 else "different"
        for n, (_, r) in enumerate(g, 1):
            w.writerow([b, f"{n} of {len(g)}", same, r["AREA1"], r["SEASON"], locus_code(r), r["SQUARE"], r["date"],
                        r["Content"], r["from level"], r["Level"], r["Related Pottery Basket"],
                        " ".join(r["Comment"].split()), obj_count.get(b, 0), child_count.get(b, 0)])
print(f"{len(baskets)} basket records; {empty} without a number; {len(dups)} numbers used more than once "
      f"({sum(len(g) for g in dups.values())} records); identical copies: "
      f"{sum(1 for g in dups.values() if len({tuple(r.values()) for _, r in g}) == 1)}")

"""Read FileMaker FMPXMLRESULT exports, and profile them.

Library use:   from fmpxml import read_fmpxml; fields, rows = read_fmpxml(path)
               rows are dicts {field name: value}; repeating fields join values with '\n'.
Command line:  python -I fmpxml.py <file.xml> [...]   → fill-rate profile per field
"""
import sys
import xml.etree.ElementTree as ET

NS = {"fm": "http://www.filemaker.com/fmpxmlresult"}


def read_fmpxml(path):
    root = ET.parse(path).getroot()
    fields = [(f.get("NAME"), f.get("TYPE")) for f in root.findall("fm:METADATA/fm:FIELD", NS)]
    rows = []
    for row in root.findall("fm:RESULTSET/fm:ROW", NS):
        rec = {"_recid": row.get("RECORDID")}
        for (name, _), col in zip(fields, row.findall("fm:COL", NS)):
            vals = [d.text or "" for d in col.findall("fm:DATA", NS)]
            rec[name] = "\n".join(v for v in vals if v.strip())
        rows.append(rec)
    return fields, rows


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    for path in sys.argv[1:]:
        fields, rows = read_fmpxml(path)
        print(f"\n===== {path}: {len(rows)} records, {len(fields)} fields")
        empty = []
        for name, ftype in fields:
            vals = [r[name].strip() for r in rows if r[name].strip()]
            if not vals:
                empty.append(name)
                continue
            ex = list(dict.fromkeys(" ".join(v.split())[:30] for v in vals))[:4]
            print(f"  {name:28.28} {ftype:6} filled={len(vals):4d} distinct={len(set(vals)):4d}  e.g. {ex}")
        print(f"  EMPTY ({len(empty)}): {', '.join(empty)}")

"""Condense a FileMaker DDR XML into a readable markdown summary."""
import sys
import xml.etree.ElementTree as ET
from collections import Counter

src, out = sys.argv[1], sys.argv[2]
f = ET.parse(src).getroot().find("File")
L = []
w = L.append


def one(s, n=160):
    s = (s or "").strip().replace("\r", " ").replace("\n", " ⏎ ")
    return s if len(s) <= n else s[: n - 1] + "…"


# ---------- base tables ----------
w("# Base tables\n")
for bt in f.find("BaseTableCatalog"):
    w(f"## {bt.get('name')}  (records: {bt.get('records')})\n")
    w("| field | type | kind | auto-enter | validation | calc / comment |")
    w("|---|---|---|---|---|---|")
    for fld in bt.find("FieldCatalog"):
        kind = fld.get("fieldType")
        st = fld.find("Storage")
        if st is not None:
            if st.get("global") == "True":
                kind += " GLOBAL"
            if st.get("maxRepetition") not in (None, "1"):
                kind += f" rep{st.get('maxRepetition')}"
        ae_bits = []
        ae = fld.find("AutoEnter")
        if ae is not None:
            ser = ae.find("Serial")
            if ser is not None:
                ae_bits.append(f"serial next={ser.get('nextValue')} inc={ser.get('increment')}")
            cd = ae.find("ConstantData")
            if cd is not None and (cd.text or "").strip():
                ae_bits.append(f"const={one(cd.text, 40)}")
            for k in ("creationTimestamp", "creationDate", "modificationTimestamp", "creationAccountName", "modificationAccountName"):
                pass
            for c in ae:
                if c.tag in ("CreationDate", "CreationTime", "CreationTimestamp", "ModificationTimestamp", "CreationAccountName", "ModificationAccountName", "CreationName", "ModificationName", "ModificationDate", "Value"):
                    ae_bits.append(c.tag + (("=" + c.get("value")) if c.get("value") else ""))
            if ae.get("lookup") == "True":
                lk = ae.find("Lookup")
                lf = lk.find("Field") if lk is not None else None
                if lf is not None:
                    ae_bits.append(f"lookup {lf.get('table')}::{lf.get('name')}")
            if ae.get("calculation") == "True":
                c = ae.find("Calculation")
                ae_bits.append("calc: " + one(c.text if c is not None else "", 120))
            if ae.get("allowEditing") == "False":
                ae_bits.append("no-edit")
        v_bits = []
        v = fld.find("Validation")
        if v is not None:
            for tag in ("NotEmpty", "Unique", "Existing"):
                e = v.find(tag)
                if e is not None and e.get("value") == "True":
                    v_bits.append(tag)
            e = v.find("StrictDataType")
            if e is not None:
                v_bits.append("strict " + e.get("value", ""))
            e = v.find("Range")
            if e is not None:
                v_bits.append(f"range {e.get('from')}-{e.get('to')}")
            e = v.find("ValueList")
            if e is not None:
                v_bits.append("VL:" + (e.get("name") or ""))
            e = v.find("Calculation")
            if v.get("calculation") == "True" and e is not None:
                v_bits.append("calc: " + one(e.text, 80))
        calc = ""
        if fld.get("fieldType") in ("Calculated",):
            c = fld.find("Calculation")
            calc = one(c.text if c is not None else "", 200)
        if fld.get("fieldType") == "Summary":
            s = fld.find("SummaryInfo")
            if s is not None:
                op = s.get("operation")
                sf = s.find(".//Field")
                calc = f"summary {op} of {sf.get('name') if sf is not None else '?'}"
        com = fld.find("Comment")
        if com is not None and (com.text or "").strip():
            calc = (calc + " // " if calc else "// ") + one(com.text, 100)
        row = [fld.get("name"), fld.get("dataType"), kind, "; ".join(ae_bits), "; ".join(v_bits), calc]
        w("| " + " | ".join(x.replace("|", "\\|") for x in row) + " |")
    w("")

# ---------- table occurrences / relationships ----------
rg = f.find("RelationshipGraph")
w("# Table occurrences (TO -> base table)\n")
for t in rg.find("TableList"):
    w(f"- {t.get('name')} -> {t.get('baseTable')}")
w("\n# Relationships\n")
for r in rg.find("RelationshipList"):
    lt, rt = r.find("LeftTable"), r.find("RightTable")
    preds = []
    for jp in r.iter("JoinPredicate"):
        lf = jp.find("LeftField/Field")
        rf = jp.find("RightField/Field")
        preds.append(f"{lf.get('table')}::{lf.get('name')} {jp.get('type')} {rf.get('table')}::{rf.get('name')}")
    flags = []
    for side, el in (("L", lt), ("R", rt)):
        if el.get("cascadeCreate") == "True":
            flags.append(side + " allow-create")
        if el.get("cascadeDelete") == "True":
            flags.append(side + " cascade-delete")
    w(f"- **{lt.get('name')}** ↔ **{rt.get('name')}**: " + " AND ".join(preds) + (f"  [{', '.join(flags)}]" if flags else ""))

# ---------- value lists ----------
w("\n# Value lists\n")
for vl in f.find("ValueListCatalog"):
    srcel = vl.find("Source")
    kind = srcel.get("value") if srcel is not None else "?"
    if kind == "Custom":
        cv = vl.find("CustomValues/Text")
        vals = [x for x in (cv.text or "").splitlines() if x.strip()] if cv is not None else []
        shown = ", ".join(vals[:40]) + (f" … (+{len(vals)-40})" if len(vals) > 40 else "")
        w(f"- **{vl.get('name')}** (custom, {len(vals)}): {shown}")
    else:
        fs = [f"{x.get('table')}::{x.get('name')}" for x in vl.iter("Field")]
        w(f"- **{vl.get('name')}** ({kind}): {', '.join(fs)}")

# ---------- layouts ----------
w("\n# Layouts\n")


def walk_layouts(el, path):
    for c in el:
        if c.tag == "Group":
            walk_layouts(c, path + [c.get("name")])
        elif c.tag == "Layout":
            to = c.find("Table")
            w(f"## {' / '.join(path + [c.get('name')])}  (TO: {to.get('name') if to is not None else ''}, width {c.get('width')})")
            fields, portals, buttons, types = [], [], [], Counter()
            for obj in c.iter("Object"):
                t = obj.get("type")
                types[t] += 1
                if t == "Field":
                    fe = obj.find("FieldObj/DDRInfo/Field")
                    fo = obj.find("FieldObj")
                    if fe is not None and fe.get("name"):
                        disp = fo.get("displayType") if fo is not None else ""
                        vln = obj.find("FieldObj/DDRInfo/ValueList")
                        s = f"{fe.get('table')}::{fe.get('name')}"
                        if disp not in ("0", None):
                            s += f"[d{disp}]"
                        if vln is not None and vln.get("name"):
                            s += f"{{VL:{vln.get('name')}}}"
                        if s not in fields:
                            fields.append(s)
                elif t == "Portal":
                    pk = obj.find("PortalObj/TableAliasKey")
                    pf = [x.get("name") for x in obj.findall("PortalObj/FieldList/Field")]
                    portals.append(f"{one(pk.text if pk is not None else '')}: {', '.join(pf)}")
                elif t in ("Button", "GroupButton"):
                    st = obj.find(".//Step")
                    sc = obj.find(".//Script")
                    lab = " ".join(x.text.strip() for x in obj.iter("Data") if x.text and x.text.strip())[:40]
                    act = (sc.get("name") if sc is not None else (st.get("name") if st is not None else ""))
                    if act:
                        buttons.append(f"{lab or '?'}→{act}")
            w(f"- objects: {dict(types)}")
            if portals:
                w("- portals: " + " || ".join(portals))
            if buttons:
                w("- buttons: " + "; ".join(dict.fromkeys(buttons)))
            w("- fields: " + ", ".join(fields))
            w("")


walk_layouts(f.find("LayoutCatalog"), [])

# ---------- scripts ----------
w("# Scripts\n")


def walk_scripts(el, path):
    for c in el:
        if c.tag == "Group":
            walk_scripts(c, path + [c.get("name")])
        elif c.tag == "Script":
            w(f"## {' / '.join(path + [c.get('name')])}")
            for st in c.iter("Step"):
                txt = st.find("StepText")
                pre = "" if st.get("enable") == "True" else "(disabled) "
                w(f"    {pre}{one(txt.text if txt is not None else st.get('name'), 200)}")
            w("")


walk_scripts(f.find("ScriptCatalog"), [])

# ---------- security (no account names) ----------
w("# Privilege sets\n")
for ps in f.find("PrivilegesCatalog"):
    rec = ps.find("Records")
    w(f"- {ps.get('name')}: records={rec.get('value') if rec is not None else ''}, export={ps.get('exporting')}, print={ps.get('printing')} // {ps.get('comment')}")
cnt = Counter(a.get("privilegeSet") for a in f.find("AccountCatalog"))
w(f"\nAccounts per privilege set: {dict(cnt)}")

open(out, "w", encoding="utf-8").write("\n".join(L))
print("lines:", len(L))

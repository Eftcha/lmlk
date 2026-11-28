"""Generate the FileMaker script that saves every container (image) field to disk.

    python -I db/filemaker/make_export_script.py

Writes export-images.script.xml (a whole script) and export-images.steps.xml (its steps)
in FileMaker's clipboard XML ("fmxmlsnippet"). copy-to-clipboard.ps1 puts them on the
Windows clipboard so they can be pasted into FileMaker's Script Workspace.

Each image is saved as
    <folder of the .fmp12>/Container Export/<Table>/<record key>__r<FileMaker record id>__<field>__<original file name>
and the script ends with a dialog that counts saved files and errors.
Field and layout ids come from the DDR of Azekah Database_UNITED_10NOV26 (FileMaker 21.1).
"""
from pathlib import Path
from xml.sax.saxutils import escape

HERE = Path(__file__).resolve().parent

# table occurrence, layout (id, name), key calculation, [(field id, field name)]
TABLES = [
    ("Locus", (1, "Desktop Locus"), 'Substitute ( Locus::LOCUS COMPLETE ; [ "/" ; "_" ] ; [ " " ; "" ] )',
     [(87, "Picture"), (88, "Plan"), (96, "Picture 2"), (97, "Picture 3")]),
    ("Feature", (79, "Desktop Feature"), 'Substitute ( Feature::FEATURE COMPLETE ; [ "/" ; "_" ] ; [ " " ; "" ] )',
     [(32, "Pic1"), (33, "Pic2"), (34, "Pic3"), (47, "PIC4")]),
    ("Object", (8, "Desktop Object"), 'Object::Basket Number & "-" & Object::Serial Number',
     [(11, "picture"), (12, "Drawing"), (53, "picture2"), (54, "picture3")]),
    ("Type", (127, "Desktop Types"), 'Substitute ( Type::Type ; [ "/" ; "_" ] ; [ " " ; "" ] )',
     [(12, "Picture"), (11, "Drawing")]),
    ("Archaeobotany", (132, "Desktop Archaeobotany"), "Archaeobotany::Basket",
     [(16, "Pictures"), (18, "Picture2")]),
]


def calc(expr):
    return f"<Calculation><![CDATA[{expr}]]></Calculation>"


def comment(t):
    return f'<Step enable="True" id="89" name="# (comment)"><Text>{escape(t)}</Text></Step>'


def set_var(name, expr):
    return (f'<Step enable="True" id="141" name="Set Variable"><Value>{calc(expr)}</Value>'
            f'<Repetition>{calc("1")}</Repetition><Name>{name}</Name></Step>')


def if_(expr):
    return f'<Step enable="True" id="68" name="If">{calc(expr)}</Step>'


END_IF = '<Step enable="True" id="70" name="End If"></Step>'


def field(to, fid, name):
    return f'<Field table="{escape(to)}" id="{fid}" name="{escape(name)}"/>'


steps = [
    comment("Saves every image stored in FileMaker to 'Container Export' next to this file, for the Azekah web app."),
    comment("Run on a COPY of the database. It only reads records; nothing is changed."),
    '<Step enable="True" id="86" name="Set Error Capture"><Set state="True"/></Step>',
    '<Step enable="True" id="85" name="Allow User Abort"><Set state="True"/></Step>',
    set_var("$root", 'Let ( [ p = Get ( FilePath ) ; n = PatternCount ( p ; "/" ) ] ; Left ( p ; Position ( p ; "/" ; 1 ; n ) ) ) & "Container Export/"'),
    set_var("$saved", "0"),
    set_var("$failed", "0"),
    set_var("$errors", '""'),
]
for to, (lid, lname), key, fields in TABLES:
    steps += [
        comment(f"---- {to}"),
        f'<Step enable="True" id="6" name="Go to Layout"><LayoutDestination value="SelectedLayout"/><Layout id="{lid}" name="{escape(lname)}"/></Step>',
        '<Step enable="True" id="23" name="Show All Records"></Step>',
        '<Step enable="True" id="16" name="Go to Record/Request/Page"><NoInteract state="True"/><RowPageLocation value="First"/></Step>',
        '<Step enable="True" id="71" name="Loop"></Step>',
        set_var("$key", f'{key} & "__r" & Get ( RecordID )'),
    ]
    for fid, fname in fields:
        ref = f"{to}::{fname}"
        steps += [
            if_(f"not IsEmpty ( {ref} )"),
            set_var("$path", f'$root & "{to}/" & $key & "__{fname.replace(" ", "")}__" & Let ( f = Substitute ( '
                             f'GetContainerAttribute ( {ref} ; "filename" ) ; [ "/" ; "_" ] ; [ "\\\\" ; "_" ] ; [ ":" ; "_" ] ; [ "¶" ; "" ] ) ; '
                             f'If ( IsEmpty ( f ) ; "unnamed" ; f ) )'),
            '<Step enable="True" id="132" name="Export Field Contents"><AutoOpen state="False"/><CreateEmail state="False"/>'
            f'<CreateDirectories state="True"/><UniversalPathList>$path</UniversalPathList>{field(to, fid, fname)}</Step>',
            set_var("$e", "Get ( LastError )"),
            if_("$e = 0"),
            set_var("$saved", "$saved + 1"),
            '<Step enable="True" id="69" name="Else"></Step>',
            set_var("$failed", "$failed + 1"),
            set_var("$errors", f'$errors & "{to} " & $key & " {fname}: error " & $e & "¶"'),
            END_IF,
            END_IF,
        ]
    steps += [
        '<Step enable="True" id="16" name="Go to Record/Request/Page"><NoInteract state="True"/><Exit state="True"/><RowPageLocation value="Next"/></Step>',
        '<Step enable="True" id="73" name="End Loop"></Step>',
    ]
steps.append(
    '<Step enable="True" id="87" name="Show Custom Dialog">'
    f'<Title>{calc(chr(34) + "Image export finished" + chr(34))}</Title>'
    f'<Message>{calc(chr(34) + "Saved: " + chr(34) + " & $saved & " + chr(34) + "¶Failed: " + chr(34) + " & $failed & " + chr(34) + "¶Folder: " + chr(34) + " & $root & If ( $failed > 0 ; " + chr(34) + "¶¶First errors:¶" + chr(34) + " & Left ( $errors ; 600 ) ; " + chr(34) + chr(34) + " )")}</Message>'
    f'<Buttons><Button CommitState="True">{calc(chr(34) + "OK" + chr(34))}</Button><Button CommitState="False"></Button><Button CommitState="False"></Button></Buttons>'
    '</Step>')

body = "".join(steps)
(HERE / "export-images.steps.xml").write_text(f'<fmxmlsnippet type="FMObjectList">{body}</fmxmlsnippet>', encoding="utf-8")
(HERE / "export-images.script.xml").write_text(
    '<fmxmlsnippet type="FMObjectList"><Script includeInMenu="True" runFullAccess="False" id="1" '
    f'name="Export container images for web app">{body}</Script></fmxmlsnippet>', encoding="utf-8")
print(f"{len(steps)} steps written to {HERE}")

# Azekah DB: schema design (draft v0.2)

*2026-11-26, updated 2026-11-28 with your answers to the open questions (§7). Source: the DDR export of `Azekah Database_UNITED_10NOV26.fmp12` (full summary in [filemaker-ddr-summary.md](filemaker-ddr-summary.md)), plus a check of `AllBaskets2026.xlsx` and `AllLoci2026.xlsx`. The DDL is in [../db/migrations/0001_initial.sql](../db/migrations/0001_initial.sql).*

## 1. What the FileMaker file contains

| FileMaker table | Records | Fields | Becomes |
|---|---:|---:|---|
| Locus | 5,534 | 69 | `locus` + `strat_relation` + `media` |
| Daily Baskets List | 38,201 | 147 | `basket` + `basket_period_reading` |
| Object | 9,978 | 79 | `find_object` + `object_join` + `media` |
| Feature | 1,607 | 74 | `feature` + `feature_elevation` + `strat_relation` + `media` |
| Sherd counting | 349 | ~390 | **backup only**: no longer in use. Raw records go to `legacy_record` (read-only, admin export) |
| Type | 66 | 22 | `pottery_type` |
| Archaeobotany | 18 | 21 | `archaeobotany_sample` |
| Archaeological (zoology) | 0 | 26 | **not in v1**: added later, once there is data |
| Picture Album | 0 | 16 | `media` + `media_link` |
| Wall | 0 | 53 | **dropped**: walls are already recorded as Features (Type = Wall) |
| Recovered Library | 5 | 2 | **dropped**: left over from a FileMaker file recovery |

The file also has 23 relationships, 31 value lists, 37 layouts (Desktop, iPad, Print for Report, Print for Field use), 13 scripts, and 3 privilege sets.

### Workflows found in the scripts and layouts (to rebuild)
1. **New basket from a locus.** Creates a basket already linked to the current locus. This is the iPad "NB" button.
2. **New sub-basket** (scripts "BabyBasket" and "E3_New SubBasket"). Creates a child basket of a pottery basket. The child copies the parent's locus, area, square, season, *from level* and *level*.
3. **Fix levels** ("E3_Levels2"). Copies changed elevations from the parent basket to its sub-baskets.
4. **New object from a basket.** Creates an object with the basket number filled in. The object number is `basket/serial`.
5. **Navigation.** Locus → baskets / objects / features / archaeobotany, and back.
6. **Printing.** Locus card, feature card, object card, type card and basket list, each in two styles: "for report" and blank "for field use".
7. **Identifiers.** Locus code `AZK/{season}/{area}/L{no}` and feature code `AZK/{season}/{area}/F{no}`. Loci are numbered 1–499 and features 500–999, per season and area.

## 2. Design principles
- **Offline first.** Primary keys are UUIDs, so tablets can create records without the server. The human numbers (locus no., basket no., object serial) are separate unique columns.
- **Sync.** Every field table has `row_version` (stamped by the server on every write) and `deleted_at` (soft delete). Tablets pull rows with `row_version` above their last cursor, and push queued edits that carry a mutation UUID (`sync_mutation`), so a retried push is applied only once.
- **Basket numbers offline.** Admins hand out blocks through `number_range` (for example, 52000–52999 for supervisor X in season 26). Existing basket numbers already come in blocks per area (50000…, 41108…, 76024…), so this matches current practice.
- **No numbered columns.** Repeated FileMaker fields become child rows:
  - ELEVATION1–5 + WAS TAKEN1–5 → `feature_elevation` rows of (height, where it was measured), e.g. (334.5, "first stone from north"), (335.2, "third stone from 24/F567")
  - Period/Quant 1–4 → `basket_period_reading`
  - Joining Basket 1–15 → `object_join`
  - Picture 1–4 → `media_link`
- **Stratigraphy as data.** "Loci above / below / adjoining / intersects / equals / abuts / bonds with" are free text in FileMaker ("104, 109", "L117", "F518", "21/L276"). They become `strat_relation` rows that point to real loci and features. This makes a Harris matrix possible. Text the importer can't resolve (such as "bulk" or "118?") is kept in `raw_text`.
- **Value lists stay editable.** Fields store the text value, as FileMaker did. The 31 lists live in `value_list_item` and the app suggests or enforces them. Legacy values that aren't on a list still import.
- **History.** `change_log` records every field change with user, device and time. It replaces the "date of change / time of change / user" fields.
- **Media.** Photos, plans and drawings live in S3-compatible storage (a Railway Bucket or Cloudflare R2). MySQL holds only the metadata and links. See §2a for how photos replace the CONTACT fields.

## 2a. Photos: replacing the CONTACT fields
In FileMaker, a photo's file name (`ON9A2337`, `IMG_7393`) is typed into CONTACT1–4 so the photo can be found later. **In the new app the photo itself is attached to the record:**
- **In the field:** a supervisor taps *Add photo* on a locus, feature, basket or object. The tablet camera or gallery opens and the photo is attached. With no connection it waits on the tablet and uploads later.
- **From the camera:** drag a batch of photos onto a record, or onto the *Photo inbox*. The app records the original camera file name and the shooting date automatically, so nobody types names any more. Searching `ON9A2337` still finds the photo and every record it's linked to.
- **One photo, many records.** A general photo can be linked to several loci and features at once. This replaces the empty Picture Album table.
- **If you prefer to keep typing names**, a typed name creates a *referenced* photo slot. The slot fills in automatically when a file with that name is uploaded in the same season.

**Legacy photos.** There are 8,617 CONTACT names (Locus, Feature, Object). The importer turns each one into a *referenced* slot. A **bulk matcher** then scans one season's photo folder and attaches the files whose names match. Matching has to be limited to one season because camera counters repeat across seasons: `IMG_0715` exists in many years. Tested against this folder, which holds mostly the 2026 photos: 544 names match a file exactly and 2,301 more match by number only. The older seasons' photo archive has to be pointed to before most names can be attached.
- **Map coordinates.** They are in ITM / EPSG:2039 (for example, E 194035, N 623135). For now they are stored as plain decimals. Locus and feature polygons from your QGIS layers will be added in the map phase.

## 3. Entity overview

```mermaid
erDiagram
  season ||--o{ locus : ""
  area   ||--o{ locus : ""
  locus  ||--o{ basket : "dug in"
  locus  ||--o{ feature : "dug as"
  basket ||--o{ basket : "sub-basket"
  basket ||--o{ basket_period_reading : ""
  basket ||--o{ find_object : ""
  find_object ||--o{ object_join : "joins with"
  pottery_type ||--o{ find_object : ""
  feature ||--o{ feature_elevation : ""
  basket ||--o{ archaeobotany_sample : ""
  media ||--o{ media_link : "linked to locus/feature/basket/object…"
  locus ||--o{ strat_relation : "above / below / cuts…"
  feature ||--o{ strat_relation : ""
```

## 4. Data-quality findings (the migration must handle these)
1. **Basket → locus links are stored lossily.** *Locus number* in Daily Baskets is a **Number** field holding text such as `AZK/12/W1/L100`, so the export shows `121100`. The importer rebuilds the link from the last 3 digits plus the basket's SEASON and AREA1. Tested on the 2026 export: **37,957 of 38,165 baskets (99.5%) resolve**. The remaining 208 are mostly baskets with no locus number entered (`161`, `121`) or loci missing from the Locus table (e.g. G1 L100 in season 25). These go to `legacy_import_issue` for review.
2. **26 basket numbers are used twice** (52 records; the full export found one more than the Excel file). The review list is in `review/duplicate-baskets.csv`. There are three patterns:
   - **Number blocks reused across seasons.** Nine S2 numbers between 22164 and 22248 are used in both season 15 and season 16, plus a few others such as 50238 and 84669.
   - **Two baskets entered with the same number** in the same locus on the same day. Usually only the content differs (Pottery/Bones), e.g. 40540, 51784, 70075. These were probably meant to be sub-baskets.
   - **One plain double entry.** 51709 has two identical records.

   Objects and sub-baskets link to a basket by number only, so for these 26 numbers the importer can't tell which record an object belongs to. The person checking the list decides. Also, 8 basket records have no number at all.
3. **SEASON has typos** (`12108`, `12l`, `12.`). They'll be normalized to the season code, with the original values logged.
4. **Locus numbers are unique per season and area, not globally.** FileMaker's "Unique" check never held (559 distinct numbers across 5,534 loci). The combination (season, area, number) has no duplicates.
5. **The sherd-counting totals in FileMaker have formula bugs.** `PeriodIIJRtotal` adds up the *JGL* fields and `PeriodIIJGLtotal` adds up *JR*. Several totals also use irregular field numbers (e.g. BL5 counted in period IV, row 7). Sherd counting is kept only as a backup, so nothing is recalculated. This is noted only because older reports built from those totals may contain wrong numbers.
6. **Free-text periods.** About 240 distinct period values are in use, while the Period list has 38. Values are kept as entered, and a cleanup list can come later.
7. **Stale defaults.** Season auto-enters 12 or 13 and Area auto-enters E1. The app uses the user's current season and area instead.
8. **Decimal basket numbers.** 37 basket numbers have a decimal suffix (`78914.1` …), so `basket_no` is text rather than an integer.
9. **Basket status.** The values are `+` 9,996, `--` 6,084, `R` 2,466 and `W` 77, and 19,567 baskets have no status. A single `-` is normalized to `--`. Nine records hold something else (`?` 6, `+?`, `R?`, `127`, and one with both `+` and `+` ticked) and go to the review list.
10. **Two coordinate pairs on baskets.** *Northing/Easting* has 7 values and *Northing/Easting totalstation* has 158. They merge into one pair with `coord_source`.

## 5. Clickable references
Any locus, feature, basket or object number, **in any field**, is a link. Tapping it opens that record's card straight away.

### Where links appear
- **Linked fields**, such as a basket's locus, an object's basket, "Dug as locus", or a sub-basket's parent. These are links by design.
- **Free text**, such as Description, Process of excavation, Comment, the borders (N/E/S/W), "Loci above/below…" and an elevation's point description. The app finds references in the text and turns them into links when the record is shown.

### Formats recognized
Matching is case-insensitive, and spaces and dots are tolerated (`L. 105`, `L 105`, `l105`).

| Written as | Means | Missing parts come from |
|---|---|---|
| `AZK/12/W1/L100`, `AZK/12/W1/F600` | full code | n/a |
| `16/E3/L279` | season / area / number | n/a |
| `21/L276`, `24/F567` | season / number | area of the record being viewed |
| `W1/F690` | area / number | season of the record being viewed |
| `L117`, `L.124`, `F518`, `Locus 105`, `Feature 600` | number only | season and area of the record being viewed |
| `50237`, `B50237`, `B. 50252`, `Basket 50237` | basket | n/a (basket numbers are unique) |
| `42913/1` | object (basket / serial) | n/a |
| `104, 109`, `118?`, `12/118` (relation fields only) | bare locus numbers (500+ = feature) | the record being viewed; `?` marks the link as uncertain |

Excluded on purpose:
- Grid squares (`F2`, `E4/F4`), because a feature number is always 3 digits.
- Levels and coordinates (`338.76`, `623135.445`).
- Dates (`1.8.12`, `06.08.24`).

### Resolving a reference
1. **Exact match** → link.
2. **Number only, and no match in the same season.** If exactly **one** locus in the same area has that number, link to it and show a small season badge. This covers references to a locus from an earlier season.
3. **Several possible matches** → the link opens a short chooser (e.g. *L227 → 13/W1/L227 or 14/W1/L227*). The choice is saved, so the link won't be ambiguous again.
4. **Not found** → shown as plain text with a dotted underline and listed in the **broken-references report** for cleanup.

### Interaction
- **Tablet:** tap a link to open the record's card in a side sheet over the current record. Cards can be stacked, and Back returns to the previous one. "Open" switches to the full record.
- **Desktop:** hovering shows a preview of the card, and clicking opens it.
- **Offline:** links work without a connection because every record is on the device.
- **"Mentioned in":** every card lists the records whose text refers to it, for example every locus description that mentions B50252. This comes from the `text_reference` table.
- **While typing:** after `L`, `F`, `B` or a season prefix, the app suggests matching records, so new text uses formats it can link.

### Tested on real data
A prototype (`db/refparse_proto.py`) ran over 69,537 text values from `AllLoci2026.xlsx` and `AllBaskets2026.xlsx` (Locus text fields and Basket comments). It found **51,178 references**:

| Result | Count | Share |
|---|---:|---:|
| Exact match | 49,378 | 96.5% |
| Linked to the only locus in another season | 591 | 1.2% |
| Ambiguous (chooser) | 761 | 1.5% |
| Not found | 448 | 0.9% |

Feature references were only checked for a valid number (500–999), because the export has no Feature table. Their real match rate will be known after the full export. Most "not found" cases are typos or deleted baskets, e.g. "baskets 61723, 61724 were deleted by mistake".

## 6. Full export (received 2026-11-27)
The files are in `FileMaker/FM2026/Full Export/`: Baskets, Locus, Features and Objects as CSV (exported 2026-11-27), plus `Archaeobotany.xml` and `Sherds.xml` (FMPXMLRESULT, added 2026-11-28). **The export now covers every table with data.** XML exports are read with `db/fmpxml.py`, which also prints a fill-rate profile.
- **Archaeobotany** (18 records): all are C14-relevant, mostly pits (one is seeds). Species, Element, Subelement, Measurements and C14 results are empty in every record. All 18 baskets and loci exist. **13 of the 18 have Phase, Period or Context that no longer match their locus.** FileMaker copied those values when the sample was entered, and the loci were re-phased later (e.g. `s2-4a` → `s2-5a`, `W1-12` → `W1-7d`). The app shows the **current** values from the basket and locus, and keeps the old copies in `recorded_snapshot` as "as recorded at sampling". The photo numbers (`12389_1`, `12389_2`) become referenced photo slots (§2a).
- **Sherd counting** (349 records): 285 of the 426 fields hold data. The whole file goes into `legacy_record` as a read-only backup.
- **Photos stored inside FileMaker** (the container fields) are not exported on purpose. The user has the original files, which will be attached from the photo archive instead (§8 item 2).
- **Column names.** FileMaker CSV files have no header row. The columns follow the field list sorted by name, and the photo fields are left out. `db/map_export_columns.py` works out the headers (saved in `db/export-headers/`). `db/verify_headers.py` then checked them against the named 2026 Excel exports: 127 of 127 overlapping columns agree. Record counts match the DDR exactly.
- **Fill rates.** These are in `docs/full-export-profile.md`. **122 of the 148 basket fields are empty in every record**, including all of `Description13–27`, `Number0–76`, `Code1–10` and the "of finds" columns. They are dropped. Fields dropped because they are always empty in the other tables:
  - Locus: Archit. type, Floor Level, no Permit, Loci intersected
  - Feature: closing date, open/closing level, Open./Clos. Floor
  - Object: Joining Basket 14–15
  - Type: List of vessels, If special for type
- **CSV also loses the locus text on baskets.** It shows `121100` just like the Excel export, so the importer rebuilds the link as described in §4.
- **Dug as Locus** on features is often just the prefix (`AZK/12/W1/L`, with no number), because the auto-enter formula never added the number. Those features get no locus link, and each case is logged.
- **Feature codes:** 1,607 features but 1,604 distinct codes, so 3 duplicates need checking.

## 6a. Import (first run 2026-11-28, local MySQL 8.4)
`npm run db:build-import` (`db/import_fm.py`) turns the full export into `db/out/import.sql`. Then `npm run db:load` loads it in one transaction, and `db/verify_import.sql` checks every link. Ids are derived from the FileMaker keys, so re-running gives the same ids. The load **replaces** all excavation data, and it refuses to run once the app has recorded edits.

| Imported | Rows | Notes |
|---|---:|---|
| Loci | 5,534 | all |
| Features | 1,606 | 1 empty "ERROR" record skipped; 3 got their season from the open date |
| Baskets | 38,192 | 37,981 linked to a locus (99.4%); 5,453 sub-baskets linked to their parent |
| Period readings | 12,684 | from Period/Quant 1–4 |
| Objects | 9,976 | 728 linked to a pottery type; 2,231 join rows |
| Strat relations | 20,279 | 18,998 resolved (17,930 exact, 1,068 to the only locus with that number in another season); the rest keep their text |
| Photo slots | 5,180 | 8,156 links to records, waiting for the photo files (§2a) |
| Archaeobotany | 18 | with `recorded_snapshot` |
| Sherd counting | 349 | raw backup in `legacy_record` |

**Duplicates are kept, not dropped.** 25 basket numbers, 48 object numbers and 4 feature numbers belong to two different records. The second record gets `dup_no` = 1 and is listed for review. Exact double entries are skipped: 1 basket and 1 object.

**Clean-ups the importer does on its own, each logged:**
- A level of `0`, `--` or `none` means "no level" and is left empty.
- Levels typed without the decimal point are fixed: `31862` → 318.62 (487 values, mostly in area S2).
- FileMaker line breaks (stored as vertical tabs in CSV) become real line breaks.
- Basket status `-` becomes `--`.
- Seasons such as `2015`, `12l` and `12108` are normalized.
- Area `t2` becomes `T2`.

**Review list:** `review/import-issues.csv` (1,639 rows, opens in Excel) has the table, record, field, original value and the reason for each entry. Main groups:
- 427 notes in photo fields that aren't photo names ("for publication", "azk-lamps")
- 211 baskets with no locus found
- 78 features whose dug-as locus isn't found, plus 69 loci whose final locus isn't found
- Levels that are text, such as ranges (`320.35 - 320.28`) or "Carbon 14"
- 19 objects without a serial number, and 7 objects whose basket doesn't exist
- 9 odd basket status values

Most "dug as locus" values (987) were only FileMaker's empty auto-entered prefix (`AZK/24/S1/L`). They are treated as empty and aren't listed.

**Not imported yet:** `text_reference` (the clickable links inside text) is built by the app, not by the importer. Value lists will be added with the recording screens.

## 6b. Images stored in FileMaker (imported 2026-11-28)
The 12 GB `.fmp12` holds its images embedded (no external container storage). The DDR shows 16 image fields with data:

| Table | Image fields |
|---|---|
| Locus | Picture, Plan, Picture 2, Picture 3 |
| Feature | Pic1–Pic3, PIC4 |
| Object | picture, Drawing, picture2, picture3 |
| Type | Picture, Drawing |
| Archaeobotany | Pictures, Picture2 |

The Wall and Archaeozoology image fields are empty.

**Exporting from FileMaker.** `db/filemaker/make_export_script.py` generates a FileMaker script, and `copy-to-clipboard.ps1` puts it on the clipboard so it can be pasted into Script Workspace. The script saves each image as `Container Export/<Table>/<record key>__r<record id>__<field>__<original name>`. The export produced 26,235 files (11.2 GB):
- 21,861 JPEG
- 2,115 BMP
- 1,273 WMF (mostly locus plans and object drawings)
- 890 PNG
- 94 TIFF

**Importing.** `npm run db:import-images` (`scripts/import-images.mjs`):
- **Matching:** links each file to its record, using the FileMaker record id to tell duplicate numbers apart.
- **Conversion:** converts BMP and WMF to PNG with Windows' own System.Drawing (all 3,388 converted).
- **Storage:** keeps the original untouched and makes a 1600 px web copy and a 400 px thumbnail, all under `MEDIA_DIR` (`../media-store`).
- **Duplicates:** identical files are stored once.
- **Photo slots:** when a file name matches a CONTACT photo slot on the same record, the file fills the slot.

**Result.** 16,370 distinct images: 10,261 photos, 3,150 plans and 2,959 drawings, 7.5 GB of originals. Of these, 2,931 filled an existing CONTACT slot. About 9,860 exported files were byte-identical copies of an image already stored, for example the same aerial photo pasted into 40 loci.

Records with images: 5,299 loci, 1,413 features, 5,225 objects, 62 pottery types and all 18 archaeobotany samples. 2,249 CONTACT names still have no file; they wait for the original photo archive (§2a).

Only 2 files were not imported: a 4-byte empty object image (85578/80, picture3) and a damaged JPEG on AZK/24/S1/L253 ("Photo 15-08-2024 9.41.58.jpg"). Both are in `review/image-import-issues.csv`.

**Matching notes.**
- Object keys in FileMaker sometimes carry spaces, `.0` or leading zeros.
- The hoard in basket 45769 uses serials such as `1-17`, which the CSV export stored as `117`.
- The data importer now tells serial-less objects apart by their full object number, so they are no longer counted as duplicates of each other (46 real duplicate objects remain).

**After `npm run db:load`, run `npm run db:import-images` again.** The load clears the media tables, and re-linking takes about a minute because the files are already processed.

The check page `/records` looks up a locus, feature, object or type code and shows its images. It is a stand-in until the real record screens exist.

## 7. Questions: all answered (2026-11-28)
1. ~~**Quant g.**~~ You didn't recognize the field name. On the basket screens (Desktop and iPad) its label is **"General quantity"**, next to Period 1–3 and Quantity 1–4. It's filled in 5,988 baskets, 99% of them pottery baskets. Where the per-period quantities are also filled, it equals their sum in 91% of cases. **Meaning: the total number of sherds read from the basket.** It becomes `basket.general_quantity`, and Quantity *n* stays paired with Period *n* in `basket_period_reading`.
2. ~~**CONTACT1–4**~~ These are photo file names, typed so the photo can be found later. **Better idea:** attach the photo itself (see §2a). The camera file name is recorded automatically, so typing is no longer needed.
3. ~~**Located vs. Location**~~ **Located** is used once, only in a portal column headed "LOCATION" on the iPad basket screen, so it's added to that object's description. **Location** (1,443 objects, e.g. "TAU 221_SU 7") is the storage place and becomes `storage_location`.
4. ~~**Wall table**~~ Dropped.
5. ~~**Status**~~ `+` keep · `--` don't keep · `R` restoration · `W` goes with other baskets, which may not be excavated yet. The labels are shown in the app. For `W`, the other baskets are named in the comment. They become clickable links (§5), and a link to a basket that doesn't exist yet becomes live automatically once that basket is created.
6. ~~**Sherd counting**~~ No longer used. Its records are kept only as a read-only backup in `legacy_record`, with no screens.
7. ~~**Archaeozoology**~~ Not in v1.
8. ~~**Decimal basket numbers**~~ *Answered 2026-11-27:* the `.1` was added on purpose because the number was already in use. All 37 are E3, season 21 (26/07/2021), numbered 78914.1–78950.1. The plain numbers 78914–78950 belong to E3 baskets from season 20. The E3 block for 2021 ran into the 2020 block. The numbers are kept as text (`basket_no` VARCHAR), and the reserved number ranges in `number_range` prevent this from happening again. The review list is in `review/decimal-baskets.csv`.

## 8. Next steps
1. ~~**Missing exports.**~~ Done on 2026-11-28. *Container photos skipped (2026-11-28):* the user has the original photo files, so the FileMaker export script isn't needed now. It can be written later if some container images turn out to have no original.
2. **Photo archive.** The location of the original photo folders, including the seasons before 2026, so the bulk matcher can attach them (§2a). These originals replace the photos stored in FileMaker's container fields.
3. Install **Node.js LTS** and **Git** on this PC. Neither is installed yet.
4. Then: create the Next.js project, deploy it with this schema to Railway, and write the import scripts plus a report of rows that need review.

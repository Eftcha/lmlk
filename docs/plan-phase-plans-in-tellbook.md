# Plan: Phase Plans as part of Tellbook (not built)

Status: **plan for approval** (2026-12-04). Replaces the three-stage item "Phase Plans in Tellbook" in
docs/backlog.md. Phase Plans (`..\PhasePlans`, a Python app on one PC at localhost:8765) stops being a separate
app: its plans, stone tagging, whole-tell map and stratigraphy become screens of Tellbook, on the same records,
sign-in, permissions and History.

## What Phase Plans is today

| Part | Code | Data |
|---|---|---|
| Drawing import | `build_data.py` (Python, ezdxf): DXF splines → stones, polylines → limits, clipped to the area grid | 8 areas, ~60,000 shapes, ~2.9 M vertices; DXF files up to 53 MB; `plan_data.json` per area (0.3–12 MB) |
| FileMaker data | `fm_sources.py`: newest Excel exports of features / loci / baskets | replaced by Tellbook's own tables |
| Plan viewer + tagging | `static/app.js`, `suggest.js`, `periods.js` (vanilla JS canvas, ~2,000 lines) | `assignments.json`: **16,516 tagged stones** in 7 areas (A1 7,779 · N1 4,588 · S1 1,361 · S2 930 · T2 760 · W1 699 · T1 399), keyed by DXF handle → `F<no>` (no season) |
| Phase table | `phases` in each `config.json`: order, stratum, period, dates, colour | 4–32 phases per area |
| Whole-tell map | `site.html`, `site.js` | the areas' origins |
| Stratigraphy | `strat/` (pandas, ~1,400 lines) + `stratview.js`, `stratmatrix.js`, `stratcalc.js` (~1,200 lines) | parses relations from FileMaker **free text**; weights and decisions in `strat.db` per area |
| Report corrections | `corrections.py` | `Report corrections\report_corrections.xlsx`, applied as an overlay |
| Top-plan import | `topplan.py`: OpenCV + **Windows OCR** reads feature numbers off scanned top plans | `data/topplans/` |
| RTK points | CSV files | linked to features by number (`594-tp`) |

What Tellbook already has that Phase Plans rebuilt for itself: features, loci, phases (as text on each record),
stratigraphic relations **as rows** (`strat_relation`, ~20,000, with the target resolved), feature elevations
(`feature_elevation`), locus opening/closing levels, basket period readings, images, History, roles.
Feature and locus ids are `uuid5(season, area, number, dup)` (db/import_fm.py `uid`), so they stay the same across
the FileMaker re-import at cutover. New plan tables are not in the importer's `CLEAR` list, so they survive it.

## Approach

- **One app.** New screens under `/plans`; links between plan and record cards are ordinary Tellbook links.
  The stage-1 bridge (Phase Plans reading Tellbook over an API, card → localhost links) is **skipped**: it would be
  thrown away once the screens exist.
- **Data in MySQL**, like every other record: shapes, tags, phase table, RTK points, strat decisions. Tags and
  phase-table edits get History (`change_log`) and `row_version`, so two people tagging at once do not overwrite
  each other.
- **Port the browser code, not rewrite it.** The canvas renderer, lasso, grow-from-selection and review logic in
  `app.js` / `suggest.js` / `periods.js` move into TypeScript modules behind a React client component, keeping
  their behaviour and keyboard shortcuts.
- **Stratigraphy gets simpler.** Relations come from `strat_relation` rows, so `refs.py` / `resolve.py` /
  most of `graph.py` (free-text parsing and guessing) go away. The analysis (`analyze.py`, `dating.py`,
  `periods.py`, `gaps.py`) is ported to TypeScript and runs per area on request (~1,000 records an area).
- **Drawing import stays Python at first** (ezdxf has no equal in Node): a converter on the PC turns a DXF into a
  compact geometry file, and an admin screen in Tellbook uploads it. Porting DXF reading to Node is a later option.

## Data model (one new migration)

| Table | Holds |
|---|---|
| `plan_area` | area_code, origin x/y, title, layer → season map, grid layers, clip settings (today's `config.json`) |
| `plan_drawing` | one row per imported drawing file: area, source file name, imported at / by, shape count |
| `plan_shape` | area, `shape_key` (DXF handle, with file prefix for extra files, as today), drawing, season, kind (stone / stroke / limit), closed, bbox, points (mm integers relative to origin, binary) ; `gone_at` when a re-import no longer has it |
| `plan_grid` | area, grid lines (binary), labels |
| `stone_tag` | shape → feature id, tagged by / at, `row_version`, `deleted_at`. History through `change_log` |
| `plan_phase` | area, phase key, sort order, stratum, period, dates, colour, manual colour, added in app. The phase **table** (Tellbook records keep `phase` as text matching the key) |
| `plan_rtk_point` | area, name, x, y, feature number, source file |
| `strat_weight`, `strat_decision` | today's `strat.db`: weights per area / evidence, saved decisions with name and note |
| `plan_topplan` (stage E) | a top-plan image (`media` row), its transform to the grid, OCR results |

Serving geometry: one binary response per area (Int32 points, gzip; A1 ≈ 7 MB raw, ~2–3 MB compressed), with an
ETag of the latest drawing import, so the browser downloads it once per import. Seasons can be fetched separately
if phones need it.

## Stages

Each stage ends usable, tested locally, committed, and pushed only with your OK.

**A. Move the data (no screens yet).** Migration; `db/import_plans.py` reads every `PhasePlans/areas/<area>`
(`config.json`, `plan_data.json`, `assignments.json`, `strat.db`, RTK files) into the new tables. Each tag's
`F<no>` is matched to a Tellbook feature by area and number; where the number is in two seasons or missing, it is
listed in `review/plans_unmatched.csv` instead of guessed. Check: per area, shapes and tags in Tellbook equal
Phase Plans' counts, plus the unmatched list. A `railway:copy-plans` script copies only the plan tables to Railway
(Railway is the real database after go-live, so `railway:copy-db` is not used again). *Size: small.*

**B. Plan viewer (read-only).** `/plans` (whole-tell map) and `/plans/[area]` (phase plan): stones coloured by
period / phase as in Phase Plans, phase legend, season filter, feature list with search, hover = feature and phase,
click a stone → feature card. Feature and locus cards get a "Plan" link (and a small plan preview) that opens the
plan on that record. SVG export per phase. Features and loci whose phase is not in the phase table, or tags whose
feature no longer exists, are listed on an area "Check" panel. *Size: medium.* After this, Phase Plans is only
needed for tagging and stratigraphy.

**C. Tagging in Tellbook.** Select / Shift / lasso, "add selected", "only selected", undo, suggestions
(grow from selection, from RTK points), review of untagged walls (Enter / ← / →), tag suggestions from old
drawings, phase-table editing (new phase, colour). Who may tag: supervisor and admin. Before cutover a phase set
in the plan for a feature with no phase is kept as **provisional** in the plan tables (an edit to the feature
itself would be wiped by the re-import); after cutover it is an ordinary edit of the feature with History.
From the day stage C goes live, tagging in Phase Plans stops, so there is only one place that tags. *Size: medium.*

**D. Stratigraphy in Tellbook.** The analysis ported to TypeScript on Tellbook data: per area the list (FileMaker
phase / suggested / weighted / check), a feature card with all evidence, the live Harris matrix, weights and saved
decisions, and "colour by weighted phase / weighted vs recorded / certainty" in the plan. Relations with no
resolved target (`strat_relation.to_id` empty, ~1,300) are listed for the team. Check: for the areas already
analysed (A1, S1, T1) the suggested phases match Phase Plans' `view_<area>.json`, and every difference is
explained (most should come from Tellbook's resolved relations replacing the free-text guesses).
Report corrections: see the decisions below. *Size: large.*

**E. Importing drawings and top plans in Tellbook.** Admin screen: upload the geometry file made by the converter
(`tools/dxf_to_tellbook.py`, from `build_data.py`), see what changed (new / gone shapes, tags on gone shapes),
confirm. Tags survive while the surveyors keep editing the same DWG, as today. Grid and RTK CSV upload. Top-plan
import needs a new OCR (Windows OCR does not run on Railway): Claude reading the image, sharing the API key with
"Ask Tellbook", with the same "suggest, never tag without approval" rule. *Size: medium.*

**After E:** Phase Plans is kept read-only as an archive; its README points to Tellbook.

## Not changing

- The stone → feature tagging itself: all 16,516 tags move as they are, no re-tagging.
- Shape identity by DXF handle, and the period colour families (`PERIOD_PALETTE`).
- FileMaker stays the main database until cutover (not before mid-December 2026); stages A–B are safe before it,
  since they only add tables the re-import keeps.

## Decisions needed

1. Skip the stage-1 bridge and go straight to A → B? (Recommended.)
2. Drawing import: Python converter on the PC + upload screen (recommended), or port DXF reading to Node now.
3. When tagging moves (stage C): before or after cutover. Tags survive the re-import either way.
4. Report corrections: turn each into a Tellbook **suggestion** on its record for the team to accept
   (recommended, uses the existing suggestions screen), or keep them as an overlay as in Phase Plans.
5. Who may tag and edit the phase table: supervisor and admin (recommended), or registrar too.
6. Top-plan OCR with Claude (needs the Anthropic key in Railway), or leave top-plan import out.

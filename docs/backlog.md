# Tellbook backlog

Work agreed on but set aside for later. Newest decisions first. Move an item out when it is built.

## Priority now (2026-12-03)

1. **Phase Plans in Tellbook**: Phase Plans (`..\PhasePlans`) becomes part of Tellbook, not a separate app:
   plans, stone → feature tagging (16,516 tagged stones, kept as they are), whole-tell map and stratigraphy as
   Tellbook screens. Stages A–E and the open decisions: docs/plan-phase-plans-in-tellbook.md (awaiting approval).
2. **"Ask Tellbook"**: reports from a free-text request (Hebrew or English) via Claude. Questions that return a list
   become ordinary list filters (export, print, pager work as usual); counts and summaries run on read-only views;
   good questions can be saved as reports. Needs an Anthropic API key in Railway's variables.

## Later

- **Edit object joins** (FileMaker "Joining Basket 1–15" + "Level locus 1–15", table `object_join`: 2,231 joins on
  555 objects). On the object card: add a join by basket number (its locus shown automatically), remove one, History
  for each change. Mark the 92 joins the import could not match to a basket (free text such as "11734?" or
  "IMG 8726") so the team can fix them; only the team can decide what they mean. Reuse the pattern of the
  stratigraphic relation editor (`addRelation` / `removeRelation` in src/app/child-actions.ts). A few hours.
- **Cutover preparation** (not before mid-December 2026): keep images uploaded, tagged or deleted in Tellbook (and
  their History) across the FileMaker re-import; import_fm.py must rebuild `basket_level`; a dress rehearsal on the
  local database first. Until cutover, anything entered on the live site is wiped by the re-import.
- **Offline mode**: record in the field without a connection, sync later. The largest remaining piece; start well
  before the season so it can be tried on site.
- **Reading record codes written inside images**: see docs/proposal-reading-codes-in-images.md.
- **Map, Harris matrix, list upgrades** (column chooser, grid view).
- **Object names**: consolidate the 223 spellings in the data to FileMaker's 142-value list.
- **"ToDo" button on suggestions**: on the Suggestions page, admins get a "ToDo" button next to "Answer". Pressing it
  creates a GitHub issue in the Tellbook code project (Eftcha/lmlk) with everything about the suggestion: title,
  details, kind, who suggested it, number of +1 votes, the page it was about, the admin's reply and a link back to it
  in Tellbook. The suggestion's status does not change. Afterwards only admins see "GitHub issue #…" on the
  suggestion, and the button is gone, so one suggestion never makes two issues. Touches the admin answer box
  (src/app/(app)/suggestions/answer-form.tsx), a new action in suggestions/actions.ts, a new migration that stores
  the issue number on the `suggestion` table, and a GitHub access key added to Railway's variables. A few hours.

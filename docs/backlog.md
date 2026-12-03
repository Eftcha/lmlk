# Tellbook backlog

Work agreed on but set aside for later. Newest decisions first. Move an item out when it is built.

## Priority now (2026-12-03)

1. **Phase Plans in Tellbook**: connect the Phase Plans app (`..\PhasePlans`) to Tellbook, in three stages:
   (1) Phase Plans reads features, loci, phases and stratigraphic relations from Tellbook instead of Excel exports,
   with links both ways (plan → record card, card → plan); (2) move the phase table, stone → feature tagging
   (16,516 tagged stones in 7 areas, kept as they are, no re-tagging) and the drawings into Tellbook; (3) a "Plans"
   screen in Tellbook (phase plan, tagging, whole-tell map). Stage 1 gives most of the daily benefit.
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

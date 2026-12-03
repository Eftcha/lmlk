# Proposal: reading record codes written inside images (not built)

Status: **saved for later** (2026-12-03). For now, images are tagged by hand in the image viewer (README, "Adding
images" → Tags). This proposal adds *suggested* tags read from the images themselves.

## What is written in the images

Seen in real images:

| Image | Record | What is written |
|---|---|---|
| Drone photo | 23/A1/L297 | Typed labels "23/L274", "23/F555", "23/#559" (# = feature?), and season-prefixed codes from 22 |
| Field photo | 22/E3/L258 | Red "L280", "L258", "L281"; a caption bar "Square G11/G12, looking northwest, 22.07.2022 _ON9A6639" |
| Plan | 19/W1/L153 | "L153", "L121", "L154", "12/F507", "19/F656", "19/F657" |
| Drawing | 20/S3/F504 | Handwritten "F504", "F502" |
| Plan | 24/G1/L127 | Handwritten "L.129", "F.503", "L.131", "L.130", "F.502", "L.127", "L.132", "F.500", "F.501", "B.61742" |

So there are three kinds of writing: typed labels on photos (coloured, over the picture), handwriting on plans and
drawings, and caption bars (white on black).

## The plan

1. **Read.** Each image is read and the codes in it are listed: L, F, #, B, with a season prefix when written.
   A bare code ("L280") resolves against the image's own season and area, as the hand tagging does
   (`tagTargets` in src/lib/photo-tags.ts).
2. **Suggest, never apply.** Numbers repeat across seasons and areas, so a wrong reading would put an image on the
   wrong record. Every code read becomes a *suggested tag* (a new table, e.g. `media_tag_suggestion`: media, entity,
   id, text read, status).
3. **Review screen.** The image beside its suggested records, ✓ / ✗ per suggestion (one click each). Only what a
   person accepts becomes a `media_link` row, logged in History as "tagged X" like a hand tag.
4. **Pilot first.** About 100 plans (most codes per image): measure how many codes are read correctly and the real
   cost, then decide about all ~16,400 attached images.
5. **Later, optional:** suggest tags right after a photo is uploaded.

## How to read the text

- **Handwriting** (plans, drawings): needs an AI vision model; plain OCR reads handwriting poorly.
- **Typed text** does not *need* AI. Options:
  - **Tesseract** (free, runs on our own server): good on clean printed text, such as the caption bars. Weak on labels
    placed over a photo (coloured letters on stones and soil, small, sometimes rotated), which is most of what we saw.
  - **Cloud OCR** (Google Cloud Vision, AWS Textract): much better on text in photos; roughly $1.50 per 1,000
    images, so about $25 for everything. Another account and key to manage.
  - **The same AI vision model**: one tool for typed and handwritten text, and it also understands context
    (that "23/#559" is a feature, that "_ON9A6639" is a file name, not a record).
- Typed labels on drone photos were probably added in software (QGIS, Photoshop…). If the source projects still
  exist, the labels may be readable from them as data, with no reading of pixels at all. Worth checking first.

## Cost estimate (AI vision, all ~16,400 images)

Rough, at about 2,500 tokens per image; the pilot measures the real number. Prices as of 2026-12.

| Model | Normal | Batch (half price, results within a day) |
|---|---|---|
| Claude Opus 5.5 (most accurate) | ≈ $250 | ≈ $125 |
| Claude Sonnet 5.5 | ≈ $125 | ≈ $63 |
| Claude Haiku 5.5 (cheapest) | ≈ $6 | ≈ $3 |

The pilot on 100 plans with Opus: about $1–2. The pilot can also run the cheaper models on the same images to see
whether they read the handwriting well enough.

## Needed from the team

An Anthropic API key, entered by the admin in Railway's variables (`ANTHROPIC_API_KEY`); never sent in chat or
committed.

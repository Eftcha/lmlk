-- Photo upload (2026-12-03): the order of a record's images becomes media_link.seq alone, so the team can
-- rearrange them. Until now pages sorted by kind first (plan, photo, drawing), then by FileMaker's field order;
-- this saves exactly that order as seq 1, 2, 3… for every record, so nothing moves on screen.
-- scripts/import-images.mjs runs the same statement after each image import.
UPDATE media_link ml
JOIN (
  SELECT l.id, ROW_NUMBER() OVER (
           PARTITION BY l.entity_type, l.entity_id
           ORDER BY m.file_status = 'referenced', FIELD(m.kind, 'plan', 'photo', 'drawing', 'other'), l.seq, m.original_name, l.id
         ) AS rn
    FROM media_link l JOIN media m ON m.id = l.media_id
) x ON x.id = ml.id
SET ml.seq = x.rn;

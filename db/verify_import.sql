-- Integrity checks after `npm run db:load` (the load runs with foreign-key checks off).
-- Every "broken links" row must show 0.
SELECT 'broken links' AS check_, 'locus.season/area' AS what, COUNT(*) AS n FROM locus l LEFT JOIN season s ON s.code = l.season_code LEFT JOIN area a ON a.code = l.area_code WHERE s.code IS NULL OR a.code IS NULL
UNION ALL SELECT 'broken links', 'locus.final_locus', COUNT(*) FROM locus l LEFT JOIN locus f ON f.id = l.final_locus_id WHERE l.final_locus_id IS NOT NULL AND f.id IS NULL
UNION ALL SELECT 'broken links', 'feature.dug_as_locus', COUNT(*) FROM feature x LEFT JOIN locus l ON l.id = x.dug_as_locus_id WHERE x.dug_as_locus_id IS NOT NULL AND l.id IS NULL
UNION ALL SELECT 'broken links', 'feature.season/area', COUNT(*) FROM feature x LEFT JOIN season s ON s.code = x.season_code LEFT JOIN area a ON a.code = x.area_code WHERE s.code IS NULL OR a.code IS NULL
UNION ALL SELECT 'broken links', 'feature_elevation.feature', COUNT(*) FROM feature_elevation e LEFT JOIN feature f ON f.id = e.feature_id WHERE f.id IS NULL
UNION ALL SELECT 'broken links', 'strat_relation.from', COUNT(*) FROM strat_relation r LEFT JOIN locus l ON r.from_kind = 'locus' AND l.id = r.from_id LEFT JOIN feature f ON r.from_kind = 'feature' AND f.id = r.from_id WHERE l.id IS NULL AND f.id IS NULL
UNION ALL SELECT 'broken links', 'strat_relation.to', COUNT(*) FROM strat_relation r LEFT JOIN locus l ON r.to_kind = 'locus' AND l.id = r.to_id LEFT JOIN feature f ON r.to_kind = 'feature' AND f.id = r.to_id WHERE r.to_id IS NOT NULL AND l.id IS NULL AND f.id IS NULL
UNION ALL SELECT 'broken links', 'basket.locus', COUNT(*) FROM basket b LEFT JOIN locus l ON l.id = b.locus_id WHERE b.locus_id IS NOT NULL AND l.id IS NULL
UNION ALL SELECT 'broken links', 'basket.parent', COUNT(*) FROM basket b LEFT JOIN basket p ON p.id = b.parent_basket_id WHERE b.parent_basket_id IS NOT NULL AND p.id IS NULL
UNION ALL SELECT 'broken links', 'basket.season/area', COUNT(*) FROM basket b LEFT JOIN season s ON s.code = b.season_code LEFT JOIN area a ON a.code = b.area_code WHERE (b.season_code IS NOT NULL AND s.code IS NULL) OR (b.area_code IS NOT NULL AND a.code IS NULL)
UNION ALL SELECT 'broken links', 'basket_period_reading.basket', COUNT(*) FROM basket_period_reading r LEFT JOIN basket b ON b.id = r.basket_id WHERE b.id IS NULL
UNION ALL SELECT 'broken links', 'find_object.basket', COUNT(*) FROM find_object o LEFT JOIN basket b ON b.id = o.basket_id WHERE o.basket_id IS NOT NULL AND b.id IS NULL
UNION ALL SELECT 'broken links', 'find_object.type', COUNT(*) FROM find_object o LEFT JOIN pottery_type t ON t.id = o.pottery_type_id WHERE o.pottery_type_id IS NOT NULL AND t.id IS NULL
UNION ALL SELECT 'broken links', 'object_join.object', COUNT(*) FROM object_join j LEFT JOIN find_object o ON o.id = j.object_id WHERE o.id IS NULL
UNION ALL SELECT 'broken links', 'object_join.basket', COUNT(*) FROM object_join j LEFT JOIN basket b ON b.id = j.joined_basket_id WHERE j.joined_basket_id IS NOT NULL AND b.id IS NULL
UNION ALL SELECT 'broken links', 'archaeobotany.basket', COUNT(*) FROM archaeobotany_sample a LEFT JOIN basket b ON b.id = a.basket_id WHERE b.id IS NULL
UNION ALL SELECT 'broken links', 'media_link.media', COUNT(*) FROM media_link m LEFT JOIN media x ON x.id = m.media_id WHERE x.id IS NULL
UNION ALL SELECT 'broken links', 'media_link.entity', COUNT(*) FROM media_link m
  LEFT JOIN locus l ON m.entity_type = 'locus' AND l.id = m.entity_id
  LEFT JOIN feature f ON m.entity_type = 'feature' AND f.id = m.entity_id
  LEFT JOIN find_object o ON m.entity_type = 'object' AND o.id = m.entity_id
  LEFT JOIN archaeobotany_sample a ON m.entity_type = 'archaeobotany' AND a.id = m.entity_id
  WHERE COALESCE(l.id, f.id, o.id, a.id) IS NULL
UNION ALL SELECT 'stat', 'baskets linked to a locus', COUNT(*) FROM basket WHERE locus_id IS NOT NULL
UNION ALL SELECT 'stat', 'baskets without locus', COUNT(*) FROM basket WHERE locus_id IS NULL
UNION ALL SELECT 'stat', 'sub-baskets (have a parent)', COUNT(*) FROM basket WHERE parent_basket_id IS NOT NULL
UNION ALL SELECT 'stat', 'objects linked to a pottery type', COUNT(*) FROM find_object WHERE pottery_type_id IS NOT NULL
UNION ALL SELECT 'stat', 'features with dug-as locus', COUNT(*) FROM feature WHERE dug_as_locus_id IS NOT NULL
UNION ALL SELECT 'stat', 'strat relations resolved', COUNT(*) FROM strat_relation WHERE to_id IS NOT NULL
UNION ALL SELECT 'stat', 'duplicates kept (basket/feature/object)', (SELECT COUNT(*) FROM basket WHERE dup_no > 0) + (SELECT COUNT(*) FROM feature WHERE dup_no > 0) + (SELECT COUNT(*) FROM find_object WHERE dup_no > 0)
UNION ALL SELECT 'stat', 'row_version not 1 (must be 0)', (SELECT COUNT(*) FROM locus WHERE row_version <> 1) + (SELECT COUNT(*) FROM basket WHERE row_version <> 1);

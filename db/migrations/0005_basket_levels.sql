-- Several levels per basket: upper levels ("From level") and lower levels ("Level"), several of each when the
-- surface slopes, each with its own coordinates (ITM, EPSG:2039). Edited on the basket's Levels tab.
-- basket.from_level / to_level stay as the highest upper level / lowest lower level, which is what the summary,
-- the lists, filters and sorting show.

CREATE TABLE basket_level (
  id          CHAR(36)          NOT NULL PRIMARY KEY,
  basket_id   CHAR(36)          NOT NULL,
  seq         SMALLINT UNSIGNED NOT NULL,
  kind        ENUM('from', 'to') NOT NULL,          -- from = upper ("From level"), to = lower ("Level")
  level       DECIMAL(7,3)      NULL,               -- m above sea level
  easting     DECIMAL(11,3)     NULL,               -- ITM
  northing    DECIMAL(11,3)     NULL,
  note        VARCHAR(120)      NULL,               -- e.g. "NE corner"
  row_version BIGINT UNSIGNED   NOT NULL DEFAULT 0,
  UNIQUE KEY uq_bl (basket_id, seq),
  CONSTRAINT fk_bl_basket FOREIGN KEY (basket_id) REFERENCES basket(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- The levels recorded so far: FileMaker "From level" and "Level"; the basket's one coordinate pair goes with
-- the first of them.
INSERT INTO basket_level (id, basket_id, seq, kind, level, easting, northing)
  SELECT UUID(), id, 1, 'from', from_level, easting, northing
    FROM basket WHERE from_level IS NOT NULL OR (to_level IS NULL AND (easting IS NOT NULL OR northing IS NOT NULL));

INSERT INTO basket_level (id, basket_id, seq, kind, level, easting, northing)
  SELECT UUID(), id, IF(from_level IS NOT NULL, 2, 1), 'to', to_level,
         IF(from_level IS NULL, easting, NULL), IF(from_level IS NULL, northing, NULL)
    FROM basket WHERE to_level IS NOT NULL;

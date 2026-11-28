-- =====================================================================
-- Azekah excavation database — MySQL 8.0 schema (DRAFT v0.2, 2026-11-28)
-- v0.2: answers of 2026-11-28 applied — faunal + sherd-counting tables removed from v1
--       (sherd counting kept as a raw backup in legacy_record), basket status labels,
--       general_quantity named, media can reference a photo before the file is attached.
-- Derived from FileMaker "Azekah Database_UNITED_10NOV26.fmp12" (DDR).
-- See docs/schema-design.md for the reasoning and the FileMaker mapping.
--
-- Conventions
--   * InnoDB, utf8mb4, snake_case.
--   * Primary keys are UUIDs (CHAR(36)) so tablets can create records offline.
--     Human numbers (locus no., basket no.) are separate, unique columns.
--   * Every synced table carries the SYNC COLUMNS block:
--       row_version  server-assigned, increases on every write; clients pull "> cursor"
--       deleted_at   soft delete so deletions sync to offline devices
--   * Value-list fields store the text value (as FileMaker did); the allowed values
--     live in value_list_item and are enforced by the app, so legacy values survive import.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- Users, roles, audit
-- ---------------------------------------------------------------------
CREATE TABLE app_user (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  email          VARCHAR(190) NOT NULL UNIQUE,
  display_name   VARCHAR(120) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('admin','supervisor','registrar','viewer') NOT NULL DEFAULT 'viewer',
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- A registered tablet/browser; needed for offline sync and number ranges.
CREATE TABLE device (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  user_id        CHAR(36)     NOT NULL,
  label          VARCHAR(120) NOT NULL,
  last_sync_at   DATETIME(3)  NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_device_user FOREIGN KEY (user_id) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Field-level change history. Replaces FileMaker "date of change / time of change / user".
CREATE TABLE change_log (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  entity_type    VARCHAR(40)  NOT NULL,
  entity_id      CHAR(36)     NOT NULL,
  field_name     VARCHAR(64)  NULL,          -- NULL = create/delete of whole record
  old_value      TEXT         NULL,
  new_value      TEXT         NULL,
  user_id        CHAR(36)     NULL,
  device_id      CHAR(36)     NULL,
  client_time    DATETIME(3)  NULL,          -- when it was edited on the tablet
  server_time    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_change_entity (entity_type, entity_id),
  KEY ix_change_time (server_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Idempotency for offline pushes: each client mutation has a UUID, applied once.
CREATE TABLE sync_mutation (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  device_id      CHAR(36)     NOT NULL,
  applied_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  result         ENUM('applied','conflict','rejected') NOT NULL,
  detail         TEXT         NULL,
  KEY ix_mutation_device (device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Global monotonically increasing counter used to stamp row_version.
CREATE TABLE sync_counter (
  id             TINYINT      NOT NULL PRIMARY KEY,
  value          BIGINT UNSIGNED NOT NULL
) ENGINE=InnoDB;
INSERT INTO sync_counter (id, value) VALUES (1, 0);

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
CREATE TABLE season (
  code           SMALLINT     NOT NULL PRIMARY KEY,  -- 12, 13 … 26 (as used in AZK/12/…)
  year           SMALLINT     NOT NULL UNIQUE,       -- 2012 …
  is_current     BOOLEAN      NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

CREATE TABLE area (
  code           VARCHAR(8)   NOT NULL PRIMARY KEY,  -- S1, T2, W1, H, A1 … ("Area List")
  name           VARCHAR(120) NULL,
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Replaces the 31 FileMaker value lists (Period list, Content list, Complex, Unit …).
CREATE TABLE value_list (
  list_key       VARCHAR(40)  NOT NULL PRIMARY KEY,  -- e.g. 'period', 'content', 'feature_type'
  name           VARCHAR(120) NOT NULL,
  allow_other    BOOLEAN      NOT NULL DEFAULT TRUE  -- free text allowed besides listed values
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE value_list_item (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  list_key       VARCHAR(40)  NOT NULL,
  value          VARCHAR(190) NOT NULL,
  label          VARCHAR(190) NULL,                   -- e.g. 'Bl (Bowl)' vs value 'Bl'
  sort_order     INT          NOT NULL DEFAULT 0,
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  UNIQUE KEY uq_vli (list_key, value),
  CONSTRAINT fk_vli_list FOREIGN KEY (list_key) REFERENCES value_list(list_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Reserved number blocks so tablets can issue basket numbers offline.
CREATE TABLE number_range (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  kind           ENUM('basket') NOT NULL DEFAULT 'basket',
  season_code    SMALLINT     NOT NULL,
  area_code      VARCHAR(8)   NULL,
  assigned_user  CHAR(36)     NULL,
  assigned_device CHAR(36)    NULL,
  range_start    INT UNSIGNED NOT NULL,
  range_end      INT UNSIGNED NOT NULL,
  next_value     INT UNSIGNED NOT NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT ck_range CHECK (range_start <= next_value AND next_value <= range_end + 1),
  CONSTRAINT fk_nr_season FOREIGN KEY (season_code) REFERENCES season(code),
  CONSTRAINT fk_nr_area   FOREIGN KEY (area_code) REFERENCES area(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Locus  (FileMaker: Locus, 5,534 records)
-- ---------------------------------------------------------------------
CREATE TABLE locus (
  id                    CHAR(36)     NOT NULL PRIMARY KEY,
  season_code           SMALLINT     NOT NULL,
  area_code             VARCHAR(8)   NOT NULL,
  locus_no              SMALLINT UNSIGNED NOT NULL,            -- 1–499
  code                  VARCHAR(32) AS (CONCAT('AZK/', season_code, '/', area_code, '/L', locus_no)) STORED,
  square                VARCHAR(40)  NULL,
  activity              VARCHAR(20)  NULL,                     -- VL locus_activity: Active/Suspended/Closed (empty in FM; kept for field workflow)
  status                VARCHAR(20)  NULL,                     -- VL status: + -- R W
  locus_type            VARCHAR(80)  NULL,                     -- FM "Type", VL Type_of_object (Fill, Collapse …)
  complex              VARCHAR(120) NULL,
  unit                  VARCHAR(120) NULL,
  soil_type             TEXT         NULL,
  inclusions            VARCHAR(120) NULL,
  quality               VARCHAR(40)  NULL,
  description           TEXT         NULL,
  short_description     VARCHAR(500) NULL,
  process_of_excavation TEXT         NULL,
  context               VARCHAR(190) NULL,
  border_north          VARCHAR(190) NULL,
  border_east           VARCHAR(190) NULL,
  border_south          VARCHAR(190) NULL,
  border_west           VARCHAR(190) NULL,
  date_open             DATE         NULL,
  date_close            DATE         NULL,
  opening_level         DECIMAL(7,3) NULL,
  closing_level         DECIMAL(7,3) NULL,
  levels_raw           VARCHAR(190) NULL,                     -- original text when level wasn't numeric
  period                VARCHAR(120) NULL,
  stratum               VARCHAR(40)  NULL,
  phase                 VARCHAR(120) NULL,
  original_phase        VARCHAR(120) NULL,                     -- read-only in FM
  final_locus_id        CHAR(36)     NULL,                     -- FM "Final Locus" (code text)
  contemporary          VARCHAR(190) NULL,
  relevant_for_report   BOOLEAN      NULL,
  has_pottery           BOOLEAN      NULL,                     -- FM "Pottery" YES/NO
  has_faunal            BOOLEAN      NULL,                     -- FM "Faunal" YES/NO
  other_finds           VARCHAR(500) NULL,                     -- FM "Otherr"
  context_report        TEXT         NULL,
  objects_report        TEXT         NULL,
  comment_for_editing  TEXT         NULL,
  -- sync columns
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  created_by            CHAR(36)     NULL,
  updated_by            CHAR(36)     NULL,
  row_version           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at            DATETIME(3)  NULL,
  UNIQUE KEY uq_locus (season_code, area_code, locus_no),
  UNIQUE KEY uq_locus_code (code),
  KEY ix_locus_rv (row_version),
  CONSTRAINT fk_locus_season FOREIGN KEY (season_code) REFERENCES season(code),
  CONSTRAINT fk_locus_area   FOREIGN KEY (area_code) REFERENCES area(code),
  CONSTRAINT fk_locus_final  FOREIGN KEY (final_locus_id) REFERENCES locus(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- DUPLICATES (feature, basket, find_object): FileMaker never enforced unique numbers, so a
-- few legacy numbers are used by two different records. The first keeps dup_no = 0 and
-- receives every link made by number; the others get dup_no 1, 2 … and are listed in
-- legacy_import_issue for review. The app always creates new records with dup_no = 0,
-- so the unique keys still stop new duplicates.
-- ---------------------------------------------------------------------
-- Feature  (FileMaker: Feature, 1,607 records; walls are features)
-- ---------------------------------------------------------------------
CREATE TABLE feature (
  id                    CHAR(36)     NOT NULL PRIMARY KEY,
  season_code           SMALLINT     NOT NULL,
  area_code             VARCHAR(8)   NOT NULL,
  feature_no            SMALLINT UNSIGNED NOT NULL,            -- 500–999
  code                  VARCHAR(32) AS (CONCAT('AZK/', season_code, '/', area_code, '/F', feature_no)) STORED,
  dug_as_locus_id       CHAR(36)     NULL,                     -- FM "Dug as Locus"
  square                VARCHAR(40)  NULL,
  status                VARCHAR(20)  NULL,
  feature_type          VARCHAR(80)  NULL,                     -- VL Type of Feature
  complex               VARCHAR(120) NULL,
  unit                  VARCHAR(120) NULL,
  floor_type            VARCHAR(40)  NULL,
  pit_type              VARCHAR(40)  NULL,
  building_technique    VARCHAR(190) NULL,
  material              VARCHAR(120) NULL,
  binding               VARCHAR(120) NULL,
  foundations           VARCHAR(190) NULL,
  delineation           VARCHAR(190) NULL,
  course_min            VARCHAR(40)  NULL,
  course_max            VARCHAR(40)  NULL,
  stone_size            VARCHAR(80)  NULL,
  stone_height          VARCHAR(80)  NULL,
  length                VARCHAR(80)  NULL,                     -- kept as text: legacy values mix units
  width                 VARCHAR(80)  NULL,
  depth                 VARCHAR(80)  NULL,
  diameter              VARCHAR(80)  NULL,
  open_date             DATE         NULL,                   -- (FM closing date / open+closing level / floors: always empty → dropped)
  description          TEXT         NULL,
  short_description     VARCHAR(500) NULL,
  period                VARCHAR(120) NULL,
  stratum               VARCHAR(40)  NULL,
  phase                 VARCHAR(120) NULL,
  construction_phase    VARCHAR(120) NULL,
  original_phase        VARCHAR(120) NULL,
  final_feature         VARCHAR(190) NULL,
  relevant_for_report   BOOLEAN      NULL,
  dup_no                TINYINT UNSIGNED NOT NULL DEFAULT 0,   -- see DUPLICATES note below
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  created_by            CHAR(36)     NULL,
  updated_by            CHAR(36)     NULL,
  row_version           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at            DATETIME(3)  NULL,
  UNIQUE KEY uq_feature (season_code, area_code, feature_no, dup_no),
  UNIQUE KEY uq_feature_code (code, dup_no),
  KEY ix_feature_rv (row_version),
  CONSTRAINT fk_feature_season FOREIGN KEY (season_code) REFERENCES season(code),
  CONSTRAINT fk_feature_area   FOREIGN KEY (area_code) REFERENCES area(code),
  CONSTRAINT fk_feature_locus  FOREIGN KEY (dug_as_locus_id) REFERENCES locus(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- FM ELEVATION1–5 + WAS TAKEN1–5 → one row per elevation point (no limit of 5).
-- Each point = a height + where on the feature it was measured, e.g.
--   (334.500, 'first stone from north'), (335.200, 'third stone from 24/F567').
-- References like '24/F567' stay inside the text; the UI renders them as links.
CREATE TABLE feature_elevation (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  feature_id     CHAR(36)     NOT NULL,
  seq            TINYINT UNSIGNED NOT NULL,                   -- display order (FM 1–5)
  elevation      DECIMAL(7,3) NULL,                           -- FM ELEVATIONn (m a.s.l.)
  point_description VARCHAR(255) NULL,                        -- FM WAS TAKENn: where it was measured
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at     DATETIME(3)  NULL,
  UNIQUE KEY uq_fe (feature_id, seq),
  CONSTRAINT fk_fe_feature FOREIGN KEY (feature_id) REFERENCES feature(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Stratigraphic relations (Harris matrix)
-- Replaces free-text fields: Loci above/below/adjoining/intersects/
-- intersected by/equals/abuts/abutted by/bonds with/inside, Adjoining Features.
-- Store each relation once; the inverse (above↔below etc.) is derived in a view.
-- Reading: `relation` names the FileMaker field of the FROM record that listed the TO
-- record, e.g. (from L105, 'above', to L101) = "Loci above" of L105 contains 101.
-- ---------------------------------------------------------------------
CREATE TABLE strat_relation (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  from_kind      ENUM('locus','feature') NOT NULL,
  from_id        CHAR(36)     NOT NULL,
  relation       ENUM('above','below','adjoins','intersects','intersected_by',
                      'equals','abuts','abutted_by','bonds_with','inside','contemporary') NOT NULL,
  to_kind        ENUM('locus','feature') NULL,
  to_id          CHAR(36)     NULL,                            -- NULL when target couldn't be resolved
  raw_text       VARCHAR(190) NULL,                            -- e.g. 'bulk', '118?', '21/L276'
  is_uncertain   BOOLEAN      NOT NULL DEFAULT FALSE,          -- '?' in legacy text
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_by     CHAR(36)     NULL,
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at     DATETIME(3)  NULL,
  KEY ix_sr_from (from_kind, from_id),
  KEY ix_sr_to (to_kind, to_id),
  KEY ix_sr_rv (row_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Basket  (FileMaker: Daily Baskets List, 38,201 records)
-- ---------------------------------------------------------------------
CREATE TABLE basket (
  id                    CHAR(36)     NOT NULL PRIMARY KEY,
  basket_no             VARCHAR(12)  NOT NULL,                   -- normally 5 digits; 37 legacy ones like '78914.1'
  locus_id              CHAR(36)     NULL,                     -- NULL only for unresolved legacy rows
  parent_basket_id      CHAR(36)     NULL,                     -- FM "Related Pottery Basket" (sub-basket)
  season_code           SMALLINT     NULL,                     -- NULL only for 2 legacy rows; required by the app
  area_code             VARCHAR(8)   NULL,
  square                VARCHAR(40)  NULL,
  basket_date           DATE         NULL,
  content               VARCHAR(80)  NULL,                     -- VL content: Pottery, Bones …
  status                VARCHAR(20)  NULL,                     -- VL basket_status: '+' keep, '--' discard,
                                                               --   'R' restoration, 'W' goes with other baskets
                                                               --   (named in comment; may not be excavated yet)
  comment               TEXT         NULL,
  from_level            DECIMAL(7,3) NULL,
  to_level              DECIMAL(7,3) NULL,                     -- FM "Level"
  easting               DECIMAL(11,3) NULL,                    -- ITM (EPSG:2039)
  northing              DECIMAL(11,3) NULL,
  coord_source          ENUM('total_station','manual') NULL,
  general_quantity      SMALLINT UNSIGNED NULL,                -- FM "Quant g." = screen label "General quantity":
                                                               --   total sherds read (99% pottery baskets);
                                                               --   per-period counts are in basket_period_reading
  legacy_locus_text     VARCHAR(40)  NULL,                     -- original FM value, for audit
  dup_no                TINYINT UNSIGNED NOT NULL DEFAULT 0,   -- see DUPLICATES note above feature
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  created_by            CHAR(36)     NULL,
  updated_by            CHAR(36)     NULL,
  row_version           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at            DATETIME(3)  NULL,
  UNIQUE KEY uq_basket_no (basket_no, dup_no),
  KEY ix_basket_locus (locus_id),
  KEY ix_basket_parent (parent_basket_id),
  KEY ix_basket_rv (row_version),
  CONSTRAINT fk_basket_locus  FOREIGN KEY (locus_id) REFERENCES locus(id),
  CONSTRAINT fk_basket_parent FOREIGN KEY (parent_basket_id) REFERENCES basket(id),
  CONSTRAINT fk_basket_season FOREIGN KEY (season_code) REFERENCES season(code),
  CONSTRAINT fk_basket_area   FOREIGN KEY (area_code) REFERENCES area(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- FM Period 1–4 + Quant. 1–4 → pottery reading rows (Quantity n belongs to Period n;
-- where filled, their sum equals general_quantity in 91% of baskets).
CREATE TABLE basket_period_reading (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  basket_id      CHAR(36)     NOT NULL,
  seq            TINYINT UNSIGNED NOT NULL,
  period         VARCHAR(80)  NULL,
  quantity       INT          NULL,
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at     DATETIME(3)  NULL,
  UNIQUE KEY uq_bpr (basket_id, seq),
  CONSTRAINT fk_bpr_basket FOREIGN KEY (basket_id) REFERENCES basket(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Pottery typology  (FileMaker: Type, 66 records)
-- ---------------------------------------------------------------------
CREATE TABLE pottery_type (
  id                CHAR(36)     NOT NULL PRIMARY KEY,
  type_code         VARCHAR(40)  NOT NULL UNIQUE,              -- BL101a, CP101 …
  general_type      VARCHAR(20)  NULL,
  sub_type          VARCHAR(40)  NULL,
  sub_sub_type      VARCHAR(40)  NULL,
  main_feature      VARCHAR(120) NULL,
  vessel_class      VARCHAR(40)  NULL,
  period            VARCHAR(80)  NULL,
  rim               TEXT NULL,
  body              TEXT NULL,
  base              TEXT NULL,
  handle            TEXT NULL,
  decoration        TEXT NULL,
  fabric            TEXT NULL,
  slipped           VARCHAR(20)  NULL,
  burnished         VARCHAR(20)  NULL,
  measurements      TEXT NULL,
  description       TEXT NULL,
  references_text   TEXT NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  row_version       BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at        DATETIME(3)  NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Object / registered find  (FileMaker: Object, 9,978 records)
-- ---------------------------------------------------------------------
CREATE TABLE find_object (
  id                    CHAR(36)     NOT NULL PRIMARY KEY,
  basket_id             CHAR(36)     NULL,                     -- NULL only for 7 legacy objects whose basket is missing
  serial_no             SMALLINT UNSIGNED NULL,                -- NULL only for 5 legacy objects entered without one
  object_no             VARCHAR(32)  NULL,                     -- '50083/1', maintained by app (basket_no/serial)
  dup_no                TINYINT UNSIGNED NOT NULL DEFAULT 0,   -- see DUPLICATES note above feature
  object_name           VARCHAR(120) NULL,                     -- FM "Object", VL object
  pottery_type_id       CHAR(36)     NULL,                     -- FM "Type"
  type_text             VARCHAR(80)  NULL,                     -- legacy type value if not in typology
  material              VARCHAR(80)  NULL,
  material_desc         TEXT         NULL,
  description           TEXT         NULL,
  period                VARCHAR(80)  NULL,
  stratum               VARCHAR(40)  NULL,
  level                 DECIMAL(7,3) NULL,
  level_raw             VARCHAR(80)  NULL,                     -- original text when level wasn't a plain number
  context               VARCHAR(190) NULL,
  diameter              VARCHAR(40)  NULL,
  length                VARCHAR(80)  NULL,
  width                 VARCHAR(40)  NULL,
  weight                VARCHAR(40)  NULL,
  measure_unit          VARCHAR(10)  NULL,                     -- VL mesures: cm/mm/m
  weight_unit           VARCHAR(10)  NULL,
  slipped               BOOLEAN      NULL,
  burnished             VARCHAR(20)  NULL,                     -- NO/irregular/regular
  storage_location      VARCHAR(120) NULL,                     -- FM "Location" (1,443 filled: 'TAU 221_SU 7', 'Institute Conservation Lab' …)
                                                               -- FM "Located" is used once → appended to description on import
  is_drawn              BOOLEAN      NULL,
  is_pictured           BOOLEAN      NULL,
  included_in_azekah_i  BOOLEAN      NULL,
  taken_to_research     BOOLEAN      NULL,
  relevant_for_spatial  BOOLEAN      NULL,
  created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  created_by            CHAR(36)     NULL,
  updated_by            CHAR(36)     NULL,
  row_version           BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at            DATETIME(3)  NULL,
  UNIQUE KEY uq_object (basket_id, serial_no, dup_no),
  KEY ix_object_rv (row_version),
  CONSTRAINT fk_object_basket FOREIGN KEY (basket_id) REFERENCES basket(id),
  CONSTRAINT fk_object_type   FOREIGN KEY (pottery_type_id) REFERENCES pottery_type(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- FM "Joining Bascket 1–15" + "Level locus 1–15" → joins between fragments.
CREATE TABLE object_join (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  object_id      CHAR(36)     NOT NULL,
  seq            TINYINT UNSIGNED NOT NULL,
  joined_basket_id CHAR(36)   NULL,
  joined_basket_text VARCHAR(190) NULL,                        -- legacy value if unresolved
  level_locus    VARCHAR(190) NULL,
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at     DATETIME(3)  NULL,
  UNIQUE KEY uq_oj (object_id, seq),
  CONSTRAINT fk_oj_object FOREIGN KEY (object_id) REFERENCES find_object(id),
  CONSTRAINT fk_oj_basket FOREIGN KEY (joined_basket_id) REFERENCES basket(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Specialist tables
-- ---------------------------------------------------------------------
-- FileMaker: Archaeobotany (18 records, all C14-relevant). Area/square/locus/phase/period/context
-- were FM lookups copied at entry time; the app shows them LIVE from basket → locus.
-- 13 of 18 copies no longer match the (re-phased) locus, so the copies are kept in
-- recorded_snapshot as "as recorded at sampling" (relevant for C14 submission history).
CREATE TABLE archaeobotany_sample (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  basket_id      CHAR(36)     NOT NULL,                       -- FM "Basket" (= FM "Item #")
  recorded_snapshot JSON      NULL,                           -- {"phase":"s2-4a","period":"lb?","context":"Debris",…}
  sample_type    VARCHAR(40)  NULL,                            -- VL archbot_type: Seed/Pit/Wood/Other
  species        VARCHAR(190) NULL,
  element        VARCHAR(190) NULL,
  subelement     VARCHAR(190) NULL,
  measurements   TEXT         NULL,
  c14_relevant   BOOLEAN      NULL,
  c14_results    VARCHAR(190) NULL,
  finds_summary  TEXT         NULL,                            -- FM "ARCHAEOBOTANICAL FINDS"
  description    TEXT         NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at     DATETIME(3)  NULL,
  CONSTRAINT fk_ab_basket FOREIGN KEY (basket_id) REFERENCES basket(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Not in v1 (decided 2026-11-28):
--   * Archaeozoology (FM "Archaeological", 0 records) — add when there is data.
--   * Sherd counting (FM, 349 records, 426 fields of which 285 hold data) — no longer
--     used; source FileMaker/FM2026/Full Export/Sherds.xml. Each record is stored
--     read-only in legacy_record below as a backup, not as live tables.

-- ---------------------------------------------------------------------
-- Media: replaces all container fields (Picture, Plan, Picture 2–4, Pic1–4,
-- Drawing, picture2/3, Pictures) and the Picture Album table.
-- Files live in S3-compatible storage; only metadata is in MySQL.
-- ---------------------------------------------------------------------
-- A media row can exist before its file: legacy CONTACT names (and names typed in
-- the field) create a 'referenced' row; attaching the file later — by hand or by the
-- bulk matcher, which searches one season's photo folder — turns it into 'attached'.
CREATE TABLE media (
  id              CHAR(36)     NOT NULL PRIMARY KEY,
  file_status     ENUM('referenced','attached') NOT NULL DEFAULT 'attached',
  storage_key     VARCHAR(255) NULL,                           -- object key in the bucket (NULL while 'referenced')
  kind            ENUM('photo','plan','drawing','other') NOT NULL DEFAULT 'photo',
  mime_type       VARCHAR(80)  NULL,
  original_name   VARCHAR(255) NULL,                           -- camera file name, captured automatically on upload
  sha256          CHAR(64)     NULL,                           -- detects the same photo uploaded twice
  byte_size       INT UNSIGNED NULL,
  width_px        INT UNSIGNED NULL,
  height_px       INT UNSIGNED NULL,
  photo_ref       VARCHAR(120) NULL,                          -- legacy FM CONTACT1–4 / Contact number ('IMG_7393', 'ON9A2337', '6836')
  caption         TEXT         NULL,
  season_code     SMALLINT     NULL,
  area_code       VARCHAR(8)   NULL,
  taken_at        DATETIME     NULL,
  uploaded_by     CHAR(36)     NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  row_version     BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at      DATETIME(3)  NULL,
  KEY ix_media_rv (row_version),
  KEY ix_media_ref (season_code, photo_ref),
  KEY ix_media_name (original_name),
  KEY ix_media_sha (sha256),
  CONSTRAINT ck_media_file CHECK (file_status = 'referenced' OR storage_key IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE media_link (
  id              CHAR(36)     NOT NULL PRIMARY KEY,
  media_id        CHAR(36)     NOT NULL,
  entity_type     ENUM('locus','feature','basket','object','pottery_type','archaeobotany') NOT NULL,
  entity_id       CHAR(36)     NOT NULL,
  seq             TINYINT UNSIGNED NOT NULL DEFAULT 1,         -- display order (Picture 1–4)
  row_version     BIGINT UNSIGNED NOT NULL DEFAULT 0,
  deleted_at      DATETIME(3)  NULL,
  UNIQUE KEY uq_ml (media_id, entity_type, entity_id),
  KEY ix_ml_entity (entity_type, entity_id),
  CONSTRAINT fk_ml_media FOREIGN KEY (media_id) REFERENCES media(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Clickable references inside text fields (see docs/schema-design.md §5).
-- Derived data: rebuilt whenever a text field is saved. Powers the
-- "Mentioned in" list on every card and the broken-reference report.
-- ---------------------------------------------------------------------
CREATE TABLE text_reference (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  source_type    ENUM('locus','feature','basket','object','pottery_type','archaeobotany','media') NOT NULL,
  source_id      CHAR(36)     NOT NULL,
  source_field   VARCHAR(64)  NOT NULL,
  start_pos      SMALLINT UNSIGNED NOT NULL,
  end_pos        SMALLINT UNSIGNED NOT NULL,
  matched_text   VARCHAR(64)  NOT NULL,                       -- 'L. 105', '21/L276', 'B50237', '42913/1'
  target_type    ENUM('locus','feature','basket','object') NOT NULL,
  target_id      CHAR(36)     NULL,                           -- NULL when not found / ambiguous
  resolution     ENUM('exact','other_season','ambiguous','not_found','manual') NOT NULL,
  row_version    BIGINT UNSIGNED NOT NULL DEFAULT 0,
  KEY ix_tr_source (source_type, source_id),
  KEY ix_tr_target (target_type, target_id),
  KEY ix_tr_resolution (resolution)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------------
-- Migration support: keep the FileMaker origin of every imported row and
-- every value the importer could not place, so nothing is silently lost.
-- ---------------------------------------------------------------------
-- Read-only backup of FileMaker records that have no live table in v1
-- (Sherd counting; anything else retired later). One JSON object per FM record,
-- field name → value, exactly as exported. Viewable/exportable by admins only.
CREATE TABLE legacy_record (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fm_table        VARCHAR(64)  NOT NULL,                       -- 'Sherd counting'
  fm_record_no    INT UNSIGNED NOT NULL,                       -- position in the export
  data            JSON         NOT NULL,
  imported_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_legacy (fm_table, fm_record_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE legacy_import_issue (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  fm_table        VARCHAR(64)  NOT NULL,
  fm_key          VARCHAR(64)  NULL,                           -- e.g. basket number
  fm_field        VARCHAR(64)  NULL,
  raw_value       TEXT         NULL,
  issue           VARCHAR(190) NOT NULL,                       -- 'locus not found', 'duplicate basket no' …
  resolved        BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

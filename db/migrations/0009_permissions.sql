-- Managing permissions on screen (Admin → Role rights, Admin → Team).
--
-- role_permission: which role may add / change / delete each kind of record. A row means "allowed".
-- Admins are not listed: they may always do everything. Seeded with the rules that were in
-- src/lib/permissions.ts until now; deleting was tied to adding, so delete starts as a copy of create.
CREATE TABLE role_permission (
  role    VARCHAR(20) NOT NULL,                       -- supervisor, registrar, viewer
  entity  VARCHAR(20) NOT NULL,                       -- locus, feature, basket, object, archaeobotany, pottery_type
  action  ENUM('create','edit','delete') NOT NULL,
  PRIMARY KEY (role, entity, action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO role_permission (role, entity, action) VALUES
  ('supervisor', 'locus', 'create'), ('supervisor', 'locus', 'edit'), ('supervisor', 'locus', 'delete'),
  ('supervisor', 'feature', 'create'), ('supervisor', 'feature', 'edit'), ('supervisor', 'feature', 'delete'),
  ('supervisor', 'basket', 'create'), ('supervisor', 'basket', 'edit'), ('supervisor', 'basket', 'delete'),
  ('registrar', 'basket', 'edit'),
  ('supervisor', 'object', 'create'), ('supervisor', 'object', 'edit'), ('supervisor', 'object', 'delete'),
  ('registrar', 'object', 'create'), ('registrar', 'object', 'edit'), ('registrar', 'object', 'delete'),
  ('supervisor', 'archaeobotany', 'create'), ('supervisor', 'archaeobotany', 'edit'),
  ('registrar', 'archaeobotany', 'create'), ('registrar', 'archaeobotany', 'edit'),
  ('registrar', 'pottery_type', 'create'), ('registrar', 'pottery_type', 'edit');

-- The areas a person may change records in. No rows = all areas (as before). Admins are never limited.
CREATE TABLE user_area (
  user_id    CHAR(36)   NOT NULL,
  area_code  VARCHAR(8) NOT NULL,
  PRIMARY KEY (user_id, area_code),
  CONSTRAINT fk_user_area_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE,
  CONSTRAINT fk_user_area_area FOREIGN KEY (area_code) REFERENCES area(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Removed from the team but kept, because their name is on edits in History. Access is off too.
ALTER TABLE app_user ADD COLUMN removed_at DATETIME(3) NULL AFTER is_active;

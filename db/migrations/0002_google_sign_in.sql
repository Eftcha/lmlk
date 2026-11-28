-- Sign-in with Google only (decided 2026-11-28): no passwords are stored.
-- An admin adds each team member's Google email to app_user with a role; on first
-- sign-in the Google account id (sub) is linked to that row.

ALTER TABLE app_user
  DROP COLUMN password_hash,
  ADD COLUMN google_sub    VARCHAR(64)  NULL AFTER email,       -- Google's stable account id
  ADD COLUMN last_login_at DATETIME(3)  NULL,
  ADD UNIQUE KEY uq_user_google (google_sub);

-- One row per signed-in browser or tablet. The cookie holds a random token; only its
-- SHA-256 is stored here, so a copy of the database cannot be used to sign in.
CREATE TABLE user_session (
  id            CHAR(64)     NOT NULL PRIMARY KEY,               -- sha256(token), hex
  user_id       CHAR(36)     NOT NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at    DATETIME(3)  NOT NULL,
  last_seen_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  user_agent    VARCHAR(255) NULL,
  KEY ix_session_user (user_id),
  KEY ix_session_expires (expires_at),
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

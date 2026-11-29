-- Improvement suggestions from the team (Suggestions page, "Suggest an improvement" button).
-- Anyone signed in can suggest and +1; admins set the status and reply.

CREATE TABLE suggestion (
  id          CHAR(36)     NOT NULL PRIMARY KEY,
  kind        ENUM('feature', 'problem', 'change') NOT NULL DEFAULT 'feature',
  title       VARCHAR(160) NOT NULL,
  details     TEXT         NULL,
  page_path   VARCHAR(500) NULL,                                  -- the page they were on, e.g. /loci/14/W1/312
  status      ENUM('new', 'planned', 'done', 'not_now') NOT NULL DEFAULT 'new',
  reply       TEXT         NULL,                                  -- the admin's answer, shown to everyone
  replied_by  CHAR(36)     NULL,
  replied_at  DATETIME(3)  NULL,
  created_by  CHAR(36)     NOT NULL,
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY ix_suggestion_status (status, created_at),
  KEY ix_suggestion_author (created_by),
  CONSTRAINT fk_suggestion_author  FOREIGN KEY (created_by) REFERENCES app_user(id),
  CONSTRAINT fk_suggestion_replier FOREIGN KEY (replied_by) REFERENCES app_user(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One +1 per person per suggestion (the author's own +1 is added when they post it).
CREATE TABLE suggestion_vote (
  suggestion_id CHAR(36)    NOT NULL,
  user_id       CHAR(36)    NOT NULL,
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (suggestion_id, user_id),
  KEY ix_vote_user (user_id),
  CONSTRAINT fk_vote_suggestion FOREIGN KEY (suggestion_id) REFERENCES suggestion(id) ON DELETE CASCADE,
  CONSTRAINT fk_vote_user       FOREIGN KEY (user_id)       REFERENCES app_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

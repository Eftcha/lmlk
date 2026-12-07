-- Saved filters: each person's named filters for a list page ("Saved filters" menu next to Advanced filter).
-- A saved filter is the list's settings in the address (search, season, area, column filters, advanced filter,
-- sort), stored as a query string and opened again with one click. Private to the person who saved it.
-- (0008: 0007 is taken by the suggestion-todo branch.)

CREATE TABLE saved_filter (
  id          CHAR(36)     NOT NULL PRIMARY KEY,
  user_id     CHAR(36)     NOT NULL,
  list_name   VARCHAR(20)  NOT NULL,                              -- loci, features, baskets, objects, types, botany
  name        VARCHAR(120) NOT NULL,
  query       TEXT         NOT NULL,                              -- e.g. season=14&area=W1&f.adv=[…]&sort=date&dir=asc
  created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_saved_filter (user_id, list_name, name),
  CONSTRAINT fk_saved_filter_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

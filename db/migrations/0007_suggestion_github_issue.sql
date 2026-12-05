-- "ToDo" on the Suggestions page (2026-12-05): an admin turns a suggestion into a GitHub issue in the
-- Tellbook code project. The issue is remembered here, so one suggestion never makes two issues and admins
-- see a link to it. github_issue_by / _at are filled the moment an admin presses the button (before GitHub
-- answers), which stops a second click from sending it again.

ALTER TABLE suggestion
  ADD COLUMN github_issue     INT UNSIGNED NULL AFTER replied_at,   -- issue number, e.g. 12
  ADD COLUMN github_issue_url VARCHAR(500) NULL AFTER github_issue,  -- https://github.com/<owner>/<repo>/issues/12
  ADD COLUMN github_issue_by  CHAR(36)     NULL AFTER github_issue_url,
  ADD COLUMN github_issue_at  DATETIME(3)  NULL AFTER github_issue_by,
  ADD CONSTRAINT fk_suggestion_github_by FOREIGN KEY (github_issue_by) REFERENCES app_user(id);

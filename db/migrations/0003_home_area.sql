-- The area each person works in, chosen on the Overview page and remembered across devices.
ALTER TABLE app_user ADD COLUMN home_area VARCHAR(8) NULL AFTER role;

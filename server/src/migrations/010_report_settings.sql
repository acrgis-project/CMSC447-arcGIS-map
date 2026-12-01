-- Older installations already have an email settings row. Give it the original report heading.
ALTER TABLE notification_settings
  ADD COLUMN report_title text NOT NULL DEFAULT 'Inspection report',
  ADD COLUMN report_footer text NOT NULL DEFAULT '';

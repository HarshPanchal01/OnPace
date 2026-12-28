-- Each weekly plan and the day it started, so that a new plan doesn't change the days before it.
CREATE TABLE weekly_plans (
  from_date TEXT NOT NULL PRIMARY KEY CHECK (from_date IS date(from_date)),
  -- The planned weekdays as digits, Monday to Friday: '135' is Monday, Wednesday and Friday.
  weekdays TEXT NOT NULL CHECK (weekdays NOT GLOB '*[^1-5]*')
) STRICT;

-- The plan in use so far has applied since tracking started.
INSERT INTO weekly_plans (from_date, weekdays) SELECT start_date, weekly_plan FROM settings;

ALTER TABLE settings DROP COLUMN weekly_plan;

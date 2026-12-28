-- Each plan also says which weekdays set the monthly target, so that both can change from one day.
-- The table is built again because a new column would need a default, and a missing value should be refused.
CREATE TABLE new_weekly_plans (
  from_date TEXT NOT NULL PRIMARY KEY CHECK (from_date IS date(from_date)),
  -- Both are weekdays as digits, Monday to Friday: '135' is Monday, Wednesday and Friday.
  weekdays TEXT NOT NULL CHECK (weekdays NOT GLOB '*[^1-5]*'),
  -- At least one, because a target of nothing would always be met.
  target_weekdays TEXT NOT NULL CHECK (target_weekdays <> '' AND target_weekdays NOT GLOB '*[^1-5]*')
) STRICT;

-- Until now the target was always Tuesday, Wednesday and Thursday.
INSERT INTO new_weekly_plans (from_date, weekdays, target_weekdays) SELECT from_date, weekdays, '234' FROM weekly_plans;

DROP TABLE weekly_plans;
ALTER TABLE new_weekly_plans RENAME TO weekly_plans;

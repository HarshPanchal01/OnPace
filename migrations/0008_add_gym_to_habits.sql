-- The gym is a third habit. The database checks the names, and SQLite can't change a check, so both tables are built
-- again with everything that was in them. The columns stay the same, so the version already live can use them too.
CREATE TABLE new_habit_days (
  date TEXT NOT NULL CHECK (date IS date(date)),
  habit TEXT NOT NULL CHECK (habit IN ('stretching', 'reading', 'gym')),
  PRIMARY KEY (date, habit)
) STRICT;
INSERT INTO new_habit_days (date, habit) SELECT date, habit FROM habit_days;
DROP TABLE habit_days;
ALTER TABLE new_habit_days RENAME TO habit_days;

CREATE TABLE new_habit_goals (
  habit TEXT NOT NULL CHECK (habit IN ('stretching', 'reading', 'gym')),
  -- A Monday, because a goal is for a whole week. strftime writes Monday as '1'.
  from_date TEXT NOT NULL CHECK (from_date IS date(from_date) AND strftime('%w', from_date) = '1'),
  -- 0 means that the goal was removed.
  days INTEGER NOT NULL CHECK (days BETWEEN 0 AND 7),
  PRIMARY KEY (habit, from_date)
) STRICT;
INSERT INTO new_habit_goals (habit, from_date, days) SELECT habit, from_date, days FROM habit_goals;
DROP TABLE habit_goals;
ALTER TABLE new_habit_goals RENAME TO habit_goals;

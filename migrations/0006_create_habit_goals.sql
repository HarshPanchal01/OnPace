-- How many days a week each habit should be done, and the week that goal started, so that a new goal
-- doesn't change the weeks before it. A habit with no row has no goal.
CREATE TABLE habit_goals (
  habit TEXT NOT NULL CHECK (habit IN ('stretching', 'reading')),
  -- A Monday, because a goal is for a whole week. strftime writes Monday as '1'.
  from_date TEXT NOT NULL CHECK (from_date IS date(from_date) AND strftime('%w', from_date) = '1'),
  -- 0 means that the goal was removed.
  days INTEGER NOT NULL CHECK (days BETWEEN 0 AND 7),
  PRIMARY KEY (habit, from_date)
) STRICT;

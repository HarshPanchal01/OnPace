-- One row for each day a habit was done. A day it wasn't done has no row, so there's nothing to answer.
CREATE TABLE habit_days (
  date TEXT NOT NULL CHECK (date IS date(date)),
  habit TEXT NOT NULL CHECK (habit IN ('stretching', 'reading')),
  PRIMARY KEY (date, habit)
) STRICT;

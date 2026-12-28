-- What the owner has said about a day. Days that only come from the weekly plan have no row.
CREATE TABLE office_days (
  -- date() turns February 30 into March 2 and nonsense into NULL, so only real dates match.
  date TEXT NOT NULL PRIMARY KEY CHECK (date IS date(date)),
  entry TEXT NOT NULL CHECK (entry IN ('added', 'confirmed', 'skipped', 'day-off'))
) STRICT;

-- One row at most, with a column for each setting. No row means OnPace isn't set up yet.
CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  -- The planned weekdays as digits, Monday to Friday: '135' is Monday, Wednesday and Friday.
  weekly_plan TEXT NOT NULL CHECK (weekly_plan NOT GLOB '*[^1-5]*'),
  start_date TEXT NOT NULL CHECK (start_date IS date(start_date))
) STRICT;

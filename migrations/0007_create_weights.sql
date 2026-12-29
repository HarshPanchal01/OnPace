-- One row for each day with a weight. Whole grams hold a weight typed in kg or lb exactly, to one decimal,
-- so changing the unit never changes what is stored. The limits only catch typing mistakes.
CREATE TABLE weights (
  date TEXT NOT NULL PRIMARY KEY CHECK (date IS date(date)),
  grams INTEGER NOT NULL CHECK (grams BETWEEN 20000 AND 400000)
) STRICT;

-- The unit weights are typed and shown in. Empty until the owner chooses, because it's never guessed.
ALTER TABLE settings ADD COLUMN weight_unit TEXT CHECK (weight_unit IN ('kg', 'lb'));

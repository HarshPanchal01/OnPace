-- Which way the owner wants their weight to go, to say whether the routine is working. Empty until the owner chooses,
-- because it's never guessed. The version already live names the columns it uses, so it isn't affected by a new one.
ALTER TABLE settings ADD COLUMN weight_aim TEXT CHECK (weight_aim IN ('down', 'steady', 'up'));

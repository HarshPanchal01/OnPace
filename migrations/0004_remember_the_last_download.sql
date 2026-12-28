-- The day all the data was last downloaded, so that the app can say when the next backup is due.
-- Empty until the first download. date() of nothing is nothing, so the check allows that too.
ALTER TABLE settings ADD COLUMN last_download TEXT CHECK (last_download IS date(last_download));

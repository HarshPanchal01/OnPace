# OnPace: decisions

Each entry records what was decided, what else was considered, and what was given up. Add new entries at the end. If a decision changes, add a new entry and mark the old one as replaced.

## 1. Build a personal check-in, starting with office days

**Date:** 2026-12-27

**Decision:** build one app that shows progress on a few personal targets, starting with office days.

**Also considered:** an office-day tracker only, a reminder when it's time for the gym, and a tool that rebuilds a Linux desktop setup. The last one will be a separate project.

**Why:** office days have a real monthly target, so the app is useful from the start. Good trackers already exist for each part, but none was found that combines them with this target rule.

**Trade-off:** it depends on logging things regularly, and it could grow into a generic habit tracker. Adding one tracker at a time limits that risk.

**In one sentence:** start with the part that has a real deadline, and add the rest only once that part is in use.

## 2. A hosted website with one database

**Date:** 2026-12-27

**Decision:** a small website with one online database, used from both phone and PC.

**Also considered:**
- *A web page that stores data on the phone.* Simpler, but the PC couldn't see the data, and losing the phone could lose everything.
- *A desktop app.* More private, but nothing could be logged away from the PC.

**Why:** logging has to be quick on whichever device is nearby, or it stops happening.

**Trade-off:** it needs a login, a hosting service and an internet connection, and personal data sits on another company's servers.

**In one sentence:** a finance app can stay on one machine for privacy, but this one needs two devices, so it's hosted.

## 3. Cloudflare for hosting, database and login

**Date:** 2026-12-27

**Decision:** Workers for the app, D1 for the database and Access for the login.

**Also considered:**
- *Supabase.* Uses Postgres and needs less backend code, but free projects pause after about a week of low activity and have no backups.
- *A container on Azure.* The most standard and portable option, but the most work to maintain, with a separate cost for the database.

**Why:** the app has one user and a few requests a day. Cloudflare's free plan covers that, needs no server maintenance, and can restore the database to any minute in the last 7 days.

**Trade-off:** the app code is tied to Cloudflare. The data isn't, because D1 is SQLite and can be exported as SQL.

**Reconsider if:** the app gets more users, needs long-running work, or the free plan changes.

**In one sentence:** the hosting matches the traffic, so it costs nothing when idle and needs no upkeep.

## 4. React for the pages, Hono for the API

**Date:** 2026-12-27

**Decision:** a React and TypeScript page, styled with Tailwind, that talks to a small Hono API.

**Also considered:**
- *Vue.* Would give much the same result, with a smaller choice of ready-made components.
- *Pages built on the server.* Less code, but awkward for a tappable calendar and charts.

**Why:** React has the largest choice of polished components, so the app can look good with little custom UI code. Keeping the page and API separate gives each a clear job.

**Trade-off:** there are two parts to keep in step, which is slightly more than an app this small strictly needs.

**In one sentence:** use ready-made parts for the UI, and spend the effort on the rules, data and deployment.

## 5. Plan office days, then confirm them

**Date:** 2026-12-27

**Decision:** the app fills in planned days from a weekly plan, and each one is confirmed or skipped afterwards.

**Also considered:**
- *Tapping a button each day.* Simpler, but it only looks backwards, so it can't warn about a shortfall.
- *Detecting the office automatically.* Nothing to remember, but it needs a separate phone app and can fail without anyone noticing.

**Why:** the useful question is "will I make it this month?", and only a plan can answer that.

**Trade-off:** each day has several possible states, so there's more logic to build and test.

**In one sentence:** planned and confirmed days are kept apart, so the app can forecast without claiming something happened that didn't.

## 6. A table for each kind of data

**Date:** 2026-12-27

**Decision:** trackers that store different things get their own tables. Trackers that store the same thing, such as stretching and reading, share one.

**Also considered:** one table for everything, with a type and a value. New trackers would need no database change, but the database couldn't check the values.

**Why:** there will be a handful of trackers, not dozens, so having the database reject bad data is worth more than flexibility.

**Trade-off:** most new trackers need a migration.

**In one sentence:** same shape, same table; different shape, different table.

## 7. Store facts and calculate the rest

**Date:** 2026-12-27

**Decision:** the database holds only what happened and what was chosen: day answers, days off and settings. Targets, totals and forecasts are calculated each time.

**Also considered:** saving the totals. Slightly faster to read, but they could stop matching the records behind them.

**Why:** there's one source of truth, and correcting an old day fixes every number that depends on it.

**Trade-off:** a little more work on every page load, which doesn't matter at this size.

**In one sentence:** a number that can be worked out shouldn't be stored, because then it can be wrong.

## 8. Version 1 is office days only

**Date:** 2026-12-27

**Decision:** finish office days completely, including login, deployment and export, before adding another tracker.

**Also considered:** including stretching and reading, or everything at once.

**Why:** version 1 sets up everything the later trackers need, and a small finished app is more useful than a large unfinished one.

**Trade-off:** stretching, reading, weight and gym have to wait or be logged elsewhere.

**In one sentence:** build one tracker all the way through, then repeat the pattern.

## 9. Days off lower the target

**Date:** 2026-12-27. The target days can now be changed (see decision 25).

**Decision:** vacation, sick days, business events and public holidays are marked as days off. One that falls on a Tuesday, Wednesday or Thursday lowers the month's target by 1. The reason isn't stored.

**Also considered:**
- *Counting days off as days done.* The result would look better than it is: 10 out of 12 instead of 7 out of 9.
- *Typing in an adjustment for the month.* This was in the first draft. It would have to be worked out by hand and could disagree with the calendar.

**Why:** it matches how the target really works, and marking the day itself also removes it from the plan.

**Trade-off:** the app can't show how many days off were vacation or sick days.

**In one sentence:** a day off changes what's expected, not what was done.

## 10. One person per copy

**Date:** 2026-12-27

**Decision:** each copy of OnPace has one user. Anyone else who wants it sets up their own from the public code.

**Also considered:**
- *Several users in one app.* Easier for them to join, but one person would hold everyone's data, and every request would have to check whose data it touches.
- *Preparing for several users without inviting any.* Cheaper than adding it later, but extra work for something that isn't wanted.

**Why:** nobody has to trust someone else with their personal data, and the app stays simple.

**Trade-off:** each person needs a Cloudflare account and some technical setup, so fewer people will use it. Moving to shared use later would mean changing the tables and queries.

**In one sentence:** share the code, not the data.

## 11. Cloudflare's `cf` tool instead of Wrangler

**Date:** 2026-12-27

**Decision:** use `cf` to configure and deploy the app, with version 2 of Cloudflare's Vite plugin.

**Also considered:** Wrangler, Cloudflare's older tool. It has years of use, more guides, and commands for undoing a release and exporting the database. It can't deploy apps built with version 2 of the plugin, so it would need version 1.

**Why:** Cloudflare's database documentation recommends `cf` for new projects, and starting with it avoids moving later. Its configuration can also name the database without an ID, so someone else can run a copy without editing code.

**Trade-off:** version 1.0 of `cf` came out on 2026-12-08, so there are fewer answers online and there may be rough edges. On 2026-12-27 it had no database export command and no documented way to undo a release. Until that changes, releases are undone from Cloudflare's dashboard, and Wrangler can export the database.

**Reconsider if:** a problem in `cf` blocks a piece. Going back means rewriting `cloudflare.config.ts` and using version 1 of the plugin. The app code and database stay the same.

**In one sentence:** the project is new, so it starts on the tool Cloudflare recommends for new projects.

## 12. Sign in with a Cloudflare account, for a month at a time

**Date:** 2026-12-27

**Decision:** Access signs the owner in with their Cloudflare account. The person must be a member of that account and have the one allowed email address. A sign-in lasts one month on each device.

**Also considered:**
- *A code sent by email.* Only as secure as the inbox, and slower.
- *A passkey.* Quick, but it has to work on both the phone and the PC.
- *Google.* Familiar, but needs a Google Cloud project and a secret key to maintain.
- *Signing in every day*, which is Cloudflare's default. Safer on a lost device, but it would discourage quick logging.

**Why:** everyone who runs a copy already has a Cloudflare account, and that account already controls the app, so this adds no new way in.

**Trade-off:** someone holding an unlocked phone can open the app for up to a month. The Cloudflare account needs two-factor sign-in, because it now protects the data as well as the hosting.

**In one sentence:** use the account that already controls the app, and don't make signing in a daily chore.

## 13. The API checks the login again

**Date:** 2026-12-27

**Decision:** Access attaches a signed token to each request. The API checks its signature, issuer, app, expiry and email before running any route, using the `jose` library.

**Also considered:**
- *Trusting Access alone.* Less code, but one wrong setting in the dashboard would open the data to everyone.
- *Cloudflare's built-in `ctx.access`.* No library needed, but on 2026-12-27 its documentation said it isn't passed to apps that also serve page files, as this one does.

**Why:** two separate checks have to fail before anyone else can read the data. If a login setting is missing, or Cloudflare's keys can't be fetched, the API refuses every request.

**Trade-off:** one more library, and three settings to fill in for each copy. The page files are protected only by Access, which is acceptable because they hold no personal data.

**In one sentence:** the front door keeps people out, and the API doesn't assume the front door is locked.

## 14. Public holidays are worked out from rules in the code

**Date:** 2026-12-28

**Decision:** `rules/holidays.ts` holds a short list of rules, such as "third Monday in February", that works for any year.

**Also considered:**
- *The `date-holidays` library.* Covers many countries. On 2026-12-28 its data listed Easter Monday for Ontario and didn't move Canadian holidays off weekends, so it disagreed with the table in `SPEC.md`. Its current version also needs Node 26.
- *A list of dates for each year.* The easiest to read, but forgetting to add a year would quietly give wrong numbers.

**Why:** ten rules are enough, they need no yearly upkeep, and the 2027 table tests them.

**Trade-off:** we own the rules, and a copy outside Ontario has to edit that file. This is an exception to setting up a copy without changing code.

**In one sentence:** ten small rules are easier to trust than a large library that needs correcting.

## 15. The owner's own entry overrides a public holiday

**Date:** 2026-12-28

**Decision:** an entry made by hand always beats the automatic holiday. Adding, confirming or skipping a holiday turns it back into a normal working day.

**Also considered:** holidays always win. Simpler, but a wrong or moved holiday could only be fixed by changing the code.

**Why:** a workplace can give a holiday on a different day, and only the owner knows which. It needs no new kind of entry in the database.

**Trade-off:** moving a holiday takes two changes, one for each day.

**In one sentence:** the calendar makes a guess, and the person has the last word.

## 16. One row of settings, with a column for each

**Date:** 2026-12-28. The weekly plan has since moved to its own table (see decision 22).

**Decision:** the `settings` table holds one row at most, with a column for the weekly plan and a column for the start date.

**Also considered:** one row per setting, as first planned. A new setting would need no database change, but every value would share one text column, so the database couldn't easily check them.

**Why:** it follows decision 6. The database can refuse an impossible start date, a weekend in the plan and a second row.

**Trade-off:** each new setting needs a small migration.

**In one sentence:** a column can be checked, and a general-purpose text box can't.

## 17. No guessed plan or start date

**Date:** 2026-12-28

**Decision:** until both settings are saved, the API answers "not set up yet", and the page asks for them.

**Also considered:**
- *A default plan starting today.* No form is needed, but the headline could be wrong without anyone noticing, and one person's plan would be in the code.
- *Setting them in Cloudflare.* Also needs no form, but they couldn't be changed in the app.

**Why:** a number based on a guess looks the same as a real one.

**Trade-off:** the month page needs a small first-time form, so some work moves from piece 6 to piece 5.

**In one sentence:** ask once instead of guessing.

## 18. API tests run against a real database

**Date:** 2026-12-28

**Decision:** test the API with Cloudflare's `@cloudflare/vitest-plugin`. Each test starts with an empty temporary database, built by the real migrations.

**Also considered:** a stand-in for the database. It adds no package, but a test could pass on something the real database would refuse.

**Why:** the database's own checks are part of what protects the data, so the tests need to reach them.

**Trade-off:** one more development package, and the tests take a few seconds instead of a fraction of one. The login check is skipped in these tests, as it is in `npm run dev`. It has its own tests since decision 64.

**In one sentence:** test the migration and the queries that will really run.

## 19. shadcn/ui for the ready-made components

**Date:** 2026-12-28

**Decision:** use shadcn/ui, with Base UI underneath. Its tool copies each component's code into `src/components/ui/`, and only the ones in use are added. The calendar grid is our own.

**Also considered:**
- *Base UI alone.* One package that handles behaviour, but has no styling, so everything would need designing.
- *Mantine.* The most complete set, but it brings its own styling system alongside Tailwind.
- *A ready-made calendar.* Mainly made for picking a date, while this one only shows states that the API has already worked out.

**Why:** it looks good with little design work and keeps one way of styling.

**Trade-off:** the copied files are ours to maintain, and updates are applied by hand.

**In one sentence:** borrow the buttons and the panel, and own the part that is special to this app.

## 20. Tapping a day opens a panel

**Date:** 2026-12-28

**Decision:** a tap opens a panel with only the choices that make sense for that day. A second tap saves one.

**Also considered:** saving the likeliest answer on the first tap. Quicker, but a stray tap could record an office day that never happened, and the other choices would need a hidden gesture.

**Why:** only confirmed days count as done, so a false one is worse than an extra tap.

**Trade-off:** two taps for every answer.

**In one sentence:** looking at a day is free, and changing it is deliberate.

## 21. The page shows only what the API says is stored

**Date:** 2026-12-28

**Decision:** a tapped day shows "saving" until the API answers with the month as it's now stored. If no usable answer comes, the page says so and loads the month again.

**Also considered:** showing the change straight away and undoing it if saving fails. It feels faster, but for a moment the page claims something that may not be true.

**Why:** a request can fail on the way there or on the way back, and the page can't tell which. Loading again shows whether the change was stored. Trying again is safe, because saving the same answer twice leaves one row.

**Trade-off:** each change waits for a round trip to the server.

**In one sentence:** when in doubt, ask the database instead of assuming.

## 22. Every weekly plan is kept, with the day it started

**Date:** 2026-12-28

**Decision:** a `weekly_plans` table holds each plan and its first day. Earlier days keep the plan they had. A new plan first always started today; decision 25 lets it start later.

**Also considered:** keeping only the current plan. No database change, but switching from Monday, Wednesday and Friday to Tuesday and Thursday would ask about past Tuesdays that were never planned, and drop the unanswered Mondays.

**Why:** "this was my plan from this date" is a fact. Once it's overwritten, nothing else in the database can bring it back.

**Trade-off:** one more table, and a wrong plan noticed days later can't be corrected for the past. Those days have to be answered one by one.

**In one sentence:** a plan that has been used is part of the record, so a new one is added instead of replacing it.

## 23. Past days are answered in a list, with one Save

**Date:** 2026-12-28

**Decision:** unanswered days from every month are listed above the calendar, five at a time. Each gets an answer, nothing is chosen in advance, and one Save stores them all.

**Also considered:** saving each answer on its first tap. One tap fewer, but the question would disappear at once, so a wrong tap would be easy to miss.

**Why:** it follows decision 20. A false office day is worse than an extra tap, and here the choices can be checked before they're stored.

**Trade-off:** choices that haven't been saved are lost if the page is closed.

**In one sentence:** answer quickly, look once, then save.

## 24. Several days off are chosen by first and last day

**Date:** 2026-12-28

**Decision:** a panel takes a first and last day, lists what will change, and saves it all together. Confirmed days are kept. The same panel can clear days off.

**Also considered:** tapping days on the calendar. Better for scattered days, but awkward for a vacation that crosses two months.

**Why:** a vacation is a range, and seeing the list first catches a wrong date. If the save fails, none of the days change, so a vacation is never half marked.

**Trade-off:** scattered days still have to be marked one at a time. Clearing a day off goes back to the weekly plan, not to an entry the day had before.

**In one sentence:** show what a big change will do, then do all of it or none of it.

## 25. The target days are a setting, with a day they start

**Date:** 2026-12-28

**Decision:** the weekdays that set the target are chosen in the settings and stored with each weekly plan. One "Starting from" date, today or later, covers both.

**Also considered:**
- *Leaving Tuesday to Thursday in the code.* A new rule would need a code change, and so would anyone else's copy.
- *One target setting for all time.* Simpler, but a month that finished on target could later show as short.
- *Always starting today.* No date to choose, but a change known in advance would have to be entered on the day, and next month's forecast would be wrong until then.

**Why:** a new rule is usually announced before it starts, and past months should be judged by the rule they had.

**Trade-off:** one more question during setup. A rule that is entered late can't be applied to days that have passed.

**In one sentence:** a rule has a start date, so changing it doesn't rewrite the past.

## 26. GitHub Actions tests and releases the app

**Date:** 2026-12-28

**Decision:** every push runs the tests. A push to `main` that passes updates the live database, then deploys. The steps are in `.github/workflows/release.yml`.

**Also considered:** Cloudflare's own build service. Nothing would be stored at GitHub, but on 2026-12-28 its documentation only described deploying with Wrangler, which can't deploy this app (see decision 11). Its settings are also kept in a dashboard instead of the repo.

**Why:** the whole release can be read in one file, it's reviewed like any other code, and every copy of OnPace gets it.

**Trade-off:** a Cloudflare token is stored at GitHub, and anyone who can change the repo's workflows could use it. It's limited to this Worker and to databases, and only the last two steps receive it.

**In one sentence:** the release steps live next to the code they release.

## 27. A migration must work with the version already live

**Date:** 2026-12-28

**Decision:** add new tables and columns first, and remove old ones in a later release. Each release that has a migration also prints the database's restore point.

**Also considered:** allowing any migration. Simpler to write, but the live app breaks until the deploy finishes, as it would have with migration `0002`.

**Why:** the database is updated just before the app, so the old code runs on the new database for a moment, or for longer if the deploy fails. Undoing a release brings back the old code but not the old database.

**Trade-off:** removing or renaming something takes two releases. No test checks this rule, so it has to be remembered when writing a migration. Going back two releases or more may still not work.

**In one sentence:** code can be undone in seconds, so the database must never need to be.

## 28. A backup is one JSON file, restored only into an empty copy

**Date:** 2026-12-28. A file can now also replace existing data (see decision 32).

**Decision:** a button downloads everything as JSON, with a version number. The setup page can restore it, using the same checks as normal input.

**Also considered:**
- *An SQL file.* Needs less code, but restoring it takes a PC with the project set up, and it would run whatever the file contains.
- *CSV files.* Easy to open in a spreadsheet, but there would be one for each table, and they're awkward to restore.

**Why:** a backup is only useful if it can be restored, and this way a phone is enough. Because it needs an empty copy, a restore can never overwrite anything.

**Trade-off:** each new table has to be added to the backup. A test lists every table and column, so it fails when a new one appears. To go back to an older file, the data in the current copy has to be removed first.

**In one sentence:** restoring is a normal part of setup, not an emergency tool.

## 29. Backups are downloaded by hand, with a reminder

**Date:** 2026-12-28

**Decision:** no automatic backup. The app reminds the owner when the last download is over 30 days old.

**Also considered:**
- *A scheduled copy to R2, Cloudflare's file storage.* Nothing to remember, but it needs an R2 subscription, and losing the Cloudflare account would lose both.
- *A scheduled copy to GitHub.* Outside Cloudflare, but it puts personal data at GitHub and needs a second, private repo.

**Why:** Cloudflare can already undo the last 7 days. What's missing is a copy somewhere else, and a downloaded file is one.

**Trade-off:** about a month of answers could be lost, or more if the reminder is ignored.

**Reconsider if:** the reminder keeps being ignored, or a later tracker holds data that would be hard to enter again.

**In one sentence:** keep the copy where one lost account can't take both.

## 30. The MIT licence

**Date:** 2026-12-28

**Decision:** publish the code under the MIT licence.

**Also considered:** AGPL, which makes anyone who offers a changed version online share their changes.

**Why:** the aim is that others can run their own copy. MIT is short, well known and asks for almost nothing.

**Trade-off:** someone could sell a closed version of it.

**In one sentence:** make it easy to use, because there's nothing here to protect.

## 31. The phone icon stays behind the login

**Date:** 2026-12-28

**Decision:** the icon and the web app manifest are behind Cloudflare Access like everything else. The page asks the browser to send its sign-in when it fetches the manifest.

**Also considered:** letting those files through without a login. More certain to work on every phone, but it makes a hole in the login, and every copy would have to set it up.

**Why:** every page and file having the same rule is easier to check than a rule with exceptions.

**Trade-off:** if a phone fetches the icon without the sign-in, it shows a plain letter instead.

**In one sentence:** an ugly icon is a smaller problem than an exception in the login.

## 32. A backup can also replace the data in use

**Date:** 2026-12-28. Changes the "only into an empty copy" part of decision 28.

**Decision:** the settings can restore a file over existing data. The page compares the two, downloads the current data, and then asks before replacing everything.

**Also considered:**
- *Only restoring into an empty copy, as first built.* Nothing could be overwritten, but the owner's own copy is never empty. It would first have to be emptied with commands on the live database, which is riskier than a checked button.
- *Merging the file with the current data.* Nothing would be lost, but when the two disagree about a day, the app can't know which is right.

**Why:** the likeliest reason to restore is a mistake in the copy that's in use, so that has to work without a PC.

**Trade-off:** the app can now overwrite everything. The comparison, the download and Cloudflare's 7 days of history each give a way out. Anything newer than the file has to be entered again.

**In one sentence:** make the way back first, then replace.

## 33. One page for phone and PC, which changes shape

**Date:** 2026-12-28

**Decision:** the phone and the PC run the same code. From 1024 pixels wide, the page has two columns, and the panels become a box or a window. `src/Panel.tsx` chooses the shape.

**Also considered:**
- *A separate PC version.* Each could be designed freely, but every change would have to be made and checked twice.
- *Changing shape at a narrower width.* Half of a large monitor would get two columns, but so would some phones held sideways.

**Why:** what a day's choices are, and what happens when saving fails, is the same everywhere. Only the place they appear differs.

**Trade-off:** a change to a shared part has to be looked at in both shapes. If the window is resized past 1024 pixels while "Several days off" is open, the dates typed there are lost.

**In one sentence:** write each thing once, and let the screen decide where it goes.

## 34. Nearby months are loaded in advance

**Date:** 2026-12-28

**Decision:** after showing a month, the page also loads the ones before and after it. A month loaded earlier appears at once, and is still loaded again. Every change, and every return to the page, drops all of them.

**Also considered:**
- *Loading a month only when it's asked for.* Less to get wrong, but nearly all of the wait when changing month was for the network.
- *Loading the settings page only when it's opened.* It was tried, and saved 1 kB of 145. An app left open during a release could then fail to open its settings, because the old file would be gone.

**Why:** on a simulated slow phone, changing month went from 235 ms to 37 ms. It still follows decision 21, because every month shown is an answer from the API.

**Trade-off:** three requests where there was one. For a moment, a month can be missing a change just made on another device.

**In one sentence:** ask early, then check again.

## 35. Dark mode follows the device

**Date:** 2026-12-28. A device can now also choose its own theme (see decision 36).

**Decision:** the browser says whether the device is in dark mode, and the styles follow it. Each colour is named for its job, such as "planned", with a light and a dark value in `src/index.css`.

**Also considered:** a switch in the settings. It would suit someone who wants OnPace to differ from the rest of their phone, but it's one more thing to store, and the page would have to know the answer before it could draw anything.

**Why:** the device already has this setting, and naming colours by job means a new tracker gets dark mode without extra work.

**Trade-off:** the colour of the browser's own bar is written in `index.html` too, so a new background has to be changed in both. The phone's opening screen can't follow the device, so it's the icon's green.

**In one sentence:** use the answer the device already has.

## 36. Each device can choose its own theme

**Date:** 2026-12-28. Changes the "no switch" part of decision 35.

**Decision:** the settings offer automatic, light and dark. Automatic is the default. The choice is kept in the browser's own storage on that device.

**Also considered:** keeping it in the database. One choice would cover every device, but the page would have to wait for the API before it knew which colours to draw, and it needs a migration and a place in the backup.

**Why:** after using it, the owner wanted the choice. It's about a screen, not about office days, so it belongs to the device.

**Trade-off:** it has to be chosen on each device, and is forgotten if the browser's data is cleared. When the page and the device differ, the bars around the app are green. The phone may draw white buttons on them, which would disappear on a white bar.

**In one sentence:** the device keeps what's only about the device.

## 37. The back button closes what's open

**Date:** 2026-12-28

**Decision:** opening the settings or a panel adds one step to the browser's history, and going back undoes it. `src/back.ts` does this for the whole app.

**Also considered:** giving the settings their own address, with a routing library. A link could then open them, but nobody needs one, and the panels would still need this.

**Why:** the app never told the browser that something had opened, so on a phone the back button left the app, which then showed a black screen.

**Trade-off:** changes in the settings that haven't been saved are lost by going back, as they are with the page's own back button. They are now kept (see decision 57).

**In one sentence:** back should undo the last thing that opened.

## 38. The phone icon opens a normal browser tab

**Date:** 2026-12-28

**Decision:** the web app manifest asks for `browser` instead of `standalone`, so the icon opens OnPace in a tab with the address bar.

**Also considered:** opening as an installed app, as first built. It has more room and looks like its own app, but in Firefox 162 on Android, going back from the first page shows a black screen before it closes. A blank page with no code does the same, so OnPace can't fix it.

**Why:** the owner's other Firefox shortcuts open in a tab, and going back works there.

**Trade-off:** the browser's bars take some space. An icon that was added earlier has to be removed and added again.

**Reconsider if:** Firefox fixes this.

**In one sentence:** a tab that works is better than an app window that sometimes goes black.

## 39. Rewards follow the target, not the number of days

**Date:** 2026-12-29

**Decision:** the month page shows the next step, a streak of months that met their target, and the highest milestones reached. It never shows how far away the next milestone is.

**Also considered:**
- *A year view of twelve small rings.* A good overview, but nearly empty until mid-2027.
- *A celebration when the target is met.* It happens once a month, and the app would have to remember that it was shown.
- *Counting down to the next milestone.* More motivating, but "3 more days to 50" rewards going in on days the target doesn't need.

**Why:** people do more of whatever is rewarded. The goal is to meet the target every month, so the streak counts months, and a day off can't end it on its own.

**Trade-off:** milestones still count office days, so they reward going in a little. Showing only what has been reached keeps that small.

**In one sentence:** reward the goal, not the thing that's easy to count.

## 40. A month that can't be judged fairly is passed over

**Date:** 2026-12-29

**Decision:** three kinds of month neither add to the streak nor end it: a whole month off, a first month that started partway through, and a past month whose unanswered days could still meet the target.

**Also considered:** a stricter streak, where every month either counts or ends it. It's simpler to explain, but a long vacation or a forgotten answer would end the streak.

**Why:** a streak that breaks unfairly stops being motivating, and gives a reason to log a day that didn't happen.

**Trade-off:** "5-month streak" can cover more than five calendar months.

**In one sentence:** only a month that was really missed ends a streak.

## 41. Every month request reads all the entries

**Date:** 2026-12-29

**Decision:** the API reads every stored day for each month it sends, and works out the streak and milestones from them.

**Also considered:**
- *Saving the streak.* Fast, but it could stop matching the days behind it (decision 7).
- *A separate request for the streak.* Less work when changing month, but the page would have to keep two answers in step after every change.

**Why:** there are only a few hundred rows a year, and Cloudflare's free plan allows 5 million rows read a day. A changed day's answer already has the new streak.

**Trade-off:** the work grows with the years. The free plan allows 10 ms of computing for each request, so the date functions were made about three times faster. On the PC, the streak then took about 1 ms for one year of data and 4 ms for ten.

**Reconsider if:** requests start failing with Cloudflare's error 1102, which means a limit was passed.

**In one sentence:** work it out again while that's cheap, and measure to know that it is.

## 42. Stretching and reading start before office days have proved themselves

**Date:** 2026-12-29. An exception to the rule in `ROADMAP.md` that a tracker waits until the one before it is in regular use.

**Decision:** build the habits now, although office days have only been live since the day before.

**Also considered:** waiting until the end of January, when a month of use would show whether logging sticks.

**Why:** the change only adds things, and a daily tap gives a reason to open the app on days without an office question.

**Trade-off:** there could be two half-used trackers instead of one that works. The rule still applies to the next ones.

**In one sentence:** one small exception, made on purpose.

## 43. A habit is stored only when it's done

**Date:** 2026-12-29

**Decision:** the `habit_days` table has one row for each habit and day it was done. Undoing removes the row.

**Also considered:** storing yes or no. It could tell "didn't" from "forgot", but it means two more questions every day.

**Why:** office days need an answer because an unknown day changes the forecast. Nothing is forecast from a habit, so a missing day does no harm.

**Trade-off:** a week with no taps can mean a bad week or a forgotten app. Adding a third habit takes a migration that builds the table again, because the database checks the names.

**In one sentence:** only ask a question when the answer changes something.

## 44. Habits take one tap, and today's buttons undo themselves

**Date:** 2026-12-29. Decision 20 still applies to office days. Habits can now have a goal (see decision 46).

**Decision:** a tap on "Stretched" or "Read" saves at once, and a second tap undoes it. Earlier days are corrected in "Recent weeks". There's no goal or target yet, only a count of the last 7 days.

**Also considered:**
- *A panel with choices, as for office days.* It's safer, but two taps for each habit every day is enough friction to stop.
- *A goal for each habit.* It would fit "am I on pace?", but reading has no goal yet, and a goal is one more setting to store.

**Why:** a false office day distorts a target that matters. A wrong tap here is visible on the button and costs one tap to fix.

**Trade-off:** a stray tap can log something that didn't happen. The calendar sits lower on the phone.

**In one sentence:** the easier a mistake is to see and undo, the less it needs guarding against.

## 45. Habits have their own request

**Date:** 2026-12-29

**Decision:** the page loads the habits from `/api/habits`, apart from the month. Changes are sent one after another.

**Also considered:** adding them to every month's answer, like the streak. That saves a request, but each habit tap would make the months loaded in advance out of date.

**Why:** the streak depends on office days, so it belongs in the month's answer (decision 41). Habits and office days never affect each other. Sending changes in order means that when both buttons are tapped quickly, the last answer is always the newest.

**Trade-off:** one more request each time the page opens. When two changes are made together, the second waits for the first.

**In one sentence:** data that changes together travels together, and the rest doesn't.

## 46. Habits have a weekly goal, and the streak counts weeks

**Date:** 2026-12-29. Changes the "no goal" part of decision 44.

**Decision:** the owner can choose how many days a week each habit should be done. The streak counts weeks that met the goal, and milestones count days. Each goal is stored with the week it started.

**Also considered:**
- *A streak of days in a row.* Nothing new to store, but one sick day resets it to zero, and it pushes a habit to be daily even when that isn't wanted.
- *Milestones only.* The simplest, but there's little to see from week to week.
- *Keeping only the current goal.* One row less, but raising a goal would make past weeks look missed (as in decisions 22 and 25).

**Why:** a weekly goal allows for a missed day and answers "am I on pace?" for habits too. It rewards the goal, like the office streak (decision 39).

**Trade-off:** a whole week away still ends a streak, because habits don't know about days off. The week a goal is changed in can't end one, so changing it every week would keep a streak alive.

**Reconsider if:** vacations keep ending streaks. A week made up of days off could then be passed over.

**In one sentence:** leave room for a bad day, not for a bad week.

## 47. The calendar shows habits as a thin line, and a full day in jade

**Date:** 2026-12-29. The gym was added later, and the lines no longer change shade (see decision 63). A full day is now a piece of sky (see decision 70).

**Decision:** a day keeps its office colour. A thin line at the bottom is blue for stretching and red for reading, or half each. A full day has a gold edge instead: jade if it was in the office, lavender jade if not. A day off is a sunrise orange. The habit buttons and "Recent weeks" fill with the same blue and red.

**Also considered:**
- *Filling part of the day with the habit's colour.* It was built first, but made the calendar too busy, and the owner didn't like it.
- *Dots, small icons, or nothing except the full days.* Dots and icons were crowded next to the check mark on a phone. Marking only full days would hide which habit was done.
- *Other looks for a full day:* a three-colour ring, a gold frame, a gold medal, confetti, solid gold, platinum, and other metals, gems and night skies. The owner chose from pictures of each.

**Why:** the calendar still answers "am I on pace?" first, and a full day stands out as the only one with a gold edge. Jade builds on the green of an office day. Lavender is what the blue and red of the habits make together, so it needs no office.

**Trade-off:** there are now three greens: planned, in the office and jade. The gold edge and the icons tell them apart. The phone's colour key leaves out full days to save height, but a day's choices name them. The two lines differ only in colour, so a day's choices also name the habits. The lines need lighter shades on the green days and darker ones on the orange days, to be seen there. Red and green are hard to tell apart for some people, so the red line on a green day is much lighter than the green. Red also usually means that something is wrong, so a finished habit has a check mark too.

**In one sentence:** let the everyday marks whisper, so that a full day can shout.

## 48. A full day needs the office only if it was planned

**Date:** 2026-12-29. The gym and the weekly goals now count too (see decision 62).

**Decision:** both habits make a full day, as long as the owner was in if they were due in.

**Also considered:** always needing all three. It's rarer, but weekends and days off could almost never count, and it would reward going in on days the target doesn't need (decision 39).

**Why:** a full day should mean "did everything today asked for".

**Trade-off:** the rule takes a sentence to explain.

**In one sentence:** celebrate a day for what it asked, not for the most it could hold.

## 49. The page gets every habit day at once

**Date:** 2026-12-29. Adds to decision 45.

**Decision:** the habits' answer holds every day each habit was done, not only the recent weeks. The page picks out the month on screen.

**Also considered:** sending each month's habits with that month. It's less data, but a habit tap would make the months loaded in advance out of date.

**Why:** a tap colours the calendar straight away, and changing month needs nothing more.

**Trade-off:** the answer grows by about 10 kB a year before compression.

**Reconsider if:** a tap becomes slow after some years.

**In one sentence:** send a small thing whole, instead of keeping its pieces in step.

## 50. Weight is built early too, on a branch

**Date:** 2026-12-29. A second exception to the rule in `ROADMAP.md` that a tracker waits until the one before it is in regular use.

**Decision:** build the weight tracker now, on a branch called `weight-trend`. The live app stays as it is until the branch is merged into `main`.

**Also considered:**
- *Waiting until the end of January.* It would show whether office days and habits stick first, and weights logged in Hevy meanwhile could still be imported.
- *Releasing in small steps, as before.* Each step would be used sooner, but the owner wants to keep using the live app unchanged while this is built.

**Why:** a push to any other branch runs the tests but can't reach Cloudflare, so nothing new had to be set up.

**Trade-off:** there could be three half-used trackers. A fix to the live app has to be made on `main`, and then merged into the branch.

**In one sentence:** build it beside the live app, not in it.

## 51. Weight has its own page

**Date:** 2026-12-29. The page is now opened from a bar (see decision 56). It also says whether the routine is working (see decision 68).

**Decision:** a "Weight" button on the month page opens a page with the trend, the form, the chart and the entries. Its data is only loaded there.

**Also considered:** putting it on the month page. That's one tap less, but the page is already full on a phone, and it would show something that has nothing to do with the month's target.

**Why:** the month page answers "am I on pace?", and weight has no pace.

**Trade-off:** two taps to log a weight, and nothing on the first screen reminds the owner to.

**In one sentence:** one page, one question.

## 52. The trend is a running average that allows for gaps

**Date:** 2026-12-29

**Decision:** each new weight pulls the trend 10% of the way towards itself for every day since the last one, compounding, so it's 89% after three weeks.

**Also considered:**
- *The average of the last 7 days.* Easier to explain, but with one weight a week it's only that weight again, and it jumps when an odd day drops out.
- *Always 10% for each entry.* The usual version of this method, but after a long break it would hold on to an old weight for weeks.

**Why:** water and food move weight by a kilogram or more in a day, so one entry says little. The trend works the same whether the owner weighs in daily or now and then.

**Trade-off:** it follows a real change late, with about half of it showing after a week. The first few entries count for a lot, because there's nothing older to compare them with.

**In one sentence:** the older a number is, the less it should say about today.

## 53. Weights are stored in whole grams

**Date:** 2026-12-29

**Decision:** the database holds grams, and the chosen unit is a setting that only changes how they're typed and shown.

**Also considered:**
- *The number as typed, with one unit for the whole copy.* Simple, but changing the unit would mean rewriting every row, and rounding each time.
- *The unit kept in the browser, like the theme (decision 36).* No column needed, but a new device could read a number typed in lb as kg.

**Why:** a gram is small enough that any weight typed to one decimal comes back exactly as typed, in kg or lb. A test checks all of them.

**Trade-off:** the numbers in the backup file have to be divided to be read by a person.

**In one sentence:** store one unit, and show any.

## 54. The chart is drawn by our own code

**Date:** 2026-12-29

**Decision:** `src/WeightChart.tsx` draws the dots and the line as SVG, in about 170 lines.

**Also considered:** a chart library, such as Recharts. It brings zooming and many kinds of chart, but it's a major dependency, the phone has to download it, and it would need its own styling for dark mode.

**Why:** there's one chart, with one line and some dots. The colours and dark mode come from the app's own names.

**Trade-off:** the scale and the touch handling are ours to maintain.

**Reconsider if:** piece 15 needs several kinds of chart.

**In one sentence:** a line and some dots don't need a library.

## 55. No import of weights from Hevy

**Date:** 2026-12-29. Gym sessions aren't imported either (see decision 61).

**Decision:** leave out the import that was planned for the weight page. Weights are typed into OnPace.

**Also considered:** building it anyway, for other people's copies. Hevy doesn't document the format of that file, and nobody has asked for it.

**Why:** no body weight was ever logged in Hevy, so there's nothing to bring over. Gym sessions still come from there (piece 14).

**Trade-off:** someone with weights in another app has to type them in, or put them in a backup file.

**In one sentence:** don't build a bridge that nobody will cross.

## 56. A bar moves between the screens

**Date:** 2026-12-29. Changes how the page in decision 51 is opened. The gym didn't become a fourth screen (see decision 61).

**Decision:** a bar with Month, Weight and Settings is always in view, at the bottom on a phone and down the left side on a PC. It replaces the "Weight" and "Settings" buttons, and the back arrows on those pages.

**Also considered:**
- *More buttons on the month page.* Gym will be a fourth screen, and the row has no room for it on a phone.
- *A menu.* It takes no space, but hides the screens behind an extra tap.
- *A bar across the top of a PC.* It was built first, and the owner didn't like it. It took height from the calendar and looked unrelated to the phone's bar.
- *Tabs in the left column of a PC.* Nothing extra on the page, but that column is already full, so a laptop would have to scroll.

**Why:** a screen is a place, and "Several days off" is an action. Places belong in the bar, and actions stay on the page they change. However many screens are visited, the browser's history gets only one extra step, so going back always leads to the month.

**Trade-off:** the bar takes 72 pixels of width on a PC, and 56 of height on a phone. To make up for it, the phone's calendar rows went from 52 to 48 pixels, and the gaps between the parts are smaller. A month with six weeks still has to be scrolled.

**In one sentence:** places go in the bar, and actions stay on the page.

## 57. Unsaved settings wait until they're saved

**Date:** 2026-12-29. Changes the trade-off in decision 37.

**Decision:** changes in the settings that aren't saved are kept while another screen is open, and a dot on "Settings" shows it. "Undo changes" drops them.

**Also considered:**
- *Asking before leaving.* It can't be missed, but adds a tap. With the phone's back button, the browser has already gone back by the time the page can ask.
- *Losing them, as before.* A bar makes it easy to leave by accident.
- *Saving every change at once.* A new plan needs its "Starting from" date before it can be stored.

**Why:** nothing gets in the way, and nothing that was typed is lost. The page still never shows a change as stored when it isn't (decision 21).

**Trade-off:** they're kept only in the open page, so loading it again loses them. Someone who overlooks the dot could think that a change was saved.

**In one sentence:** keep what was typed, and say that it isn't saved.

## 58. The bar can be hidden on a PC

**Date:** 2026-12-29

**Decision:** a menu button at the top of the side bar hides it, and brings it back. Each device remembers its own choice in the browser, like the theme (decision 36). A phone always has the bar.

**Also considered:**
- *Shrinking the bar to icons only.* It's already only 72 pixels wide, so little would be gained.
- *Opening the bar over the page, and closing it after each choice.* It never moves the page, but someone who wants the bar to stay would have to open it every time.

**Why:** the owner wanted the full width for the page. The button stays in the same place either way, so a second click undoes the first.

**Trade-off:** with the bar hidden, changing screen takes two clicks, and the bar then stays until it's hidden again.

**In one sentence:** the bar is there when it's wanted, and gone when it isn't.

## 59. On a phone, only the part above the bar scrolls

**Date:** 2026-12-29

**Decision:** on a phone, OnPace is exactly as tall as the window, and the part above the bar scrolls inside it. A wide screen still scrolls the whole page. On both, each screen keeps its own position while OnPace is open, and loading the page again clears it.

**Also considered:**
- *Letting the whole page scroll, as first built.* The browser's address bar then slides away and back, and Firefox drew the bar too high or partly hidden while it did.
- *Pinning the bar to the bottom of the window.* It's the usual way, but on an emulated phone it floated above the edge in the same place.
- *Opening every screen at the top.* It's simpler, but the owner wanted to continue where they were.

**Why:** the address bar only slides when the whole page scrolls. If it never slides, the bar has nothing to follow.

**Corrected the same day:** the first version could still be pushed up on the owner's phone. Hidden text for screen readers sat outside the scrolling part and made the page taller than the window, so the whole page scrolled too. That text now stays inside. The bar and the panels also left space for the phone's own buttons, but the browser already does that, so the space was there twice and is gone.

**Trade-off:** the address bar no longer hides, so long screens such as the settings show a little less at once.

**In one sentence:** if nothing around the bar moves, the bar can't either.

## 60. The gym is built early too, on a branch

**Date:** 2026-12-29. A third exception to the rule in `ROADMAP.md` that a tracker waits until the one before it is in regular use.

**Decision:** build it now on a branch called `gym-sessions`, as with weight (decision 50).

**Also considered:** waiting until weight has been used for some weeks. It would show whether the app sticks before more is added.

**Why:** the live app stays as it is until the branch is merged, so building early risks nothing there.

**Trade-off:** four trackers are now young at the same time, so it's harder to tell which ones are worth keeping.

**In one sentence:** building early is cheap when releasing is a separate step.

## 61. The gym is a third habit, logged with a tap

**Date:** 2026-12-29. Replaces the plan to import sessions from Hevy.

**Decision:** "Gym" is a button beside "Stretched" and "Read", with the same weekly goal, streak, milestones and "Recent weeks". Migration 8 builds the two habit tables again, because the database checks the names (decision 43).

**Also considered:**
- *Importing Hevy's CSV file.* It was built first, with its own screen and table. It brought start times and past sessions, but nothing in OnPace used the times, and it needed an export and an upload every week.
- *Both.* A tap for today and an import to fill in the rest, but then two sources can disagree about the same day.

**Why:** the question is "did I go?", and a tap answers it on the day itself. Piece 15 only needs the days too. Hevy still has the details of every workout.

**Trade-off:** a forgotten tap has to be corrected by hand. Sessions from before this aren't brought over, and "Recent weeks" only goes back five weeks.

**Reconsider if:** a later piece needs what was lifted, or for how long.

**In one sentence:** don't fetch details that no screen will use.

## 62. A full day needs each habit only until its week's goal is met

**Date:** 2026-12-29. Changes decision 48.

**Decision:** a full day needs each habit done that day, unless the days before it that week had already met its goal. It still needs the office if it was planned, and at least one habit done. Without a goal, stretching and reading are needed every day, and the gym isn't needed.

**Also considered:**
- *Every habit every day.* Simple, but it makes a full day impossible on a day of rest.
- *Goals for the gym only.* It was built first, but reading five days out of five would still have left the weekend short.
- *Letting later days count too,* so that every day in a good week is full. It's fairer to a rest day early in the week, but Tuesday could turn gold because of Friday, and undoing one tap could take the gold off several days. The weekly streak already rewards a good week.

**Why:** a goal belongs to the week, so once it's met, the rest of the week has nothing left to ask. Looking only at earlier days keeps a full day about that day.

**Trade-off:** a rest day before the goal is met can't be a full day, even if the week turns out well. Correcting an earlier day can change later days in the same week. With low goals, one habit can be enough for a full day late in the week.

**In one sentence:** ask for a habit until the week has had enough of it.

## 63. One colour for each habit, on every kind of day

**Date:** 2026-12-29. Changes decision 47. A PC now has an icon for every habit (see decision 69).

**Decision:** the gym's line is purple. All three lines have the same, slightly soft colour on every kind of day. On a phone, each has a hairline edge, half a pixel wide, in the colour of the page. On a PC, the gym is a dumbbell in the corner of the day instead. A full day shows its lines too, because it no longer means that every habit was done.

**Also considered:**
- *A dumbbell on the phone too.* The owner found it too cluttered there.
- *Other colours.* Pink looked like the red of reading, and amber turned brown on a light page.
- *Lighter lines on green days and darker ones on orange days,* as before. They stood out well, but the same habit had several colours.
- *Stronger colours with no edge.* Blue and purple were hard to see on a green day.
- *An edge twice as thick.* It was built first, but the owner didn't like the white outline.
- *The hairline on a PC too.* An ordinary screen can't draw half a pixel, so it came out uneven.

**Why:** a colour is only a label if it always looks the same. The hairline gives the contrast that the changing shades used to give.

**Trade-off:** on a PC in light mode, blue is harder to see on a green day. A day's choices also name its habits. Three lines on a small day are short. Light and dark mode still each have their own shades.

**In one sentence:** one habit, one colour.

## 64. The login check has its own tests

**Date:** 2026-12-29

**Decision:** `worker/login.test.ts` runs the real check on the real app, with signing keys made for the test. Only the address where Cloudflare publishes its keys is replaced. The tests cover forged, changed, unsigned, expired and wrong-email tokens, missing settings, and every address in the API.

**Also considered:** testing the live app from outside. It would also cover Access itself, but it needs a real sign-in stored in GitHub.

**Why:** the login protects everything, and a mistake in it wouldn't be visible, because the owner would still get in. To check the tests themselves, the login was broken in nine ways, and they noticed each one.

**Trade-off:** they can't tell whether Access is switched on, or whether the settings in Cloudflare are right.

**In one sentence:** the owner getting in doesn't prove that others are kept out.

## 65. The routine check is built early too, on a branch

**Date:** 2026-12-29. A fourth exception to the rule in `ROADMAP.md` that a tracker waits until the one before it is in regular use.

**Decision:** build it now on a branch called `routine-check`.

**Also considered:** waiting until late February, when there are eight weeks of real data. This piece only reads what the others store, so waiting would have lost nothing.

**Why:** the owner chose to finish it now, and the live app stays as it is until the branch is merged.

**Trade-off:** its limits were chosen with made-up data, and may need changing. Until late January it can only say that there isn't enough data.

**In one sentence:** the code can be early, but the answer can't.

## 66. The owner says which way the weight should go

**Date:** 2026-12-29

**Decision:** a new setting, down, steady or up, is chosen on the Weight page and stored in the database. Until it's chosen, there's a question instead of an answer.

**Also considered:** only describing what happened. Nothing new would be stored, but the page would never answer its own question.

**Why:** "working" means nothing without knowing what's wanted, and guessing it from someone's weight would be wrong for many people.

**Trade-off:** only the current aim is kept, so changing it also changes how the past weeks are judged. One more column has to be in the backup, which is now version 6.

**In one sentence:** the app can measure a change, but only the owner can say whether it's a good one.

## 67. The answer uses full weeks, and can be "Can't tell"

**Date:** 2026-12-29

**Decision:** the answer covers the last 8 full weeks, and needs a weight in at least 4 of them. If the gym wasn't kept up in more than half of the weeks, it's "Can't tell", whichever way the weight went. A trend that moved less than 0.5 kg counts as steady.

**Also considered:**
- *Comparing weeks with much gym to weeks with little.* It sounds more scientific, but food, sleep and water move weight more than one week of gym does. With so few weeks, it would mostly find patterns that aren't real.
- *Counting up to today.* It's fresher, but a week that has just started always looks bad, and the answer could change with every weight.
- *Saying "Yes" whenever the weight went the wanted way.* It would give the gym credit for weeks without any.

**Why:** a routine that wasn't followed hasn't been tested. An odd week off is still part of a routine, so holidays and illness don't change the answer.

**Trade-off:** the answer is up to a week behind. The first weight ever logged is also the first trend, so an odd one can tip the first answers. The limits are round numbers that are easy to explain, not measured ones.

**In one sentence:** saying "Can't tell" is better than a wrong yes.

## 68. The routine check is on the Weight page

**Date:** 2026-12-29. Adds to decision 51.

**Decision:** the answer is in a box under the trend, and it names the gym days and the change in the trend that it compared. The API sends it with the weights. The chart is only about weight.

**Also considered:**
- *A fourth screen in the bar.* It keeps one question for each page, but it would repeat the chart, and be nearly empty for the first weeks.
- *A bar for each week's gym days below the weights.* It was built first. Gym days stop at 7 and weight doesn't, so the two looked like one scale that made no sense. The owner had it removed, because the box already says the same in words.

**Why:** the question is about the weight, so the answer belongs next to it.

**Trade-off:** on a phone, the box pushes the form and the chart further down.

**In one sentence:** put the question next to the numbers that answer it.

## 69. On a PC, every habit is an icon

**Date:** 2026-12-29. Changes decision 63.

**Decision:** on a wide screen, stretching is a person and reading a book, in the corner of the day beside the gym's dumbbell. A phone keeps the coloured lines. The buttons for the habits are less bright on both, with a clear edge in their own colour. So is the hairline around the phone's lines, which was white or black. It's lighter than the line on a light page and darker on a dark one, because the other way around was hard to see on green days.

**Also considered:** lines for two habits and an icon for one, as before. It mixed two ways of saying the same thing, and blue was hard to see on a green day.

**Why:** an icon says which habit it is without learning a colour, and a PC has the room.

**Trade-off:** the phone and the PC show the same thing in two ways. In a window from 1024 to 1280 pixels wide, the icons have to be above each other to fit.

**In one sentence:** use an icon where there's room, and a colour where there isn't.

## 70. A full day is a piece of sky

**Date:** 2026-12-29. Changes decision 47.

**Decision:** a full day keeps its gold edge, and shows a nebula instead of jade: green in the office, lavender on any other day. In light mode it's bright, with dark text. In dark mode it's a night sky with stars, and white text. The date decides which piece of the picture a day shows.

**Also considered,** from pictures of each on the real calendar:
- *A spiral galaxy.* It looked almost the same on every day, and its core sat behind the check mark on a phone.
- *The night sky in light mode too.* The dark squares looked out of place on a light page.
- *The bright nebula in both, in deeper colours for dark mode.* Its green was too close to an ordinary office day.
- *Drawing the sky with CSS alone.* It needs no pictures, but it can't make clouds that look real.

**Why:** a full day should be the best-looking thing in the calendar, and a different sky each time gives a reason to collect them.

**Trade-off:** the pictures have to be downloaded. A phone gets smaller ones, about 35 kB in light mode and 66 kB in dark mode, and only those it shows. A plain colour is there until they arrive. In dark mode, the sky is shaded behind the words. It was measured on all 31 dates in both colours: at least 4.5 to 1 for text, and 3 to 1 for icons. A new picture has to be measured again.

**In one sentence:** make the best day look like something you'd want to see again.

## 71. A new full day is celebrated once

**Date:** 2026-12-29. Adds to decision 70.

**Decision:** when a day becomes full, its sky opens from the middle with a few sparkles, for about a second and a half. It waits for the change to be stored, and for any panel over the calendar to close. On a PC, a sky also drifts slowly while the mouse is on it.

**Also considered:**
- *Today's sky moving all the time.* It costs some battery, and only shows on a day that's already full.
- *Every full day moving all the time.* It costs the most battery, and distracts from the numbers.

**Why:** the reward belongs to the tap that earned it. After that, the calendar is for reading, so it's still again.

**Trade-off:** the page has to compare the days before and after each change, and nothing remembers that a day was celebrated. Undoing a habit and logging it again plays it again, and a change made on another device plays it when this one catches up. The page has no automatic tests, so this was only checked in a browser.

**In one sentence:** celebrate the moment, then get out of the way.

## 72. No reminders

**Date:** 2026-12-29. Drops reminders from the roadmap, where they were piece 16.

**Decision:** OnPace doesn't send notifications. The last piece is a final review of the whole app instead.

**Also considered:** a notification on the phone for days that need an answer. It would cost no money, but it needs a scheduled job, a script that runs in the background on the phone, permission for notifications, and a new table.

**Why:** the owner doesn't need it. It would also be the part most likely to stop working without anyone noticing. A repeating alarm on the phone does nearly the same.

**Trade-off:** the app can't say anything while it's closed. Forgotten days wait on the month page until it's opened.

**Reconsider if:** unanswered days keep piling up.

**In one sentence:** the most reliable part is the one that isn't there.

## 73. Tracking starts today or later

**Date:** 2026-12-29

**Decision:** the first day of tracking can't be a day that has passed. It can be moved to today or later, but not back. The start date already in use stays valid once it has passed, and a backup keeps its own.

**Also considered:** *any date*, as before. A past start date asks about every planned day since then, and a mistyped year would ask about years of them.

**Why:** anyone setting up OnPace starts now or at the beginning of a month to come. An earlier start only adds questions that nobody can answer well.

**Trade-off:** moving the start date later can't be undone in the app, only by restoring a backup. Someone who starts partway through a month can still tap an earlier day and say "I was in", because that's a fact.

**In one sentence:** track from now on, and don't try to rebuild the past.

## 74. A page from yesterday asks again

**Date:** 2026-12-29

**Decision:** if the page still shows yesterday as today, a tap for "today" saves nothing. The page loads the new day and asks the owner to choose again. A page that stays in view also loads the new day by itself, within a minute of midnight, and moves to the new month on the 1st.

**Also considered:**
- *Saving it for the new day.* The button was pressed while the page said another date, so this would be a guess.
- *Only loading at midnight.* A computer that wakes up in the morning can still show yesterday for a moment, and that's when the first tap comes.

**Why:** before this, "I'm in today" on a page left open overnight was stored for yesterday, without a word. A wrong fact is worse than a second tap.

**Trade-off:** the first tap of the day sometimes has to be repeated.

**In one sentence:** when the page and the calendar disagree about today, ask.

## 75. The slow growth in computing time is accepted

**Date:** 2026-12-29. Adds to decision 41.

**Decision:** the month is still worked out from everything stored. Nothing is made faster or saved in advance.

**Why:** it was measured with made-up data on the PC: about 1 ms for a month now, 6 ms after 5 years and 15 ms after 20. The free plan allows 10 ms for each request, and tolerates going over it now and then. The owner doesn't expect to need the app for that long.

**Reconsider if:** the month page starts to fail with Cloudflare's error 1102 after many years. Working out only the days of one month would then save about a third.

**In one sentence:** don't solve a problem that's ten years away.

## 76. The app is finished, so the screens stay without tests

**Date:** 2026-12-29

**Decision:** the final review ends without automatic tests for the screens, a practice run of undoing a release, or a yearly checklist. GitHub's Dependabot alerts are on, but not its automatic updates.

**Also considered:**
- *Tests for the screens with Playwright.* It opens the real app in a real browser. It was the recommended tool, but it adds a library and a browser to every release.
- *Automatic updates from Dependabot.* They would keep asking for changes to an app that's meant to be left alone.

**Why:** the owner doesn't plan to change the code again. Tests and updates mostly pay off when code keeps changing. The live app is a finished build, so new library versions don't reach it, and only the owner gets past the login.

**Trade-off:** a mistake in a later change to a screen would only be found by using the app. An alert for `hono` or `jose` still needs attention, because they handle requests and check the login. An expired release token is only noticed at the next release.

**Reconsider if:** work on the app starts again. Add the tests for the screens first.

**In one sentence:** don't build upkeep for something that won't change.

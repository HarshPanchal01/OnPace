# OnPace: roadmap

Each piece fits in one chat and leaves the app working, so it's fine to stop for weeks between them.

## Starting a chat

Open a new chat in this folder and paste:

> Read CLAUDE.md and ROADMAP.md, check the code and git log to see where the project really is, then start the next unfinished piece. Explain any significant choice before you make it.

## Progress

**Version 1: office days**

- [x] 1. An empty app, live online
- [x] 2. Login
- [x] 3. The office-day rules
- [x] 4. Database and API
- [x] 5. The month page (*first usable version*)
- [x] 6. Catching up and settings
- [x] 7. Automatic tests and deployment
- [x] 8. Export, phone icon and setup guide

**Polish**

- [x] 9. A proper PC layout
- [x] 10. Look and feel
- [x] 11. Motivation

**Later**

- [x] 12. Stretching and reading
- [x] 13. Weight trend
- [x] 13b. A bar to move between screens
- [x] 14. The gym
- [x] 15. Is my routine working?
- [x] 16. Final review

---

## Version 1

### 1. An empty app, live online

**Build:** a React page and a small API in one project. It runs on the PC and at a public web address, and the page shows a message that comes from the API.

**Learn:** what "serverless" means, how one project serves both the page and the API, and how local and live versions differ.

**The owner needs to:** create a free Cloudflare account, create the GitHub repo, and approve the Cloudflare login on the PC.

**Watch for:** this folder already contains the project documents, so the setup tool must not overwrite them.

**Done when:** the page loads on a phone, and the commands are listed in `CLAUDE.md`.

### 2. Login

**Build:** Cloudflare Access in front of the whole app, allowing one email address. The API also checks that each request really came through the login.

**Learn:** the difference between proving who you are and being allowed in, what a signed token is, and why the API checks again instead of trusting the front door.

**Watch for:** the live address also answers over plain `http`, without switching to `https`. Check that the login covers both.

**The owner needs to:** turn on Cloudflare's Zero Trust plan and choose a sign-in method. It may ask for a payment card.

**Done when:** a private browser window can't reach the page or the API, and the owner can sign in on both devices.

### 3. The office-day rules

**Build:** plain functions for the target, public holidays, planned days, the state of each day and the headline. There's no page or database in this piece.

**Learn:** why rules are kept apart from everything else, how tests describe a rule, and why dates and time zones cause so many bugs.

**Decide:** whether public holidays come from a library or a short list in the code.

**Done when:** tests cover the 2027 table, the February example and the "7 out of 9" days-off example in `SPEC.md`, plus a late evening in Toronto when it's already tomorrow in UTC.

### 4. Database and API

**Build:** the two version 1 tables, created by a migration, and API routes to read a month, change a day and change settings.

**Learn:** migrations, database constraints, checking input before saving it, and separate local and live databases.

**Watch for:** the rules in `rules/` trust what they're given. The API must refuse impossible dates, weekends in the weekly plan, and confirming a day that hasn't happened yet.

**Done when:** tests show that valid changes are saved and invalid ones are rejected with a clear message.

### 5. The month page

**Build:** a short first-time form for the weekly plan and start date, the calendar, the headline, and tapping a day to confirm it, skip it, add it or mark it as a day off. It should be comfortable to use on a phone.

**Learn:** the full path of a tap: page, API, database and back. Also what the page should show while saving, and when saving fails.

**Decide:** which ready-made component set to use. The starting suggestion is shadcn/ui.

**Watch for:** moving a public holiday to another day takes two changes (see "Public holidays" in `SPEC.md`). Make that easy to do and to undo.

**Going live:** the live database doesn't exist yet, because piece 4 was only run on the PC. Ask the owner, then do these in order:

1. Create it in eastern North America, which can't be changed later: `npx cf d1 create --name onpace --primary-location-hint enam`
2. Run the migration on it, using the ID from step 1: `npx cf d1 migrations apply <database ID>`
3. Deploy. The app should find the database by its name. Check that it didn't create a second one: `npx cf d1 list`

**Done when:** a day confirmed on the phone appears on the PC after a refresh. **Start using it for real from here.**

### 6. Catching up and settings

**Build:** the "Were you in on Monday?" questions, a way to mark several days off at once, and a settings page for the weekly plan, the target days and the start date.

**Learn:** how to make a correction cheap, and what should happen to old data when a setting changes.

**Done when:** a week of unanswered days can be cleared in a few taps, and changing the plan leaves answered days alone.

### 7. Automatic tests and deployment

**Build:** every push to GitHub runs the tests, and a push to the main branch updates the database and the live app if they pass.

**Learn:** what a deployment pipeline does, how it stores secrets, the order of database and app updates, and how to undo a bad release.

**Decide:** GitHub Actions or Cloudflare's own build service.

**The owner needs to:** add a limited Cloudflare access token to the GitHub repo's secrets, if GitHub Actions is chosen.

**Done when:** a failing test stops a release, and going back to the previous version has been tried once.

### 8. Export, phone icon and setup guide

**Build:** a button that downloads all the data, a home screen icon on the phone, and a README. The README has a diagram, screenshots that use made-up data, and steps for setting up your own copy. Add a licence so others know they can use the code.

**Learn:** the difference between a backup and an undo, how to test that a backup can really be restored, and how to write instructions for someone who wasn't there when it was built.

**Decide:** whether to add an automatic backup, since Cloudflare's free plan can only go back 7 days.

**Watch for:** GitHub's logs of past releases become public along with the repo, and they show the live app's address. The login still protects it, but the old runs can be deleted first.

**Done when:** an export has been restored into an empty local database, and following the README from a fresh download produces a working second copy without changing any code.

**Not tested:** the README's online steps were only tried without uploading anything, because a second copy needs a second Cloudflare account.

---

## Polish

These come before any new tracker, because each tracker will copy what the first one does.

### 9. A proper PC layout

**Build:** a layout for wide screens. The phone keeps the one it has.

- **Month page:** two columns, with the headline, questions and buttons on the left and a larger calendar on the right.
- **Day choices:** a small box next to the clicked day, instead of a panel from the bottom. "Several days off" becomes a window in the middle of the screen.
- **Settings:** grouped into "Target and plan", "Tracking" and "Your data", so it's clear what "Save" covers.
- **Mouse and keyboard:** highlight what the mouse points at, and change month with the arrow keys.

**Learn:** how one page adapts to different screens, and why the PC and phone share the same code instead of having two versions.

**Decided:** two columns, not one wider column, because the calendar would still end up below the questions.

**Done when:** a normal month fits on a laptop screen without scrolling, everything works with only a keyboard, and the phone layout hasn't changed.

### 10. Look and feel

**Build:**

- **Dark mode** that follows the device's setting.
- **A clearer headline:** the result, such as "Short by 4", in large text with the counts below it.
- **Some colour and character,** starting from the green in the icon.
- **A smoother, lighter app.** Measure first on a real phone, then fix what is slow. Things to try:
  - Remove the blur behind the day panel, in `src/components/ui/drawer.tsx`. In Firefox on a phone, the panel felt less smooth than on the PC.
  - Load the months before and after in advance, so that changing month feels instant.
  - Send less code to the phone, for example by loading the settings page only when it's opened.
  - Turn off animations when the device asks for less motion.

**Learn:** how to measure whether an app is slow and where the time goes, instead of guessing.

**Watch for:** the calendar's colours are written for a light page only. Speed must not come from showing a change before it's stored (decision 21).

**Decided:** dark mode follows the device. A choice for each device was added after trying it (decision 36).

**Done when:** both devices look right and are easy to read in light and dark, and measurements from before and after show the phone got faster or smoother.

**Not measured:** speed on a real phone. The before and after numbers in decision 34 come from a simulated one, and the owner tries the phone by hand instead.

### 11. Motivation

**Build:** something that makes reaching the target feel good. Ideas to choose from:

- **A month streak:** how many months in a row met the target.
- **A year view:** twelve small rings that fill up like the one in the icon, one for each month.
- **A moment to celebrate** when a month's target is met.
- **The next step:** "2 more days and December is done", instead of only a count.
- **Milestones,** such as the first full month, or 50 office days.

**Learn:** how rewards change behaviour, and how they can push it the wrong way.

**Decided:** the next step, the month streak and milestones (decisions 39 and 40). The year view and the celebration weren't built. The year view would be nearly empty before mid-2027.

**Watch for:**

- Only confirmed days count, so a reward never gives a reason to log a day that didn't happen.
- Streaks count months, not days. A day off lowers the target, so a vacation or sick day must never break one.
- The first month usually looks short because tracking started partway through, so it shouldn't count as a miss.
- A missed month is shown plainly, without blame.
- Streaks and milestones are worked out from what's stored, and never saved (decision 7).

**Done when:** the chosen ideas are on the month page, tests cover the streak rules, and a vacation month doesn't break a streak.

**Not tested on a real phone:** the page was checked in Firefox on the PC, at the size of a phone.

---

## Later

Start one of these only when the tracker before it is in regular use. Before building, agree on the details and update `SPEC.md`.

### 12. Stretching and reading

**Build:** a daily tap for each, and a simple view of recent weeks.

**Learn:** adding a feature to a live database without disturbing what's there.

**Decided:** only days when a habit was done are stored, and one tap logs while another undoes (decisions 42 to 45). Each habit can have a weekly goal, with a streak and milestones (decision 46). The calendar shows the habits, and a full day was jade or lavender jade (decisions 47 to 49, and now decision 70).

**Done when:** both can be logged from the first screen in one tap each.

**Not tested on a real phone:** the page was checked in Firefox on the PC, at the size of a phone.

### 13. Weight trend

**Build:** weight entry and a trend chart.

**Learn:** separating a trend from daily noise, and how the choice of average changes the story.

**Decided:** weight has its own page, the trend is a running average that allows for gaps, weights are stored in grams, and the chart is our own (decisions 50 to 54). The planned import from Hevy was dropped (decision 55).

**Watch for:** the work is on the `weight-trend` branch, because a push to `main` puts it online. Pushing the branch only runs the tests.

**Done when:** the chart shows both the entries and the trend, and gaps between entries don't break it.

**Not tested on a real phone:** the page was checked in Firefox on the PC, at the size of a phone.

### 13b. A bar to move between screens

**Build:** a bar with Month, Weight and Settings, at the bottom on a phone and down the left side on a PC. It replaces the "Weight" and "Settings" buttons on the month page. Build it on the `weight-trend` branch, so that both go live together.

**Learn:** the difference between a place and an action, and how the browser's history decides what "back" does.

**Decided:** a bar, not more buttons or a menu. Gym will be a fourth screen, which the row of buttons has no room for on a phone, and a menu hides the screens behind an extra tap. "Several days off" stays on the month page, because it's an action and not a place. No routing library is needed (decision 37). Changes in the settings that aren't saved are kept, with a dot on "Settings" (decisions 56 and 57). On a PC, the bar can be hidden (decision 58).

**Watch for:**

- The bar takes about 56 pixels on a phone, where the month page only just fits.
- The phone's back button must still return to the month, and leave OnPace from there.
- Leaving the settings loses changes that aren't saved, which is easier to do by accident with a bar.
- The bar must not cover the panels, or sit under the phone's own bar at the bottom.
- The README's screenshots show the old buttons.

**Done when:** every screen is one tap from any other on both devices, and the back button works as before.

**Found on a real phone:** the bar moved while scrolling, and a screen could open partway down. Neither happens in Firefox on the PC, because its address bar doesn't slide. The first fix, tried on an emulated phone, still let the bar be pushed up on the Weight screen, and left too much space under the bar and the panels. Both are corrected (decision 59), and the owner's phone still has to confirm it.

### 14. The gym

**Build:** a "Gym" button beside stretching and reading, with a weekly goal, a mark in the calendar and a part in the full day.

**Learn:** changing a rule inside a live database without losing what's stored, and when an import isn't worth it.

**Decided:** the gym is a third habit logged with a tap (decision 61). It was first built as an import of Hevy's CSV file with its own screen, and that was dropped after trying it. A full day needs each habit only until its goal for the week is met (decision 62). The gym is a purple line on a phone and a dumbbell on a PC (decision 63).

**Released** on 2026-12-29, from the `gym-sessions` branch (decision 60). Migration 8 built the two habit tables again on the live database.

**Done when:** the gym can be logged from the first screen in one tap, and everything logged before the migration is still there after it.

**Not tested on a real phone:** the page was checked in Firefox on the PC, at the size of a phone.

### 15. Is my routine working?

**Build:** weight trend and gym days on one page.

**Learn:** why two things moving together doesn't prove that one caused the other.

**Decided:** built early on a branch (decision 65). The owner chooses which way the weight should go (decision 66), the answer looks only at full weeks and has a "Can't tell" (decision 67), and it's in a box on the Weight page (decision 68). A PC shows every habit as an icon (decision 69), and a full day is a piece of sky (decision 70), which opens with a short animation (decision 71).

**Watch for:** the work is on the `routine-check` branch. Merging it into `main` runs migration 9 on the live database, which only adds a column.

**Done when:** the page answers the question in one sentence, and says so when there isn't enough data yet.

**Check in late February 2027:** it was built with made-up data only. Once there are eight weeks of real data, see whether the answer sounds right, above all the 0.5 kg and "more than half of the weeks".

**Not tested on a real phone:** the page was checked in Firefox on the PC, at the size of a phone.

### 16. Final review

**Start:** from about January 19, 2027, after three weeks of real use. Before that, a review would miss what real use turns up. If a chat reaches this piece earlier, say so and ask the owner first.

**Build:** no new features. Go through the whole app, not only the latest changes:

1. **Code and security:** a full review at the highest effort, with extra care for the login, the backup and the migrations. The owner picks the model and effort when starting the chat.
2. **Tests for the page:** the rules, the API and the login have tests, but the screens don't. Cover at least logging a habit, answering a day, changing a setting, a save that fails, and when a new full day plays its animation. The tool for it is a new dependency, so the owner chooses it.
3. **A practice run:** restore a backup into the copy on this PC, and undo a release on the live app. The owner agrees to each step on the live app first.
4. **Documents:** check `SPEC.md`, `README.md` and `CLAUDE.md` against what the app does, and set up a copy by following the README.

Also ask what was annoying or wrong in the first weeks, on the phone above all.

**Learn:** what tests, reviews and practice runs each catch that the others miss.

**Finished December 29, 2026, on the `final-review` branch.** The owner asked for the review early, before three weeks of real use.

- *Done, finding problems:* the whole app was reviewed. The login, the backups and the migrations held up.
- *Done, fixing them:* a page left open overnight or into a new month (decision 74), settings changed on two devices, a save on a dead connection, larger text, rules without a test, and a start date in the past (decision 73). On a PC, the settings fill both columns.
- *Left out by the owner (decision 76):* tests for the screens, undoing a release for practice, following the README from start to finish, and the yearly checklist. Backups from every earlier version were restored into test copies.

**Not tested on a real phone or in the live app:** the fixes were checked in Firefox on the PC.

**Done when:** everything serious that was found is fixed, or written down with a reason to leave it.

---

## Ideas for later

Add ideas here so they don't grow the current piece.

- Confirm office days automatically from an Android automation app

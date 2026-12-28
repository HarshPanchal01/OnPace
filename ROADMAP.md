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
- [ ] 7. Automatic tests and deployment
- [ ] 8. Export, phone icon and setup guide

**Later**

- [ ] 9. Stretching and reading
- [ ] 10. Weight trend
- [ ] 11. Gym sessions from Hevy
- [ ] 12. Is my routine working?
- [ ] 13. Reminders, if still wanted

---

## Version 1

### 1. An empty app, live online

**Build:** a React page and a small API in one project. It runs on the PC and at a public web address, and the page shows a message that comes from the API.

**Learn:** what "serverless" means, how one project serves both the page and the API, and how local and live versions differ.

**Harsh needs to:** create a free Cloudflare account, create the GitHub repo, and approve the Cloudflare login on the PC.

**Watch for:** this folder already contains the project documents, so the setup tool must not overwrite them.

**Done when:** the page loads on a phone, and the commands are listed in `CLAUDE.md`.

### 2. Login

**Build:** Cloudflare Access in front of the whole app, allowing one email address. The API also checks that each request really came through the login.

**Learn:** the difference between proving who you are and being allowed in, what a signed token is, and why the API checks again instead of trusting the front door.

**Watch for:** the live address also answers over plain `http`, without switching to `https`. Check that the login covers both.

**Harsh needs to:** turn on Cloudflare's Zero Trust plan and choose a sign-in method. It may ask for a payment card.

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

**Going live:** the live database doesn't exist yet, because piece 4 was only run on the PC. Ask Harsh, then do these in order:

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

**Harsh needs to:** add a limited Cloudflare access token to the GitHub repo's secrets, if GitHub Actions is chosen.

**Done when:** a failing test stops a release, and going back to the previous version has been tried once.

**Where it stands:** the workflow and the database step are written and were tried on the PC, but GitHub hasn't run them yet. Next:

1. Harsh adds `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the GitHub repo's secrets.
2. Push to `main`, then check that the release passes and the app still works on the phone.
3. Push a test that fails, check that nothing is deployed, then undo it.
4. Roll back to the previous version in Cloudflare's dashboard, check the app, then return to the newest version.

### 8. Export, phone icon and setup guide

**Build:** a button that downloads all the data, a home screen icon on the phone, and a README. The README has a diagram, screenshots that use made-up data, and steps for setting up your own copy. Add a licence so others know they can use the code.

**Learn:** the difference between a backup and an undo, how to test that a backup can really be restored, and how to write instructions for someone who wasn't there when it was built.

**Decide:** whether to add an automatic backup, since Cloudflare's free plan can only go back 7 days.

**Done when:** an export has been restored into an empty local database, and following the README from a fresh download produces a working second copy without changing any code.

---

## Later

Start one of these only when the tracker before it is in regular use. Before building, agree on the details and update `SPEC.md`.

### 9. Stretching and reading

**Build:** a daily tap for each, and a simple view of recent weeks.

**Learn:** adding a feature to a live database without disturbing what's there.

**Done when:** both can be logged from the first screen in one tap each.

### 10. Weight trend

**Build:** weight entry, a trend chart, and an import of weights already logged in Hevy.

**Learn:** separating a trend from daily noise, and how the choice of average changes the story.

**Done when:** the chart shows both the entries and the trend, and gaps between entries don't break it.

### 11. Gym sessions from Hevy

**Build:** a page to upload Hevy's CSV export, and sessions per week compared with the plan.

**Learn:** handling a file you don't control, and making an import safe to repeat.

**Done when:** uploading the same file twice changes nothing the second time.

### 12. Is my routine working?

**Build:** weight trend and gym consistency on one page.

**Learn:** why two things moving together doesn't prove that one caused the other.

**Done when:** the page answers the question in one sentence, and says so when there isn't enough data yet.

### 13. Reminders, if still wanted

**Build:** a phone notification for days that need an answer.

**Learn:** scheduled jobs and how web notifications reach a phone.

**Done when:** a reminder arrives only when there's something to do.

---

## Ideas for later

Add ideas here so they don't grow the current piece.

- Confirm office days automatically from an Android automation app
- Turn the login checks (forged, expired and wrong-email tokens) into automatic tests, now that piece 3 has set up testing
- Make the day panel slide more smoothly on a phone. In Firefox on a phone it felt less smooth than on the PC. First thing to try: remove the blur behind the panel, in `src/components/ui/drawer.tsx`

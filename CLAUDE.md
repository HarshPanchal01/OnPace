# OnPace

OnPace is a private web app for one person that answers "am I on pace this month?" Version 1 tracks office days against a monthly target. Stretching, reading and the gym are logged with a tap, and weight has its own page. Anyone else who wants it runs their own copy, so there are no user accounts inside the app.

Claude writes most of the code. The owner makes the decisions and should be able to explain how the system works and why it was built this way.

## Project documents

- `ROADMAP.md`: the work, split into pieces, and what's done
- `SPEC.md`: what the app does and the rules it follows
- `DECISIONS.md`: what was decided, and why
- `README.md`: for other people: what OnPace is and how to set up a copy. Keep its steps and screenshots (`docs/`) up to date

## Working with the owner

- **Explain why before any significant choice.** Give the options, the trade-offs and a recommendation in plain language, then wait for a decision. A choice is significant if it is hard to undo, adds a service or major dependency, costs money, or affects stored data, login or how the app is used. Make smaller choices yourself and mention them in the summary.
- **Don't reopen settled decisions** in `DECISIONS.md` unless something new has come up. If it has, say what changed.
- **Do one piece per chat.** Don't start the next piece, even if there's room.
- **Teach the system, not the syntax.** Focus on how data moves, how login protects it, how changes reach the live app, and what happens when something fails. Keep explanations of UI code short.
- **The owner commits and pushes.** Say when the work is at a good point to commit, and suggest a message.

## Starting a piece

1. Read `ROADMAP.md`, then the parts of `SPEC.md` and `DECISIONS.md` that the piece touches.
2. Compare the progress list with the code and `git log`. If they disagree, trust the code and say so.
3. Say in a few lines which piece is next, what it will add, and what the owner needs to do.

## Finishing a piece

1. Run the tests and try the change in the running app. Report anything that failed or wasn't checked.
2. Update the progress list in `ROADMAP.md`, record new decisions in `DECISIONS.md`, and correct `SPEC.md` if behaviour changed.
3. End with a short summary:
   - **What was built**
   - **Why it was built this way**
   - **One question** to check the owner understood it. Wait for the answer, then fill in anything that was missed.

If a piece has to stop halfway, add a short note under it in `ROADMAP.md` saying what's done and what's next.

## Technical rules

- **Store facts and calculate the rest.** Targets, totals and forecasts are never saved.
- **Keep the date and target rules in plain functions**, with no database, network or UI code in them. Write tests for every rule.
- **Treat a day as a `YYYY-MM-DD` date in Toronto time.** Cloudflare's servers run on UTC, so in the evening their "today" is already tomorrow.
- **Change the database only through migrations.** Never edit a migration that has run on the live database; add a new one.
- **Every migration must work with the version already live.** Add first, and remove in a later release, so that a release can be undone (decision 27).
- **Keep personal values out of the code.** The allowed email, account IDs, weekly plan and start date belong in settings or Cloudflare configuration, so that someone else can run a copy without editing code.
- **Every page and API route stays behind the login.**
- **Ask before** deploying, or changing the live database or Cloudflare settings. A push to `main` does both.
- **Check the current Cloudflare docs** before using a Cloudflare feature or command, because they change often.

## Keep the repo safe to publish

- No secrets, real tracking data or exported files. Use made-up data in tests and screenshots.
- No personal names in the notes and project documents. Write "the owner" instead. The licence and the repo's address are fine.
- No employer name, workplace policy, or details of when the owner is away from home. Call the rule "a monthly office target".

## Stack

React, TypeScript and Tailwind for the pages. Hono on Cloudflare Workers for the API. Cloudflare D1 (SQLite) for the database. Cloudflare Access for the login. Vite builds the app, and `cf` deploys it.

## Commands

Run `npm install` once after a fresh download. Node 22.19 or newer is needed.

| Command | What it does |
|---|---|
| `npm run dev` | Runs new migrations on this PC's database, then runs the page and API here and updates as files change |
| `npm test` | Runs the tests for the rules, the API, the login and the page's requests |
| `npm run migrate:local` | Creates or updates the database on this PC. Only needed after adding a migration while `npm run dev` is running |
| `npm run typecheck` | Creates the types for the Cloudflare settings, then checks the page, the API and the rules |
| `npm run build` | Checks the types and builds the live version into `.cloudflare/` |
| `npm run preview` | Runs the built version on this PC. Run `build` first. The API refuses every request here, because there is no login on this PC |
| `npm run migrate:live` | Runs new migrations on the live database. **Ask the owner first.** With `-- --check` it only shows what would run |
| `npm run deploy` | Builds, then puts the app online. Only needed if GitHub can't do it. **Ask the owner first** |

`cf` is Cloudflare's command-line tool, and its settings are in `cloudflare.config.ts`. To run it directly, use `DO_NOT_TRACK=1 npx cf ...`, which turns off its usage reporting. Sign in with only the access a deploy needs: `npx cf auth login --scopes account:read user:read workers_scripts:write d1:write`.

The login needs three settings, stored as secrets on the live Worker: `ACCESS_TEAM_DOMAIN` (starting with `https://`, with no slash at the end), `ACCESS_AUD` and `ALLOWED_EMAIL`. `npm run dev` skips the login check, and the live build doesn't contain that skip.

`npm run dev` prints every API request, what was sent and the answer (`worker/log.ts`). The live build leaves that out. The database on this PC is an SQLite file in `.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/`, which git ignores. While `npm run dev` is running, browse it at `/cdn-cgi/local/explorer/` on the same address.

The office-day rules and their tests are in `rules/`. The API is in `worker/`, and only `worker/store.ts` talks to the database. Its tests run in Cloudflare's own runtime with a temporary database. `worker/api.test.ts` skips the login check, and `worker/login.test.ts` tests it with keys of its own. `src/api.test.ts` tests how the page handles a slow or lost connection. The screens have no automatic tests (decision 76), so check a change to them in a browser.

A backup must hold everything that's stored. When a migration adds a table or column, add it to `rules/backup.ts`, the backup routes and `checkBackup`, and raise `BACKUP_VERSION`. Files from earlier versions must still restore. A test in `worker/api.test.ts` fails if a new column is forgotten.

The page is in `src/`. `src/App.tsx` holds what the page knows, except for the habits, which are in `src/useHabits.ts`, and weight, which is in `src/useWeights.ts`. It also keeps settings that aren't saved yet. `src/ScreenBar.tsx` is the bar between screens, and a new screen is added there. `src/useScreen.ts` holds which one is open, and how far down each was scrolled. `src/useRefresh.ts` loads a screen again when it comes back into view or a new day starts. Only `src/api.ts` talks to the API. The phone and the PC share this code: `lg:` styles are for wide screens, and `src/Panel.tsx` turns a panel into a drawer, box or window. Colours are named for their job in `src/index.css`, each with a light and a dark value, so use those names instead of Tailwind's own colours. `index.html` chooses light or dark before the page is drawn. If `--background` changes, change the colours there too. The skies of a full day are the pictures in `src/skies/`, and the shade that keeps the words on them readable is at the end of `src/index.css`. `src/useNewFullDays.ts` decides when a new full day plays its animation. The files in `src/components/ui/` come from shadcn/ui. Add another with `npx shadcn@latest add <name>`. The icons and the web app manifest are in `public/`. `icon.svg` is the original, so redraw the PNG files if it changes. `favicon.svg` is the version for the browser's tab, with rounded corners.

GitHub runs `.github/workflows/release.yml` on every push. It tests and builds, and on `main` it then runs new migrations and deploys. It needs two secrets in the GitHub repo: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The token is an account API token with **Editor** on the `onpace` Worker only, and **D1: Edit** on the account. If it expires, releases fail until it's replaced, but the live app keeps running.

To undo a release, open the Worker's Deployments page in Cloudflare's dashboard and roll back to the earlier version. Each version's tag is the commit it came from. Then undo the change in git too, or the next push to `main` releases it again. The database isn't rolled back.

Create a migration with `npx cf d1 migrations create <name>`. The release runs it on the live database before deploying the code that needs it. Without `--local`, `cf d1` commands change the live database, so **ask the owner first**.

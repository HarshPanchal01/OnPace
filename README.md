# OnPace

A small private web app that answers one question: **am I on pace this month?**

You choose which weekdays set your monthly office target and which days you usually go in. OnPace fills in the plan, you confirm each day, and it tells you early if you're going to fall short. It also says what to do next, and keeps a streak of the months that met their target.

It also logs three habits, stretching, reading and the gym, with one tap each. Give them a weekly goal and it keeps a streak of the weeks that met it. The calendar marks what you did, and a day that did everything your goals still needed turns into a small piece of sky.

Weight has its own page, with a chart that shows the trend behind the daily ups and downs. Say which way you want your weight to go, and it compares that with your gym days and tells you in one sentence whether your routine is working.

| The month | One day | Weight |
|---|---|---|
| <img src="docs/month.png" width="300" alt="A month calendar with the headline: 12 done, 2 planned, target 14, on pace. Below it are a 5-month streak, 50 office days, and buttons for stretching, reading and the gym"> | <img src="docs/day.png" width="300" alt="A panel with the choices for one planned day"> | <img src="docs/weight.png" width="300" alt="The weight page: the trend in large text, a box that says the routine is working so far, a form for one weight, and buttons for how far back the chart goes"> |

On a PC, the calendar sits beside the headline, the bar moves to the left, and a day's choices open next to it:

<img src="docs/pc.png" width="700" alt="The month on a wide screen, with a box of choices next to one planned day">

The weight page has the chart of each weight and its trend, with every entry below it:

<img src="docs/weight-pc.png" width="700" alt="The weight page on a wide screen: three months of weights as dots with a trend line going slowly down, a box that says the routine is working so far, and a list of entries">

Settings holds your weekdays, start date and weekly goals. It's also where you download your data or restore it from a file:

<img src="docs/settings-pc.png" width="700" alt="The settings page on a wide screen: the days that set the target, the usual office days, the first day of tracking, habit goals, light or dark, and the buttons for downloading and restoring data">

It also has a dark mode, which follows your device unless you choose otherwise. In the dark, a full day is a piece of night sky:

| The month | One day | Weight |
|---|---|---|
| <img src="docs/month-dark.png" width="300" alt="The same month in dark mode, where full days show a dark sky with stars"> | <img src="docs/day-dark.png" width="300" alt="The choices for one planned day in dark mode"> | <img src="docs/weight-dark.png" width="300" alt="The weight page in dark mode"> |

<img src="docs/pc-dark.png" width="700" alt="The month on a wide screen in dark mode">

<img src="docs/weight-pc-dark.png" width="700" alt="The weight page and its chart on a wide screen in dark mode">

<img src="docs/settings-pc-dark.png" width="700" alt="The settings page on a wide screen in dark mode">

The data in these screenshots is made up.

Each copy has one user. To use OnPace, you set up your own copy in your own Cloudflare account, and nobody else can see your data. It's designed to fit Cloudflare's free plan.

## How it works

```mermaid
flowchart LR
    you["Phone or PC"] --> access["Cloudflare Access<br>asks you to sign in"]
    subgraph worker["Your Cloudflare Worker"]
        page["Page<br>(React)"]
        api["API<br>(Hono)"]
    end
    access --> page
    access --> api
    api -- "checks the sign-in again" --> rules["Office-day rules"]
    api --> db[("D1 database")]
    push["Push to GitHub"] -- "test, update the database, deploy" --> worker
```

- **Only facts are stored:** your answers, days off, habits, goals, weights, plans and start date. Targets, totals, streaks and trends are worked out each time.
- **The sign-in is checked twice.** Cloudflare Access stops strangers, and the API checks the signed token itself, so one wrong setting doesn't open your data.
- **"Today" is the date in Toronto**, whatever time zone the server uses.

[SPEC.md](SPEC.md) has the exact rules, and [DECISIONS.md](DECISIONS.md) explains why it was built this way.

## Try it on your computer

You need [Node.js](https://nodejs.org) 22.19 or newer and git, on Linux, macOS, or Windows with WSL.

```sh
git clone https://github.com/HarshPanchal01/OnPace.git
cd OnPace
npm install
npm run dev
```

Open the address it prints. There's no login here, and the data stays on your computer.

## Set up your own copy online

> [!WARNING]
> Use a Cloudflare account that doesn't already have a Worker or database called `onpace`. Deploying a second copy to the same account replaces the first one and uses its data.

Cloudflare changes its dashboard often, so some names below may differ slightly.

### 1. Prepare your accounts

1. Fork this repo on GitHub, then clone your fork and run `npm install` in it.
2. Create a [Cloudflare account](https://dash.cloudflare.com/sign-up) and turn on two-factor sign-in. This account will protect your data.
3. In Cloudflare's dashboard, open **Zero Trust**, choose a team name and pick the **Free** plan. It asks for payment details but doesn't charge you.

### 2. Create the database

Sign in with only the access that's needed, then create the database:

```sh
npx cf auth login --scopes account:read user:read workers_scripts:write d1:write
npx cf d1 create --name onpace --primary-location-hint enam
npm run migrate:live
```

`enam` is eastern North America, and the location can't be changed later. The other choices are `wnam`, `weur`, `eeur`, `apac` and `oc`.

### 3. Put the app online

Create a file called `.env.setup` in the project folder. Git ignores it. Use your own team name, and the email address of your Cloudflare account:

```sh
ACCESS_TEAM_DOMAIN=https://your-team-name.cloudflareaccess.com
ALLOWED_EMAIL=you@example.com
ACCESS_AUD=not-known-yet
```

There must be no slash at the end of the first line. Then deploy:

```sh
npm run deploy -- --secrets-file .env.setup
```

It prints your app's address, ending in `workers.dev`. The page opens, but the API refuses everyone until the next step is done.

### 4. Turn on the login

1. In the dashboard, open **Workers & Pages**, then `onpace`, then the **Access** tab. Choose **Protect this Worker behind Access**, with **All traffic** and **Cloudflare account**.
2. Open **Zero Trust > Access controls > Applications** and edit the new application. Change its policy so that it also requires your email address. A session of one month avoids signing in every day.
3. In the same place, under **Additional settings**, copy the **Application Audience (AUD) Tag**.
4. Put it after `ACCESS_AUD=` in `.env.setup`, and run `npm run deploy -- --secrets-file .env.setup` again.
5. Delete `.env.setup`. Cloudflare keeps the values, and later deploys leave them alone.

**Check it:** open your address in a private window. You should see a login instead of the app, both at the address itself and with `/api/settings` added to the end. Then sign in, and OnPace asks for your target days, usual days and start date.

### 5. Release automatically (optional)

With this, every push to `main` is tested and then put online.

1. In Cloudflare, open **Manage account > Account API tokens** and create a token with only **Editor** on the `onpace` Worker, and **D1: Edit** on the account.
2. In your fork on GitHub, open **Settings > Secrets and variables > Actions**. Add the token as `CLOUDFLARE_API_TOKEN`, and your account ID as `CLOUDFLARE_ACCOUNT_ID`.
3. Open the fork's **Actions** tab and turn workflows on. GitHub keeps them off in new forks.

If your repo is public, so are its release logs, and they show your app's address. The login still protects it.

Without this step, run `npm run migrate:live` and then `npm run deploy` after each update.

### 6. Add it to your phone

Open your address on the phone, sign in, and choose **Add to Home screen** in the browser's menu. On an iPhone it's in the Share menu.

## Back up and restore

**Settings > Download my data** saves everything as one file, and OnPace reminds you when the last one is over a month old. Keep the file somewhere other than Cloudflare.

To restore it, choose **Settings > Restore from a file**. The file replaces everything in the app, so OnPace first shows a comparison and downloads what's there now. A new copy can also restore a file on its first screen.

For a recent mistake, Cloudflare can also take the database back to any minute in the last 7 days on the free plan. See [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).

## Outside Ontario

Public holidays and the time zone are the two things you'd change in the code. The holidays are in `rules/holidays.ts` and the time zone is in `rules/dates.ts`. Their tests expect Ontario, so they need changing too.

## Licence

[MIT](LICENSE)

# OnPace: specification

## Purpose

OnPace answers one question: **am I on pace this month?**

Each copy has one user, who logs in from a phone or a PC and sees the same data on both. Logging something should take a few seconds.

Anyone else who wants to use OnPace sets up their own copy, with their own Cloudflare account, database and login. Copies share nothing.

## Version 1: office days

### What it does

- Shows a month view of planned and confirmed office days. Tapping a day opens a panel with the choices that make sense for it.
- Shows a headline such as "7 done, 5 planned, target 12: on pace".
- Asks about past days that were planned but never answered, such as "Were you in on Monday?"
- Lets the weekly plan be changed.
- Lets any weekday be marked as a day off, which can lower the month's target.
- Downloads all the data as a file.
- Requires a login that only the owner can pass.

### The target

The target is **the number of Tuesdays, Wednesdays and Thursdays in the month, minus any of those that are days off**.

- A day off is vacation, a sick day, a business event or a public holiday. The app records that it was a day off, but not the reason.
- A day off on a Monday or Friday doesn't lower the target.
- A day off never counts as done. For example, if the target is 12 and three of those days are taken off, the target becomes 9. Seven days in the office is then 7 out of 9, not 10 out of 12.
- Any day spent in the office counts towards the target, not only those three. That includes a weekend day if it's entered by hand, but the app never plans weekends on its own.

### The plan

The weekly plan is a set of weekdays, such as Monday, Wednesday and Friday. The app fills those days in as planned, except on days off. Public holidays are marked as days off automatically. Single days can be added or skipped, so moving a day means skipping one and adding another.

### Public holidays

The app works out these holidays for any year: New Year's Day, Family Day, Good Friday, Victoria Day, Canada Day, the Civic Holiday, Labour Day, Thanksgiving, Christmas Day and Boxing Day.

- A holiday on a weekend moves to the next weekday that isn't already a holiday.
- **The owner's own entry always wins.** A holiday that is added, confirmed or skipped by hand becomes a normal working day, so it counts towards the target again.
- To move a holiday, change both days. If Canada Day is given on Friday, July 2, 2027 instead of Thursday, July 1, mark the Friday as a day off and add or skip the Thursday. July's target is then 13 instead of 12.
- To add an extra holiday, mark that day as a day off.

### The state of a day

| State | Meaning | Counts as |
|---|---|---|
| Planned | Today or later, from the weekly plan or added by hand | Planned |
| Needs an answer | A planned day that has passed with no answer | Nothing, until answered |
| Confirmed | "I was in" | Done |
| Skipped | "I'm not going" or "I wasn't in", on a normal working day | Nothing |
| Not planned | Not in the plan, or before the start date, with no entry | Nothing |
| Day off | Vacation, sick day, business event or public holiday | Nothing, but lowers the target by 1 on a Tuesday, Wednesday or Thursday |

Only confirmed days count as done. Forgetting to answer must never raise the total.

### The headline

| Result | When |
|---|---|
| Target met | Done is at least the target |
| On pace | Done plus planned is at least the target |
| Short by N | Done plus planned is N below the target |

If any days need an answer, the headline says how many, because they could change the result. For example, "0 done, 10 planned, target 12: short by 2. 1 day needs an answer".

### Rules for dates

- "Today" is the current date in Toronto, whatever time zone the server uses.
- Tracking has a start date. Earlier days are never planned or asked about. The target still covers the whole month, so starting partway through makes the first month look short.
- Changing the weekly plan never changes a day that has been confirmed, skipped, added by hand or marked as a day off.

### Example: February 2027 with a Monday, Wednesday and Friday plan

- Target: 12 (four Tuesdays, four Wednesdays, four Thursdays)
- Planned: 11, because Monday, February 15 is Family Day
- Headline on February 1: "0 done, 11 planned, target 12: short by 1"

### Expected results for 2027

Use these in the tests. The planned row uses a Monday, Wednesday and Friday plan, and treats Ontario's public holidays and the Civic Holiday as days off.

| | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Target | 12 | 12 | 14 | 13 | 12 | 14 | 12 | 13 | 14 | 12 | 13 | 13 |
| Planned | 12 | 11 | 13 | 13 | 12 | 13 | 13 | 12 | 12 | 12 | 13 | 13 |

Two months have a public holiday that lowers the target: Thursday, July 1, and Tuesday, December 28. Christmas and Boxing Day fall on a weekend in 2027, so the table uses December 27 and 28 as the days off.

### Not in version 1

Stretching, reading, weight, gym sessions, charts, reminders and automatic location detection.

Several people sharing one copy isn't planned for any version.

### Version 1 is finished when

It has been used on both a phone and a PC to track one full month.

## Stored data

| Table | One row per | Holds |
|---|---|---|
| `office_days` | date | Added by hand, confirmed, skipped or day off |
| `settings` | copy of OnPace, so one row at most | Weekly plan, tracking start date |

Days that come from the weekly plan are calculated, so they have no row until they're answered or changed. The database itself should reject invalid data, such as two rows for one date or an unknown state.

### Changing the data

- A change appears in the calendar only once it's stored. If saving fails, the panel says why and the day keeps what is stored.
- When the sign-in has expired, the page says so and offers to sign in again.
- The page loads the month again whenever it comes back into view, so it catches up with the date and with changes from another device.
- Until a weekly plan and start date are chosen, the app says it isn't set up yet. It never guesses them.
- Undoing an answer deletes that day's row, so the day goes back to what the weekly plan says.
- These are refused, with a message saying why:
  - confirming a day that hasn't happened yet. Today can be confirmed.
  - adding a planned day before the start date. It can still be confirmed, because that's a fact.
  - marking a weekend as a day off.
  - an impossible date, an unknown kind of entry, or a weekend in the weekly plan.

## Later versions

These are outlines. Settle the details at the start of each piece.

- **Stretching and reading:** a daily "did I do it?" tap for each. They share one table because they store the same thing. The goal for stretching is every day.
- **Weight:** a date and a number, shown as a trend line so normal daily changes don't distract. Past entries can be imported from Hevy.
- **Gym:** sessions imported from Hevy's CSV export and compared with a weekly gym plan. Importing the same file twice must not create duplicates.
- **Is my routine working?** Weight trend and gym consistency shown together over time. It can show a pattern, but not prove a cause.
- **Reminders:** a phone notification, only if forgetting turns out to be a real problem.

## Assumptions to check

- A holiday that falls on a weekend is given on the next free weekday. A workplace may choose another day, which can be corrected by hand.
- A public holiday on a Tuesday, Wednesday or Thursday lowers the target, like any other day off. The next one is Thursday, July 1, 2027.
- Hevy exports body measurements as a CSV file on the free plan. This came from third-party guides, not from Hevy.

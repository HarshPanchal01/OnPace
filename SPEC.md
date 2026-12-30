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
- Lets the weekly plan and the target be changed, from today or a later day.
- Lets any weekday be marked as a day off, which can lower the month's target. Several days can be marked at once.
- Downloads all the data as a file, which can be restored later.
- Requires a login that only the owner can pass.

### The target

The target is **the number of target days in the month, minus any of those that are days off**.

The target days are weekdays chosen in the settings, and there's always at least one. The examples in this document use Tuesday, Wednesday and Thursday.

- A day off is vacation, a sick day, a business event or a public holiday. The app records that it was a day off, but not the reason.
- A day off on any other weekday, such as a Monday or Friday in these examples, doesn't lower the target.
- A day off never counts as done. For example, if the target is 12 and three of those days are taken off, the target becomes 9. Seven days in the office is then 7 out of 9, not 10 out of 12.
- Any day spent in the office counts towards the target, not only the target days. That includes a weekend day if it's entered by hand, but the app never plans weekends on its own.

### The plan

The weekly plan is a set of weekdays, such as Monday, Wednesday and Friday. The app fills those days in as planned, except on days off. Public holidays are marked as days off automatically. Single days can be added or skipped, so moving a day means skipping one and adding another.

### Changing the plan or the target

- A change to the weekly plan or the target days has a "Starting from" date, today or later. Earlier days keep the plan and target days they had. The first ones apply from the start date.
- A target can change partway through a month. Each day then follows the target days in use on that day.
- Changes that haven't started are listed in the settings and can be cancelled. Making another change doesn't remove them, unless it starts on the same day. The form says when a change that is coming up will take over from the one being made.
- For example, if Monday to Thursday become both the target and the plan from March 1, 2027, March's target is 19 instead of 14, and February stays at 12.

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
| Day off | Vacation, sick day, business event or public holiday | Nothing, but lowers the target by 1 on a target day |

Only confirmed days count as done. Forgetting to answer must never raise the total.

### The headline

| Result | When |
|---|---|
| Target met | Done is at least the target |
| On pace | Done plus planned is at least the target |
| Short by N | Done plus planned is N below the target |

The result is in large text, such as "Short by 2", with the counts below it. It's amber when the month is short, and green otherwise. A ring beside it is full when the target is met: solid for done, pale for planned. Inside is the percentage of the target that's done, which goes past 100% with extra days. A screen reader gets the headline as one sentence.

If any days need an answer, the headline says how many, because they could change the result. For example, "0 done, 10 planned, target 12: short by 2. 1 day needs an answer".

### The next step

The current month has one line under the headline that says what would help most:

| When | It says |
|---|---|
| On pace | "2 more days and December is done" |
| Short, with enough free weekdays left | "Plan 2 more days to get back on pace" |
| Short, and a day in the month needs an answer | Nothing, because the answer comes first |
| Short, with too few free weekdays left | Nothing, because no plan would be enough |
| Target met, or another month | Nothing |

A free weekday is today or later, and isn't planned or a day off. A skipped day is free, because it can still be planned again.

### The streak and milestones

They're shown under the headline, and are the same whichever month is on screen. Nothing is shown until something has been reached.

The streak is the number of months in a row that met their target:

| Month | Effect on the streak |
|---|---|
| Target met, including the current month | Adds 1 |
| Current month, target not met yet | None |
| Whole month off, so the target is 0 | None |
| First month, if tracking started after its first weekday and the target wasn't met | None |
| Past month that's short, but whose unanswered days could still meet the target | None, until they're answered |
| Any other past month that's short | Ends it |

- Days off lower the target, so a vacation or sick day can't end a streak on its own.
- Milestones are 10, 25 and 50 office days, then every 50. For months on target, in a row or not, they are 1, 6 and 12, then every 12.
- Only the highest milestone of each kind is shown. The one for months is left out when the streak is at least as long.
- The page never says how far away the next milestone is, so it gives no reason to go in more than the target asks for.
- Only confirmed days count. Correcting an old day also corrects the streak and milestones.

### Catching up

- Days that need an answer are listed above the calendar, oldest first and five at a time. They come from every month since the start date, but no more than a year back.
- Each has three choices: "In", "Not in" and "Day off". A weekend day has no "Day off". Nothing is chosen in advance.
- One Save stores every chosen answer. Days without one stay in the list.

### Several days off

- A first and last day are chosen, covering up to 100 days, and the panel lists which days will change before anything is saved.
- Weekends, public holidays and confirmed days are left as they are. A public holiday that was changed to a working day becomes a day off again.
- The same panel can clear days off, for a trip that is cancelled. Those days go back to what the weekly plan says.

### Phone and PC

- The phone has one column. A window at least 1024 pixels wide has two: the headline, habits, questions and buttons on the left, and a calendar on the right that fills the rest of the window.
- On a wide screen, each kind of day has a count next to its colour in the left column. From 1280 pixels, each day also says what it is, such as "Planned" or the name of a holiday.
- A day's choices open at the bottom of the screen on a phone, and can be swiped away. On a wide screen, they open in a box next to the day.
- A bar with Month, Weight and Settings moves between the screens. It stays in view at the bottom of a phone and down the left side of a wide screen, and the current screen is marked. An open panel covers it on a phone. It isn't there until OnPace is set up.
- On a phone, only the part above the bar scrolls, so the bar and the browser's address bar stay where they are. Each screen remembers how far down it was scrolled until the page is loaded again. Choosing the current screen in the bar goes back to its top.
- On a wide screen, the menu button at the top of the bar slides it away, so that the page gets the full width. The button is an X while the bar is open, and three lines while it's hidden. It then sits beside the title, and brings the bar back. The choice is kept in the browser, so each device has its own. While the bar is hidden, the dot for unsaved settings is on this button.
- On a phone, the habits take one row and the calendar's rows are low, so that a month with five weeks fits above the bar, down to "Several days off". A sixth week, or questions about past days, can still need scrolling.
- "Several days off" and "Recent weeks" open the same way on a phone, and are a window in the middle of a wide screen.
- On a wide screen, the settings have named groups. "Save" is inside the border around "Target and plan" and "Tracking", because it covers both. A line next to "Save" says whether anything has changed. "Coming up" and "Appearance" are side by side under it, and "Habits" and "Your data" are on the right, so that both columns end at the same line.
- Changes in the settings that aren't saved are kept while another screen is open, and a dot on "Settings" in the bar shows that they're waiting. "Undo changes" drops them. Loading the page again, or restoring a file, also drops them.
- The left and right arrow keys change the month, except in a field, a row of choices or an open panel.
- Everything can be done with only a keyboard. Opening a panel doesn't select anything in it, so pressing Enter twice can't change a day.

### Look and speed

- Light or dark follows the device, unless "Appearance" in the settings says otherwise. That choice is kept in the browser, so each device has its own, and it isn't part of a backup.
- Each kind of day has its own icon as well as a colour, in both light and dark. Habits add their own colours (see "Habits in the calendar").
- The months before and after the one on screen are loaded in advance, so they appear at once. They're loaded again when shown, in case another device changed something.
- When the device asks for less motion, the animations are turned off.
- The page follows the text size set on the phone. With larger text, the habits take two rows, and choices that no longer fit move to the next line instead of being cut off. It was checked up to twice the normal size, on a phone 390 pixels wide.
- The phone's back button closes an open panel, or returns to the month from any other screen in one step. From the month, it leaves OnPace.
- The icon on the phone's home screen opens OnPace in a normal browser tab.

### Backups

- "Download my data" in the settings saves everything that's stored as one JSON file. Totals aren't in it, because they're worked out again.
- When the last download is more than 30 days old, the month page shows a reminder with the same button. Before the first download, the 30 days count from the start date.
- The day of the last download is noted only after the page has received the whole file. The app can't tell whether the browser then kept it.
- A new copy can restore a file on the setup page.
- Files from before there were habits, goals, weights, the gym or an aim for the weight still restore, without them. If it replaces data, the habits and weights stored there are removed too, and the comparison shows how many there are.
- A copy with data can restore one in the settings. The file replaces everything, and the two are never merged. The page first compares the file with what's stored, then downloads the current data, and only then offers to replace it.
- The API refuses to replace existing data unless the request asks for that.
- The whole file is checked first, and all of it is restored or none of it. If a replacement fails, the old data stays. A file from a newer version of OnPace is refused.

### Rules for dates

- "Today" is the current date in Toronto, whatever time zone the server uses.
- Tracking has a start date. Earlier days are never planned or asked about. The target still covers the whole month, so starting partway through makes the first month look short.
- Tracking can start today or later, never on a day that has passed. The start date can be moved to today or later too, but not back. The one in use stays valid once it has passed, and a restored file keeps its own.
- Changing the weekly plan never changes a day that has been confirmed, skipped, added by hand or marked as a day off. It also never changes which past days need an answer.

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

## Stretching, reading and the gym

Three habits, logged with one tap each. They don't affect the office target, streak or milestones.

- Three buttons under the headline, "Stretched", "Read" and "Gym", are always about today, whichever month is on screen. One tap logs the habit and another undoes it. A habit that's done has a check mark, and fills its button with its colour, with a clear edge: blue for stretching, red for reading, purple for the gym. "Recent weeks" uses the same colours.
- A button shows "Saving…" until the change is stored. If saving fails, it says why and goes back to what is stored.
- Each button also shows how the habit is going: "3 of 5" is three days this week with a goal of five. Without a goal, it's how many of the last 7 days. A flame means that there's a streak, and "Recent weeks" says how long it is. The narrowest phones leave out the flame.
- The calendar icon beside them opens "Recent weeks", which shows five weeks for each habit, Monday to Sunday, ending with the current week. Tapping a day logs or undoes it, for something forgotten or finished after midnight.
- Only days when it was done are stored. The app never asks about the others, and can't tell "didn't" from "forgot".
- Any day up to today can be logged, including days before the start date. Later days are refused.
- If the page was left open past midnight, the next tap loads the new day instead of saving (see "Changing the data").

### Habits in the calendar

- On a phone, a thin line at the bottom of a day shows the habits done: blue for stretching, red for reading and purple for the gym. They share the line equally. The day keeps its office colour, and each line has the same colour on every kind of day. A hairline around each, in another shade of its own colour, keeps it clear.
- On a wide screen, there's an icon in the corner of the day for each habit instead: a person for stretching, a book for reading and a dumbbell for the gym. In a narrow window, they're above each other.
- A full day did its part for each habit, and for the office if it was planned. It has a gold edge and keeps its icon, or gets a check mark if it had none. Inside is a piece of sky, green if it was in the office and lavender if not: a bright nebula in light mode, and a night sky with stars in dark mode. The piece depends on the date, so days next to each other look different, and a day looks the same every time.
- When a day becomes full while its month is on screen, the sky opens once from the middle of the day, with a few sparkles. It plays only after the change is stored, and waits until an open panel is closed. Opening the app, another month or another screen never plays it. Undoing a habit and logging it again does.
- With a mouse, the sky of a full day drifts slowly while it's pointed at, for up to 12 seconds, and then goes back.
- On a device that asks for less motion, the sky appears without the animation and doesn't drift.
- A weekend, a day off or a day that wasn't planned can be a full day. A planned day that was skipped can't, and one that's still planned or needs an answer isn't one yet.
- A day did its part for a habit if it was done that day, or if the days before it that week had already met its goal. Later days never change an earlier one.
- Without a goal, stretching and reading are needed every day, and the gym isn't needed at all.
- At least one habit must be done that day, even when every goal is met.
- For example, take goals of 7 for stretching, 5 for reading and 3 for the gym. Stretching is done every day, reading from Monday to Friday, and the gym on Monday, Wednesday and Friday. Those three days are full, and so are Saturday and Sunday. Tuesday and Thursday aren't, because the gym's goal wasn't met yet.
- A day's choices also name its habits. On a wide screen, the left column counts the days with each habit, and both kinds of full day.

### Weekly goals

- Each habit can have a goal of 1 to 7 days a week, chosen in the settings and saved at once. Tapping it again removes it. Nothing is chosen until the owner does.
- Weeks start on Monday. A new goal starts with the current week, and earlier weeks keep the goal they had.
- The streak is the number of weeks in a row that met their goal. It's shown in "Recent weeks".

| Week | Effect on the streak |
|---|---|
| Goal met, including the current week | Adds 1 |
| Current week, goal not met yet | None |
| No goal that week | None |
| The week a goal was set or changed in, if it wasn't met | None |
| Any other week that missed its goal | Ends it |

- Milestones are 10, 25 and 50 days, then every 50, counting every day the habit was ever done. "Recent weeks" shows the highest one reached.
- Correcting an old day also corrects the streak and milestone.

## Weight

Weight has its own page, opened from the bar. It doesn't affect the office target or the habits.

- One weight a day at most, typed with up to one decimal. Saving a second one replaces the first. Any day up to today is allowed, including days before the start date.
- The first visit asks for kg or lb, and nothing is guessed. The unit can be changed at any time, because weights are stored in whole grams.
- A weight must be from 20 to 400 kg, which only catches typing mistakes.
- An entry's pencil puts it in the form, to correct or remove it. After removing one, its number stays in the form, so that "Save" puts it back.
- The trend says "Up" or "Down" without a colour. Whether that's good is for "Is my routine working?" to say, over a longer time.

### The trend

- The first weight starts the trend. Each later one pulls it 10% of the way towards itself for one day, and further after a gap: about 52% after a week, and 89% after three weeks.
- For example, 80 kg and then 81 kg the next day gives a trend of 80.1. If the 81 comes three weeks later, it's 80.9.
- The trend in large text is the one on the day of the last entry, and that day is named if it isn't today. A line under it says what a trend is.
- It's compared with the trend at the last entry from at least 28 days earlier, and the date of that entry is shown. Before there is one, the page says that the change shows after four weeks.

### The chart

- Each weight is a dot, and the trend is a line. The line is dashed where more than 14 days passed between two entries, because nothing is known about that time.
- It shows 1 month, 3 months, 1 year or everything, and starts with 3 months. The list of entries below covers the same time, and has the same numbers as text.
- The scale covers at least 4 kg or 8 lb, so that ordinary daily changes don't look dramatic. It doesn't start at zero.
- Pointing at the chart or touching it shows the nearest day's weight and trend.

### Is my routine working?

A box under the trend answers this in one sentence. It appears with the first weight, and first asks which way the weight should go: down, steady or up. Nothing is guessed. The choice is saved at once, and "Aim" in the box changes it.

| Answer | When |
|---|---|
| Yes, so far | The gym was kept up, and the trend went the wanted way |
| Not yet | The gym was kept up, but the trend didn't go the wanted way |
| Can't tell | The gym wasn't kept up, so the weight says nothing about the routine |
| Not enough data yet | The gym was never logged, or fewer than 4 full weeks have a weight |
| Not enough data lately | There's no weight from the last 2 full weeks |

- It covers the last 8 full weeks at most, Monday to Sunday. This week doesn't count until it's over, so new entries change the answer only on Mondays.
- It starts later if the gym or weight was first logged later. A week in which the gym was first logged partway through is left out.
- The gym was kept up if more than half of the weeks met the goal they had. Without a goal, one gym day is enough for a week.
- The trend at the first weight is compared with the trend at the last one. A change of less than 0.5 kg is "about the same".
- For example, take a goal of 3 gym days, met in 6 of 8 weeks, and an aim of down. If the trend went from 81.0 to 80.2 kg, the answer is "Yes, so far". If it went to 80.7, it's "Not yet".
- Every "Yes" and "Not yet" comes with a line saying that this shows two things happening together, not that one caused the other.
- Changing the aim judges the same weeks again with the new one.

## Stored data

| Table | One row per | Holds |
|---|---|---|
| `office_days` | date | Added by hand, confirmed, skipped or day off |
| `weekly_plans` | change to the plan or target | The planned weekdays, the target days, and the day they start |
| `habit_days` | date and habit | A day when the owner stretched, read or went to the gym |
| `habit_goals` | habit and the week it starts | How many days a week, or 0 when the goal was removed |
| `weights` | date | A weight in whole grams |
| `settings` | copy of OnPace, so one row at most | Tracking start date, the day of the last download, the unit for weights, and which way the weight should go |

Days that come from the weekly plan are calculated, so they have no row until they're answered or changed. The database itself should reject invalid data, such as two rows for one date or an unknown state.

### Changing the data

- A change appears in the calendar only once it's stored. If saving fails, the panel says why and the day keeps what is stored.
- When the sign-in has expired, the page says so and offers to sign in again.
- A request without an answer after 15 seconds is given up, and the page says that it couldn't reach OnPace. A backup gets a minute. If the change was stored and only the answer got lost, loading again shows that.
- Every screen loads again when it comes back into view, so it catches up with the date and with changes from another device. A screen that stays in view does it within a minute of midnight.
- On the 1st, a page that was on the current month moves to the new one. A page on any other month stays there.
- Until the page shows the new day, an answer for "today", a weight for "today" or a habit isn't saved. The page loads the new day, and the owner chooses again. For an answer or a weight, it also says why.
- Saving the settings replaces only the answers that were changed on this page, so a change made on another device stays.
- Until the target days, a weekly plan and a start date are chosen, the app says it isn't set up yet. It never guesses them.
- Changes to several days are saved together. If one is refused or fails, none are saved.
- Undoing an answer deletes that day's row, so the day goes back to what the weekly plan says.
- These are refused, with a message saying why:
  - confirming a day that hasn't happened yet. Today can be confirmed.
  - a start date that has passed, unless it's the one already in use.
  - adding a planned day before the start date. It can still be confirmed, because that's a fact.
  - marking a weekend as a day off.
  - a change to the plan or target that starts in the past, or cancelling one that has started.
  - restoring a file that is damaged, comes from another app or has an entry the app wouldn't allow.
  - logging a habit on a day that hasn't happened yet, or an unknown habit.
  - a goal that isn't a whole number of days from 0 to 7.
  - a weight on a day that hasn't happened yet, or outside 20 to 400 kg, or a unit other than kg and lb.
  - an aim for the weight other than down, steady and up.
  - an impossible date, an unknown kind of entry, a weekend in the weekly plan or target days, or no target days.

## Assumptions to check

- A holiday that falls on a weekend is given on the next free weekday. A workplace may choose another day, which can be corrected by hand.
- A public holiday on a target day lowers the target, like any other day off. With Tuesday, Wednesday and Thursday, the next one is Thursday, July 1, 2027.

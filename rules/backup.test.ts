import { expect, test } from "vitest";
import { backupDue } from "./backup.ts";

const today = "2027-03-31";

test.each([
  ["a download 30 days ago is recent", { startDate: "2027-01-01", lastDownload: "2027-03-01" }, false],
  ["a download 31 days ago is old", { startDate: "2027-01-01", lastDownload: "2027-02-28" }, true],
  ["a download today is recent", { startDate: "2027-01-01", lastDownload: today }, false],
  ["a new copy isn't asked straight away", { startDate: "2027-03-01" }, false],
  ["a copy that was never downloaded is asked after 30 days", { startDate: "2027-02-28" }, true],
  ["tracking that hasn't started isn't asked about", { startDate: "2027-04-05" }, false],
])("%s", (_, facts, due) => {
  expect(backupDue({ today, ...facts })).toBe(due);
});

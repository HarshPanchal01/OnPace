import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Day } from "../rules/dates.ts";
import type { SettingsView } from "../rules/plans.ts";
import { ApiError, asApiError, loadBackup, noteDownload, restoreBackup } from "./api.ts";
import { FormProblem } from "./Problem.tsx";
import { fullDayName } from "./text.ts";

/** Downloads all the data. The day is noted only once the page has the whole file. */
function DownloadButton({ onDownloaded }: { onDownloaded: (settings: SettingsView) => void | Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError>();

  async function download() {
    setBusy(true);
    setProblem(undefined);
    try {
      const backup = await loadBackup();
      saveFile(`onpace-${backup.downloadedOn}.json`, JSON.stringify(backup, null, 2));
      await onDownloaded(await noteDownload());
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" className="h-11" disabled={busy} onClick={download}>
        {busy ? "Downloading…" : "Download my data"}
      </Button>
      {problem && <FormProblem problem={problem} />}
    </>
  );
}

/** A browser only saves a file from a link, so this makes one and clicks it. */
function saveFile(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = name;
  link.click();
  // The browser may still be reading the file, so its address is kept for a minute.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** In the settings. */
export function YourData({ lastDownload, onDownloaded }: { lastDownload?: Day; onDownloaded: (settings: SettingsView) => void }) {
  return (
    <section aria-labelledby="your-data" className="flex flex-col gap-2">
      <h2 id="your-data" className="font-medium">
        Your data
      </h2>
      <p className="text-sm text-muted-foreground">
        Everything in one file. Keep it somewhere other than Cloudflare, such as your PC. A new copy of OnPace can restore
        it.
      </p>
      <DownloadButton onDownloaded={onDownloaded} />
      <p role="status" className="text-sm text-muted-foreground">
        {lastDownload ? `Last downloaded on ${fullDayName(lastDownload)}.` : "Never downloaded."}
      </p>
    </section>
  );
}

/** On the month page, when the last download is more than a month old. */
export function BackupReminder({ onDownloaded }: { onDownloaded: () => Promise<void> }) {
  return (
    <section aria-labelledby="backup-due" className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 id="backup-due">It's been over a month without a backup.</h2>
      <DownloadButton onDownloaded={onDownloaded} />
    </section>
  );
}

/** During setup, because a backup can only be restored into an empty copy. */
export function RestoreForm({ onRestored }: { onRestored: () => Promise<void> }) {
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setProblem(undefined);
    try {
      await restoreBackup(await readJson(file));
      await onRestored();
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 border-t pt-6">
      <Label htmlFor="backup-file" className="text-base">
        Or restore a backup
      </Label>
      <p id="backup-file-help" className="text-sm text-muted-foreground">
        Choose a file that was downloaded from OnPace. It brings back every day, plan and setting.
      </p>
      <Input
        id="backup-file"
        type="file"
        accept=".json,application/json"
        required
        aria-describedby="backup-file-help"
        className="h-12 py-2.5 md:text-base"
        onChange={(event) => {
          setFile(event.target.files?.[0]);
          setProblem(undefined);
        }}
      />
      {problem && <FormProblem problem={problem} />}
      <Button type="submit" variant="outline" className="h-12 text-base" disabled={busy || !file}>
        {busy ? "Restoring…" : "Restore this file"}
      </Button>
    </form>
  );
}

async function readJson(file: File): Promise<unknown> {
  const text = await file.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("This isn't a file downloaded from OnPace, or it's damaged.");
  }
}

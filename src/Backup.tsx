import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BackupComparison, BackupSummary } from "../rules/backup.ts";
import type { Day } from "../rules/dates.ts";
import type { SettingsView } from "../rules/plans.ts";
import { ApiError, asApiError, compareBackup, loadBackup, noteDownload, restoreBackup } from "./api.ts";
import { FormProblem } from "./Problem.tsx";
import { countDays, fullDayName, shortDate } from "./text.ts";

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
      <h2 id="your-data" className="font-medium lg:pb-2 lg:text-lg lg:font-semibold">
        Your data
      </h2>
      <p className="text-sm text-muted-foreground">
        Everything in one file. Keep it somewhere other than Cloudflare, such as your PC.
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

type FileFieldProps = { id: string; label: string; help: string; onChoose: (file: File | undefined) => void };

function FileField({ id, label, help, onChoose }: FileFieldProps) {
  return (
    <>
      <Label htmlFor={id} className="text-base">
        {label}
      </Label>
      <p id={`${id}-help`} className="text-sm text-muted-foreground">
        {help}
      </p>
      <Input
        id={id}
        type="file"
        accept=".json,application/json"
        aria-describedby={`${id}-help`}
        className="h-12 py-2.5 md:text-base"
        onChange={(event) => onChoose(event.target.files?.[0])}
      />
    </>
  );
}

/** During setup. There is nothing to replace yet, so one tap is enough. */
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
      <FileField
        id="backup-file"
        label="Or restore a backup"
        help="Choose a file that was downloaded from OnPace. It brings back every day, habit, weight, plan and setting."
        onChoose={(chosen) => {
          setFile(chosen);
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

/**
 * In the settings, where a file replaces data that is in use. The download and the replacement are
 * separate taps, because only the owner can see whether the browser really kept the download.
 */
export function ReplaceData({ onChanged, onClose }: { onChanged: () => Promise<void>; onClose: () => void }) {
  const [chosen, setChosen] = useState<{ content: unknown; comparison: BackupComparison }>();
  const [savedAs, setSavedAs] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiError>();
  // Only the newest choice counts, if a second file is chosen while the first is being checked.
  const latest = useRef<File>(undefined);

  async function run(step: () => Promise<void>) {
    setBusy(true);
    setProblem(undefined);
    try {
      await step();
    } catch (error) {
      setProblem(asApiError(error));
    } finally {
      setBusy(false);
    }
  }

  const choose = (file: File | undefined) =>
    run(async () => {
      latest.current = file;
      setChosen(undefined);
      setSavedAs(undefined);
      if (!file) return;
      const content = await readJson(file);
      const comparison = await compareBackup(content);
      if (latest.current === file) setChosen({ content, comparison });
    });

  const downloadCurrent = () =>
    run(async () => {
      const current = await loadBackup();
      const name = `onpace-before-restore-${current.downloadedOn}.json`;
      saveFile(name, JSON.stringify(current, null, 2));
      setSavedAs(name);
    });

  return (
    <section className="flex flex-col gap-2 lg:border-t lg:pt-6">
      <FileField
        id="replace-file"
        label="Restore from a file"
        help="Puts back everything from a file you downloaded, in place of what's here now. You'll see a comparison first."
        onChoose={choose}
      />
      {chosen && (
        <div className="flex flex-col gap-3 rounded-xl border border-ask-border p-4">
          <dl className="grid grid-cols-2 gap-4">
            <Summary title="This file" summary={chosen.comparison.file}>
              <br />
              Downloaded {shortDate(chosen.comparison.file.downloadedOn)}
            </Summary>
            <Summary title="Here now" summary={chosen.comparison.now} />
          </dl>
          {savedAs ? (
            <>
              <p role="status">
                Check that {savedAs} is in your downloads. It's your way back, because the next step replaces every day,
                habit, weight, plan and setting.
              </p>
              <Button
                variant="destructive"
                className="h-12 text-base"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    try {
                      await restoreBackup(chosen.content, { replace: true });
                    } finally {
                      // Also after a failure: if only the answer got lost, the data was replaced.
                      await onChanged();
                    }
                    onClose();
                  })
                }
              >
                {busy ? "Replacing…" : "Replace everything"}
              </Button>
            </>
          ) : (
            <Button variant="outline" className="h-12 text-base" disabled={busy} onClick={downloadCurrent}>
              First, download what's here now
            </Button>
          )}
        </div>
      )}
      {problem && <FormProblem problem={problem} />}
    </section>
  );
}

function Summary({ title, summary, children }: { title: string; summary: BackupSummary; children?: ReactNode }) {
  return (
    <div>
      <dt className="font-medium">{title}</dt>
      <dd className="text-sm text-muted-foreground">
        {countDays(summary.days)} saved
        <br />
        {summary.habitDays} {summary.habitDays === 1 ? "habit tap" : "habit taps"}
        <br />
        {summary.weights} {summary.weights === 1 ? "weight" : "weights"}
        <br />
        Tracking since {shortDate(summary.startDate)}
        {children}
      </dd>
    </div>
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

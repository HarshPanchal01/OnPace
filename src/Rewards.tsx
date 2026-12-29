import { CalendarCheck, Flame, Medal, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Rewards as RewardsSoFar } from "../rules/progress.ts";

/**
 * The streak and the highest milestones. Only what has been reached is shown, never how far away the
 * next one is, so that nothing here is a reason to go in more than the target asks for.
 */
export function Rewards({ rewards: { streak, milestones } }: { rewards: RewardsSoFar }) {
  const { officeDays, months } = milestones;
  const reached: [LucideIcon, string][] = [];
  if (streak > 0) reached.push([Flame, `${streak}-month streak`]);
  if (officeDays) reached.push([Medal, `${officeDays} office days`]);
  // Next to a streak that's as long, this would say the same thing twice.
  if (months && months > streak) reached.push([CalendarCheck, months === 1 ? "First month on target" : `${months} months on target`]);
  if (reached.length === 0) return null;

  return (
    <ul aria-label="Streak and milestones" className="flex flex-wrap gap-2">
      {reached.map(([Icon, text]) => (
        <li key={text}>
          <Badge icon={Icon}>{text}</Badge>
        </li>
      ))}
    </ul>
  );
}

/** Something that has been reached. */
export function Badge({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium whitespace-nowrap">
      <Icon aria-hidden="true" className="size-3.5 shrink-0 text-success" />
      {children}
    </span>
  );
}

import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { addDays, daysApart, type Day } from "../rules/dates.ts";
import { inUnit, inUnitExactly, type Unit, type WeightPoint } from "../rules/weight.ts";
import { fullDayName, monthName, shortDate } from "./text.ts";

const HEIGHT = 260;
const EDGE = { top: 12, right: 12, bottom: 28, left: 44 };

/** With more days than this between two weights, the trend between them is a guess, so its line is dashed. */
const LONG_GAP = 14;

/** The scale covers at least this much, so that an ordinary daily change can't look like a cliff. */
const SMALLEST_RANGE: Record<Unit, number> = { kg: 4, lb: 8 };

type Props = { points: readonly WeightPoint[]; unit: Unit; first: Day; last: Day };

/** Every weight as a dot, with the trend as a line through them. The list of entries has the same numbers as text. */
export function WeightChart({ points, unit, first, last }: Props) {
  const box = useRef<HTMLDivElement>(null);
  // Drawn at its real size, so that the text is as large on a phone as on a PC.
  const [width, setWidth] = useState(0);
  const [chosen, setChosen] = useState<Day>();

  // Measured before the first drawing, so that the chart doesn't flash empty.
  useLayoutEffect(() => {
    if (!box.current) return;
    setWidth(box.current.clientWidth);
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const ticks = pickTicks(
    points.flatMap(({ grams, trend }) => [inUnitExactly(grams, unit), inUnitExactly(trend, unit)]),
    SMALLEST_RANGE[unit],
  );
  const bottom = ticks[0]!;
  const top = ticks.at(-1)!;
  const days = Math.max(daysApart(first, last), 1);
  const plotWidth = Math.max(width - EDGE.left - EDGE.right, 0);
  const plotHeight = HEIGHT - EDGE.top - EDGE.bottom;
  const x = (date: Day) => EDGE.left + (daysApart(first, date) / days) * plotWidth;
  const y = (value: number) => EDGE.top + ((top - value) / (top - bottom)) * plotHeight;

  const marks = points.map((point) => ({
    ...point,
    x: x(point.date),
    weightY: y(inUnitExactly(point.grams, unit)),
    trendY: y(inUnitExactly(point.trend, unit)),
  }));
  const isGap = (index: number) => index > 0 && daysApart(points[index - 1]!.date, points[index]!.date) > LONG_GAP;
  const hasGap = points.some((_, index) => isGap(index));
  const at = ({ x, trendY }: (typeof marks)[number]) => `${x.toFixed(1)},${trendY.toFixed(1)}`;
  const line = marks.map((mark, index) => `${index === 0 || isGap(index) ? "M" : "L"}${at(mark)}`).join("");
  const gaps = marks.map((mark, index) => (isGap(index) ? `M${at(marks[index - 1]!)}L${at(mark)}` : "")).join("");
  // Smaller dots when there are many, or they'd become one thick band.
  const dot = marks.length > plotWidth / 6 ? 2 : marks.length > plotWidth / 10 ? 3 : 4;
  const shown = marks.find(({ date }) => date === chosen);

  /** Picks the weight nearest to the finger or mouse, so a small dot never has to be hit. */
  function point(event: PointerEvent<SVGSVGElement>) {
    const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left;
    const distance = (mark: { x: number }) => Math.abs(mark.x - pointer);
    setChosen(marks.reduce((best, mark) => (distance(mark) < distance(best) ? mark : best)).date);
  }

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
        <Key label="Weighed">
          <circle cx="8" cy="5" r="4" className="fill-muted-foreground" />
        </Key>
        <Key label="Trend">
          <path d="M0 5H16" strokeWidth="2" className="stroke-success" />
        </Key>
        {hasGap && (
          <Key label="Nothing logged">
            <path d="M0 5H16" strokeWidth="2" strokeDasharray="3 3" className="stroke-success" />
          </Key>
        )}
      </div>
      <div ref={box}>
        <svg
          role="img"
          aria-label={`Weight from ${fullDayName(first)} to ${fullDayName(last)}. The entries are listed on this page.`}
          width={width}
          height={HEIGHT}
          // Sideways moves pick a day, and up and down still scrolls the page.
          className="block touch-pan-y select-none"
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setChosen(undefined)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={EDGE.left} x2={EDGE.left + plotWidth} y1={y(tick)} y2={y(tick)} className="stroke-border" />
              <text x={EDGE.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-xs tabular-nums">
                {tick}
              </text>
            </g>
          ))}
          {[0, 0.5, 1].map((part) => (
            <text
              key={part}
              x={EDGE.left + part * plotWidth}
              y={HEIGHT - 8}
              textAnchor={part === 0 ? "start" : part === 1 ? "end" : "middle"}
              className="fill-muted-foreground text-xs"
            >
              {dateLabel(addDays(first, Math.round(part * days)), days)}
            </text>
          ))}
          {shown && <line x1={shown.x} x2={shown.x} y1={EDGE.top} y2={EDGE.top + plotHeight} className="stroke-muted-foreground" />}
          {marks.map((mark) => (
            <circle key={mark.date} cx={mark.x} cy={mark.weightY} r={dot} className="fill-muted-foreground opacity-60" />
          ))}
          <g fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-success">
            <path d={gaps} strokeDasharray="3 5" />
            <path d={line} />
          </g>
          {shown && (
            <g strokeWidth="2" className="stroke-background">
              <circle cx={shown.x} cy={shown.weightY} r="5" className="fill-foreground" />
              <circle cx={shown.x} cy={shown.trendY} r="5" className="fill-success" />
            </g>
          )}
        </svg>
      </div>
      <figcaption className="min-h-5 text-sm text-muted-foreground">
        {shown ? (
          <>
            {shortDate(shown.date)}: <strong className="font-medium text-foreground">{inUnit(shown.grams, unit).toFixed(1)}</strong>, trend{" "}
            <strong className="font-medium text-foreground">{inUnit(shown.trend, unit).toFixed(1)}</strong> {unit}
          </>
        ) : (
          "Point at the chart, or touch it, to see a day."
        )}
      </figcaption>
    </figure>
  );
}

function Key({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <svg width="16" height="10">
        {children}
      </svg>
      {label}
    </span>
  );
}

/** "Mar 1, 2027", or "March 2027" when the chart covers so much time that the day says little. */
const dateLabel = (date: Day, days: number) => (days > 400 ? monthName(date.slice(0, 7)) : shortDate(date));

/** Round numbers for the scale, from just below the lowest value to just above the highest. */
function pickTicks(values: readonly number[], smallest: number): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const spare = Math.max(smallest - (high - low), 0) / 2;
  const range = high - low + 2 * spare;
  const step = [1, 2, 5, 10, 20, 50, 100].find((size) => range / size <= 5) ?? 200;
  const ticks: number[] = [];
  for (let tick = Math.floor((low - spare) / step) * step; ; tick += step) {
    ticks.push(tick);
    if (tick >= high + spare) return ticks;
  }
}

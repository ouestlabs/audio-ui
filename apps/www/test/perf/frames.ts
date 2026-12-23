/**
 * Reads a Chrome trace as the frames it drew: what the main thread did for
 * each, from the end of one commit to the end of the next. A headless browser
 * paints at 60 Hz, so its rate says little: the work a frame takes says which
 * rate a screen can hold.
 */

/** An event of a trace, as the DevTools protocol sends it: times in microseconds. */
export interface TraceEvent {
  args?: { elementCount?: number };
  dur?: number;
  name: string;
  ph: string;
  pid: number;
  tid: number;
  ts: number;
}

/** What the main thread did for one frame, in ms. */
export interface Frame {
  /** Elements whose style was computed again. */
  elements: number;
  /** Times a script had the browser compute the style or the layout before the frame's own turn. */
  forced: number;
  layout: number;
  /** Paint, layers and the commit. */
  paint: number;
  /** The rest of the work: the scripts, and what the browser does around them. */
  script: number;
  style: number;
  /** All of it. */
  work: number;
}

const COMMIT = new Set(["Commit"]);
const LAYOUT = new Set(["Layout"]);
const PAINT = new Set([
  "Commit",
  "Layerize",
  "Paint",
  "PrePaint",
  "UpdateLayer",
]);
const SCRIPT = new Set(["EventDispatch", "FunctionCall", "TimerFire"]);
const STYLE = new Set(["UpdateLayoutTree"]);
const TASK = new Set(["RunTask"]);

const endOf = (event: TraceEvent) => event.ts + (event.dur ?? 0);

/** The events of the thread that draws the page, the one with the most commits, in order and each before those it holds. */
function mainThread(events: readonly TraceEvent[]): TraceEvent[] {
  const commits = new Map<string, number>();
  for (const { name, pid, tid } of events) {
    if (COMMIT.has(name)) {
      const thread = `${pid}:${tid}`;
      commits.set(thread, (commits.get(thread) ?? 0) + 1);
    }
  }
  const [main] = [...commits].sort((a, b) => b[1] - a[1])[0] ?? [];
  return events
    .filter(({ ph, pid, tid }) => ph === "X" && `${pid}:${tid}` === main)
    .sort((a, b) => a.ts - b.ts || endOf(b) - endOf(a));
}

/** The events of these names that no other of them holds: their times add up. */
function outermost(events: readonly TraceEvent[], ...kinds: Set<string>[]) {
  let end = Number.NEGATIVE_INFINITY;
  return events.filter((event) => {
    if (event.ts < end || !kinds.some((names) => names.has(event.name))) {
      return false;
    }
    end = endOf(event);
    return true;
  });
}

/** The frames of a trace, in order, without what comes before the first commit and after the last. */
export function framesOf(events: readonly TraceEvent[]): Frame[] {
  const main = mainThread(events);
  const ends = outermost(main, COMMIT).map(endOf);
  const paints = outermost(main, PAINT);
  // A layout that asks for style (a container query) holds it: it counts as layout.
  const reflows = outermost(main, LAYOUT, STYLE);
  const scripts = outermost(main, SCRIPT);
  const styles = main.filter(({ name }) => STYLE.has(name));
  const tasks = outermost(main, TASK);
  return ends.slice(1).map((to, index) => {
    const from = ends[index] as number;
    const began = ({ ts }: TraceEvent) => ts >= from && ts < to;
    const time = (kind: readonly TraceEvent[]) =>
      kind.reduce(
        (sum, event) =>
          sum +
          Math.max(0, Math.min(endOf(event), to) - Math.max(event.ts, from)),
        0
      ) / 1000;
    const layout = time(reflows.filter(({ name }) => LAYOUT.has(name)));
    const paint = time(paints);
    const style = time(reflows.filter(({ name }) => STYLE.has(name)));
    const work = time(tasks);
    return {
      elements: styles
        .filter(began)
        .reduce((sum, { args }) => sum + (args?.elementCount ?? 0), 0),
      forced: reflows.filter(
        (event) =>
          began(event) &&
          scripts.some(
            (script) => script.ts <= event.ts && endOf(event) <= endOf(script)
          )
      ).length,
      layout,
      paint,
      script: work - layout - paint - style,
      style,
      work,
    };
  });
}

/** The value `share` of the way through the sorted `values`: 0.5 is the median. */
export function quantile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0
  );
}

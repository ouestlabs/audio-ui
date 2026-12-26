import type { DropLine, DropReading } from "./use-file-drop";

/**
 * What a drop draws over the arrangement: while files are carried over a
 * lane, a line at the time they would land, with that time (ARR-005); while
 * the files dropped are read, an outline where they land, named after them
 * (ARR-026), the last drop's alone where several land at the same place.
 */
export function DropOverlay({
  line,
  readings,
}: {
  line: DropLine | null;
  readings: readonly DropReading[];
}) {
  const shown = readings.filter(
    ({ left, top }, index) =>
      !readings
        .slice(index + 1)
        .some((later) => later.left === left && later.top === top)
  );
  return (
    <>
      {line ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20 w-px bg-primary"
          data-drop-line=""
          style={{ height: line.height, left: line.left, top: line.top }}
        >
          <span className="absolute top-0 left-1 rounded-xs bg-primary px-1 font-mono text-[10px] text-primary-foreground tabular-nums">
            {line.time}
          </span>
        </div>
      ) : null}
      {shown.map((reading) => (
        <div
          className="pointer-events-none absolute z-20 flex animate-pulse items-center rounded-xs border border-primary bg-primary/10 px-2 text-xs motion-reduce:animate-none"
          data-drop-reading=""
          key={reading.id}
          role="status"
          style={{
            height: reading.height,
            left: reading.left,
            top: reading.top,
            width: reading.width,
          }}
        >
          <span className="truncate">Reading {reading.label}…</span>
        </div>
      ))}
    </>
  );
}

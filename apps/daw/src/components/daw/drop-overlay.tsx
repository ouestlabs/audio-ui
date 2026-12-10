import type { DropLine, DropReading } from "./use-file-drop";

/**
 * What a drop draws over the arrangement: while files are carried over a
 * lane, a line at the time they would land, with that time (ARR-005); while
 * the files dropped are read, an outline where they land, named after them
 * (ARR-026).
 */
export function DropOverlay({
  line,
  reading,
}: {
  line: DropLine | null;
  reading: DropReading | null;
}) {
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
      {reading ? (
        <div
          className="pointer-events-none absolute z-20 flex animate-pulse items-center rounded-xs border border-primary bg-primary/10 px-2 text-xs motion-reduce:animate-none"
          data-drop-reading=""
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
      ) : null}
    </>
  );
}

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type FrameRate, frameRate, healthOf } from "@/lab/lib/frame-rate";

/** What a readout shows before the first reading. */
const UNKNOWN = "…";

/** Writes `value` in the element's one text node, kept, so a readout that changes twice a second lays nothing else out. */
function write(element: HTMLElement, value: string) {
  const node = element.firstChild;
  if (node instanceof Text) {
    if (node.data !== value) {
      node.data = value;
    }
    return;
  }
  element.textContent = value;
}

/** A ref that paints the page's frame rate on its element as each reading comes, with no render: following it counts frames, and letting go stops. */
const following =
  (paint: (element: HTMLElement, reading: FrameRate | null) => void) =>
  (element: HTMLElement | null) => {
    if (element === null) {
      return;
    }
    const draw = () => paint(element, frameRate.getSnapshot());
    draw();
    return frameRate.subscribe(draw);
  };

/** A readout of one figure of the reading. */
const readout = (figure: (reading: FrameRate) => string) =>
  following((element, reading) =>
    write(element, reading ? figure(reading) : UNKNOWN)
  );

const fps = readout((reading) => String(reading.fps));

/** The dot: green while every frame is drawn, amber as frames drop, red under half of them. */
const health = following((element, reading) => {
  if (reading) {
    element.setAttribute("data-health", healthOf(reading));
  } else {
    element.removeAttribute("data-health");
  }
});

const FIGURES = [
  { label: "Frames a second", ref: fps },
  {
    label: "Slowest frame",
    ref: readout((reading) => `${reading.slowestFrameMs} ms`),
  },
  {
    label: "Frames dropped",
    ref: readout((reading) => String(reading.droppedFrames)),
  },
  { label: "Screen", ref: readout((reading) => `${reading.screenHz} Hz`) },
];

/**
 * The page's frame rate in the header, beside the WebMCP badge, read every
 * half second; its popover has the slowest frame, the frames dropped and the
 * screen's rate. The figures are written straight in the page, so following
 * them renders nothing.
 */
export function FrameRateBadge() {
  return (
    <Popover openOnHover>
      <PopoverTrigger
        render={
          <Button
            className="hidden h-8 items-center gap-2 px-2.5 font-normal text-xs @lg/header:flex"
            variant="secondary"
          />
        }
      >
        <span
          aria-hidden
          className="size-1.5 rounded-full bg-current text-muted-foreground data-[health=fair]:text-warning data-[health=good]:text-success data-[health=poor]:text-destructive"
          ref={health}
        />
        <span>
          <span
            className="inline-block min-w-[3ch] text-end tabular-nums"
            ref={fps}
          >
            {UNKNOWN}
          </span>{" "}
          fps
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-64 gap-3 p-3" data-agent-hidden>
        <PopoverTitle>Frame rate</PopoverTitle>
        <PopoverDescription className="text-xs">
          What the page drew over the last half second. A frame longer than the
          screen&apos;s drops the frames it covers: a stutter.
        </PopoverDescription>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-xs">
          {FIGURES.map((figure) => (
            <div className="contents" key={figure.label}>
              <dt className="text-muted-foreground">{figure.label}</dt>
              <dd className="text-end tabular-nums" ref={figure.ref}>
                {UNKNOWN}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

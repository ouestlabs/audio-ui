import {
  automationArm as automationArmGlyph,
  chevronDown,
  countIn as countInGlyph,
  ellipsis,
  faders,
  loop as loopGlyph,
  metronome as metronomeGlyph,
  pause,
  play,
  punchIn as punchInGlyph,
  punchOut as punchOutGlyph,
  record,
  skipBack,
  stop,
} from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { BpmControl } from "@/components/audio-ui/bpm-control";
import type { Source } from "@/components/audio-ui/primitive";
import {
  createPlayer,
  type Player,
  type TransportShortcuts,
} from "@/components/audio-ui/transport/core";
import { Transport as TransportPrimitive } from "@/components/audio-ui/transport/react";
import { buttonVariants } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  barsBeatsWith,
  gridLabel,
  METRONOME_RHYTHMS,
  type MetronomeRhythm,
  metronomeRhythmSeconds,
  type SignatureChange,
  secondsPerQuarter,
  type Tempo,
} from "@/lib/engine/time";
import { cn } from "@/lib/utils";

/**
 * How each part of the transport is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the options: `data-playing` and `data-loop`
 * on the root and the buttons, `aria-pressed` on the switches.
 */
export const transportParts = Object.freeze({
  transport:
    "@container/transport flex w-full min-w-0 items-center gap-3 @max-3xs/transport:gap-1",
  "transport-automation-arm": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-count-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-extra":
    "m-0 shrink-0 overflow-visible border-0 p-0 text-inherit not-in-data-extra-folded:static not-in-data-extra-folded:block not-in-data-extra-folded:bg-transparent in-data-extra-folded:rounded-lg in-data-extra-folded:bg-popover in-data-extra-folded:p-2.5 in-data-extra-folded:shadow-md in-data-extra-folded:ring-1 in-data-extra-folded:ring-foreground/10",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-metronome": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-needle":
    "origin-[12.1px_15.1px] [transform-box:view-box] motion-safe:in-data-metronome:in-data-playing:rotate-(--transport-swing)",
  "transport-play": cn(
    buttonVariants({ size: "icon-sm", variant: "default" }),
    "[--icon-accent:currentColor]"
  ),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position":
    "w-16 shrink-0 font-mono text-sm tabular-nums in-data-counting:text-destructive",
  "transport-record": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "text-destructive aria-pressed:bg-destructive! aria-pressed:text-background! aria-pressed:[--icon-record:currentColor] motion-safe:data-counting:animate-pulse motion-safe:data-record-waiting:animate-pulse"
  ),
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek":
    "h-3 cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-default disabled:opacity-50 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-none [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--primary)_var(--transport-played,0%),var(--muted)_var(--transport-played,0%))] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:box-border [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:rounded-none [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-ring [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:ring-ring/50 [&::-webkit-slider-thumb]:transition-[color,box-shadow] hover:[&::-webkit-slider-thumb]:ring-1 focus-visible:[&::-webkit-slider-thumb]:ring-1 active:[&::-webkit-slider-thumb]:ring-1 [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-none [&::-moz-range-track]:bg-muted [&::-moz-range-progress]:h-1 [&::-moz-range-progress]:rounded-none [&::-moz-range-progress]:bg-primary [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-ring [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:ring-ring/50 [&::-moz-range-thumb]:transition-[color,box-shadow] hover:[&::-moz-range-thumb]:ring-1 focus-visible:[&::-moz-range-thumb]:ring-1 active:[&::-moz-range-thumb]:ring-1 min-w-24 flex-1 @max-2xl/transport:hidden",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums @max-2xl/transport:hidden",
});

/** The More menu's trigger, a ui component, named by `data-part`. */
const MORE_CLASS = cn(
  buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "not-in-data-extra-folded:@min-lg/transport:hidden"
);

/** The glyphs of the transport's buttons, by the name of the part they draw. */
const ICONS = {
  "automation-arm": automationArmGlyph,
  controls: faders,
  "count-in": countInGlyph,
  loop: loopGlyph,
  metronome: metronomeGlyph,
  more: ellipsis,
  pause,
  play,
  "punch-in": punchInGlyph,
  "punch-out": punchOutGlyph,
  record,
  rewind: skipBack,
  stop,
};

const NEEDLE = {
  needle: {
    className: transportParts["transport-needle"],
    "data-slot": "transport-needle",
  },
};

/** What the play button says: Stop or Pause while it plays, as `stops` says. */
const playLabel = (playing: boolean, stops: boolean) => {
  if (!playing) {
    return "Play";
  }
  return stops ? "Stop" : "Pause";
};
const playGlyph = (playing: boolean, stops: boolean) => {
  if (!playing) {
    return "play";
  }
  return stops ? "stop" : "pause";
};

/** A glyph of the transport's buttons: the metronome's with its needle, which swings while it clicks. */
function Glyph({ name }: { name: keyof typeof ICONS }) {
  return <GlyphIcon className="size-4" glyph={ICONS[name]} parts={NEEDLE} />;
}

/** A button's hint: its name, and its key when it has one. */
function Hint({
  children,
  label,
  shortcut,
}: {
  children: ReactElement;
  label: string;
  shortcut?: string;
}) {
  return (
    <Tooltip shortcut={shortcut}>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        {shortcut ? <Kbd>{shortcut}</Kbd> : null}
      </TooltipContent>
    </Tooltip>
  );
}

const BAR = '[data-slot="transport"]';
const EXTRA = '[data-slot="transport-extra"]';
/** px kept between the folded controls and the window's edges. */
const MARGIN = 8;

const extraOf = (bar: Element | null | undefined) =>
  bar?.querySelector<HTMLElement>(EXTRA) ?? null;

/** Whether the bar is too narrow for what the app put in it: a popover is out of the row, where the bar's own classes put it back. */
function isExtraFolded(bar: Element | null | undefined) {
  const extra = extraOf(bar);
  return extra !== null && getComputedStyle(extra).position === "fixed";
}

/** Opens what was folded under `button`, once the menu that asked has closed and given the focus back, and focuses its field. */
function openExtra(bar: Element | null | undefined, button: Element) {
  const extra = extraOf(bar);
  if (!extra) {
    return;
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      extra.showPopover?.();
      const under = button.getBoundingClientRect();
      const { width } = extra.getBoundingClientRect();
      const left = Math.min(under.left, window.innerWidth - width - MARGIN);
      Object.assign(extra.style, {
        insetInline: "auto",
        left: `${Math.max(MARGIN, left)}px`,
        top: `${under.bottom + MARGIN / 2}px`,
      });
      extra.querySelector<HTMLElement>("input, button")?.focus();
    })
  );
}

/**
 * Folds what the app put at the end of the bar while the bar has no room for
 * it, `data-extra-folded` on the bar (its switches go into the menu with it),
 * and unfolds it once the bar is as wide as the row it took. Returns how to
 * stop.
 */
function foldExtra(bar: HTMLElement) {
  if (typeof ResizeObserver === "undefined") {
    return () => undefined;
  }
  let needed = 0;
  const look = () => {
    if (!bar.hasAttribute("data-extra-folded")) {
      needed = bar.scrollWidth;
    }
    bar.toggleAttribute("data-extra-folded", bar.clientWidth < needed);
  };
  // Looked at on the frame after the observer first sees the bar, and after each resize, outside the layout pass: folding the bar there lays it out again, which the browser reports as a ResizeObserver loop. Not at once: a read while the page mounts lays it out again.
  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(look);
  });
  observer.observe(bar);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
}

/** The switches a narrow bar has no room for, by the part each one presses. */
const SWITCHES = [
  { label: "Loop", slot: "loop" },
  { label: "Punch in", slot: "punch-in" },
  { label: "Punch out", slot: "punch-out" },
  { label: "Metronome", slot: "metronome" },
  { label: "Count-in", slot: "count-in" },
  { label: "Automation arm", slot: "automation-arm" },
] as const;

type Switch = (typeof SWITCHES)[number]["slot"];

/** An item of the menu: a switch, which presses its part. */
function SwitchItem({
  checked,
  label,
  press,
  slot,
}: {
  checked: boolean;
  label: string;
  press: (slot: Switch) => void;
  slot: Switch;
}) {
  const toggle = useCallback(() => press(slot), [press, slot]);
  return (
    <DropdownMenuCheckboxItem checked={checked} onCheckedChange={toggle}>
      <Glyph name={slot} />
      {label}
    </DropdownMenuCheckboxItem>
  );
}

/** Which switches the bar shows besides the loop, which it always shows. */
interface Shown {
  automatable: boolean;
  countable: boolean;
  metronomable: boolean;
  punchable: boolean;
}

/** Whether the bar shows a switch: the loop always, the others when asked. */
const shown =
  ({ automatable, countable, metronomable, punchable }: Shown) =>
  ({ slot }: (typeof SWITCHES)[number]) =>
    ({
      "automation-arm": automatable,
      "count-in": countable,
      loop: true,
      metronome: metronomable,
      "punch-in": punchable,
      "punch-out": punchable,
    })[slot];

/**
 * What a narrow bar folds into a menu: the loop, the punch, the metronome,
 * the count-in and the automation arm, each item pressing its own part, which
 * the bar hides but keeps, so the part stays what changes and what reports
 * the change. Narrower still, what the app put in the bar is an item too,
 * which opens it; then the app's own items, which keep the menu there.
 */
function More({
  extra,
  menu,
  on,
  showing,
}: {
  /** What names the app's own controls in the menu. */
  extra?: string;
  /** The app's own items, at the end. */
  menu?: ReactNode;
  on: Record<Switch, boolean>;
  showing: Shown;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const press = useCallback(
    (slot: Switch) =>
      trigger.current
        ?.closest(BAR)
        ?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)
        ?.click(),
    []
  );
  // The bar folds what the app put in it while it has no room for it.
  useEffect(() => {
    const bar = trigger.current?.closest<HTMLElement>(BAR);
    return extra && bar ? foldExtra(bar) : undefined;
  }, [extra]);
  const [folded, setFolded] = useState(false);
  const look = useCallback((open: boolean) => {
    if (open) {
      setFolded(isExtraFolded(trigger.current?.closest(BAR)));
    }
  }, []);
  const show = useCallback(() => {
    if (trigger.current) {
      openExtra(trigger.current.closest(BAR), trigger.current);
    }
  }, []);
  return (
    <DropdownMenu onOpenChange={look}>
      <Hint label="More">
        <DropdownMenuTrigger
          aria-label="More"
          className={
            menu
              ? buttonVariants({ size: "icon-sm", variant: "ghost" })
              : MORE_CLASS
          }
          data-part="transport-more"
          ref={trigger}
          render={<button type="button" />}
        >
          <Glyph name="more" />
        </DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent align="end" className="w-max">
        {SWITCHES.filter(shown(showing)).map(({ label, slot }) => (
          <SwitchItem
            checked={on[slot]}
            key={slot}
            label={label}
            press={press}
            slot={slot}
          />
        ))}
        {extra && folded ? (
          <DropdownMenuItem onSelect={show}>
            <Glyph name="controls" />
            {extra}
          </DropdownMenuItem>
        ) : null}
        {menu ? (
          <>
            <DropdownMenuSeparator />
            {menu}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type TransportProps = Omit<
  ComponentProps<typeof TransportPrimitive.Root>,
  "children"
> & {
  /** Shows the automation arm, after the count-in: `automationArm` and `onAutomationArmChange` hold what it shows. */
  automatable?: boolean;
  /** What sits at the end of the bar, before its ⋯: the tempo, say (`TransportTempo`). */
  children?: ReactNode;
  /** Shows the count-in switch, after the metronome: `countIn` and `onCountInChange` hold what it shows, `countdown` the count going on. */
  countable?: boolean;
  /** Names what is at the end of the bar, "Tempo": a bar too narrow for it folds it into its menu under that name. */
  extra?: string;
  /** Items of the app's own at the end of the bar's ⋯ menu, in a `DropdownMenuGroup`: given, the ⋯ is always there. */
  menu?: ReactNode;
  /** Shows the metronome switch, after the loop and the punch: `metronome` and `onMetronomeChange` hold what it shows. */
  metronomable?: boolean;
  /** Shows the punch in and punch out buttons, after the loop. */
  punchable?: boolean;
  /** Shows the record button, after play: `recording` and `onRecordingChange` hold what it shows. */
  recordable?: boolean;
  /** Shows the seek between the position and the time: a bar over an arrangement, whose ruler seeks, can leave it out. @default true */
  seekable?: boolean;
  /** The keys the app answers for the buttons, said in their hints: Play says Space and rewind Home unless given others. */
  shortcuts?: TransportShortcuts;
};

/**
 * A transport bar over a player: back to the start, play and pause (or stop, with `stops`), a loop,
 * the position in bars, the time and a seek. Give it `player` (a native
 * `<audio>` or audio.js's `<audio-sound>` through `playerOf`, an engine of
 * your own through `usePlayer`), `tempo` and `beatsPerBar`; Space plays and
 * pauses, Home goes back to the start.
 */
export function Transport({
  automatable = false,
  children,
  className,
  countable = false,
  extra,
  menu,
  metronomable = false,
  punchable = false,
  recordable = false,
  seekable = true,
  shortcuts,
  ...props
}: TransportProps) {
  return (
    <TransportPrimitive.Root
      className={cn(transportParts.transport, className)}
      {...props}
    >
      {({
        automationArm,
        countIn,
        loop,
        metronome,
        playing,
        punchIn,
        punchOut,
        stops,
      }) => (
        <>
          <Hint
            label="Back to the start"
            shortcut={shortcuts?.rewind ?? "Home"}
          >
            <TransportPrimitive.Rewind
              className={transportParts["transport-rewind"]}
            >
              <Glyph name="rewind" />
            </TransportPrimitive.Rewind>
          </Hint>
          <Hint
            label={playLabel(playing, stops)}
            shortcut={shortcuts?.play ?? "Space"}
          >
            <TransportPrimitive.Play
              className={transportParts["transport-play"]}
            >
              <Glyph name={playGlyph(playing, stops)} />
            </TransportPrimitive.Play>
          </Hint>
          {recordable ? (
            <Hint label="Record" shortcut={shortcuts?.record}>
              <TransportPrimitive.Record
                className={transportParts["transport-record"]}
              >
                <Glyph name="record" />
              </TransportPrimitive.Record>
            </Hint>
          ) : null}
          <Hint label="Loop" shortcut={shortcuts?.loop}>
            <TransportPrimitive.Loop
              className={transportParts["transport-loop"]}
            >
              <Glyph name="loop" />
            </TransportPrimitive.Loop>
          </Hint>
          {punchable ? (
            <>
              <Hint label="Punch in" shortcut={shortcuts?.["punch-in"]}>
                <TransportPrimitive.PunchIn
                  className={transportParts["transport-punch-in"]}
                >
                  <Glyph name="punch-in" />
                </TransportPrimitive.PunchIn>
              </Hint>
              <Hint label="Punch out" shortcut={shortcuts?.["punch-out"]}>
                <TransportPrimitive.PunchOut
                  className={transportParts["transport-punch-out"]}
                >
                  <Glyph name="punch-out" />
                </TransportPrimitive.PunchOut>
              </Hint>
            </>
          ) : null}
          {metronomable ? (
            <Hint label="Metronome" shortcut={shortcuts?.metronome}>
              <TransportPrimitive.Metronome
                className={transportParts["transport-metronome"]}
              >
                <Glyph name="metronome" />
              </TransportPrimitive.Metronome>
            </Hint>
          ) : null}
          {countable ? (
            <Hint label="Count-in" shortcut={shortcuts?.["count-in"]}>
              <TransportPrimitive.CountIn
                className={transportParts["transport-count-in"]}
              >
                <Glyph name="count-in" />
              </TransportPrimitive.CountIn>
            </Hint>
          ) : null}
          {automatable ? (
            <Hint
              label="Automation arm"
              shortcut={shortcuts?.["automation-arm"]}
            >
              <TransportPrimitive.AutomationArm
                className={transportParts["transport-automation-arm"]}
              >
                <Glyph name="automation-arm" />
              </TransportPrimitive.AutomationArm>
            </Hint>
          ) : null}
          <TransportPrimitive.Position
            className={transportParts["transport-position"]}
          />
          {seekable ? (
            <TransportPrimitive.Seek
              className={transportParts["transport-seek"]}
            />
          ) : null}
          <TransportPrimitive.Time
            className={transportParts["transport-time"]}
          />
          {extra ? (
            <div
              className={transportParts["transport-extra"]}
              data-slot="transport-extra"
              popover="auto"
            >
              {children}
            </div>
          ) : (
            children
          )}
          <More
            extra={extra}
            menu={menu}
            on={{
              "automation-arm": automationArm,
              "count-in": countIn,
              loop,
              metronome,
              "punch-in": punchIn,
              "punch-out": punchOut,
            }}
            showing={{ automatable, countable, metronomable, punchable }}
          />
        </>
      )}
    </TransportPrimitive.Root>
  );
}

/** What an engine of your own gives its transport: the state it plays with, and its position as a live source. */
interface PlayerControls {
  /** How long it is, in seconds. @default 0 */
  duration?: number;
  pause: () => void;
  play: () => void;
  playing: boolean;
  /** Goes to a time, in seconds. */
  seek: (seconds: number) => void;
  /** Where it is, in seconds, a live value. */
  source: Source<number>;
}

/**
 * Whether a bar that holds a transport has no room left for what is at its
 * end, which then goes into the transport's ⋯ (`menu`), as its own fold
 * measures it: the row it takes unfolded, and folded while the bar is
 * narrower than that. The row counts what overflows the bar and what a part
 * overflows within it, as a transport shrunk past its own fold under what
 * follows it. The bar and each of its parts are watched, again at each
 * render, for what it holds changes too, such as a name or a button that
 * comes; it folds on the next frame, as the transport does.
 */
export function useFolded(bar: RefObject<HTMLElement | null>) {
  const [folded, setFolded] = useState(false);
  const needed = useRef(0);
  useEffect(() => {
    const element = bar.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    let frame = 0;
    const look = () => {
      if (!folded) {
        const within = [...element.children].reduce(
          (sum, part) => sum + Math.max(0, part.scrollWidth - part.clientWidth),
          0
        );
        needed.current = element.scrollWidth + within;
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        setFolded(element.clientWidth < needed.current)
      );
    };
    const observer = new ResizeObserver(look);
    for (const part of [element, ...element.children]) {
      observer.observe(part);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
  return folded;
}

/**
 * A player over an engine of your own, for `Transport`: it reads the latest
 * of what it is given, and tells the transport when `playing` or `duration`
 * change, so the bar follows the engine when it stops by itself.
 */
export function usePlayer(controls: PlayerControls): Player {
  const latest = useRef(controls);
  const [player] = useState(() =>
    createPlayer({
      duration: () => latest.current.duration ?? 0,
      pause: () => latest.current.pause(),
      play: () => latest.current.play(),
      playing: () => latest.current.playing,
      seek: (seconds) => latest.current.seek(seconds),
      time: () => latest.current.source.getSnapshot(),
    })
  );
  useLayoutEffect(() => {
    const was = latest.current;
    latest.current = controls;
    if (
      was.playing !== controls.playing ||
      was.duration !== controls.duration
    ) {
      player.changed();
    }
  });
  return player;
}

/**
 * The options that count a transport's time in an engine's `Tempo`, through
 * its signature changes, for `Transport`: its beats are quarter notes, as the
 * BPM counts them, and the metronome's needle swings on its clicks, the
 * `rhythm`'s.
 */
export function transportTime(
  tempo: Tempo,
  {
    rhythm = "auto",
    signatures = [],
  }: {
    rhythm?: MetronomeRhythm;
    signatures?: readonly SignatureChange[];
  } = {}
) {
  const quarter = secondsPerQuarter(tempo);
  const click =
    metronomeRhythmSeconds(rhythm, tempo) ?? (quarter * 4) / tempo.beatUnit;
  return {
    beatsPerBar: tempo.beatsPerBar,
    metronomeBeats: (beats: number) => (beats * quarter) / click,
    nameOf: (beats: number) => {
      const { bar, beat, sixteenth } = barsBeatsWith(
        beats * quarter,
        tempo,
        signatures
      );
      return `${bar}.${beat}.${sixteenth}`;
    },
    tempo: tempo.bpm,
  };
}

const SIGNATURES = ["4/4", "3/4", "6/8", "5/4", "7/8", "2/4"] as const;

/**
 * The tempo and the time signature, joined: the pair you change together,
 * for the end of the bar. Type the tempo, step it with the arrows, or drag
 * its `BPM` unit to scrub it.
 */
export function TransportTempo({
  onTempoChange,
  tempo,
}: {
  onTempoChange: (tempo: Tempo) => void;
  tempo: Tempo;
}) {
  const changeBpm = useCallback(
    (bpm: number) => onTempoChange({ ...tempo, bpm }),
    [onTempoChange, tempo]
  );
  const changeSignature = useCallback(
    (value: string | null) => {
      const [beats, unit] = String(value).split("/");
      onTempoChange({
        ...tempo,
        beatsPerBar: Number(beats),
        beatUnit: Number(unit),
      });
    },
    [onTempoChange, tempo]
  );
  return (
    <ButtonGroup className="shrink-0">
      <BpmControl onValueChange={changeBpm} value={tempo.bpm} />
      <Select
        onValueChange={changeSignature}
        value={`${tempo.beatsPerBar}/${tempo.beatUnit}`}
      >
        <SelectTrigger aria-label="Time signature" className="w-20">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {SIGNATURES.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </ButtonGroup>
  );
}

const rhythmName = (rhythm: MetronomeRhythm, tempo: Tempo) => {
  const seconds = metronomeRhythmSeconds(rhythm, tempo);
  return seconds === null ? "Auto" : gridLabel(seconds, tempo);
};

/**
 * How often the metronome clicks, for the end of the bar: with the beat
 * (`"auto"`), or a bar, a half, a quarter, an eighth, a sixteenth, each
 * straight or as a triplet. A rhythm is named from the interval it works out
 * to, through the `gridLabel` the timeline's grid uses, so `1/8T` means one
 * thing in both.
 */
export function TransportRhythm({
  onRhythmChange,
  rhythm,
  tempo,
}: {
  onRhythmChange: (rhythm: MetronomeRhythm) => void;
  rhythm: MetronomeRhythm;
  tempo: Tempo;
}) {
  const change = useCallback(
    (value: string) => onRhythmChange(value as MetronomeRhythm),
    [onRhythmChange]
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Metronome rhythm: ${rhythmName(rhythm, tempo)}`}
        className={cn(
          buttonVariants({ size: "sm", variant: "outline" }),
          "shrink-0 tabular-nums"
        )}
        render={<button type="button" />}
      >
        {rhythmName(rhythm, tempo)}
        <GlyphIcon aria-hidden="true" className="size-4" glyph={chevronDown} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Metronome</DropdownMenuLabel>
          <DropdownMenuRadioGroup onValueChange={change} value={rhythm}>
            {METRONOME_RHYTHMS.map((item) => (
              <DropdownMenuRadioItem
                className="tabular-nums"
                key={item.id}
                value={item.id}
              >
                {rhythmName(item.id, tempo)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

import { matchesShortcut } from "@ui-sdk/core";
import { UNIT_PROPERTY } from "@/components/audio-ui/timeline/layout";
import { beatOfSource, type ClipView, sourceBeatOf } from "../clip-view";
import type { Clips } from "../clips";
import type { ChangeOrigin } from "../parameter";
import type { Item } from "../sequence";
import {
  beatsOf,
  type Sources,
  secondsOf,
  sourceIdOf,
  sourcePlaceIn,
  type TrackKind,
} from "../sources";
import { positionSourceOf, type Transport } from "../transport";
import { type KeysFor, sayKeys } from "../transport/keys";

/** The clip view under an arrangement: its bar always, what it shows under it once open. */
export const CLIP_PANEL_CLASS =
  "flex shrink-0 flex-col border-foreground/20 border-t bg-background data-open:h-[min(18rem,50%)]";
/** Its head: the bar, then the clip's Loop switch. */
export const CLIP_PANEL_HEAD_CLASS =
  "flex h-8 shrink-0 items-stretch has-[[aria-expanded=true]]:border-foreground/20 has-[[aria-expanded=true]]:border-b";
/** The bar, a button all the head's width but the switch's, that opens and closes it. */
export const CLIP_PANEL_BAR_CLASS =
  "flex min-w-0 flex-1 cursor-default items-center gap-2 overflow-hidden ps-3 pe-3 text-start text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&[aria-expanded=true]>svg]:rotate-90";
/** The clip's name in the bar, cut short with an ellipsis when the bar is narrow. */
export const CLIP_TITLE_CLASS = "min-w-0 truncate font-medium";
/** What the bar says of the clip after its name, kept whole. */
export const CLIP_DETAIL_CLASS = "shrink-0 text-muted-foreground";
/** The clip's Loop switch, at the head's end: pressed while the clip shown loops. */
export const CLIP_LOOP_CLASS =
  "flex shrink-0 items-center gap-1.5 px-3 text-muted-foreground text-xs outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:text-foreground disabled:pointer-events-none disabled:opacity-50";
/** What it shows of the clip, under the bar. */
export const CLIP_PANEL_BODY_CLASS = "relative min-h-0 flex-1";
/** What it says when it has nothing to show. */
export const CLIP_PANEL_MESSAGE_CLASS = "p-4 text-muted-foreground text-sm";
/** The id of what it shows, which its bar controls. */
export const CLIP_PANEL_BODY_ID = "clip-view-body";

/** The region of an audio clip's waveform that marks the stretch of its source the clip plays. */
export const CLIP_REGION = "clip";

/** The region that marks the stretch of its source a clip loops, its brace: over its sound's waveform, or in the band over its notes. */
export const CLIP_LOOP_REGION = "loop";
/** What the brace's edges are called, to a person and to a screen reader. */
export const CLIP_LOOP_LABELS = {
  end: "Clip loop end",
  start: "Clip loop start",
};
/**
 * The brace over a clip's sound, as the arrangement's loop: a thin bar along
 * the waveform's top, its edges at its ends, a press on the bar moving it
 * whole.
 */
export const CLIP_BRACE_CLASS =
  "top-0 bottom-auto h-2 cursor-grab bg-transparent ring-0 pointer-events-auto before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-primary/70 hover:before:bg-primary data-dragging:cursor-grabbing data-dragging:before:bg-primary";
/** Its edges there: as tall as the bar's strip. */
export const CLIP_BRACE_EDGE_CLASS = "w-1 bg-primary/70";
/** The band over a clip's notes that holds its brace, as tall as it. */
export const CLIP_BRACE_LANE_CLASS = "h-2 shrink-0 select-none border-b-0";
/**
 * The clip's region over its notes while it plays once, in the band that
 * holds its brace while it loops: a bar along its top as the brace, paler,
 * its edges trimming the clip.
 */
export const CLIP_TRIM_CLASS =
  "bottom-auto h-2 bg-transparent hover:bg-transparent before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-muted-foreground/60 hover:before:bg-foreground/70 data-dragging:before:bg-foreground/70 *:data-[slot=timeline-region-extent]:hidden";
/** What shades the notes the clip does not play, on the grid: before and after what it plays, or its loop while it loops. */
export const CLIP_SHADE_CLASS =
  "pointer-events-none absolute inset-y-0 z-10 bg-background/60";

/** Where the shades over a clip's notes go, in the grid's unit: before `heard`, the stretch of its source the clip plays, and after it. */
export function clipShadeStyles([from, to]: readonly [number, number]) {
  return {
    after: { left: `calc(var(${UNIT_PROPERTY}) * ${to})`, right: "0" },
    before: {
      left: "0",
      width: `calc(var(${UNIT_PROPERTY}) * ${Math.max(0, from)})`,
    },
  };
}

/** Enter on a clip opens its clip view; Escape in the clip view, with no note selected, gives the keys back to the clip. */
export const clipViewShortcuts = { back: "Escape", open: "Enter" } as const;

const PANEL = "[data-clip-view]";
const TOGGLE = '[data-clip-view-action="toggle"]';
const CLIP = '[data-slot="timeline-clip"]';
const HEADER = '[data-slot="timeline-clip-header"]';
/** A menu open in the clip view, or the button it opened from: Escape closes it. */
const MENU = '[role="menu"], [aria-haspopup="menu"][aria-expanded="true"]';
/** A stretch of the sound selected there: Escape lets it go first. */
const SOUND_SELECTED = `${PANEL} [data-slot="waveform-selection"]:not([hidden])`;
/** The parts of a clip that are not its body: a double-click there is theirs. */
const NOT_BODY =
  '[data-slot="timeline-clip-header"], [data-slot="timeline-clip-fade-in-handle"], [data-slot="timeline-clip-fade-out-handle"], [data-slot="timeline-clip-trim-start"], [data-slot="timeline-clip-trim-end"]';

/** The field over a clip that names it, whose presses are its own. */
const NAME_FIELD = 'input:not([type="range"])';
/** How far a pointer goes, in px, before a press is a drag. */
const CLICK_SLOP = 3;
/** How long after a press, in ms, a second one at its place makes a double-click. */
const DOUBLE_PRESS = 500;
/** What follows a press, to the double-click it may end. */
const AFTER_PRESS = [
  "mousedown",
  "pointerup",
  "mouseup",
  "click",
  "dblclick",
] as const;

/** What the clip view's bar says and what it shows, the same in every view. `kinds` gives each lane's track kind: a clip on a sequencer track shows its pattern's steps then. */
export function clipPanelOf(
  clipView: Pick<ClipView, "get" | "shown" | "window">,
  sources: Pick<Sources, "kindOf" | "loopOf">,
  kinds?: (lane: string) => TrackKind | undefined
) {
  const clip = clipView.shown();
  const kind = clip ? sources.kindOf(clip) : undefined;
  let message: string | undefined;
  if (!clip) {
    message = "Select a clip to see what it plays.";
  } else if (clip.parts) {
    message = `${clip.name ?? "The clip"} is joined: split it to edit its parts.`;
  } else if (!kind) {
    message = `${clip.name ?? "The clip"} has no source to show.`;
  }
  const steps =
    message === undefined &&
    kind === "midi" &&
    clip !== undefined &&
    kinds?.(clip.lane) === "sequencer";
  let detail = "";
  if (steps) {
    detail = "Pattern";
  } else if (kind === "midi") {
    detail = "MIDI";
  } else if (kind === "audio") {
    detail = "Audio";
  }
  const loop = clip && !clip.parts ? sources.loopOf(clip) : undefined;
  return {
    detail,
    /** The stretch of its source the clip shown loops, in beats, which its brace marks: none while it plays once. */
    loop,
    /** Whether the clip shown loops, which its Loop switch says; none with no clip shown. */
    looped: clip ? sources.loopOf(clip) !== undefined : undefined,
    /** Whether it shows the clip's notes, in a piano roll. */
    notes: message === undefined && kind === "midi" && !steps,
    message,
    /** Whether it shows the clip's sound, in a waveform: `clipSoundOf` says what. */
    sound: message === undefined && kind === "audio",
    /** Whether it shows the steps of the pattern the clip plays, a row per pad of its track's drum rack. */
    steps,
    open: clipView.get().open,
    title: clip ? (clip.name ?? "Clip") : "Clip",
    /** The stretch of its source the clip shown plays, in beats, which its region over its notes marks while it plays once. */
    window: message === undefined ? clipView.window() : undefined,
  };
}

/** Whether the clip view shows notes now, open on a MIDI clip it can edit: the keys of its notes' tools are theirs then. */
export function clipNotesShown(
  clipView: Pick<ClipView, "get" | "shown" | "window">,
  sources: Pick<Sources, "kindOf" | "loopOf">,
  kinds?: (lane: string) => TrackKind | undefined
) {
  const said = clipPanelOf(clipView, sources, kinds);
  return said.open && said.notes;
}

/** The clip view's Loop switch pressed: the clip shown loops, or plays once again. */
export function loopClipShown(
  clipView: Pick<ClipView, "shown">,
  clips: Pick<Clips, "loop" | "loopOf">
) {
  const clip = clipView.shown();
  return clip
    ? clips.loop(clips.loopOf(clip) === undefined, [clip.id], {
        reason: "press",
        source: "mouse",
      })
    : { error: "The clip view shows no clip.", ok: false as const };
}

/** The sound a clip plays, when it plays one: none for notes, a joined clip or no clip. */
function soundOf(clip: Item | undefined, sources: Pick<Sources, "source">) {
  const source =
    clip && !clip.parts ? sources.source(sourceIdOf(clip)) : undefined;
  return source?.kind === "audio" ? source : undefined;
}
/** Seconds of the sound a clip plays turned into its beats, through its tempo changes: as they are for notes. */
const beatsIn = (
  clip: Item | undefined,
  sources: Pick<Sources, "source">,
  seconds: number
) => {
  const sound = soundOf(clip, sources);
  return sound ? beatsOf(sound, seconds) : seconds;
};

/**
 * The transport's position in the source of the clip shown, for the playhead
 * over its sound, in its seconds, or over its notes, in its beats: held to
 * what the clip plays, past its loop's end in the loop again.
 */
export function clipPositionOf(
  clipView: Pick<ClipView, "shown">,
  transport: Transport,
  sources: Pick<Sources, "loopOf" | "source">
) {
  const live = positionSourceOf(transport);
  return {
    getSnapshot: () => {
      const clip = clipView.shown();
      if (!clip) {
        return 0;
      }
      const beat = clip.parts
        ? sourceBeatOf(clip, transport.beat())
        : sourcePlaceIn(
            clip,
            transport.beat() - clip.start,
            sources.loopOf(clip)
          );
      const sound = soundOf(clip, sources);
      return sound ? secondsOf(sound, beat) : beat;
    },
    subscribe: live.subscribe,
  };
}

/** Who made a change a waveform reports, for a model: a key or a pointer. */
const originOf = ({ reason }: { reason?: string }): ChangeOrigin => ({
  reason,
  source: reason === "keyboard" ? "keyboard" : "mouse",
});

/** A press or a key on the clip's waveform, at `time` in its sound: the transport goes to the beat that plays it. */
export function seekInClip(
  clipView: Pick<ClipView, "shown">,
  transport: Transport,
  sources: Pick<Sources, "source">,
  time: number,
  details: { reason?: string }
) {
  const clip = clipView.shown();
  return clip
    ? transport.seek(
        beatOfSource(clip, beatsIn(clip, sources, time)),
        originOf(details)
      )
    : { error: "The clip view shows no clip.", ok: false };
}

/** A change of the clip's loop from its brace, in seconds of its sound or in beats of its notes: a drag one gesture, which the brace's commit ends. */
export function loopFromRegion(
  clipView: Pick<ClipView, "loop" | "shown">,
  sources: Pick<Sources, "source">,
  [from, to]: readonly [number, number],
  details: { reason?: string }
) {
  const clip = clipView.shown();
  return clipView.loop(
    [beatsIn(clip, sources, from), beatsIn(clip, sources, to)],
    originOf(details)
  );
}

/** A change of the clip's region, in seconds of its sound, from its handles: a trim, a drag one gesture, which the region's commit ends. */
export function trimFromRegion(
  clipView: Pick<ClipView, "shown" | "trim">,
  sources: Pick<Sources, "source">,
  [from, to]: readonly [number, number],
  details: { reason?: string }
) {
  const clip = clipView.shown();
  return clipView.trim(
    [beatsIn(clip, sources, from), beatsIn(clip, sources, to)],
    originOf(details)
  );
}

/**
 * What opens and closes the clip view, the same for every view: `root` holds
 * the arrangement and, beside it, the clip view's panel (`data-clip-view`),
 * which a view draws under it, out of the arrangement, so its keys are its
 * own. A press anywhere on a clip opens it on that clip
 * once let go, the keys staying where they are; a drag, or a press with a
 * modifier, does not. A double-click on a clip's body or Enter on a clip gives
 * it the keys too; its bar (`data-clip-view-action="toggle"`)
 * opens and closes it; Escape there, with no note selected, gives the keys
 * back to the clip. `shortcuts.clipView` gives them other keys. `apart` is
 * what holds the panel when a host draws it out of `root`.
 * Opened, it may take room from the arrangement and move the clip from under
 * the pointer: a second press at the same place is still the clip's, so a
 * double-click ends where it began. Returns how to stop.
 */
export function bindClipView(
  root: HTMLElement,
  clipView: ClipView,
  {
    clipView: shortcuts = clipViewShortcuts,
  }: {
    clipView?: KeysFor<typeof clipViewShortcuts>;
  } = {},
  apart?: HTMLElement
) {
  const panelRoot = apart ?? root;
  /** Once the view has drawn what it shows: the keys to its notes, or to the start of a sound's stretch. */
  const focusIn = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        (
          panelRoot.querySelector<HTMLElement>(
            `${PANEL} [data-slot="piano-roll-grid"]`
          ) ??
          panelRoot.querySelector<HTMLElement>(
            `${PANEL} [data-slot="waveform-region-start-input"]`
          ) ??
          panelRoot.querySelector<HTMLElement>(`${PANEL} ${TOGGLE}`)
        )?.focus({ preventScroll: true })
      )
    );
  const clipOf = (target: Element | null) =>
    target?.closest(CLIP)?.getAttribute("data-clip") ?? undefined;

  let pressed: { at: number; clip: string; x: number; y: number } | undefined;
  const near = (event: MouseEvent) =>
    pressed !== undefined &&
    Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) <
      CLICK_SLOP;
  const press = (event: PointerEvent) => {
    const target = event.target as Element | null;
    const clip = target?.closest(NAME_FIELD) ? undefined : clipOf(target);
    const plain = !(
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    );
    pressed =
      clip && plain && event.button === 0
        ? { at: event.timeStamp, clip, x: event.clientX, y: event.clientY }
        : undefined;
  };
  /** The part of a clip a press opened the view from, while a second press may come: the view opened moves the tracks, and may lie where the clip was. */
  let opened: { clip: string; part: string } | undefined;
  /** Whether a second press going on is the clip's, away from under the pointer: what it lands on hears nothing of it. */
  let taken = false;
  const click = (event: MouseEvent) => {
    // The second press of a double-click is the double-click's.
    if (!pressed || event.detail !== 1 || !near(event)) {
      return;
    }
    const { clip } = pressed;
    const header = (event.target as Element | null)?.closest(HEADER);
    if (!clipView.get().open) {
      opened = { clip, part: header ? HEADER : "" };
    }
    clipView.open(clip, { reason: "press", source: "mouse" });
  };
  const second = (event: PointerEvent) => {
    const from = opened;
    opened = undefined;
    taken = false;
    if (
      !(from && pressed && near(event)) ||
      event.button !== 0 ||
      event.timeStamp - pressed.at > DOUBLE_PRESS
    ) {
      return;
    }
    const target = event.target as Element | null;
    const same =
      clipOf(target) === from.clip &&
      Boolean(target?.closest(HEADER)) === (from.part === HEADER);
    const part = root.querySelector(
      `${CLIP}[data-clip="${CSS.escape(from.clip)}"] ${from.part}`.trim()
    );
    if (same || !part) {
      return;
    }
    hush(event);
    part.dispatchEvent(
      new MouseEvent("dblclick", { bubbles: true, cancelable: true })
    );
    taken = true;
  };
  const hush = (event: Event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  /** What follows the second press, to its double-click; a key's click is not its. */
  const rest = (event: UIEvent) => {
    if (taken && !(event.type === "click" && event.detail === 0)) {
      hush(event);
    }
  };

  const doubleClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const clip = clipOf(target);
    if (!clip || target?.closest(PANEL) || target?.closest(NOT_BODY)) {
      return;
    }
    if (clipView.open(clip, { reason: "double-click", source: "mouse" }).ok) {
      focusIn();
    }
  };

  /** Escape in the clip view, before its notes take it: with none selected, nor a stretch of its sound, the keys go back to the clip; in a menu it is the menu's. */
  const back = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (
      !(target?.closest(PANEL) && matchesShortcut(event, shortcuts.back)) ||
      target.closest(MENU) ||
      panelRoot.querySelector(SOUND_SELECTED) ||
      clipView.notes.selection().length > 0
    ) {
      return;
    }
    const clip = clipView.shown()?.id;
    const input =
      clip &&
      root.querySelector<HTMLElement>(
        `${CLIP}[data-clip="${CSS.escape(clip)}"] [data-slot="timeline-clip-input"]`
      );
    if (input) {
      event.preventDefault();
      event.stopPropagation();
      input.focus({ preventScroll: true });
    }
  };

  /** Enter on a clip, when nothing over the lanes took it. */
  const open = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    const clip = clipOf(target);
    if (
      event.defaultPrevented ||
      !clip ||
      !target?.matches('[data-slot="timeline-clip-input"]') ||
      !matchesShortcut(event, shortcuts.open)
    ) {
      return;
    }
    event.preventDefault();
    if (clipView.open(clip, { reason: "keyboard", source: "keyboard" }).ok) {
      focusIn();
    }
  };

  const toggle = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target?.closest(TOGGLE)) {
      return;
    }
    const source = event.detail === 0 ? "keyboard" : "mouse";
    if (clipView.get().open) {
      clipView.close({ reason: "toggle", source });
    } else {
      clipView.open(undefined, { reason: "toggle", source });
    }
  };

  const unsay = sayKeys(root, shortcuts);
  // Before what the page itself listens for: the second press is not its own.
  window.addEventListener("pointerdown", second, true);
  for (const type of AFTER_PRESS) {
    window.addEventListener(type, rest, true);
  }
  root.addEventListener("pointerdown", press, true);
  root.addEventListener("click", click);
  root.addEventListener("dblclick", doubleClick);
  root.addEventListener("keydown", open);
  panelRoot.addEventListener("keydown", back, true);
  panelRoot.addEventListener("click", toggle);
  return () => {
    unsay();
    window.removeEventListener("pointerdown", second, true);
    for (const type of AFTER_PRESS) {
      window.removeEventListener(type, rest, true);
    }
    root.removeEventListener("pointerdown", press, true);
    root.removeEventListener("click", click);
    root.removeEventListener("dblclick", doubleClick);
    root.removeEventListener("keydown", open);
    panelRoot.removeEventListener("keydown", back, true);
    panelRoot.removeEventListener("click", toggle);
  };
}

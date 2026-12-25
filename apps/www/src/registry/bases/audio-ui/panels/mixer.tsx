import { arm } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ParameterDescriptor } from "@/engine/device";
import type { Played } from "@/models/automation/played";
import { createParameter, type Parameter } from "@/models/parameter";
import { useParameter } from "@/models/react";
import type { Levels, LevelsFrame } from "@/models/signal/levels";
import {
  groupsAround,
  laned,
  MAIN_TRACK,
  returnOfSend,
  type Track,
  type Tracks,
  tracksFoldedIn,
} from "@/models/tracks";
import { Fader } from "@/registry/bases/audio-ui/elements/fader";
import { Knob } from "@/registry/bases/audio-ui/elements/knob";
import { Meter } from "@/registry/bases/audio-ui/elements/meter";
import { SWITCH_TONES } from "@/registry/bases/audio-ui/elements/timeline";
import { startSortableDrag } from "@/registry/lib/sortable-drag";
import { cn } from "@/registry/lib/utils";

/** A switch of a strip: an equal share of its width. */
const SWITCH = "min-w-0 flex-1 shrink basis-0 px-0";

/** Changes the strip makes to its own parameter as it follows the track: not sent back. */
const FOLLOWING = { reason: "follow", source: "programmatic" } as const;

/** The other tracks a control of `track` moves too: the ones selected with it, none when it is not selected. */
const alongside = (tracks: Tracks, track: string) => {
  const chosen = tracks.selected();
  return chosen.includes(track) ? chosen.filter((each) => each !== track) : [];
};

/** Moves the other tracks selected with `track` by as much as `change` moved its parameter `id`. */
const moveAlong = (
  tracks: Tracks,
  track: string,
  id: string,
  change: { previous: unknown; value: unknown },
  origin: { reason: string; source: string }
) => {
  const step =
    typeof change.value === "number" && typeof change.previous === "number"
      ? change.value - change.previous
      : 0;
  if (step === 0) {
    return;
  }
  for (const other of alongside(tracks, track)) {
    const at = tracks.value(other, id);
    if (at !== undefined) {
      tracks.setValue(other, id, at + step, origin);
    }
  }
};

/** The tracks a switch of `track` presses: the ones selected when it is one of them, else its own. */
const meant = (tracks: Tracks, track: string) => {
  const chosen = tracks.selected();
  return chosen.includes(track) ? [...chosen] : track;
};

/**
 * A track's parameter as a Parameter of its own, for a control: it starts
 * where the track holds the parameter and follows it (an undo, an agent),
 * and its automation as it plays,
 * and a move of it sets the track, a drag one gesture of the tracks, so one
 * step of undo.
 */
function useTrackParameter(
  tracks: Tracks,
  track: string,
  descriptor: ParameterDescriptor,
  played: Played | undefined
): Parameter {
  // Where it plays: where its automation puts it, else where the track holds it.
  const standing = useCallback(
    () =>
      played?.get(track, descriptor.id) ?? tracks.value(track, descriptor.id),
    [descriptor.id, played, track, tracks]
  );
  const parameter = useMemo(
    () =>
      createParameter(
        { ...descriptor, id: `${track}.${descriptor.id}` },
        { value: standing() }
      ),
    [descriptor, standing, track]
  );
  useEffect(() => {
    let open = false;
    let sending = false;
    const follow = () => {
      const held = sending ? undefined : standing();
      if (held !== undefined && held !== parameter.get()) {
        parameter.set(held, FOLLOWING);
      }
    };
    const stopOut = parameter.subscribe((change) => {
      if (change.reason === FOLLOWING.reason) {
        return;
      }
      const origin = { reason: change.reason, source: change.source };
      if (change.type === "commit") {
        if (open) {
          open = false;
          tracks.end();
        }
        return;
      }
      if (change.gesture && !open) {
        open = tracks.begin(origin);
      }
      // The other tracks selected with it move by as much, in the same step (MIX-014).
      const once =
        !open && alongside(tracks, track).length > 0 && tracks.begin(origin);
      // The change is heard by all that follows the track before it is read back.
      sending = true;
      tracks.setValue(track, descriptor.id, change.value, origin);
      moveAlong(tracks, track, descriptor.id, change, origin);
      sending = false;
      if (once) {
        tracks.end();
      }
    });
    const stopsIn = [tracks.subscribe(follow), played?.subscribe(follow)];
    follow();
    return () => {
      stopOut();
      for (const stop of stopsIn) {
        stop?.();
      }
      if (open) {
        tracks.end();
      }
    };
  }, [descriptor, parameter, played, standing, track, tracks]);
  return parameter;
}

/** A send's name in a strip: its return's letter, by the returns' order, A for the first. */
const sendLetter = (tracks: Tracks, returnId: string | undefined) => {
  const index = tracks
    .get()
    .filter((each) => each.kind === "return")
    .findIndex((each) => each.id === returnId);
  return index >= 0 && index < 26 ? String.fromCharCode(65 + index) : "";
};

/** A knob of a strip, a send or the pan, its short name over it. */
function StripKnob({
  descriptor,
  name,
  played,
  size = "sm",
  title,
  track,
  tracks,
}: {
  descriptor: ParameterDescriptor;
  name: string;
  played: Played | undefined;
  /** A send is smaller than the pan, two to a row. @default "sm" */
  size?: "sm" | "xs";
  /** Its whole name, where `name` is short. */
  title?: string;
  track: string;
  tracks: Tracks;
}) {
  const { control } = useParameter(
    useTrackParameter(tracks, track, descriptor, played)
  );
  return (
    <div className="flex shrink-0 flex-col items-center gap-0.5">
      <span
        className="max-w-full truncate text-[0.625rem] text-muted-foreground"
        title={title}
      >
        {name}
      </span>
      {/* Its value shows over what is under it, while it is turned: no room kept for it, so the fader has more. */}
      <Knob {...control} className="data-readout:mb-0" size={size} />
    </div>
  );
}

/** A strip's level, each channel's level and peak drawn from the levels' source, never a render. */
function StripMeter({ levels }: { levels: Levels }) {
  return (
    <Meter
      aria-label={levels.label}
      className="data-[orientation=vertical]:h-full"
      data-agent-hidden=""
      max={6}
      min={-60}
      scale="iec"
      size="sm"
      source={levels.source}
      warnThreshold={-6}
    />
  );
}

/** A reading of the levels in dB, one decimal, `-inf` for silence. */
const decibels = (value: number) =>
  Number.isFinite(value) ? value.toFixed(1) : "-inf";

/**
 * A reading of a channel's levels as text, under its fader: written into its
 * own text node as the levels change, never a render. Over 0 (a sample over
 * full scale), it is lit (`data-over`); a press clears it, and the loudness
 * with it.
 */
function LevelReading({
  label,
  levels,
  read,
  unit = "",
}: {
  /** What it reads, for a screen reader: `"Drums, loudest"`. */
  label: string;
  levels: Levels;
  read: (frame: LevelsFrame) => number | undefined;
  unit?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const text = value.current?.firstChild;
    const write = () => {
      const now = read(levels.source.getSnapshot()) ?? Number.NEGATIVE_INFINITY;
      const shown = `${decibels(now)}${unit}`;
      if (text instanceof Text && text.data !== shown) {
        text.data = shown;
      }
      button.current?.toggleAttribute("data-over", now > 0);
    };
    write();
    return levels.source.subscribe(write);
  }, [levels, read, unit]);
  const clear = useCallback(() => levels.clear(), [levels]);
  return (
    <button
      className="w-full shrink-0 truncate rounded-sm text-center text-[0.625rem] text-muted-foreground tabular-nums outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-over:bg-destructive data-over:text-destructive-foreground"
      data-part="level-reading"
      onClick={clear}
      ref={button}
      title="Since it was last pressed. Press to start again."
      type="button"
    >
      <span className="sr-only">{label} </span>
      <span ref={value}>-inf</span>
    </button>
  );
}

/** The loudest sample of a channel since it was cleared. */
const highestOf = (frame: LevelsFrame) => frame.highest;
/** The mix's integrated loudness since it was cleared. */
const loudnessOf = (frame: LevelsFrame) => frame.loudness;

/** A strip's fader and its meter, side by side, as tall as the strip leaves them: a short mixer has short faders, never one under its switches. */
function StripLevel({ levels, volume }: { levels: Levels; volume: Parameter }) {
  const { travel } = useParameter(volume);
  return (
    <div className="flex min-h-20 flex-1 items-stretch justify-center gap-1 [--fader-min-height:0px]">
      <Fader {...travel} className="h-full" size="sm" />
      <StripMeter levels={levels} />
    </div>
  );
}

/** A track's channel: its name, its sends (a return, whether it is sent before the fader), its pan, its fader beside its meter, its loudest sample, and Solo, Mute and Arm. */
function Strip({
  grouped,
  levels,
  moves,
  onShowDevices,
  played,
  track,
  tracks,
}: {
  /** Whether any track is in a group: every channel keeps a line for the group it plays into. */
  grouped: boolean;
  onShowDevices?: (track: string) => void;
  levels: Levels;
  /** How its name moves it among the others: a return's stays. */
  moves?: ChannelMoves;
  played: Played | undefined;
  track: Track;
  tracks: Tracks;
}) {
  // It reads the sends its track has to the returns there are now, which change in place: the React Compiler would keep the first ones.
  "use no memo";

  const into = tracks.trackOf(track.group)?.name;
  const parameters = tracks.parameters(track);
  const sends = parameters.filter(
    (each) => returnOfSend(each.id) !== undefined
  );
  const solo = useCallback(
    () =>
      tracks.solo(meant(tracks, track.id), undefined, false, {
        source: "mouse",
      }),
    [track.id, tracks]
  );
  const mute = useCallback(
    () => tracks.mute(meant(tracks, track.id), undefined, { source: "mouse" }),
    [track.id, tracks]
  );
  const armed = useCallback(
    () =>
      tracks.arm(meant(tracks, track.id), undefined, false, {
        source: "mouse",
      }),
    [track.id, tracks]
  );
  // A return or a group records nothing: it has no arm.
  const records = track.kind !== "return" && track.kind !== "group";
  const preFader = useCallback(
    (on: boolean) => tracks.preFader(track.id, on, { source: "mouse" }),
    [track.id, tracks]
  );
  const volumeOf = parameters.find((each) => each.id === "volume");
  const panOf = parameters.find((each) => each.id === "pan");
  return (
    <div
      aria-label={track.name}
      className="flex w-20 shrink-0 flex-col items-center gap-2 border-e px-2 py-2 last:border-e-0 data-picked:bg-muted data-picked:ring-2 data-picked:ring-ring data-picked:ring-inset"
      data-kind={track.kind ?? "audio"}
      data-picked={moves?.picked === track.id ? "" : undefined}
      data-slot="mixer-strip"
      role="group"
    >
      <ChannelName moves={moves} onShowDevices={onShowDevices} track={track.id}>
        {track.name}
      </ChannelName>
      {grouped ? (
        <span
          className="-mt-2 h-4 w-full shrink-0 truncate text-center text-[0.625rem] text-muted-foreground"
          data-slot="mixer-group"
          title={into ? `Plays into ${into}` : undefined}
        >
          {into}
        </span>
      ) : null}
      {track.kind === "return" ? (
        <Toggle
          aria-label={`${track.name} is sent before each track's fader`}
          className="w-full shrink-0 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          data-part="pre-fader"
          onPressedChange={preFader}
          pressed={track.preFader === true}
          size="sm"
          title="Pre-fader: what each track sends it is taken before its fader, pan and mute"
          variant="outline"
        >
          Pre
        </Toggle>
      ) : null}
      {sends.length > 0 ? (
        // Two knobs a row, the sends by their return's letter and then the pan, nothing clipped: a value shown while one turns goes over its neighbours.
        <div
          className="grid w-full shrink-0 grid-cols-2 gap-x-1 gap-y-1.5"
          data-slot="mixer-sends"
        >
          {sends.map((each) => (
            <StripKnob
              descriptor={each}
              key={each.id}
              name={sendLetter(tracks, returnOfSend(each.id)) || each.label}
              played={played}
              size="xs"
              title={tracks.trackOf(returnOfSend(each.id))?.name ?? each.label}
              track={track.id}
              tracks={tracks}
            />
          ))}
          {panOf ? (
            <StripKnob
              descriptor={panOf}
              name={panOf.label}
              played={played}
              size="xs"
              track={track.id}
              tracks={tracks}
            />
          ) : null}
        </div>
      ) : null}
      {panOf && sends.length === 0 ? (
        <StripKnob
          descriptor={panOf}
          name={panOf.label}
          played={played}
          track={track.id}
          tracks={tracks}
        />
      ) : null}
      {volumeOf ? (
        <TrackLevel
          descriptor={volumeOf}
          levels={levels}
          played={played}
          track={track.id}
          tracks={tracks}
        />
      ) : (
        <div className="min-h-0 flex-1" />
      )}
      {volumeOf ? (
        <LevelReading
          label={`${track.name}, loudest`}
          levels={levels}
          read={highestOf}
        />
      ) : (
        // A track with no output reads no level: its switches stay in line with the others'.
        <span aria-hidden="true" className="shrink-0 text-[0.625rem]">
          {"\u00a0"}
        </span>
      )}
      <ToggleGroup
        aria-label={`${track.name} switches`}
        className="w-full min-w-0 shrink-0"
        multiple
        size="sm"
        spacing={1}
        value={[
          ...(track.soloed ? ["solo"] : []),
          ...(track.muted ? ["mute"] : []),
          ...(track.armed ? ["arm"] : []),
        ]}
        variant="outline"
      >
        <ToggleGroupItem
          aria-label={`Solo ${track.name}`}
          className={cn(SWITCH, SWITCH_TONES.solo)}
          onClick={solo}
          value="solo"
        >
          S
        </ToggleGroupItem>
        <ToggleGroupItem
          aria-label={`Mute ${track.name}`}
          className={cn(SWITCH, SWITCH_TONES.mute)}
          onClick={mute}
          value="mute"
        >
          M
        </ToggleGroupItem>
        {records ? (
          <ToggleGroupItem
            aria-label={`Arm ${track.name}`}
            className={cn(
              SWITCH,
              "[--icon-record:currentColor] aria-pressed:text-destructive"
            )}
            onClick={armed}
            value="arm"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={arm} />
          </ToggleGroupItem>
        ) : null}
      </ToggleGroup>
    </div>
  );
}

/** A channel's name over it: with `onShowDevices`, a button that shows its track's devices. */
function ChannelName({
  children,
  moves,
  onShowDevices,
  track,
}: {
  children: string;
  moves?: ChannelMoves;
  onShowDevices?: (track: string) => void;
  track: string;
}) {
  const show = useCallback(() => {
    // A press that dragged the channel was a move, not a press.
    if (!moves?.dragged()) {
      onShowDevices?.(track);
    }
  }, [moves, onShowDevices, track]);
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => moves?.keyDown(track, event),
    [moves, track]
  );
  const pointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) =>
      moves?.pointerDown(track, event),
    [moves, track]
  );
  const look = "w-full shrink-0 truncate text-center font-medium text-xs";
  if (!(onShowDevices || moves)) {
    return <span className={look}>{children}</span>;
  }
  return (
    <button
      aria-description={moves ? "Space picks it up to move it" : undefined}
      aria-label={onShowDevices ? `${children}, its devices` : children}
      className={cn(
        look,
        "rounded-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
        moves && "cursor-grab"
      )}
      data-channel={track}
      data-part="channel-name"
      onBlur={moves?.blur}
      onClick={show}
      onKeyDown={keyDown}
      onKeyUp={moves?.keyUp}
      onPointerDown={pointerDown}
      type="button"
    >
      {children}
    </button>
  );
}

/** The channels a mixer shows, in its order: the tracks, then the returns; a folded group's tracks have none, they play into the group's. */
const channelsOf = (list: readonly Track[]) => {
  const away = tracksFoldedIn(list);
  const shown = laned(list).filter((track) => !away.has(track.id));
  return [
    ...shown.filter((track) => track.kind !== "return"),
    ...shown.filter((track) => track.kind === "return"),
  ];
};

/** The channels that move: every one but the returns'. */
const movableOf = (list: readonly Track[]) =>
  channelsOf(list).filter((track) => track.kind !== "return");

/** Whether `track` is `id` or one of the tracks in it, a group's. */
const takenWith = (list: readonly Track[], id: string, track: Track) =>
  track.id === id || groupsAround(list, track.id).includes(id);

/**
 * The place from 1 that `tracks.move` takes, for the track `id` and the
 * tracks in it put before the channel `before`, or after the last track
 * when there is none.
 */
const placeOf = (
  list: readonly Track[],
  id: string,
  before: string | undefined
) => {
  const rest = list.filter((track) => !takenWith(list, id, track));
  return before === undefined
    ? rest.findLastIndex((track) => track.kind !== "return") + 2
    : rest.findIndex((track) => track.id === before) + 1;
};

/** A move of a channel picked up from the keyboard: one gesture of the tracks, so one step of undo. */
const PICKED = { reason: "move", source: "keyboard" } as const;
/** How far up and left of the pointer a dragged channel's name sits. */
const NAME_LEAD = 14;

/** How a mixer's channels move by their names (MIX-017). */
interface ChannelMoves {
  blur: () => void;
  /** Whether the last press dragged the channel, so it was no press. */
  dragged: () => boolean;
  ghost: RefObject<HTMLDivElement | null>;
  keyDown: (track: string, event: KeyboardEvent<HTMLButtonElement>) => void;
  keyUp: (event: KeyboardEvent<HTMLButtonElement>) => void;
  /** The name that follows the pointer, where it starts. */
  lifted: { left: number; name: string; top: number } | null;
  /** What the last step said, for a screen reader. */
  message: string;
  /** The channel picked up from the keyboard. */
  picked: string | null;
  pointerDown: (track: string, event: PointerEvent<HTMLButtonElement>) => void;
}

/**
 * A channel moved by its name: dragged, the others slide aside and it lands
 * where it is let go; or picked up with Space, moved with the arrows, Home
 * and End, dropped with Space or Enter and put back with Escape, each step
 * said. A group takes its tracks along. It moves the tracks, so the
 * arrangement's rows move with it: there is one order.
 */
function useChannelMoves(
  tracks: Tracks,
  root: RefObject<HTMLDivElement | null>
): ChannelMoves {
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [lifted, setLifted] = useState<ChannelMoves["lifted"]>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const holding = useRef<string | null>(null);
  const moving = useRef(false);
  const draggedRef = useRef(false);
  const where = useCallback(
    (id: string) => {
      const movable = movableOf(tracks.get());
      const name = tracks.trackOf(id)?.name ?? id;
      const place = movable.findIndex((track) => track.id === id) + 1;
      return `${name}, place ${place} of ${movable.length}`;
    },
    [tracks]
  );
  const release = useCallback(
    (id: string, kept: boolean) => {
      holding.current = null;
      setPicked(null);
      if (kept) {
        tracks.end();
      } else {
        tracks.cancel();
      }
      setMessage(`${where(id)}, ${kept ? "dropped" : "put back"}.`);
    },
    [tracks, where]
  );
  // A move takes the channel's name out of the page and back: its focus goes back to it.
  const step = useCallback(
    (id: string, to: unknown) => {
      moving.current = true;
      tracks.move(id, to, PICKED);
      setMessage(`${where(id)}.`);
      requestAnimationFrame(() => {
        root.current
          ?.querySelector<HTMLElement>(
            `[data-part="channel-name"][data-channel="${CSS.escape(id)}"]`
          )
          ?.focus();
        moving.current = false;
      });
    },
    [root, tracks, where]
  );
  const keyDown = useCallback(
    (id: string, event: KeyboardEvent<HTMLButtonElement>) => {
      if (holding.current !== id) {
        if (event.key === " " && tracks.begin(PICKED)) {
          event.preventDefault();
          holding.current = id;
          setPicked(id);
          setMessage(
            `${where(id)}, picked up. The arrows move it, Space drops it, Escape puts it back.`
          );
        }
        return;
      }
      const list = tracks.get();
      const first = movableOf(list).find(
        (track) => !takenWith(list, id, track)
      );
      const to = {
        ArrowDown: "down",
        ArrowLeft: "up",
        ArrowRight: "down",
        ArrowUp: "up",
        End: placeOf(list, id, undefined),
        Home: placeOf(list, id, first?.id),
      }[event.key];
      if (to !== undefined) {
        event.preventDefault();
        step(id, to);
      } else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        release(id, true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        release(id, false);
      }
    },
    [release, step, tracks, where]
  );
  // Space is the channel's to pick up and drop: never a press of its name.
  const keyUp = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " ") {
      event.preventDefault();
    }
  }, []);
  // Leaving the channel drops it where it is.
  const blur = useCallback(() => {
    if (holding.current && !moving.current) {
      release(holding.current, true);
    }
  }, [release]);
  useEffect(
    () => () => {
      if (holding.current) {
        tracks.end();
      }
    },
    [tracks]
  );
  const pointerDown = useCallback(
    (id: string, event: PointerEvent<HTMLButtonElement>) => {
      draggedRef.current = false;
      const row = root.current?.querySelector<HTMLElement>(
        '[data-slot="mixer-channels"]'
      );
      const list = tracks.get();
      const movable = movableOf(list);
      const from = movable.findIndex((track) => track.id === id);
      if (event.button !== 0 || !row || from === -1 || movable.length < 2) {
        return;
      }
      const after = movable
        .slice(from + 1)
        .findIndex((track) => !takenWith(list, id, track));
      const count = after === -1 ? movable.length - from : after + 1;
      const rest = movable.filter(
        (_, index) => index < from || index >= from + count
      );
      const { clientX, clientY } = event;
      startSortableDrag({
        axis: "x",
        count,
        event: event.nativeEvent,
        free: true,
        from,
        ghost: () => ghost.current,
        items: [
          ...row.querySelectorAll<HTMLElement>(
            ':scope > [data-slot="mixer-strip"]:not([data-kind="return"])'
          ),
        ],
        // In the frame the channels settle, the new order is there: one without it would jump.
        onEnd: (landed) =>
          flushSync(() => {
            setLifted(null);
            if (landed !== null) {
              tracks.move(id, placeOf(list, id, rest[landed]?.id), {
                reason: "drag",
                source: "pointer",
              });
            }
          }),
        onLift: () => {
          draggedRef.current = true;
          setLifted({
            left: clientX - NAME_LEAD,
            name: movable[from]?.name ?? id,
            top: clientY - NAME_LEAD,
          });
        },
        scroller: row,
      });
    },
    [root, tracks]
  );
  const dragged = useCallback(() => draggedRef.current, []);
  return useMemo(
    () => ({
      blur,
      dragged,
      ghost,
      keyDown,
      keyUp,
      lifted,
      message,
      picked,
      pointerDown,
    }),
    [blur, dragged, keyDown, keyUp, lifted, message, picked, pointerDown]
  );
}

/** A track's volume on its fader, beside its meter. */
function TrackLevel({
  descriptor,
  levels,
  played,
  track,
  tracks,
}: {
  descriptor: ParameterDescriptor;
  levels: Levels;
  played: Played | undefined;
  track: string;
  tracks: Tracks;
}) {
  return (
    <StripLevel
      levels={levels}
      volume={useTrackParameter(tracks, track, descriptor, played)}
    />
  );
}

/**
 * A mixing console over the models: a channel for each track, the group it
 * plays into named under it and a folded group's tracks left out, then each
 * return track, with its sends to the returns, its pan, its fader beside its
 * meter, its loudest sample, and Solo, Mute and Arm; and the main channel, its
 * volume beside the main output's meter, which stays at the right while the
 * channels scroll across. A shorter mixer gives its faders less room, never
 * scrolling down. Each control sets where the track holds the parameter
 * (`tracks.setValue`), a drag one step of undo, and follows it, so an undo or
 * an agent moves it too. A control of a track selected moves the others
 * selected by as much, and a switch presses them all (MIX-014). Each meter draws the levels `levelsOf` gives for a track, the main
 * output's for `null`: a player measures them (the arrangement player's
 * `listen`).
 */
export function Mixer({
  levelsOf,
  main,
  onShowDevices,
  played,
  tracks,
}: {
  /** A track's levels, by its id, the main output's for `null`. */
  levelsOf: (track: string | null) => Levels;
  /** The main output's volume. */
  main: Parameter;
  /** A press on a channel's name, the main channel's too (`MAIN_TRACK`): where an app shows that track's devices. Without it, the names are text. */
  onShowDevices?: (track: string) => void;
  /** What the automation plays (`createPlayed`), which the faders and the knobs follow: without it, they stay where they are set. */
  played?: Played;
  tracks: Tracks;
}) {
  const list = useSyncExternalStore(tracks.subscribe, tracks.get, tracks.get);
  const ordered = channelsOf(list);
  const grouped = ordered.some((track) => track.group !== undefined);
  const root = useRef<HTMLDivElement>(null);
  const moves = useChannelMoves(tracks, root);
  return (
    <div
      aria-label="Mixer"
      className="flex h-full min-h-0 w-full min-w-0"
      data-slot="mixer"
      ref={root}
      role="group"
    >
      <div
        className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
        data-slot="mixer-channels"
      >
        {ordered.map((track) => (
          <Strip
            grouped={grouped}
            key={track.id}
            levels={levelsOf(track.id)}
            moves={track.kind === "return" ? undefined : moves}
            onShowDevices={onShowDevices}
            played={played}
            track={track}
            tracks={tracks}
          />
        ))}
      </div>
      <span aria-live="polite" className="sr-only">
        {moves.message}
      </span>
      {moves.lifted
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-50 flex h-7 max-w-48 items-center rounded-md border bg-popover px-2.5 font-medium text-popover-foreground text-xs shadow-lg"
              ref={moves.ghost}
              style={{ left: moves.lifted.left, top: moves.lifted.top }}
            >
              <span className="truncate">{moves.lifted.name}</span>
            </div>,
            document.body
          )
        : null}
      <div
        aria-label="Main"
        className="flex w-20 shrink-0 flex-col items-center gap-2 border-s px-2 py-2"
        data-slot="mixer-main"
        role="group"
      >
        <ChannelName onShowDevices={onShowDevices} track={MAIN_TRACK}>
          Main
        </ChannelName>
        <StripLevel levels={levelsOf(null)} volume={main} />
        <LevelReading
          label="Main, loudest"
          levels={levelsOf(null)}
          read={highestOf}
        />
        {levelsOf(null).source.getSnapshot().loudness === undefined ? null : (
          <LevelReading
            label="Main, integrated loudness"
            levels={levelsOf(null)}
            read={loudnessOf}
            unit=" LUFS"
          />
        )}
      </div>
    </div>
  );
}

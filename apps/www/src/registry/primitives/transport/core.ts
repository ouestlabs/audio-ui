import {
  createChange,
  css,
  definePrimitive,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import type { Player } from "./player";
import { barsOfBeats, clock } from "./time";

export {
  createPlayer,
  createSilentPlayer,
  type Player,
  type PlayerEngine,
  playerOf,
  positionOf,
} from "./player";

/** How far the metronome glyph's needle leans from upright as it is drawn, in degrees: it swings as far the other way. */
export const NEEDLE_LEAN = 37;

/** The loop a transport plays inside: where it runs, in beats from the start, and whether it does. */
export interface TransportLoop {
  end: number;
  on: boolean;
  start: number;
}

/** Whether recording starts only at the loop's start (`in`) and stops at its end (`out`). */
export interface TransportPunch {
  in: boolean;
  out: boolean;
}

/** The keys an app answers for the bar's buttons, said in their hints: `{ record: "F9" }`. Play says Space and rewind Home unless given others. */
export type TransportShortcuts = Partial<
  Record<
    | "automation-arm"
    | "count-in"
    | "loop"
    | "metronome"
    | "play"
    | "punch-in"
    | "punch-out"
    | "record"
    | "rewind",
    string
  >
>;

/** A count-in going on: its beats a bar, its beats in all and those left now, with what is left of the one going on. */
export interface TransportCountdown {
  bar: number;
  beats: number;
  left: number;
}

export interface TransportPrimitiveOptions {
  /** Whether a control moved while it records writes its automation, held by the caller: what the automation arm shows. */
  automationArm?: boolean;
  /** The beats `seconds` reach, through an app's own tempo changes. Defaults to `tempo`. */
  beatsAt?: (seconds: number) => number;
  /** How many beats make a bar. @default 4 */
  beatsPerBar?: number;
  /** The count-in going on, read every frame, or nothing: while there is one the transport counts (`data-counting`) and the position shows the beats left, `-1.3`. */
  countdown?: () => TransportCountdown | undefined;
  /** Whether a recording is counted in, held by the caller: what the count-in button shows. */
  countIn?: boolean;
  /** Whether a control moved while it records writes its automation at first, when the transport holds it. */
  defaultAutomationArm?: boolean;
  /** Whether a recording is counted in at first, when the transport holds it. */
  defaultCountIn?: boolean;
  /** The loop to start from, when the transport holds it. */
  defaultLoop?: TransportLoop | null;
  /** Whether the metronome clicks at first, when the transport holds it. */
  defaultMetronome?: boolean;
  /** The punch to start from, when the transport holds it. */
  defaultPunch?: TransportPunch;
  /** Whether it records at first, when the transport holds it. */
  defaultRecording?: boolean;
  /** The loop it plays inside, held by the caller. */
  loop?: TransportLoop | null;
  /** Whether the metronome clicks, held by the caller: what the metronome button shows. */
  metronome?: boolean;
  /** The metronome's beats from the start to `beats`, through an app's own signatures: an eighth a beat in 6/8. Its needle swings on them. Defaults to the beats. */
  metronomeBeats?: (beats: number) => number;
  /** A position in beats as bars, beats and sixteenths, through an app's own signature changes. Defaults to `beatsPerBar`. */
  nameOf?: (beats: number) => string;
  /** The automation arm switched on or off. `details.cancel()` refuses it. */
  onAutomationArmChange?: (
    automationArm: boolean,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** The count-in switched on or off. `details.cancel()` refuses it. */
  onCountInChange?: (
    countIn: boolean,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** The loop changed: it was switched on or off. `details.cancel()` refuses it. */
  onLoopChange?: (
    loop: TransportLoop | null,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** The metronome switched on or off. `details.cancel()` refuses it. */
  onMetronomeChange?: (
    metronome: boolean,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** Punch in or out switched. `details.cancel()` refuses it. */
  onPunchChange?: (
    punch: TransportPunch,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** The record button pressed. `details.cancel()` refuses it. */
  onRecordingChange?: (
    recording: boolean,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** What plays: a native `<audio>`, audio.js's `<audio-sound>`, or any `Player`. */
  player?: Player;
  /** The punch, held by the caller. */
  punch?: TransportPunch;
  /** Whether it records, held by the caller: what the record button shows. */
  recording?: boolean;
  /** Whether the recording asked waits to begin, held by the caller: for its input, its count-in or the punch in. The record button blinks (`data-record-waiting`). */
  recordWaiting?: boolean;
  /** The seconds from the start to `beats`: what `beatsAt` gives, turned round. Defaults to `tempo`. */
  secondsAt?: (beats: number) => number;
  /** Whether a press of play while it plays stops it, the position going back to where it started, as the player does it: the button says Stop, not Pause. @default false */
  stops?: boolean;
  /** Beats a minute. @default 120 */
  tempo?: number;
}

export interface TransportState {
  automationArm: boolean;
  countIn: boolean;
  /** Whether a count-in goes on: the `countdown` gives one. */
  counting: boolean;
  loop: TransportLoop | null;
  metronome: boolean;
  /** Whether the player plays: it changes with play and pause, not with the position. */
  playing: boolean;
  /** Where the player is, in bars, beats and sixteenths: what an agent reads, at most four times a second while it plays. */
  position: string;
  punch: TransportPunch;
  recording: boolean;
  /** Whether the recording asked waits to begin: what makes the record button blink. */
  recordWaiting: boolean;
  /** Whether play stops while it plays, and does not pause. */
  stops: boolean;
  /** Where the player is, in seconds, to the hundredth: read with `position`. */
  time: number;
}

/** What every part reads of the transport. */
export interface TransportPublicState {
  automationArm: boolean;
  countIn: boolean;
  counting: boolean;
  loop: boolean;
  metronome: boolean;
  playing: boolean;
  punchIn: boolean;
  punchOut: boolean;
  recording: boolean;
  recordWaiting: boolean;
  stops: boolean;
}

interface PartProps {
  id?: string;
}

export interface TransportApi {
  /** Reads the player again: when the options gave another one. */
  attach: () => void;
  /** A position in beats as bars, beats and sixteenths. */
  bar: (beats: number) => string;
  /** Where the player is, in beats. */
  beats: () => number;
  /** Where the player is, in the metronome's beats: `metronomeBeats`, or the beats. */
  clicks: () => number;
  /** Seconds as a player's clock says them. */
  clock: (seconds: number) => string;
  /** The count-in going on as the position shows it, its bars and the beat in the bar before the first, `-1.3`, or nothing. */
  countdown: () => string | undefined;
  /** How long the player is, in seconds. */
  duration: () => number;
  /** Hears the player until the stop it returns, as the root does while it is in the page: a transport hears none before, so one never shown leaves it alone. */
  hear: () => () => void;
  /** Stops, where it is. */
  pause: () => void;
  /** Plays, from where it is. */
  play: () => void;
  /** Goes back to the start. */
  rewind: (event?: Event) => void;
  /** Goes to a time, in seconds. */
  seek: (seconds: number) => void;
  /** Sets where the loop starts and ends, in beats; on or off stays as it is. */
  setLoop: (range: readonly [number, number], event?: Event) => void;
  /** Where the player is, in seconds. */
  time: () => number;
  /** Plays, or pauses. */
  toggle: (event?: Event) => void;
  /** Switches the automation arm on or off. */
  toggleAutomationArm: (event?: Event) => void;
  /** Switches the count-in on or off. */
  toggleCountIn: (event?: Event) => void;
  /** Switches the loop on or off. */
  toggleLoop: (event?: Event) => void;
  /** Switches the metronome on or off. */
  toggleMetronome: (event?: Event) => void;
  /** Switches punch in or out. */
  togglePunch: (edge: "in" | "out", event?: Event) => void;
  /** Starts or stops recording, as the record button does. */
  toggleRecording: (event?: Event) => void;
  /** Calls `watcher` now and at every change of the player, and every frame while it plays. Returns how to stop. */
  watch: (watcher: () => void) => () => void;
}

export type TransportSlots = {
  "automation-arm": SlotDefinition<
    TransportState,
    TransportApi,
    PartProps,
    object
  >;
  "count-in": SlotDefinition<TransportState, TransportApi, PartProps, object>;
  loop: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  metronome: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  play: SlotDefinition<
    TransportState,
    TransportApi,
    PartProps,
    TransportPublicState
  >;
  position: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  "punch-in": SlotDefinition<TransportState, TransportApi, PartProps, object>;
  "punch-out": SlotDefinition<TransportState, TransportApi, PartProps, object>;
  record: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  rewind: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  root: SlotDefinition<
    TransportState,
    TransportApi,
    PartProps,
    TransportPublicState
  >;
  seek: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  time: SlotDefinition<TransportState, TransportApi, PartProps, object>;
};

/** The type of `transport`, written out so a declaration can print it. */
export interface TransportPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: TransportSlots;
  (
    initialOptions: TransportPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: TransportApi;
    get: () => TransportState;
    types: {
      api: TransportApi;
      options: TransportPrimitiveOptions;
      slots: TransportSlots;
      state: TransportState;
    };
  };
}

/** How often an agent's position is read while the player plays, in milliseconds. */
const READ_EVERY = 250;

/** What the play button does, said: it stops, or pauses, while it plays. */
const playLabel = (state: TransportState) => {
  if (!state.playing) {
    return "Play";
  }
  return state.stops ? "Stop" : "Pause";
};

const publicOf = (state: TransportState): TransportPublicState => ({
  automationArm: state.automationArm,
  countIn: state.countIn,
  counting: state.counting,
  loop: Boolean(state.loop?.on),
  metronome: state.metronome,
  playing: state.playing,
  punchIn: state.punch.in,
  punchOut: state.punch.out,
  recording: state.recording,
  recordWaiting: state.recordWaiting,
  stops: state.stops,
});

const stateAttrs = (state: TransportState) => ({
  "data-automation-arm": state.automationArm ? "" : undefined,
  "data-count-in": state.countIn ? "" : undefined,
  "data-counting": state.counting ? "" : undefined,
  "data-loop": state.loop?.on ? "" : undefined,
  "data-metronome": state.metronome ? "" : undefined,
  "data-playing": state.playing ? "" : undefined,
  "data-punch-in": state.punch.in ? "" : undefined,
  "data-punch-out": state.punch.out ? "" : undefined,
  "data-record-waiting": state.recordWaiting ? "" : undefined,
  "data-recording": state.recording ? "" : undefined,
});

const NO_PUNCH: TransportPunch = { in: false, out: false };

/** A count-in as the position shows it: the bars left, the one going on counted, and the beat in it, `-2.1` to `-1.4` over two bars of four. */
const countdownText = ({ bar, beats, left }: TransportCountdown) => {
  const passed = Math.min(Math.max(Math.floor(beats - left), 0), beats - 1);
  return `-${Math.ceil(beats / bar) - Math.floor(passed / bar)}.${(passed % bar) + 1}`;
};

/** Whether a key press is for a field, which keeps its own keys. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  (target instanceof HTMLElement && target.isContentEditable);

const TEXT_NODE = 3;

/** Writes `text` in `el`'s one text node, kept from one change to the next: a node put in place of another restyles more of the page than its text. */
function writeText(el: HTMLElement, text: string) {
  const node = el.firstChild;
  // By its type, not `instanceof Text`: an element in a frame has the frame's Text.
  if (node?.nodeType === TEXT_NODE && node === el.lastChild) {
    const written = node as Text;
    if (written.data !== text) {
      written.data = text;
    }
    return;
  }
  el.textContent = text;
}

/**
 * The transport: play and pause, the position in bars and in time, a seek,
 * and a loop, over whatever plays. It holds no sound and no clock: it reads a
 * `Player` (the web's media element, audio.js's `<audio-sound>`, an engine of
 * your own) and asks it to play, pause and go elsewhere. What it adds is
 * musical: the tempo and the bars, and the loop the position wraps inside.
 */
export const transport: TransportPrimitive = definePrimitive({
  api: (context) => {
    const options = () => context.options() as TransportPrimitiveOptions;
    const change = createChange(context);
    const player = () => options().player;
    const beat = (at: number) =>
      options().beatsAt?.(at) ?? (at * (options().tempo ?? 120)) / 60;
    const seconds = (beats: number) =>
      options().secondsAt?.(beats) ?? (beats * 60) / (options().tempo ?? 120);
    const named = (beats: number) =>
      options().nameOf?.(beats) ??
      barsOfBeats(beats, options().beatsPerBar ?? 4);
    const counting = () => options().countdown?.() !== undefined;

    // What each part shows of the position, written to the element: it moves every frame, so it never goes through a render.
    const watchers = new Set<() => void>();
    let frame = 0;
    const refresh = () => {
      const held = player();
      const { loop } = context.store.get();
      // The position wraps inside the loop, as it passes its end.
      if (held?.playing && loop?.on && beat(held.time) >= loop.end) {
        held.time = seconds(loop.start);
      }
      if (held && context.store.get().playing !== held.playing) {
        context.store.set({ playing: held.playing });
      }
      if (context.store.get().counting !== counting()) {
        context.store.set({ counting: counting() });
      }
      for (const watch of watchers) {
        watch();
      }
    };
    const run = () => {
      // A server render has no frames: it draws once.
      if (typeof requestAnimationFrame !== "function") {
        refresh();
        return;
      }
      cancelAnimationFrame(frame);
      refresh();
      if (player()?.playing || counting()) {
        frame = requestAnimationFrame(run);
      }
    };
    // The position an agent reads: from the player's own news, never a frame's, and at a slower pace while it plays.
    let readAt = Number.NEGATIVE_INFINITY;
    const read = () => {
      const held = player();
      if (held?.playing) {
        const now = performance.now();
        if (now - readAt < READ_EVERY) {
          return;
        }
        readAt = now;
      } else {
        readAt = Number.NEGATIVE_INFINITY;
      }
      const time = Math.round((held?.time ?? 0) * 100) / 100;
      if (time !== context.store.get().time) {
        context.store.set({
          position: named(beat(time)),
          time,
        });
      }
    };
    const heard = () => {
      read();
      run();
    };
    let unsubscribe: (() => void) | undefined;
    let attached: Player | undefined;
    // The player is heard while the root is in the page, and only then: an instance never shown, as one a render made and threw away, never moves it round a loop it no longer holds.
    let hearing = 0;
    const attach = () => {
      const held = hearing > 0 ? player() : undefined;
      if (held === attached) {
        return;
      }
      unsubscribe?.();
      attached = held;
      unsubscribe = held?.subscribe(heard);
      if (held) {
        heard();
      } else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const hear = () => {
      hearing += 1;
      attach();
      let stopped = false;
      return () => {
        if (!stopped) {
          stopped = true;
          hearing -= 1;
          attach();
        }
      };
    };
    // Where the player is at the start, read once: a server render shows it too.
    read();
    // A player given after the start, like a property set on a connected element, is heard from then on.
    context.onOptions(() => {
      attach();
    });
    context.onDestroy(() => {
      if (frame) {
        cancelAnimationFrame(frame);
      }
      unsubscribe?.();
    });

    const api: TransportApi = {
      attach,
      beats: () => beat(player()?.time ?? 0),
      clicks: () => {
        const beats = beat(player()?.time ?? 0);
        return options().metronomeBeats?.(beats) ?? beats;
      },
      bar: named,
      clock,
      countdown: () => {
        const count = options().countdown?.();
        return count && countdownText(count);
      },
      duration: () => player()?.duration ?? 0,
      hear,
      pause: () => {
        player()?.pause();
      },
      play: () => {
        player()?.play();
      },
      rewind: () => {
        const held = player();
        if (held) {
          held.time = 0;
        }
      },
      seek: (to: number) => {
        const held = player();
        if (held) {
          held.time = to;
        }
      },
      setLoop: (range: readonly [number, number], event?: Event) => {
        const [start, end] = Array.isArray(range) ? range : [];
        if (
          !(typeof start === "number" && typeof end === "number" && end > start)
        ) {
          throw new Error("A loop is [start, end] in beats, start before end.");
        }
        const on = context.store.get().loop?.on ?? false;
        change("loop", { end, on, start }, { event, reason: "imperative" });
      },
      time: () => player()?.time ?? 0,
      toggle: () => {
        const held = player();
        // A count-in going on stops as a play does.
        if (held?.playing || counting()) {
          held?.pause();
        } else {
          held?.play();
        }
      },
      toggleAutomationArm: (event?: Event) => {
        change("automationArm", !context.store.get().automationArm, {
          event,
          reason: "press",
        });
      },
      toggleCountIn: (event?: Event) => {
        change("countIn", !context.store.get().countIn, {
          event,
          reason: "press",
        });
      },
      toggleLoop: (event?: Event) => {
        const { loop } = context.store.get();
        if (loop) {
          change("loop", { ...loop, on: !loop.on }, { event, reason: "press" });
        }
      },
      toggleMetronome: (event?: Event) => {
        change("metronome", !context.store.get().metronome, {
          event,
          reason: "press",
        });
      },
      togglePunch: (edge: "in" | "out", event?: Event) => {
        if (edge !== "in" && edge !== "out") {
          throw new Error('Punch is "in" or "out".');
        }
        const { punch } = context.store.get();
        change(
          "punch",
          { ...punch, [edge]: !punch[edge] },
          { event, reason: "press" }
        );
      },
      toggleRecording: (event?: Event) => {
        change("recording", !context.store.get().recording, {
          event,
          reason: "press",
        });
      },
      watch: (watcher: () => void) => {
        watchers.add(watcher);
        watcher();
        return () => {
          watchers.delete(watcher);
        };
      },
    };
    return api;
  },
  agent: {
    actions: [
      "play",
      "pause",
      "toggle",
      "rewind",
      "seek",
      "setLoop",
      "toggleAutomationArm",
      "toggleCountIn",
      "toggleLoop",
      "toggleMetronome",
      "togglePunch",
      "toggleRecording",
    ],
  },
  // The agent reads these keys of the state; `playing`, `position` and `time` are the player's.
  controlled: [
    "automationArm",
    "countIn",
    "counting",
    "loop",
    "metronome",
    "playing",
    "position",
    "punch",
    "recording",
    "recordWaiting",
    "time",
  ],
  name: "transport",
  options: {
    automationArm: "boolean",
    beatsAt: "value",
    beatsPerBar: "number",
    countdown: "value",
    countIn: "boolean",
    defaultAutomationArm: "boolean",
    defaultCountIn: "boolean",
    defaultLoop: "value",
    defaultMetronome: "boolean",
    defaultPunch: "value",
    defaultRecording: "boolean",
    loop: "value",
    metronome: "boolean",
    nameOf: "value",
    onAutomationArmChange: "callback",
    onCountInChange: "callback",
    onLoopChange: "callback",
    onMetronomeChange: "callback",
    onPunchChange: "callback",
    onRecordingChange: "callback",
    player: "value",
    punch: "value",
    recording: "boolean",
    recordWaiting: "boolean",
    metronomeBeats: "value",
    secondsAt: "value",
    stops: "boolean",
    tempo: "number",
  },
  slots: (slot) => ({
    "automation-arm": slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Automation arm",
        "aria-pressed": state.automationArm ? "true" : "false",
        type: "button",
      }),
      press: ({ api }) => api.toggleAutomationArm(),
    }),
    "count-in": slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Count-in",
        "aria-pressed": state.countIn ? "true" : "false",
        type: "button",
      }),
      press: ({ api }) => api.toggleCountIn(),
    }),
    loop: slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Loop",
        "aria-pressed": state.loop?.on ? "true" : "false",
        disabled: state.loop ? undefined : "",
        type: "button",
      }),
      press: ({ api }) => api.toggleLoop(),
    }),
    metronome: slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Metronome",
        "aria-pressed": state.metronome ? "true" : "false",
        type: "button",
      }),
      // While it clicks, the needle swings a beat each way, at an end on each beat as the clicks come: as drawn on the even beats, mirrored on the odd ones. Its glyph turns it by `--transport-swing`.
      bind: (el, part) =>
        part.api.watch(() => {
          if (el.getAttribute("aria-pressed") !== "true") {
            return;
          }
          const swing =
            NEEDLE_LEAN * Math.cos(Math.PI * part.api.clicks()) - NEEDLE_LEAN;
          el.style.setProperty("--transport-swing", `${swing.toFixed(1)}deg`);
        }),
      press: ({ api }) => api.toggleMetronome(),
    }),
    play: slot<PartProps, TransportPublicState>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": playLabel(state),
        type: "button",
      }),
      press: ({ api }) => api.toggle(),
      state: publicOf,
    }),
    // The position in bars, beats and sixteenths, written as it moves; while a count-in goes on, the beats left.
    position: slot<PartProps, object>({
      attrs: () => ({ "aria-label": "Position", "aria-live": "off" }),
      bind: (el, part) =>
        part.api.watch(() => {
          writeText(el, part.api.countdown() ?? part.api.bar(part.api.beats()));
        }),
    }),
    "punch-in": slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Punch in",
        "aria-pressed": state.punch.in ? "true" : "false",
        type: "button",
      }),
      press: ({ api }) => api.togglePunch("in"),
    }),
    "punch-out": slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Punch out",
        "aria-pressed": state.punch.out ? "true" : "false",
        type: "button",
      }),
      press: ({ api }) => api.togglePunch("out"),
    }),
    record: slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": "Record",
        "aria-pressed": state.recording ? "true" : "false",
        type: "button",
      }),
      press: ({ api }) => api.toggleRecording(),
    }),
    rewind: slot<PartProps, object>({
      attrs: () => ({ "aria-label": "Back to the start", type: "button" }),
      press: ({ api }) => api.rewind(),
    }),
    root: slot<PartProps, TransportPublicState>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        role: "group",
        style: css({ "touch-action": "manipulation" }),
      }),
      bind: (_el, part) => part.api.hear(),
      on: {
        // Space plays and pauses, Home goes back to the start, unless a field has the key.
        keydown: (event, { api }) => {
          if (event.defaultPrevented || inField(event.target)) {
            return;
          }
          if (
            event.key === " " &&
            !(event.target instanceof HTMLButtonElement)
          ) {
            event.preventDefault();
            api.toggle(event);
          } else if (event.key === "Home") {
            event.preventDefault();
            api.rewind(event);
          }
        },
      },
      state: publicOf,
    }),
    // A native range along the length: the keys move it as they move any. `--transport-played` says how much of it is played, a percentage, for a style to fill its track to.
    seek: slot<PartProps, object>({
      attrs: () => ({
        "aria-label": "Position in time",
        min: "0",
        step: "any",
        type: "range",
      }),
      bind: (el, part) => {
        const input = el as HTMLInputElement;
        let held = false;
        const down = () => {
          held = true;
        };
        const up = () => {
          held = false;
        };
        const move = () => part.api.seek(Number(input.value));
        input.addEventListener("pointerdown", down);
        input.addEventListener("pointerup", up);
        input.addEventListener("input", move);
        // What each frame wrote last: an attribute written again restyles the range, so only a change is.
        let max = "";
        let played = "";
        let text = "";
        const stop = part.api.watch(() => {
          const total = part.api.duration();
          input.disabled = !total;
          if (String(total) !== max) {
            max = String(total);
            input.max = max;
          }
          if (!held) {
            input.value = String(part.api.time());
          }
          const share = `${total ? (Number(input.value) / total) * 100 : 0}%`;
          if (share !== played) {
            played = share;
            input.style.setProperty("--transport-played", share);
          }
          const words = `${part.api.clock(part.api.time())} of ${part.api.clock(total)}`;
          if (words !== text) {
            text = words;
            input.setAttribute("aria-valuetext", words);
          }
        });
        return () => {
          stop();
          input.removeEventListener("pointerdown", down);
          input.removeEventListener("pointerup", up);
          input.removeEventListener("input", move);
        };
      },
    }),
    // The time as a player's clock says it: 0:05 / 0:21.
    time: slot<PartProps, object>({
      attrs: () => ({ "aria-label": "Time", "aria-live": "off" }),
      bind: (el, part) =>
        part.api.watch(() => {
          const total = part.api.duration();
          writeText(
            el,
            total
              ? `${part.api.clock(part.api.time())} / ${part.api.clock(total)}`
              : part.api.clock(part.api.time())
          );
        }),
    }),
  }),
  state: (options: TransportPrimitiveOptions): TransportState => ({
    automationArm:
      options.automationArm ?? options.defaultAutomationArm ?? false,
    countIn: options.countIn ?? options.defaultCountIn ?? false,
    counting: options.countdown?.() !== undefined,
    loop: options.loop ?? options.defaultLoop ?? null,
    metronome: options.metronome ?? options.defaultMetronome ?? false,
    playing: options.player?.playing ?? false,
    position: options.nameOf?.(0) ?? barsOfBeats(0, options.beatsPerBar ?? 4),
    punch: options.punch ?? options.defaultPunch ?? NO_PUNCH,
    recording: options.recording ?? options.defaultRecording ?? false,
    recordWaiting: options.recordWaiting ?? false,
    stops: options.stops ?? false,
    time: 0,
  }),
  // A loop, a punch, a metronome, a count-in, the automation arm and a recording the caller holds are read again when they change; what plays is the player's.
  sync: (options: TransportPrimitiveOptions) => ({
    ...(options.automationArm === undefined
      ? {}
      : { automationArm: options.automationArm }),
    ...(options.countIn === undefined ? {} : { countIn: options.countIn }),
    ...(options.loop === undefined ? {} : { loop: options.loop }),
    ...(options.metronome === undefined
      ? {}
      : { metronome: options.metronome }),
    ...(options.punch === undefined ? {} : { punch: options.punch }),
    ...(options.recording === undefined
      ? {}
      : { recording: options.recording }),
    ...(options.recordWaiting === undefined
      ? {}
      : { recordWaiting: options.recordWaiting }),
    ...(options.stops === undefined ? {} : { stops: options.stops }),
  }),
});

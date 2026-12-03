import {
  createChange,
  css,
  definePrimitive,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import { barsOfBeats, clock } from "./time";

export type { Player } from "@/models/player";

import type { Player } from "@/models/player";

/** The loop a transport plays inside: where it runs, in beats from the start, and whether it does. */
export interface TransportLoop {
  end: number;
  on: boolean;
  start: number;
}

export interface TransportPrimitiveOptions {
  /** How many beats make a bar. @default 4 */
  beatsPerBar?: number;
  /** The loop to start from, when the transport holds it. */
  defaultLoop?: TransportLoop | null;
  /** The loop it plays inside, held by the caller. */
  loop?: TransportLoop | null;
  /** The loop changed: it was switched on or off. `details.cancel()` refuses it. */
  onLoopChange?: (
    loop: TransportLoop | null,
    details: { cancel: () => void; reason: string; source?: string }
  ) => void;
  /** What plays: a native `<audio>`, audio.js's `<audio-sound>`, or any `Player`. */
  player?: Player;
  /** Beats a minute. @default 120 */
  tempo?: number;
}

export interface TransportState {
  loop: TransportLoop | null;
  /** Whether the player plays: it changes with play and pause, not with the position. */
  playing: boolean;
  /** Where the player is, in bars, beats and sixteenths: what an agent reads, at most four times a second while it plays. */
  position: string;
  /** Where the player is, in seconds, to the hundredth: read with `position`. */
  time: number;
}

/** What every part reads of the transport. */
export interface TransportPublicState {
  loop: boolean;
  playing: boolean;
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
  /** Seconds as a player's clock says them. */
  clock: (seconds: number) => string;
  /** How long the player is, in seconds. */
  duration: () => number;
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
  /** Switches the loop on or off. */
  toggleLoop: (event?: Event) => void;
  /** Calls `watcher` now and at every change of the player, and every frame while it plays. Returns how to stop. */
  watch: (watcher: () => void) => () => void;
}

export type TransportSlots = {
  loop: SlotDefinition<TransportState, TransportApi, PartProps, object>;
  play: SlotDefinition<
    TransportState,
    TransportApi,
    PartProps,
    TransportPublicState
  >;
  position: SlotDefinition<TransportState, TransportApi, PartProps, object>;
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

const publicOf = (state: TransportState): TransportPublicState => ({
  loop: Boolean(state.loop?.on),
  playing: state.playing,
});

const stateAttrs = (state: TransportState) => ({
  "data-loop": state.loop?.on ? "" : undefined,
  "data-playing": state.playing ? "" : undefined,
});

/** Whether a key press is for a field, which keeps its own keys. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  target instanceof HTMLSelectElement ||
  (target instanceof HTMLElement && target.isContentEditable);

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
    const beat = (at: number) => (at * (options().tempo ?? 120)) / 60;
    const seconds = (beats: number) => (beats * 60) / (options().tempo ?? 120);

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
      for (const watch of watchers) {
        watch();
      }
    };
    const run = () => {
      cancelAnimationFrame(frame);
      refresh();
      if (player()?.playing) {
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
          position: barsOfBeats(beat(time), options().beatsPerBar ?? 4),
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
    const attach = () => {
      const held = player();
      if (held === attached) {
        return;
      }
      unsubscribe?.();
      attached = held;
      unsubscribe = held?.subscribe(heard);
      heard();
    };
    attach();
    context.onDestroy(() => {
      cancelAnimationFrame(frame);
      unsubscribe?.();
    });

    const api: TransportApi = {
      attach,
      beats: () => beat(player()?.time ?? 0),
      bar: (beats: number) => barsOfBeats(beats, options().beatsPerBar ?? 4),
      clock,
      duration: () => player()?.duration ?? 0,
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
        if (held?.playing) {
          held.pause();
        } else {
          held?.play();
        }
      },
      toggleLoop: (event?: Event) => {
        const { loop } = context.store.get();
        if (loop) {
          change("loop", { ...loop, on: !loop.on }, { event, reason: "press" });
        }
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
      "toggleLoop",
    ],
  },
  // The agent reads these keys of the state; `playing`, `position` and `time` are the player's.
  controlled: ["loop", "playing", "position", "time"],
  name: "transport",
  options: {
    beatsPerBar: "number",
    defaultLoop: "value",
    loop: "value",
    onLoopChange: "callback",
    player: "value",
    tempo: "number",
  },
  slots: (slot) => ({
    loop: slot<PartProps, object>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-pressed": state.loop?.on ? "true" : "false",
        disabled: state.loop ? undefined : "",
        type: "button",
      }),
      press: ({ api }) => api.toggleLoop(),
    }),
    play: slot<PartProps, TransportPublicState>({
      attrs: (state: TransportState) => ({
        ...stateAttrs(state),
        "aria-label": state.playing ? "Pause" : "Play",
        type: "button",
      }),
      press: ({ api }) => api.toggle(),
      state: publicOf,
    }),
    // The position in bars, beats and sixteenths, written as it moves.
    position: slot<PartProps, object>({
      attrs: () => ({ "aria-label": "Position", "aria-live": "off" }),
      bind: (el, part) =>
        part.api.watch(() => {
          const text = part.api.bar(part.api.beats());
          if (el.textContent !== text) {
            el.textContent = text;
          }
        }),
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
      bind: (_el, part) => {
        part.api.attach();
      },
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
    // A native range along the length: the keys move it as they move any.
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
        const stop = part.api.watch(() => {
          const total = part.api.duration();
          input.disabled = !total;
          input.max = String(total);
          if (!held) {
            input.value = String(part.api.time());
          }
          input.setAttribute(
            "aria-valuetext",
            `${part.api.clock(part.api.time())} of ${part.api.clock(total)}`
          );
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
          const text = total
            ? `${part.api.clock(part.api.time())} / ${part.api.clock(total)}`
            : part.api.clock(part.api.time());
          if (el.textContent !== text) {
            el.textContent = text;
          }
        }),
    }),
  }),
  state: (options: TransportPrimitiveOptions): TransportState => ({
    loop: options.loop ?? options.defaultLoop ?? null,
    playing: options.player?.playing ?? false,
    position: barsOfBeats(0, options.beatsPerBar ?? 4),
    time: 0,
  }),
  // A loop the caller holds is read again when it changes; what plays is the player's.
  sync: (options: TransportPrimitiveOptions) =>
    options.loop === undefined ? {} : { loop: options.loop },
});

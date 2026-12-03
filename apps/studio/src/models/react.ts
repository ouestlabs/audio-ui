import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import type { TimeAxis } from "@/models/axis";
import {
  numberScaleOf,
  type Parameter,
  valueAtPosition,
} from "@/models/parameter";
import type { PitchAxis } from "@/models/plane";
import {
  clipEdits,
  describePoint,
  type EnvelopePoint,
  envelopeEdits,
  envelopeOf,
  type Item,
  type RollNote,
  rollEdits,
  rollNotesOf,
  type Sequence,
  stepEdits,
  stepGridOf,
  tracksOf,
} from "@/models/sequence";
import { positionSourceOf, type Transport } from "@/models/transport";
import type { Trigger } from "@/models/trigger";
import type { View } from "@/models/view";

/**
 * A parameter in a React view: its value, and the props that bind a Knob, a
 * Fader (`travel`) or a ParameterField (`field`) to it. Every view of one
 * parameter shows the same value, a drag is one gesture of the model, its
 * guard's refusal cancels the view's change, and the views stay out of the
 * page agent's sight (`data-agent-hidden`): the agent reaches the parameter
 * itself, through `createModelAgent`, shown or not.
 */
export function useParameter(parameter: Parameter) {
  const value = useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
  const onValueChange = useCallback(
    (
      next: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      parameter.begin(origin);
      if (!parameter.set(next, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  const onPositionChange = useCallback(
    (
      position: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      parameter.begin(origin);
      if (!parameter.setPosition(position, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  const onValueCommit = useCallback(() => parameter.end(), [parameter]);

  return useMemo(() => {
    const { descriptor } = parameter;
    if (descriptor.kind === "toggle") {
      throw new Error(
        `${parameter.label} is on or off: bind it with useToggle.`
      );
    }
    if (descriptor.kind === "choice") {
      throw new Error(`${parameter.label} is a choice: bind it to a Select.`);
    }
    const number = value as number;
    const named = {
      "aria-label": parameter.label,
      "data-agent-hidden": "",
      onValueCommit,
    };
    return {
      /** For a control that takes a scale, like a Knob: the value in its unit. */
      control: {
        ...named,
        formatValue: (shown: number) => parameter.display(shown),
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        scale: numberScaleOf(descriptor),
        step: descriptor.step,
        value: number,
      },
      /** For a ParameterField: the number, in the parameter's language, with its unit. */
      field: {
        label: parameter.label,
        locale: parameter.locale,
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        onValueCommit,
        step: descriptor.step,
        unit: descriptor.unit,
        value: number,
      },
      /**
       * For a control with no scale of its own, like a Fader: the place along
       * the travel, from 0 to 1, as a plugin host drives a parameter, with
       * the value in its unit as the text it shows and says.
       */
      travel: {
        ...named,
        formatValue: (position: number) =>
          parameter.display(valueAtPosition(descriptor, position)),
        max: 1,
        min: 0,
        onValueChange: onPositionChange,
        step: 0.001,
        value: parameter.position(),
      },
      value,
    };
  }, [onPositionChange, onValueChange, onValueCommit, parameter, value]);
}

/** What a key or pad strike hands its callback, as the Piano and the Pad report it. */
interface StrikeDetails {
  cancel: () => void;
  reason: string;
  source?: string;
  velocity: number;
}

/**
 * A trigger in a React view: what is held, and the props that bind a Piano
 * (`piano`) or a Pad (`pads`) to it. A key or pad a person strikes strikes the
 * trigger, its guard's refusal cancels the strike, what the agent or an engine
 * holds lights up, and the views stay out of the page agent's sight.
 */
export function useTrigger(trigger: Trigger) {
  const held = useSyncExternalStore(
    trigger.subscribe,
    trigger.held,
    trigger.held
  );
  const on = useCallback(
    (target: number | string, details: StrikeDetails) => {
      const origin = { reason: details.reason, source: details.source };
      if (!trigger.press(target, details.velocity, origin).ok) {
        details.cancel();
      }
    },
    [trigger]
  );
  const off = useCallback(
    (target: number | string, details: { reason: string }) => {
      trigger.release(target, { reason: details.reason });
    },
    [trigger]
  );
  return useMemo(() => {
    const { spec } = trigger;
    const named = { "aria-label": trigger.label, "data-agent-hidden": "" };
    const targets = held.map((each) => each.target);
    return {
      held,
      /** For a Piano: its keys, and what is held lit. */
      piano:
        spec.kind === "notes"
          ? {
              ...named,
              activeNotes: targets as number[],
              maxPitch: spec.max,
              minPitch: spec.min,
              onNoteOff: off,
              onNoteOn: on,
              pitches: spec.pitches,
            }
          : undefined,
      /** For a Pad grid: what is held lit. */
      pads:
        spec.kind === "pads"
          ? {
              ...named,
              activePads: targets as string[],
              onPadOff: off,
              onPadOn: on,
            }
          : undefined,
    };
  }, [held, off, on, trigger]);
}

/**
 * A transport in a React view: its state, a play button's and a loop
 * toggle's callbacks, each passing on who pressed it. The position moves
 * every frame, so it goes through `watchPosition` into the DOM, never React
 * state.
 */
export function useTransport(transport: Transport) {
  const state = useSyncExternalStore(
    transport.subscribe,
    transport.state,
    transport.state
  );
  const togglePlay = useCallback(
    (_: unknown, details: { source?: string }) => {
      const origin = { source: details.source };
      if (transport.state().playing) {
        transport.stop(origin);
      } else {
        transport.play(origin);
      }
    },
    [transport]
  );
  const toggleLoop = useCallback(
    (pressed: boolean, details: { source?: string }) => {
      const origin = { source: details.source };
      const { loop } = transport.state();
      if (pressed) {
        transport.loop(loop.start, loop.end, origin);
      } else {
        transport.loop(false, undefined, origin);
      }
    },
    [transport]
  );
  const togglePunchIn = useCallback(
    (pressed: boolean, details: { source?: string } = {}) =>
      transport.punch("in", pressed, { source: details.source ?? "mouse" }),
    [transport]
  );
  const togglePunchOut = useCallback(
    (pressed: boolean, details: { source?: string } = {}) =>
      transport.punch("out", pressed, { source: details.source ?? "mouse" }),
    [transport]
  );
  const seek = useCallback(
    (beat: number, details: { reason: string; source?: string }) => {
      transport.seek(beat, { reason: details.reason, source: details.source });
    },
    [transport]
  );
  const timeline = useMemo(
    () => ({ onPositionChange: seek, source: positionSourceOf(transport) }),
    [seek, transport]
  );
  return {
    state,
    timeline,
    toggleLoop,
    togglePlay,
    togglePunchIn,
    togglePunchOut,
  };
}

/**
 * A step sequence in a React view: the props that bind a Sequencer to it. A
 * cell a person toggles is one batch of edits, the guard's refusal cancels
 * it, what the agent adds shows, and the grid stays out of the page agent's
 * sight.
 */
export function useSequence(sequence: Sequence) {
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  const onValueChange = useCallback(
    (
      pattern: boolean[][],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const result = sequence.edit(stepEdits(sequence, pattern), origin);
      if (!result.ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const onVelocityChange = useCallback(
    (
      velocities: number[][],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const { pattern } = stepGridOf(sequence);
      const origin = { reason: details.reason, source: details.source };
      const result = sequence.edit(
        stepEdits(sequence, pattern, velocities),
        origin
      );
      if (!result.ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const selection = useSyncExternalStore(
    sequence.subscribe,
    sequence.selection,
    sequence.selection
  );
  const onNotesChange = useCallback(
    (
      notes: RollNote[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!sequence.edit(rollEdits(sequence, notes), origin).ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const onSelectionChange = useCallback(
    (
      ids: readonly (number | string)[],
      details: { reason: string; source?: string }
    ) => {
      sequence.select(ids.map(String), {
        reason: details.reason,
        source: details.source,
      });
    },
    [sequence]
  );
  const onClipSelectedChange = useCallback(
    (
      _selected: boolean,
      details: { clip: string; event: PointerEvent; reason: string }
    ) => {
      const { clip, event } = details;
      const held = sequence.selection();
      const additive = event.shiftKey || event.metaKey || event.ctrlKey;
      // A press selects the clip alone; with Shift, Cmd or Ctrl it adds the clip, or takes it out when it is in.
      let next = [clip];
      if (additive) {
        next = held.includes(clip)
          ? held.filter((id) => id !== clip)
          : [...held, clip];
      }
      sequence.select(next, { reason: details.reason, source: "mouse" });
    },
    [sequence]
  );
  const onPointsChange = useCallback(
    (
      points: EnvelopePoint[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!sequence.edit(envelopeEdits(sequence, points), origin).ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const onClipChange = useCallback(
    (
      value: { length: number; offset: number; start: number },
      details: {
        cancel: () => void;
        clip: string;
        reason: string;
        source?: string;
      }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!dragged.current.has(details.clip)) {
        const item = sequence.get().find((each) => each.id === details.clip);
        if (item) {
          dragged.current.set(details.clip, item);
        }
      }
      sequence.begin(origin);
      const result = sequence.edit(
        clipEdits(sequence, details.clip, value),
        origin
      );
      if (!result.ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  // What a clip was when its drag began, to put it back when the drop is a copy.
  const dragged = useRef(new Map<string, Item>());
  const onClipCommitted = useCallback(
    (
      value: { length: number; offset: number; start: number },
      details: { clip: string; copy?: boolean; lane?: Element | null }
    ) => {
      const before = dragged.current.get(details.clip);
      dragged.current.delete(details.clip);
      const track = details.lane?.getAttribute("data-track") ?? undefined;
      const lane =
        track && sequence.spec.lanes?.some((each) => each.id === track)
          ? track
          : undefined;
      if (details.copy && before) {
        const { id: _, ...copy } = before;
        sequence.edit([
          { fields: before, id: before.id, type: "set" },
          {
            item: { ...copy, ...value, lane: lane ?? before.lane },
            type: "add",
          },
        ]);
      } else if (lane) {
        sequence.edit(clipEdits(sequence, details.clip, { lane }));
      }
      sequence.end();
    },
    [sequence]
  );
  const onClipRemove = useCallback(
    (clip: string) => {
      sequence.edit([{ id: clip, type: "remove" }], {
        reason: "keyboard",
        source: "keyboard",
      });
    },
    [sequence]
  );
  return useMemo(() => {
    const { kind, length, range, step } = sequence.spec;
    const grid = stepGridOf(sequence);
    return {
      /** For an Envelope: the points in 0 to 1, on the sequence's grid. */
      envelope:
        kind === "points"
          ? {
              "aria-label": sequence.label,
              formatValue: (point: EnvelopePoint) =>
                describePoint(sequence, point),
              onValueChange: onPointsChange,
              snap: { x: step / length, y: 0 },
              value: envelopeOf(sequence),
            }
          : undefined,
      items,
      /** For a PianoRoll, inside a Timeline of `timeline`: the notes and the selection. */
      pianoRoll:
        kind === "notes"
          ? {
              maxPitch: range?.max,
              minPitch: range?.min,
              onSelectionChange,
              onValueChange: onNotesChange,
              selection,
              value: rollNotesOf(sequence),
            }
          : undefined,
      sequencer:
        kind === "steps"
          ? {
              "aria-label": sequence.label,
              "data-agent-hidden": "",
              onValueChange,
              onVelocityChange,
              rowLabels: grid.rows,
              value: grid.pattern,
              velocities: grid.velocities,
            }
          : undefined,
      /** For the Timeline: the sequence's length and grid in beats, and for clips, what a clip's drag does. */
      timeline: {
        duration: length,
        snapStep: step,
        ...(kind === "clips"
          ? {
              onClipChange,
              onClipCommitted,
              onClipRemove,
              onClipSelectedChange,
            }
          : {}),
      },
      /** The ids selected now: the clips of a Timeline, the notes of a PianoRoll. */
      selection,
      /** For a Timeline of clips: its tracks, each with its clips. */
      tracks: kind === "clips" ? tracksOf(sequence) : [],
    };
  }, [
    items,
    onClipChange,
    onClipSelectedChange,
    onClipCommitted,
    onClipRemove,
    onNotesChange,
    onPointsChange,
    onSelectionChange,
    onValueChange,
    onVelocityChange,
    selection,
    sequence,
  ]);
}

/**
 * A parameter that is on or off, in a React view: the props of a Toggle or a
 * Switch, pressed while it is on. A press sets it with its source, and the
 * guard's refusal cancels the press.
 */
export function useToggle(parameter: Parameter) {
  const value = useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
  const onPressedChange = useCallback(
    (
      pressed: boolean,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!parameter.set(pressed, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  return {
    "aria-label": parameter.label,
    "data-agent-hidden": "",
    onPressedChange,
    pressed: value === true,
  };
}

/**
 * A time axis in a React view: a ref for the element it is drawn across,
 * whose width it follows, its state (the grid, the ruler's numbers) and the
 * props that bound a Timeline's zoom to it.
 */
export function useTimeAxis(axis: TimeAxis) {
  const state = useSyncExternalStore(axis.subscribe, axis.state, axis.state);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }
    const measure = () => axis.measure(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [axis]);
  const onZoomChange = useCallback((zoom: number) => axis.zoomTo(zoom), [axis]);
  const timeline = useMemo(
    () => ({
      maxZoom: axis.maxZoom,
      minZoom: state.fit,
      onZoomChange,
      zoom: state.zoom,
    }),
    [axis.maxZoom, onZoomChange, state.fit, state.zoom]
  );
  return { frame, state, timeline };
}

/**
 * A pitch axis in a React view: a ref for the element that scrolls the rows,
 * opened on `pitches` (the notes there are), the rows' height, and
 * Alt + wheel zooming a row's height around the pointer.
 */
export function usePitchAxis(axis: PitchAxis, pitches: readonly number[]) {
  const state = useSyncExternalStore(axis.subscribe, axis.state, axis.state);
  const scroller = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    const element = scroller.current;
    if (!element || opened.current) {
      return;
    }
    opened.current = true;
    element.scrollTop = axis.scrollToShow(pitches, element.clientHeight);
  }, [axis, pitches]);
  useEffect(() => {
    const element = scroller.current;
    if (!element) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (!event.altKey) {
        return;
      }
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const under = axis.pitchAt(element.scrollTop + event.clientY - box.top);
      axis.zoomTo(
        axis.state().rowHeight * (event.deltaY < 0 ? 1.15 : 1 / 1.15)
      );
      element.scrollTop = axis.placeOf(under) - (event.clientY - box.top);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", onWheel);
    };
  }, [axis]);
  return { scroller, state };
}

/**
 * Two parameters on one plane, in a React view: the props that bind an
 * XYPad to them, `x` across and `y` up. The pad moves each along its own
 * travel, on its own scale; a drag is one gesture of both; either guard's
 * refusal cancels the point; each axis reads in its parameter's unit.
 */
export function useXY(x: Parameter, y: Parameter) {
  const xValue = useSyncExternalStore(x.subscribe, x.get, x.get);
  const yValue = useSyncExternalStore(y.subscribe, y.get, y.get);
  const onValueChange = useCallback(
    (
      point: { x: number; y: number },
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      x.begin(origin);
      y.begin(origin);
      const movedX = x.setPosition(point.x, origin);
      const movedY = y.setPosition(point.y, origin);
      if (!(movedX.ok && movedY.ok)) {
        details.cancel();
      }
    },
    [x, y]
  );
  const onValueCommit = useCallback(() => {
    x.end();
    y.end();
  }, [x, y]);
  return useMemo(() => {
    const read = (parameter: Parameter, position: number) =>
      parameter.display(valueAtPosition(parameter.descriptor, position));
    return {
      "aria-label": `${x.label} and ${y.label}`,
      "data-agent-hidden": "",
      formatValue: (point: { x: number; y: number }) =>
        `${read(x, point.x)} · ${read(y, point.y)}`,
      getAriaValueText: (point: { x: number; y: number }) =>
        `${read(x, point.x)}, ${read(y, point.y)}`,
      maxX: 1,
      maxY: 1,
      minX: 0,
      minY: 0,
      onValueChange,
      onValueCommit,
      stepX: 0.001,
      stepY: 0.001,
      value: { x: x.position(), y: y.position() },
      values: { x: xValue, y: yValue },
    };
  }, [onValueChange, onValueCommit, x, xValue, y, yValue]);
}

/**
 * A timeline's window bound to the view: `reveal` asks it for the window the
 * view moved to, `onRangeChange` tells the view what it shows.
 */
export function useView(view: View) {
  const reveal = useSyncExternalStore(view.subscribe, view.asked, view.asked);
  const onRangeChange = useCallback(
    (range: readonly [number, number]) => view.report(range),
    [view]
  );
  return { onRangeChange, reveal };
}

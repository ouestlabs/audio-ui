/*
 * The React Compiler leaves this file alone. Its hooks read models that change
 * in place, through snapshots they subscribe to and memos whose dependencies
 * say what they read; a compiler that keyed a derived value, such as a step
 * grid, on the model alone would hand a view the value it first computed, the
 * model changing under it unseen.
 */
"use no memo";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  detentOf,
  marksOf,
  numberScaleOf,
  positionOf,
  travelStepOf,
  valueAtPosition,
} from "@/engine/device";
import type { AxisGrid, AxisState, TimeAxis } from "../axis";
import { createClipHandlers } from "../clips/clip-drag";
import type { DeviceEnvelope } from "../device/envelope";
import { createHold, dragStep, type Holdable, viewStep } from "../gesture";
import type { ModelHistory } from "../history";
import { type Parameter, typedNumber, typedPosition } from "../parameter";
import type { PitchAxis } from "../plane";
import {
  type Item,
  type RollNote,
  rollChange,
  rollNotesOf,
  type Sequence,
  stepChange,
  stepGridOf,
  tracksOf,
} from "../sequence";
import type { SourceKind } from "../sources";
import type { Tracks } from "../tracks";
import { positionSourceOf, type Transport } from "../transport";
import type { Trigger } from "../trigger";
import { keyboardLayout } from "../trigger/computer-keys";
import type { View } from "../view";

/**
 * A parameter in a React view: its value, and the props that bind a Knob, a
 * Fader (`travel`) or a ParameterField (`field`) to it. Every view of one
 * parameter shows the same value, a drag, a key held or a run of the wheel is
 * one gesture of the model, a drag given up puts the value back, its guard's
 * refusal cancels the view's change, and the views stay out of the page
 * agent's sight (`data-agent-hidden`): the agent reaches the parameter itself,
 * through `createModelAgent`, shown or not.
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
      if (!viewStep(parameter, origin, () => parameter.set(next, origin))) {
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
      const kept = viewStep(parameter, origin, () =>
        parameter.setPosition(position, origin)
      );
      if (!kept) {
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
      /** For a control that takes a scale, like a Knob: the value in its unit, and its default for a reset. */
      control: {
        ...named,
        defaultValue: descriptor.default,
        formatValue: (shown: number) => parameter.display(shown),
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        parse: (text: string) => typedNumber(parameter, text),
        scale: numberScaleOf(descriptor),
        step: descriptor.step,
        value: number,
      },
      /** For a ParameterField: the number, in the parameter's language, with its unit, and its default for a reset. */
      field: {
        defaultValue: descriptor.default,
        label: parameter.label,
        locale: parameter.locale,
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        onValueCommit,
        parse: (text: string) => typedNumber(parameter, text),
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
        defaultValue: positionOf(descriptor, descriptor.default),
        formatValue: (position: number) =>
          parameter.display(valueAtPosition(descriptor, position)),
        max: 1,
        min: 0,
        onValueChange: onPositionChange,
        parse: (text: string) => typedPosition(parameter, text),
        step: travelStepOf(descriptor),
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
 * A sequence in a React view, apart from its selection: its items, its lanes,
 * and the props that bind a Timeline of clips to it. A press that selects a
 * clip renders nothing: the timeline follows the selection itself, through
 * `selectedClipsSource`.
 */
export function useTimeline(
  sequence: Sequence,
  /** The tracks its lanes are: a clip dropped under the last one goes to a new one. */
  tracks?: Tracks,
  /** What a clip plays: the track made for it is of its kind. */
  clipKind?: (clip: Item) => SourceKind | undefined,
  /** Told where the clips a drag carries go before the drop: the automation's `steer`. */
  steer?: (lanes: ReadonlyMap<string, string> | null) => void
) {
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  // Apart from the clips: a track added, moved or renamed changes none.
  const lanes = useSyncExternalStore(
    sequence.subscribe,
    sequence.lanes,
    sequence.lanes
  );
  // Its length, a meter's, which a step grid draws its steps to.
  const length = useSyncExternalStore(
    sequence.subscribe,
    sequence.length,
    sequence.length
  );
  const onClip = useMemo(
    () => createClipHandlers(sequence, tracks, clipKind, steer),
    [clipKind, sequence, steer, tracks]
  );
  const held = useMemo(
    () => ({
      items,
      /** The lanes, a timeline's tracks: their ids and names, in their order. */
      lanes,
      /** For a Timeline of clips: its tracks, each with its clips. */
      tracks: sequence.spec.kind === "clips" ? tracksOf(sequence) : [],
    }),
    [items, lanes, sequence]
  );
  /** For the Timeline: the sequence's length and grid in beats, and for clips, what a clip's drag does. */
  const timeline = useMemo(
    () => ({
      duration: length,
      snapStep: sequence.spec.step,
      ...(sequence.spec.kind === "clips"
        ? {
            onClipChange: onClip.onClipChange,
            onClipCommitted: onClip.onClipCommitted,
            onClipRemove: onClip.onClipRemove,
            onClipSelectedChange: (
              _: boolean,
              details: { clip: string; event: PointerEvent; reason: string }
            ) => onClip.onClipSelected(details),
            selectedClipsSource: {
              getSnapshot: sequence.selection,
              subscribe: sequence.subscribe,
            },
          }
        : {}),
    }),
    [length, onClip, sequence]
  );
  return useMemo(() => ({ ...held, timeline }), [held, timeline]);
}

/** Whether an item of a sequence is selected, in a React view: a selection renders the items it takes and lets go. */
export function useSelected(sequence: Sequence, id: string): boolean {
  const read = () => sequence.selection().includes(id);
  return useSyncExternalStore(sequence.subscribe, read, read);
}

/**
 * A sequence of notes in a React view, apart from its selection: what
 * `useTimeline` gives, and the props that bind a PianoRoll to the notes. A
 * press that selects a note renders nothing: the roll follows the selection
 * itself, through `selectionSource`.
 */
export function useNotes(
  sequence: Sequence,
  tracks?: Tracks,
  clipKind?: (clip: Item) => SourceKind | undefined,
  steer?: (lanes: ReadonlyMap<string, string> | null) => void
) {
  const held = useTimeline(sequence, tracks, clipKind, steer);
  const onNotesChange = useCallback(
    (
      notes: RollNote[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!rollChange(sequence, notes, origin).ok) {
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
  return useMemo(() => {
    const { kind, range, step } = sequence.spec;
    return {
      ...held,
      /** For a PianoRoll, inside a Timeline of `timeline`: the notes and the selection. */
      pianoRoll:
        kind === "notes"
          ? {
              maxPitch: range?.max,
              // The shortest note an edit makes: the notes' step, whatever the grid shows.
              minLength: step,
              minPitch: range?.min,
              onSelectionChange,
              onValueChange: onNotesChange,
              onValueCommit: sequence.end,
              selectionSource: {
                getSnapshot: sequence.selection,
                subscribe: sequence.subscribe,
              },
              value: rollNotesOf(sequence),
            }
          : undefined,
    };
  }, [held, onNotesChange, onSelectionChange, sequence]);
}

/**
 * A step sequence in a React view: the props that bind a Sequencer to it. A
 * cell a person toggles is one batch of edits, the guard's refusal cancels
 * it, what the agent adds shows, and the grid stays out of the page agent's
 * sight.
 */
export function useSequence(
  sequence: Sequence,
  /** The tracks its lanes are: a clip dropped under the last one goes to a new one. */
  tracks?: Tracks,
  /** What a clip plays: the track made for it is of its kind. */
  clipKind?: (clip: Item) => SourceKind | undefined,
  /** Told where the clips a drag carries go before the drop: the automation's `steer`. */
  steer?: (lanes: ReadonlyMap<string, string> | null) => void
) {
  const held = useNotes(sequence, tracks, clipKind, steer);
  const onValueChange = useCallback(
    (
      pattern: boolean[][],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!stepChange(sequence, pattern, undefined, origin).ok) {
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
      if (!stepChange(sequence, pattern, velocities, origin).ok) {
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
  return useMemo(() => {
    const { kind } = sequence.spec;
    const grid = stepGridOf(sequence);
    return {
      ...held,
      sequencer:
        kind === "steps"
          ? {
              "aria-label": sequence.label,
              "data-agent-hidden": "",
              // A stroke's commit ends the gesture its changes began: one step of undo.
              onValueChange,
              onValueCommit: sequence.end,
              onVelocityChange,
              onVelocityCommitted: sequence.end,
              rowLabels: grid.rows,
              value: grid.pattern,
              velocities: grid.velocities,
            }
          : undefined,
      /** The ids selected now: the clips of a Timeline, the notes of a PianoRoll. */
      selection,
    };
  }, [held, onValueChange, onVelocityChange, selection, sequence]);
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
 * A parameter that is one of a few, in a React view, on a Knob by its place
 * (`knob`): a detent per option and a tick at each, the option's name as the text it shows and
 * says, a name typed in its readout read as the option, and the options; or on
 * a SegmentedControl (`segmented`), an item per option. A drag or a key held
 * is one gesture, a press one change, and the guard's refusal cancels the
 * control's change; it stays out of the page agent's sight.
 */
export function useChoice(parameter: Parameter) {
  const value = useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
  const onValueChange = useCallback(
    (
      position: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const kept = viewStep(parameter, origin, () =>
        parameter.setPosition(position, origin)
      );
      if (!kept) {
        details.cancel();
      }
    },
    [parameter]
  );
  const onValueCommit = useCallback(() => parameter.end(), [parameter]);
  const onSegmentChange = useCallback(
    (
      option: string | null,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (option === null || !parameter.set(option, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  return useMemo(() => {
    const { descriptor } = parameter;
    if (descriptor.kind !== "choice") {
      throw new Error(
        `${parameter.label} is no choice: bind it with useParameter or useToggle.`
      );
    }
    return {
      knob: {
        "aria-label": parameter.label,
        "data-agent-hidden": "",
        defaultValue: positionOf(descriptor, descriptor.default),
        formatValue: (position: number) =>
          parameter.display(valueAtPosition(descriptor, position)),
        marks: marksOf(descriptor),
        max: 1,
        min: 0,
        onValueChange,
        onValueCommit,
        parse: (text: string) => typedPosition(parameter, text),
        step: detentOf(descriptor),
        value: positionOf(descriptor, value),
      },
      options: descriptor.options,
      segmented: {
        "aria-label": parameter.label,
        "data-agent-hidden": "",
        onValueChange: onSegmentChange,
        value: String(value),
      },
    };
  }, [onSegmentChange, onValueChange, onValueCommit, parameter, value]);
}

type AxisDrawing = Omit<AxisState, "drawn" | "zoom">;

/**
 * An axis's state without its zoom, as one snapshot: it changes with the
 * grid, the fit or the ruler's numbers, at a few steps of a zoom only. The
 * division is in it, since a view reads whether a drag snaps as it renders.
 */
function withoutZoom(axis: TimeAxis) {
  let division: AxisGrid | undefined;
  let last: AxisDrawing | undefined;
  return (): AxisDrawing => {
    const { fit, grid, lines, marks } = axis.state();
    if (
      !last ||
      division !== axis.grid() ||
      fit !== last.fit ||
      grid !== last.grid ||
      lines !== last.lines ||
      marks.length !== last.marks.length
    ) {
      division = axis.grid();
      last = { fit, grid, lines, marks };
    }
    return last;
  };
}

/**
 * A ref for the element a time axis is drawn across, whose width it follows:
 * for a view that leaves the axis's state to the parts that draw it, and so
 * does not render when the grid changes.
 */
export function useAxisFrame(axis: TimeAxis) {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }
    // Its first width is the observer's, read after layout: a read at once, while the page mounts, lays it out again.
    const observer = new ResizeObserver(() =>
      axis.measure(element.clientWidth)
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [axis]);
  return frame;
}

/**
 * A time axis in a React view: a ref for the element it is drawn across,
 * whose width it follows, its state (the grid, the ruler's numbers), whether
 * a drag is held to the grid (`snap`), and the props that bind a Timeline to
 * it: its zoom, and the grid its drags are held to, never finer than `step`
 * while it follows the zoom. The zoom moves at each step of a wheel outside
 * React: the Timeline follows it through `zoomSource`, and the view renders
 * again only when its state changes.
 */
export function useTimeAxis(axis: TimeAxis, step = 0) {
  const snapshot = useMemo(() => withoutZoom(axis), [axis]);
  const state = useSyncExternalStore(axis.subscribe, snapshot, snapshot);
  const frame = useAxisFrame(axis);
  const { snap } = axis.grid();
  const snapStep = axis.snapStep(step);
  const onZoomChange = useCallback((zoom: number) => axis.zoomTo(zoom), [axis]);
  const zoomSource = useMemo(
    () => ({ getSnapshot: () => axis.state().zoom, subscribe: axis.subscribe }),
    [axis]
  );
  const timeline = useMemo(
    () => ({
      maxZoom: axis.maxZoom,
      minZoom: state.fit,
      onZoomChange,
      snapStep,
      zoomSource,
    }),
    [axis.maxZoom, onZoomChange, snapStep, state.fit, zoomSource]
  );
  return { frame, snap, state, timeline };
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
      element.scrollTop = axis.zoomAround(
        event.deltaY < 0 ? 1.15 : 1 / 1.15,
        event.clientY - element.getBoundingClientRect().top,
        element.scrollTop
      );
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
 * travel, on its own scale and by its own step; a drag is one gesture of
 * both, and one step of the `history` that tracks them; either guard's
 * refusal cancels the point; each axis reads in its parameter's unit.
 */
export function useXY(
  x: Parameter,
  y: Parameter,
  history?: Pick<ModelHistory, "batch">
) {
  const xValue = useSyncExternalStore(x.subscribe, x.get, x.get);
  const yValue = useSyncExternalStore(y.subscribe, y.get, y.get);
  const onValueChange = useCallback(
    (
      point: { x: number; y: number },
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      // Either refused, the point is: a gesture this step opened is closed, both axes put back.
      const moved = dragStep([x, y], origin, () => {
        const movedX = x.setPosition(point.x, origin);
        const movedY = y.setPosition(point.y, origin);
        return { ok: movedX.ok && movedY.ok };
      });
      if (!moved.ok) {
        details.cancel();
      }
    },
    [x, y]
  );
  const onValueCommit = useCallback(() => {
    // Each commits its own part, the two one step of undo.
    const end = () => {
      x.end();
      y.end();
    };
    if (history) {
      history.batch(end);
    } else {
      end();
    }
  }, [history, x, y]);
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
      stepX: travelStepOf(x.descriptor),
      stepY: travelStepOf(y.descriptor),
      value: { x: x.position(), y: y.position() },
      values: { x: xValue, y: yValue },
    };
  }, [onValueChange, onValueCommit, x, xValue, y, yValue]);
}

/**
 * A device's envelope in a React view: the props that bind an Envelope to its
 * four parameters, its points drawn from them, a handle for each point a
 * person moves and none for its ends. A point dragged, or moved by a key,
 * sets its parameters on their steps as one gesture, and one step of the
 * `history` that tracks them; a guard's refusal cancels it; the points move
 * as the parameters do, whoever changes them.
 */
export function useEnvelope(
  envelope: DeviceEnvelope,
  history?: Pick<ModelHistory, "batch">
) {
  const value = useSyncExternalStore(
    envelope.subscribe,
    envelope.points,
    envelope.points
  );
  const onValueChange = useCallback(
    (
      points: { x: number; y: number }[],
      details: {
        cancel: () => void;
        index?: number;
        reason: string;
        source?: string;
      }
    ) => {
      if (!envelope.change(points, details)) {
        details.cancel();
      }
    },
    [envelope]
  );
  const onValueCommit = useCallback(
    () => envelope.end(history),
    [envelope, history]
  );
  return useMemo(
    () => ({
      "aria-label": envelope.name,
      curves: false,
      "data-agent-hidden": "",
      formatValue: (_point: { x: number; y: number }, index: number) =>
        envelope.describe(index),
      getPointLabel: envelope.label,
      maxPoints: value.length,
      minPoints: value.length,
      movePoint: envelope.move,
      onValueChange,
      onValueCommit,
      value,
    }),
    [envelope, onValueChange, onValueCommit, value]
  );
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

/**
 * What makes the changes of a control that never says when it is let go, such
 * as a device's panel, one step: `const oneStep = useHold(chains)`, then
 * `oneStep(() => chains.set(...))` at each change. Those made while a pointer
 * or a key is held, or during a run of the wheel, are one gesture of the
 * model, given up as the control is by Escape. One of it serves every control
 * of a view.
 */
export function useHold(model: Holdable) {
  const hold = useMemo(() => createHold(model), [model]);
  useEffect(() => hold.watch(), [hold]);
  return hold.change;
}

/** The page's keyboard layout, once the browser tells it: the letter each key writes, by its place. Undefined until then, and where the browser does not tell it. */
export function useKeyboardLayout() {
  const [layout, setLayout] = useState<ReadonlyMap<string, string>>();
  useEffect(() => {
    let gone = false;
    keyboardLayout().then((found) => {
      if (!gone) {
        setLayout(found);
      }
    });
    return () => {
      gone = true;
    };
  }, []);
  return layout;
}

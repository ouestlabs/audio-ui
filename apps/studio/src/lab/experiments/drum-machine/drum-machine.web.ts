import "@ui-sdk/web/segmented-control";
import "@/components/audio-ui/pad/element";
import "@/components/audio-ui/sequencer/element";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { segmentedControlVariants } from "@/lab/elements/segmented-control";
import {
  FIELD_AREA_CLASS,
  GRID_AREA_CLASS,
  GRID_CLASS,
  PAD_CLASS,
  PAD_GRID_CLASS,
  PAD_GROUP_CLASS,
  PAD_PANEL_CLASS,
  PADS_AREA_CLASS,
  PADS_CLASS,
  PATTERN_HEAD_CLASS,
  SEGMENT_CLASS,
  SEGMENT_INDICATOR_CLASS,
  TRANSPORT_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.look";
import {
  chooseLength,
  LENGTHS_LABEL,
  PAD_KEYS,
  rowOf,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import {
  knobControl,
  volumeControl,
} from "@/lab/experiments/panel-controls.web";
import { transportBarElement } from "@/lab/experiments/transport-bar.web";
import {
  type Kit,
  LENGTH,
  LENGTHS,
  PAD_COLUMNS,
  PADS,
  panelOf,
  playheadOf,
  type RowControls,
  recordedStepsOf,
  SWING,
} from "@/lib/drum-machine";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/lib/models/arrangement/transport-keys";
import type { Parameter } from "@/lib/models/parameter";
import { bindRecordingSteps } from "@/lib/models/recording/recording-steps";
import type { Levels } from "@/lib/models/signal/levels";
import {
  bindPadKeys,
  keyboardLayout,
  padKeyLetters,
} from "@/lib/models/trigger/computer-keys";
import { bindParameter, bindSequence, bindTrigger } from "@/lib/models/web";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/** The bar as custom elements, as the React one is: the transport. Returns how to take it away. */
export function mountDrumMachineBarElements(
  into: Element,
  {
    meter,
    recording,
    transport,
  }: Pick<Kit, "meter" | "recording" | "transport">
) {
  const transportBar = transportBarElement({
    meter,
    recording,
    shortcuts: transportSwitchKeys,
    transport,
  });
  const bar = tag("div", TRANSPORT_AREA_CLASS, [transportBar.element]);
  into.append(bar);
  return {
    remove: () => {
      transportBar.remove();
      bar.remove();
    },
  };
}

/** A pad's panel, as in React: its Drum Synth's controls by its groups, a knob each, its voice by a detent per drum, then its pan and its volume, the pad's meter beside the volume's dial. Returns it and how to unbind it. */
function padControls(sound: RowControls, levels: Levels) {
  const stops: (() => void)[] = [];
  const groups = panelOf(sound).map((group) => {
    const element = tag(
      "div",
      PAD_GROUP_CLASS,
      group.controls.map(({ kind, parameter }) => {
        const made =
          kind === "volume"
            ? volumeControl(parameter, levels)
            : knobControl(parameter);
        stops.push(made.stop);
        return made.element;
      })
    );
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", group.label);
    return element;
  });
  const element = tag("div", PAD_PANEL_CLASS, groups);
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", sound.controls.panel.label);
  return {
    element,
    stop: () => {
      for (const stop of stops) {
        stop();
      }
    },
  };
}

/** Binds the lengths at hand to the pattern's length, as `bindChoice` binds a choice: the one it is shown, none while it is another, a press setting it and the guard's refusal taking the press back. Returns how to unbind. */
function bindLengths(element: HTMLElement, length: Parameter) {
  const target = element as HTMLElement & { value?: string | null };
  const show = () => {
    target.value = String(length.get());
  };
  show();
  const stop = length.subscribe(show);
  const onValueChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: string | null;
    }>;
    if (!chooseLength(length, detail.value, detail)) {
      event.preventDefault();
      queueMicrotask(show);
    }
  };
  element.addEventListener("valuechange", onValueChange);
  return () => {
    stop();
    element.removeEventListener("valuechange", onValueChange);
  };
}

/** The pattern's head over the grid, as in React: its length, the lengths at hand on ui-sdk's segmented control, its swing, and the velocity the computer's keys strike at. Returns it and how to unbind it. */
function patternHead({
  length,
  swing,
  velocity,
}: Pick<Kit, "length" | "swing" | "velocity">) {
  const segmented = tag("ui-segmented-control", segmentedControlVariants(), [
    tag("ui-segmented-control-indicator", SEGMENT_INDICATOR_CLASS),
    ...LENGTHS.map((each) => {
      const item = tag("ui-segmented-control-item", SEGMENT_CLASS, [
        String(each),
      ]);
      item.setAttribute("value", String(each));
      item.setAttribute("dir", "auto");
      return item;
    }),
  ]);
  segmented.setAttribute("data-size", "default");
  segmented.setAttribute("aria-label", LENGTHS_LABEL);
  segmented.setAttribute("data-agent-hidden", "");
  const lengthField = parameterField(length.label, { unit: LENGTH.unit });
  const swingField = parameterField(swing.label, { unit: SWING.unit });
  const velocityField = parameterField(velocity.label);
  const stops = [
    bindLengths(segmented, length),
    bindParameter(lengthField, length, "field"),
    bindParameter(swingField, swing, "field"),
    bindParameter(velocityField, velocity, "field"),
  ];
  return {
    element: tag("div", PATTERN_HEAD_CLASS, [
      tag("div", FIELD_AREA_CLASS, [lengthField]),
      segmented,
      tag("div", FIELD_AREA_CLASS, [swingField]),
      tag("div", FIELD_AREA_CLASS, [velocityField]),
    ]),
    stop: () => {
      for (const stop of stops) {
        stop();
      }
    },
  };
}

/**
 * The pads and the pattern as custom elements, as the React ones are: the
 * pads three to a row, each with the letter of the computer's key that
 * strikes it, which strike them over the page, the one chosen edged, its
 * panel under them; beside them the grid, a row of steps per pad, the
 * velocities of the pad chosen under its row, the step the transport plays
 * marked; the transport's keys over the page. Returns them, and how to take
 * them away.
 */
export function mountDrumMachineElements(
  into: Element,
  {
    chosen,
    controlsOf,
    length,
    levels,
    meter,
    pads,
    pattern,
    recording,
    swing,
    transport,
    velocity,
  }: Kit
) {
  const pad = document.createElement("audio-ui-pad");
  pad.setAttribute("class", PAD_GRID_CLASS);
  // Laid out as the computer's keys that strike them, right to left too.
  pad.setAttribute("dir", "ltr");
  pad.setAttribute("columns", String(PAD_COLUMNS));
  pad.style.setProperty("--pad-columns", String(PAD_COLUMNS));
  const buttons = PADS.pads.map((each) => {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", each.id);
    const button = tag("button", PAD_CLASS, [each.label]);
    item.append(button);
    pad.append(item);
    return { button, id: each.id };
  });
  // The letter of the computer's key that strikes each pad, on it.
  const mark = (layout?: ReadonlyMap<string, string>) => {
    const letters = padKeyLetters(PAD_KEYS, layout);
    for (const { button, id } of buttons) {
      const letter = letters.get(id);
      if (letter) {
        button.setAttribute("aria-keyshortcuts", letter);
        button.dataset.computerKey = letter;
      }
    }
  };
  mark();
  keyboardLayout().then(mark);
  const sequencer = document.createElement("audio-ui-sequencer");
  sequencer.setAttribute("aria-label", pattern.label);
  sequencer.setAttribute(
    "row-labels",
    JSON.stringify(pattern.lanes().map((lane) => lane.label))
  );
  sequencer.setAttribute("beat-every", "4");
  // Its time runs left to right, right to left too.
  sequencer.setAttribute("dir", "ltr");
  sequencer.setAttribute("class", GRID_CLASS);
  sequencer.setAttribute("size", "sm");
  sequencer.toggleAttribute("shade-by-velocity", true);
  // The step the transport plays, a source and not an attribute.
  Object.assign(sequencer, { source: playheadOf(transport) });
  const column = tag("div", PADS_AREA_CLASS, [tag("div", PADS_CLASS, [pad])]);
  // The pad chosen, edged on the pads, its velocities under its row, its panel under the pads.
  let drawn: { id: unknown; remove: () => void } | undefined;
  const choose = () => {
    const picked = chosen.get();
    sequencer.setAttribute("velocity-row", String(rowOf(picked)));
    for (const { button, id } of buttons) {
      button.toggleAttribute("data-chosen", id === picked);
    }
    if (drawn?.id === picked) {
      return;
    }
    drawn?.remove();
    drawn = undefined;
    const sound = controlsOf(String(picked));
    if (sound) {
      const { element, stop } = padControls(sound, levels);
      column.append(element);
      drawn = {
        id: picked,
        remove: () => {
          stop();
          element.remove();
        },
      };
    }
  };
  choose();
  const head = patternHead({ length, swing, velocity });
  const panel = tag("div", "flex h-full", [
    column,
    tag("div", GRID_AREA_CLASS, [head.element, sequencer]),
  ]);
  into.append(panel);
  const unbind = [
    head.stop,
    bindTrigger(pad, pads),
    bindPadKeys(panel, { keys: PAD_KEYS, trigger: pads, velocity }),
    bindSequence(sequencer, pattern),
    bindTransportKeys(panel, { meter, recording, transport }),
    bindRecordingSteps(panel, recording, recordedStepsOf({ pads, pattern })),
    chosen.subscribe(choose),
  ];
  return {
    elements: { pad, sequencer },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      drawn?.remove();
      panel.remove();
    },
  };
}

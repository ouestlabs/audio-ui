import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/vue/segmented-control";
import {
  computed,
  createApp,
  defineComponent,
  h,
  onScopeDispose,
  shallowRef,
} from "vue";
import Pad from "@/components/audio-ui/pad/Pad.vue";
import PadItem from "@/components/audio-ui/pad/PadItem.vue";
import ParameterField from "@/components/audio-ui/parameter-field/ParameterField.vue";
import Sequencer from "@/components/audio-ui/sequencer/Sequencer.vue";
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
  ChoiceControl,
  NumberControl,
  VolumeControl,
} from "@/lab/experiments/panel-controls.vue";
import { TransportBar } from "@/lab/experiments/transport-bar.vue";
import {
  type Kit,
  LENGTHS,
  PAD_COLUMNS,
  PADS,
  panelOf,
  playheadOf,
  type RowControls,
  recordedStepsOf,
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
import { useParameter, useSequence, useTrigger } from "@/lib/models/vue";

/** The bar in Vue, as the React one is: the transport. Returns how to take it away. */
export function mountDrumMachineBarVue(
  into: Element,
  {
    meter,
    recording,
    transport,
  }: Pick<Kit, "meter" | "recording" | "transport">
) {
  const app = createApp(
    defineComponent(
      () => () =>
        h("div", { class: TRANSPORT_AREA_CLASS, "data-agent-hidden": "" }, [
          h(TransportBar, {
            meter,
            recording,
            shortcuts: transportSwitchKeys,
            transport,
          }),
        ])
    )
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}

/** The pad chosen, followed while the component is there. */
function chosenRef(chosen: Parameter) {
  const picked = shallowRef(chosen.get());
  onScopeDispose(
    chosen.subscribe(() => {
      picked.value = chosen.get();
    })
  );
  return picked;
}

/** A pad's panel, as in React: its Drum Synth's controls by its groups, a knob each, its voice by a detent per drum, then its pan and its volume, the pad's meter beside the volume's dial. */
const PadControls = defineComponent(
  (props: { levels: Levels; sound: RowControls }) => {
    const groups = panelOf(props.sound);
    return () =>
      h(
        "div",
        {
          "aria-label": props.sound.controls.panel.label,
          class: PAD_PANEL_CLASS,
          role: "group",
        },
        groups.map((group) =>
          h(
            "div",
            {
              "aria-label": group.label,
              class: PAD_GROUP_CLASS,
              key: group.label,
              role: "group",
            },
            group.controls.map(({ kind, parameter }) => {
              if (kind === "volume") {
                return h(VolumeControl, {
                  key: parameter.id,
                  levels: props.levels,
                  volume: parameter,
                });
              }
              return h(kind === "choice" ? ChoiceControl : NumberControl, {
                key: parameter.id,
                parameter,
              });
            })
          )
        )
      );
  },
  { name: "PadControls", props: ["levels", "sound"] }
);

/** The pattern's head over the grid, as in React: its length, the lengths at hand, its swing, and the velocity the computer's keys strike at. */
const PatternHead = defineComponent(
  (props: Pick<Kit, "length" | "swing" | "velocity">) => {
    const lengthProps = useParameter(props.length);
    const swingProps = useParameter(props.swing);
    const velocityProps = useParameter(props.velocity);
    return () =>
      h("div", { class: PATTERN_HEAD_CLASS }, [
        h("div", { class: FIELD_AREA_CLASS, "data-agent-hidden": "" }, [
          h(ParameterField, lengthProps.value.field),
        ]),
        h(
          SegmentedControl,
          {
            "aria-label": LENGTHS_LABEL,
            class: segmentedControlVariants(),
            "data-agent-hidden": "",
            "data-size": "default",
            onValueChange: (
              value: string | null,
              details: { cancel: () => void; reason: string; source?: string }
            ) => {
              if (!chooseLength(props.length, value, details)) {
                details.cancel();
              }
            },
            value: String(lengthProps.value.field.value),
          },
          () => [
            h(SegmentedControlIndicator, { class: SEGMENT_INDICATOR_CLASS }),
            ...LENGTHS.map((each) =>
              h(
                SegmentedControlItem,
                {
                  class: SEGMENT_CLASS,
                  dir: "auto",
                  key: each,
                  value: String(each),
                },
                () => String(each)
              )
            ),
          ]
        ),
        h("div", { class: FIELD_AREA_CLASS, "data-agent-hidden": "" }, [
          h(ParameterField, swingProps.value.field),
        ]),
        h("div", { class: FIELD_AREA_CLASS, "data-agent-hidden": "" }, [
          h(ParameterField, velocityProps.value.field),
        ]),
      ]);
  },
  { name: "PatternHead", props: ["length", "swing", "velocity"] }
);

/**
 * The pads and the pattern in Vue, as the React ones are: the pads three to
 * a row, each with the letter of the computer's key that strikes it, which
 * strike them over the page, the one chosen edged, its panel under them;
 * beside them the grid, a row of steps per pad, the velocities of the pad
 * chosen under its row, the step the transport plays marked; the transport's
 * keys over the page. Returns how to take them away.
 */
export function mountDrumMachineVue(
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
  const panel = document.createElement("div");
  panel.className = "flex h-full";
  into.append(panel);
  const layout = shallowRef<ReadonlyMap<string, string>>();
  keyboardLayout().then((found) => {
    layout.value = found;
  });
  const app = createApp(
    defineComponent(() => {
      const bound = useTrigger(pads);
      const grid = useSequence(pattern);
      const picked = chosenRef(chosen);
      const letters = computed(() => padKeyLetters(PAD_KEYS, layout.value));
      const playhead = playheadOf(transport);
      return () => {
        const sound = controlsOf(String(picked.value));
        return [
          h("div", { class: PADS_AREA_CLASS }, [
            h("div", { class: PADS_CLASS }, [
              h(
                Pad,
                {
                  class: PAD_GRID_CLASS,
                  columns: PAD_COLUMNS,
                  // Laid out as the computer's keys that strike them, right to left too.
                  dir: "ltr",
                  ...bound.value.pads,
                },
                () =>
                  PADS.pads.map((pad) =>
                    h(
                      PadItem,
                      {
                        "aria-keyshortcuts": letters.value.get(pad.id),
                        class: PAD_CLASS,
                        "data-chosen": pad.id === picked.value ? "" : undefined,
                        "data-computer-key": letters.value.get(pad.id),
                        key: pad.id,
                        value: pad.id,
                      },
                      () => pad.label
                    )
                  )
              ),
            ]),
            sound
              ? h(PadControls, { key: String(picked.value), levels, sound })
              : null,
          ]),
          h("div", { class: GRID_AREA_CLASS }, [
            h(PatternHead, { length, swing, velocity }),
            h(Sequencer, {
              ...grid.value.sequencer,
              beatEvery: 4,
              class: GRID_CLASS,
              // Its time runs left to right, right to left too.
              dir: "ltr",
              shadeByVelocity: true,
              size: "sm",
              source: playhead,
              velocityRow: rowOf(picked.value),
            }),
          ]),
        ];
      };
    })
  );
  app.mount(panel);
  const stops = [
    bindPadKeys(panel, { keys: PAD_KEYS, trigger: pads, velocity }),
    bindTransportKeys(panel, { meter, recording, transport }),
    bindRecordingSteps(panel, recording, recordedStepsOf({ pads, pattern })),
  ];
  return {
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      app.unmount();
      panel.remove();
    },
  };
}

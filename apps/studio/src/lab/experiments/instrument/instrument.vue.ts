import { glyphs } from "@audio-ui/icons";
import { iconVNode } from "@audio-ui/icons/vue";
import {
  Menu,
  MenuContent,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@ui-sdk/vue/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/vue/popover";
import { Toggle } from "@ui-sdk/vue/toggle";
import {
  computed,
  createApp,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  shallowRef,
} from "vue";
import { Envelope } from "@/components/audio-ui/envelope/vue";
import { Fader } from "@/components/audio-ui/fader/vue";
import { Knob } from "@/components/audio-ui/knob/vue";
import { Meter } from "@/components/audio-ui/meter/vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/vue";
import { Plot } from "@/components/audio-ui/plot/vue";
import { XYPad } from "@/components/audio-ui/xypad/vue";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import {
  BAR_ITEM_CLASS,
  BAR_ITEMS,
  BAR_ROW_CLASS,
  COMPUTER_KEY_CLASS,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  DEVICE_NAME_CLASS,
  DOCKED_PIANO_CLASS,
  EDITED_MARK,
  ENVELOPE_CLASS,
  FADER_CLASS,
  FADER_COLUMN_CLASS,
  FILTER_CONTROL_CLASS,
  FILTER_PAD_CLASS,
  FILTER_PAD_HEIGHT,
  FILTER_VALUES_CLASS,
  type FilterPad,
  FOLDED_CLASS,
  filterResponse,
  followInstrument,
  GROUP_CLASS,
  GROUP_ROW_CLASS,
  GROUP_TITLE_CLASS,
  INSTRUMENT_CARET_CLASS,
  INSTRUMENT_CHECK_CLASS,
  INSTRUMENT_ITEM_CLASS,
  INSTRUMENT_MENU_CLASS,
  INSTRUMENT_TRIGGER_CLASS,
  INSTRUMENTS,
  KBD_CLASS,
  KEYBOARD_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  MORE_LABEL,
  movesOf,
  NO_GRID,
  OUTPUT_METER,
  PANEL_AREA_CLASS,
  PANEL_CLASS,
  type Playing,
  PRESET_NAME_CLASS,
  RESPONSE_AXES,
  RESPONSE_CLASSES,
  RESPONSE_FRAME_CLASS,
  RESPONSE_GRID,
  type Synth,
  type Synths,
  sectionsOf,
  shortLabel,
  TITLE_GLYPH_CLASS,
  TOGGLE_CONTROL_CLASS,
  VOLUME_CLASS,
  VOLUME_COLUMN_CLASS,
} from "@/lab/experiments/instrument/instrument.model";
import { cn } from "@/lib/utils";
import type { DeviceEnvelope } from "@/models/device/envelope";
import type { Parameter } from "@/models/parameter";
import type { Levels } from "@/models/signal/levels";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindFold, FOLD_HEAD, FOLD_ITEM } from "@/models/view/fold";
import {
  useChoice,
  useEnvelope,
  useParameter,
  useToggle,
  useTrigger,
  useXY,
} from "@/models/vue";

/** The page's keyboard layout, filled once the browser tells it. */
function layoutRef() {
  const layout = shallowRef<ReadonlyMap<string, string>>();
  keyboardLayout().then((found) => {
    layout.value = found;
  });
  return layout;
}

/**
 * The instrument's bar in Vue, as in React: the instrument's name, a menu of
 * the five, its preset's under it, starred once a control moved since it was
 * loaded, the octave and the velocity of the computer's keys, each with the
 * letters that move it, and Hold, on one row, the last of them in a ⋯ popover
 * while the row has no room for them. Returns how to take it away.
 */
export function mountInstrumentBarVue(
  into: Element,
  {
    hold,
    instrument,
    octave,
    synths,
    velocity,
  }: Omit<Playing, "keys"> & { synths: Synths }
) {
  const layout = layoutRef();
  const playingId = shallowRef(String(instrument.get()));
  const preset = shallowRef("");
  const edited = shallowRef(false);
  // The instrument playing's preset, followed from one instrument to the next.
  const stopFollowing = followInstrument(instrument, synths, (playing) => {
    playingId.value = playing.id;
    const show = () => {
      preset.value = playing.presets.get();
      edited.value = playing.presets.edited();
    };
    show();
    return playing.presets.subscribe(show);
  });
  const choose = (
    wanted: string,
    details?: { cancel?: () => void; reason?: string }
  ) => {
    const origin = {
      reason: details?.reason ?? "menu",
      source: "user" as const,
    };
    if (!instrument.set(wanted, origin).ok) {
      details?.cancel?.();
    }
  };
  const app = createApp(
    defineComponent(() => {
      const octaveProps = useParameter(octave);
      const velocityProps = useParameter(velocity);
      const holding = useToggle(hold);
      const row = shallowRef<HTMLElement>();
      const kept = shallowRef(BAR_ITEMS);
      let stopFolding: (() => void) | undefined;
      onMounted(() => {
        if (row.value) {
          stopFolding = bindFold(row.value, BAR_ITEMS, (count) => {
            kept.value = count;
          });
        }
      });
      onBeforeUnmount(() => stopFolding?.());
      const field = (
        props: (typeof octaveProps.value)["field"],
        moves: readonly string[],
        index: number
      ) =>
        h("div", { class: BAR_ITEM_CLASS, [FOLD_ITEM]: index, key: index }, [
          h("div", { class: "w-32", "data-agent-hidden": "" }, [
            h(ParameterField, props),
          ]),
          ...moves.map((key) => h("kbd", { class: KBD_CLASS, key }, key)),
        ]);
      return () => {
        const moves = movesOf(layout.value);
        const { name } = synths.get(playingId.value);
        const items = [
          field(octaveProps.value.field, moves.octave, 0),
          field(velocityProps.value.field, moves.velocity, 1),
          h(
            Toggle,
            {
              ...holding.value,
              class: cn(toggleVariants({ variant: "outline" }), "shrink-0"),
              [FOLD_ITEM]: 2,
              key: 2,
            },
            () => [iconVNode(glyphs.sustain), "Hold"]
          ),
        ];
        return h("div", { class: BAR_ROW_CLASS, ref: row }, [
          h("span", { class: DEVICE_NAME_CLASS, [FOLD_HEAD]: "" }, [
            h(Menu, null, {
              default: () => [
                h(
                  MenuTrigger,
                  {
                    "aria-label": `${instrument.label}: ${name}`,
                    class: INSTRUMENT_TRIGGER_CLASS,
                    "data-agent-hidden": "",
                  },
                  {
                    default: () => [
                      name,
                      iconVNode(glyphs.chevron, {
                        class: INSTRUMENT_CARET_CLASS,
                      }),
                    ],
                  }
                ),
                h(
                  MenuContent,
                  {
                    "aria-label": instrument.label,
                    class: INSTRUMENT_MENU_CLASS,
                    "data-agent-hidden": "",
                  },
                  {
                    default: () => [
                      h(
                        MenuRadioGroup,
                        { onValueChange: choose, value: playingId.value },
                        {
                          default: () =>
                            INSTRUMENTS.map(({ device, id }) =>
                              h(
                                MenuRadioItem,
                                {
                                  class: INSTRUMENT_ITEM_CLASS,
                                  closeOnSelect: true,
                                  key: id,
                                  value: id,
                                },
                                {
                                  default: () => [
                                    device.name,
                                    h(
                                      MenuItemIndicator,
                                      { class: INSTRUMENT_CHECK_CLASS },
                                      { default: () => iconVNode(glyphs.check) }
                                    ),
                                  ],
                                }
                              )
                            ),
                        }
                      ),
                    ],
                  }
                ),
              ],
            }),
            h("span", { class: PRESET_NAME_CLASS }, [
              preset.value,
              ...(edited.value
                ? [
                    h(
                      "span",
                      { "aria-hidden": "true", title: EDITED_MARK.title },
                      EDITED_MARK.text
                    ),
                    h("span", { class: "sr-only" }, EDITED_MARK.spoken),
                  ]
                : []),
            ]),
          ]),
          ...items.slice(0, kept.value),
          ...(kept.value < items.length
            ? [
                h(Popover, null, {
                  default: () => [
                    h(
                      PopoverTrigger,
                      {
                        "aria-label": MORE_LABEL,
                        class: buttonVariants({
                          size: "icon",
                          variant: "outline",
                        }),
                        "data-agent-hidden": "",
                      },
                      { default: () => iconVNode(glyphs.more) }
                    ),
                    h(
                      PopoverContent,
                      {
                        align: "end",
                        "aria-label": MORE_LABEL,
                        class: FOLDED_CLASS,
                        "data-agent-hidden": "",
                      },
                      { default: () => items.slice(kept.value) }
                    ),
                  ],
                }),
              ]
            : []),
        ]);
      };
    })
  );
  app.mount(into);
  return {
    remove: () => {
      stopFollowing();
      app.unmount();
    },
  };
}

/** A control of the panel, as in React: its name over its knob, its value under it. */
const column = (
  parameter: Parameter,
  label: string,
  knob: object,
  className = CONTROL_CLASS
) =>
  h("div", { class: className }, [
    h(
      "span",
      {
        "aria-hidden": "true",
        class: CONTROL_LABEL_CLASS,
        title: parameter.label,
      },
      label
    ),
    h(Knob, {
      ...knob,
      class: KNOB_CLASS,
      editableValue: true,
      size: "sm",
      valueLabel: "always",
    }),
  ]);

/** A number of the synth on a knob, by its value on its scale. */
const NumberControl = defineComponent(
  (props: { group: string; parameter: Parameter }) => {
    const bound = useParameter(props.parameter);
    return () =>
      column(
        props.parameter,
        shortLabel(props.parameter.label, props.group),
        bound.value.control
      );
  },
  { name: "NumberControl", props: ["group", "parameter"] }
);

/** A choice of the instrument on a knob, a detent and a tick per option: the poly synth's chorus, the organ's rotary. */
const ChoiceControl = defineComponent(
  (props: { group: string; parameter: Parameter }) => {
    const { knob } = useChoice(props.parameter);
    return () =>
      column(
        props.parameter,
        shortLabel(props.parameter.label, props.group),
        knob.value
      );
  },
  { name: "ChoiceControl", props: ["group", "parameter"] }
);

/** A control's name over it, as a knob's. */
const nameOf = (parameter: Parameter, group: string) =>
  h(
    "span",
    {
      "aria-hidden": "true",
      class: CONTROL_LABEL_CLASS,
      title: parameter.label,
    },
    shortLabel(parameter.label, group)
  );

/** A toggle of the instrument on a button, its name over it, as in React: the organ's percussion. */
const ToggleControl = defineComponent(
  (props: { group: string; parameter: Parameter }) => {
    const toggle = useToggle(props.parameter);
    return () =>
      h("div", { class: CONTROL_CLASS }, [
        nameOf(props.parameter, props.group),
        h(
          Toggle,
          {
            ...toggle.value,
            class: cn(
              toggleVariants({ size: "sm", variant: "outline" }),
              TOGGLE_CONTROL_CLASS
            ),
          },
          () => [iconVNode(glyphs.power)]
        ),
      ]);
  },
  { name: "ToggleControl", props: ["group", "parameter"] }
);

/** A control of the instrument on a fader by its travel, its name over it, as in React: the organ's drawbars, each by its footage. */
const FaderControl = defineComponent(
  (props: { group: string; parameter: Parameter }) => {
    const bound = useParameter(props.parameter);
    return () =>
      h("div", { class: FADER_COLUMN_CLASS }, [
        nameOf(props.parameter, props.group),
        h(Fader, { ...bound.value.travel, class: FADER_CLASS, size: "sm" }),
      ]);
  },
  { name: "FaderControl", props: ["group", "parameter"] }
);

/** The component a control of the panel is drawn with, by its kind. */
const controlOf = (parameter: Parameter) => {
  const { kind } = parameter.descriptor;
  if (kind === "choice") {
    return ChoiceControl;
  }
  return kind === "toggle" ? ToggleControl : NumberControl;
};

/** The filter's cutoff and resonance on a pad over its response, as in React: a drag one gesture of both, the curve moving as either does, their values under it. */
const FilterControl = defineComponent(
  (props: FilterPad & Pick<Synth, "history">) => {
    const pad = useXY(props.cutoff, props.resonance, props.history);
    return () => {
      const bound = pad.value;
      const { cutoff, resonance } = props;
      const fn = filterResponse(Number(cutoff.get()), Number(resonance.get()));
      return h("div", { class: FILTER_CONTROL_CLASS }, [
        h("div", { class: RESPONSE_FRAME_CLASS }, [
          h(
            Plot.Root,
            {
              ...RESPONSE_AXES,
              "aria-hidden": "true",
              class: RESPONSE_CLASSES.root,
              "data-agent-hidden": "",
            },
            {
              default: () => [
                h(Plot.Grid, {
                  class: RESPONSE_CLASSES.grid,
                  ...RESPONSE_GRID,
                }),
                h(Plot.Curve, {
                  class: RESPONSE_CLASSES.area,
                  fillTo: RESPONSE_AXES.minY,
                  fn,
                  samples: 192,
                }),
                h(Plot.Curve, {
                  class: RESPONSE_CLASSES.curve,
                  fn,
                  samples: 192,
                }),
              ],
            }
          ),
          h(
            "div",
            { class: FILTER_PAD_CLASS, style: { height: FILTER_PAD_HEIGHT } },
            [h(XYPad, { ...bound, valueDisplay: "hidden" })]
          ),
        ]),
        h("div", { "aria-hidden": "true", class: FILTER_VALUES_CLASS }, [
          h("span", `${cutoff.label} ${cutoff.display()}`),
          h("span", `${resonance.label} ${resonance.display()}`),
        ]),
      ]);
    };
  },
  { name: "FilterControl", props: ["cutoff", "history", "resonance"] }
);

/** The synth's envelope before its knobs, as in React: its attack, decay, sustain and release drawn, a handle for each point a person moves. */
const EnvelopeControl = defineComponent(
  (props: { envelope: DeviceEnvelope } & Pick<Synth, "history">) => {
    const bound = useEnvelope(props.envelope, props.history);
    return () =>
      h(Envelope, { ...bound.value, class: ENVELOPE_CLASS, grid: NO_GRID });
  },
  { name: "EnvelopeControl", props: ["envelope", "history"] }
);

/** The volume on a knob with the output's meter beside its dial, as in React: each channel's level and peak drawn from the levels' source, never a render, the clip lit. */
const VolumeControl = defineComponent(
  (props: { levels: Levels; volume: Parameter }) => {
    const bound = useParameter(props.volume);
    return () =>
      h("div", { class: VOLUME_CLASS }, [
        column(
          props.volume,
          props.volume.label,
          bound.value.control,
          VOLUME_COLUMN_CLASS
        ),
        h(Meter, {
          ...OUTPUT_METER,
          "aria-label": props.levels.label,
          class: METER_CLASS,
          "data-agent-hidden": "",
          size: "sm",
          source: props.levels.source,
        }),
      ]);
  },
  { name: "VolumeControl", props: ["levels", "volume"] }
);

/**
 * The instrument in Vue, as in React: the synth's panel, its controls in its
 * sections, each titled, the filter's pad, its other controls knobs, the
 * chorus before the volume, the output's meter beside it, and the
 * keyboard under it, the keys the computer's keys play marked with their
 * letter; the computer's keys play it over the page. Returns how to take it
 * away.
 */
export function mountInstrumentVue(
  into: Element,
  {
    keys,
    levels,
    octave,
    synth,
    velocity,
  }: Pick<Playing, "keys" | "octave" | "velocity"> & {
    levels: Levels;
    synth: Synth;
  }
) {
  const panel = document.createElement("div");
  panel.className = "flex h-full flex-col";
  into.append(panel);
  const layout = layoutRef();
  const { history } = synth;
  const sections = sectionsOf(synth);
  const app = createApp(
    defineComponent(() => {
      const octaveProps = useParameter(octave);
      const piano = useTrigger(keys);
      const letters = computed(() =>
        computerKeyLetters(Number(octaveProps.value.field.value), layout.value)
      );
      return () => [
        h("div", { class: PANEL_AREA_CLASS }, [
          h(
            "div",
            { class: PANEL_CLASS },
            sections.map((section) =>
              h(
                "div",
                {
                  "aria-label": section.label,
                  class: GROUP_CLASS,
                  key: section.label,
                  role: "group",
                  style: { flexGrow: section.grow },
                },
                [
                  h(
                    "span",
                    { "aria-hidden": "true", class: GROUP_TITLE_CLASS },
                    [
                      section.glyph
                        ? iconVNode(section.glyph, { class: TITLE_GLYPH_CLASS })
                        : null,
                      section.label,
                    ]
                  ),
                  h("div", { class: GROUP_ROW_CLASS }, [
                    section.pad
                      ? h(FilterControl, { ...section.pad, history })
                      : null,
                    section.envelope
                      ? h(EnvelopeControl, {
                          envelope: section.envelope,
                          history,
                        })
                      : null,
                    ...(section.faders ?? []).map((parameter) =>
                      h(FaderControl, {
                        group: section.prefix,
                        key: parameter.id,
                        parameter,
                      })
                    ),
                    // A number by its value, a choice by its detents, a toggle on a button.
                    ...section.parameters.map((parameter) =>
                      h(controlOf(parameter), {
                        group: section.prefix,
                        key: parameter.id,
                        parameter,
                      })
                    ),
                    section.volume
                      ? h(VolumeControl, { levels, volume: section.volume })
                      : null,
                  ]),
                ]
              )
            )
          ),
        ]),
        h("div", { class: KEYBOARD_CLASS }, [
          h(
            PianoPrimitive.Root,
            {
              ...piano.value.piano,
              class: cn(pianoParts.piano, DOCKED_PIANO_CLASS),
              "data-slot": "piano",
            },
            {
              default: ({ state }: { state: { pitches: readonly number[] } }) =>
                state.pitches.map((pitch) =>
                  h(PianoPrimitive.Key, {
                    "aria-keyshortcuts": letters.value.get(pitch),
                    class: cn(pianoParts["piano-key"], COMPUTER_KEY_CLASS),
                    "data-computer-key": letters.value.get(pitch),
                    key: pitch,
                    pitch,
                  })
                ),
            }
          ),
        ]),
      ];
    })
  );
  app.mount(panel);
  const stop = bindComputerKeys(panel, { octave, trigger: keys, velocity });
  return {
    remove: () => {
      stop();
      app.unmount();
      panel.remove();
    },
  };
}

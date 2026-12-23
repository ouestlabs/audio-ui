import { check } from "@audio-ui/icons/glyphs";
import { iconVNode } from "@audio-ui/icons/vue";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
} from "@ui-sdk/vue/menu";
import { defineComponent, h, onScopeDispose, ref } from "vue";
import ParameterField from "@/components/audio-ui/parameter-field/ParameterField.vue";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import { Transport as TransportView } from "@/components/audio-ui/transport/Transport";
import { transportChrome } from "@/components/audio-ui/transport-parts";
import { transportOptionsOf } from "@/lib/models/arrangement/transport-options";
import type { Meter } from "@/lib/models/meter";
import type { Parameter } from "@/lib/models/parameter";
import type { Recording } from "@/lib/models/recording";
import type { Transport } from "@/lib/models/transport";
import { useParameter } from "@/lib/models/vue";

/** A parameter's field in the bar, bound as React's is. */
const Field = defineComponent(
  (props: { parameter: Parameter }) => {
    const bound = useParameter(props.parameter);
    return () =>
      h("div", { class: "w-44" }, [h(ParameterField, bound.value.field)]);
  },
  { name: "TransportBarField", props: ["parameter"] }
);

/** How long a count-in may be, in bars. */
const COUNT_BARS = [1, 2, 4] as const;

/** The count-in's length in the ⋯ menu, as React's bar draws it: one picked switches it on. */
export const countInBars = (transport: Transport) =>
  h(MenuGroup, null, {
    default: () => [
      h(
        MenuGroupLabel,
        { class: transportChrome["menu-label"] },
        { default: () => "Count-in" }
      ),
      h(
        MenuRadioGroup,
        {
          onValueChange: (value: string) =>
            transport.countIn(Number(value), { source: "pointer" }),
          value: String(transport.state().countIn.bars),
        },
        {
          default: () =>
            COUNT_BARS.map((bars) =>
              h(
                MenuRadioItem,
                {
                  class: transportChrome["menu-radio-item"],
                  key: bars,
                  value: String(bars),
                },
                {
                  default: () => [
                    h(
                      "span",
                      { class: transportChrome["menu-indicator"] },
                      h(MenuItemIndicator, null, {
                        default: () => iconVNode(check, { class: "size-4" }),
                      })
                    ),
                    bars === 1 ? "1 bar" : `${bars} bars`,
                  ],
                }
              )
            ),
        }
      ),
    ],
  });

/**
 * The Transport primitive over the models in Vue, as React's `TransportBar`
 * draws it: play, the loop, the position in the meter's bars and the tempo's
 * field; with a `recording`, its record button; with `metronomable`,
 * `countable`, `punchable` and `automatable`, those switches, the count-in's
 * length in the ⋯ menu with `countable`; with a `volume`, its field beside
 * the tempo. It draws again as the models change.
 */
export const TransportBar = defineComponent(
  (props: {
    automatable?: boolean;
    countable?: boolean;
    meter: Meter;
    metronomable?: boolean;
    punchable?: boolean;
    recording?: Pick<Recording, "get" | "record" | "stop" | "subscribe">;
    shortcuts?: TransportShortcuts;
    transport: Transport;
    volume?: Parameter;
  }) => {
    const bar = transportOptionsOf(
      props.transport,
      props.meter,
      props.recording
    );
    const version = ref(0);
    const bump = () => {
      version.value += 1;
    };
    const stops = [
      props.transport.subscribe(bump),
      props.recording?.subscribe(bump) ?? (() => undefined),
    ];
    onScopeDispose(() => {
      for (const stop of stops) {
        stop();
      }
    });
    return () =>
      h(
        TransportView,
        {
          ...bar.options,
          ...bar.held(),
          automatable: props.automatable ?? false,
          countable: props.countable ?? false,
          "data-draw": version.value,
          extra: props.volume ? "Tempo and volume" : "Tempo",
          metronomable: props.metronomable ?? false,
          punchable: props.punchable ?? false,
          recordable: props.recording !== undefined,
          shortcuts: props.shortcuts,
        },
        {
          default: () =>
            h(
              "div",
              { class: "flex items-center gap-3 @max-sm/transport:flex-col" },
              [
                h(Field, { parameter: props.transport.tempo }),
                props.volume ? h(Field, { parameter: props.volume }) : null,
              ]
            ),
          ...(props.countable
            ? { menu: () => countInBars(props.transport) }
            : {}),
        }
      );
  },
  {
    name: "TransportBar",
    props: [
      "automatable",
      "countable",
      "meter",
      "metronomable",
      "punchable",
      "recording",
      "shortcuts",
      "transport",
      "volume",
    ],
  }
);

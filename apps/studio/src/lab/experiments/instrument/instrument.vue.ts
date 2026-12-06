import { Toggle } from "@ui-sdk/vue/toggle";
import { computed, createApp, defineComponent, h, shallowRef } from "vue";
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import { PianoPrimitive, pianoParts } from "@/components/audio-ui/piano/vue";
import { toggleVariants } from "@/components/ui/toggle";
import {
  COMPUTER_KEY_CLASS,
  KBD_CLASS,
  movesOf,
  type Playing,
} from "@/lab/experiments/instrument/instrument.model";
import { cn } from "@/lib/utils";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { useParameter, useToggle, useTrigger } from "@/models/vue";

/**
 * The instrument in Vue, as in React: its bar (the octave and the velocity of
 * the computer's keys, and Hold), what it is, and the keyboard across it, the
 * keys the computer's keys play marked with their letter; the computer's keys
 * play it over the page. Returns how to take it away.
 */
export function mountInstrumentVue(
  into: Element,
  { hold, keys, octave, velocity }: Playing
) {
  const panel = document.createElement("div");
  panel.className = "flex h-full w-full flex-col";
  into.append(panel);
  const layout = shallowRef<ReadonlyMap<string, string>>();
  keyboardLayout().then((found) => {
    layout.value = found;
  });
  const app = createApp(
    defineComponent(() => {
      const octaveProps = useParameter(octave);
      const velocityProps = useParameter(velocity);
      const holding = useToggle(hold);
      const piano = useTrigger(keys);
      const letters = computed(() =>
        computerKeyLetters(Number(octaveProps.value.field.value), layout.value)
      );
      const field = (
        props: (typeof octaveProps.value)["field"],
        moves: readonly string[]
      ) =>
        h("div", { class: "flex items-center gap-1.5" }, [
          h("div", { class: "w-32", "data-agent-hidden": "" }, [
            h(ParameterField, props),
          ]),
          ...moves.map((key) => h("kbd", { class: KBD_CLASS, key }, key)),
        ]);
      return () => {
        const moves = movesOf(layout.value);
        return [
          h(
            "div",
            {
              class:
                "flex shrink-0 items-center gap-6 border-b bg-background px-3 py-2",
            },
            [
              h("div", { class: "flex items-center gap-4" }, [
                field(octaveProps.value.field, moves.octave),
                field(velocityProps.value.field, moves.velocity),
                h(
                  Toggle,
                  {
                    ...holding.value,
                    class: cn(toggleVariants({ variant: "outline" })),
                  },
                  () => "Hold"
                ),
              ]),
            ]
          ),
          h(
            "div",
            {
              class: "flex min-h-0 flex-1 items-center justify-center p-6",
            },
            [
              h("div", { class: "flex max-w-md flex-col gap-1 text-center" }, [
                h("span", { class: "font-medium" }, polySynthDevice.name),
                h(
                  "p",
                  { class: "text-muted-foreground text-sm" },
                  polySynthDevice.description
                ),
              ]),
            ]
          ),
          h("div", { class: "h-56 shrink-0 border-t p-3" }, [
            h(
              PianoPrimitive.Root,
              {
                ...piano.value.piano,
                class: cn(pianoParts.piano, "h-full"),
                "data-slot": "piano",
              },
              {
                default: ({
                  state,
                }: {
                  state: { pitches: readonly number[] };
                }) =>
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
      };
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

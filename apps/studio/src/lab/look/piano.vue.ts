import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { piano } from "@/components/audio-ui/piano/core";
import { cn } from "@/lib/utils";

/*
 * What the keyboard wears in Vue: the same classes as `react` and `web` give
 * its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the keyboard is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the keyboard's props: the React piano applies
 * these classes, and `registry:build` writes them as plain CSS on the parts
 * for every other framework. The root carries `data-size`; a key, its
 * `data-color` and `data-selected`.
 */
export const pianoParts = Object.freeze({
  piano:
    "rounded-xl border border-transparent bg-card ring-1 ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:ring-3 hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 has-focus-visible:border-ring active:border-ring motion-reduce:transition-none [--piano-key-white:oklch(0.985_0_0)] [--piano-key-black:oklch(0.205_0_0)] w-full touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50",
  "piano-key":
    "top-0 outline-none transition-colors duration-100 ease-out focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset data-[color=white]:z-0 data-[color=white]:h-full data-[color=white]:border-[color:color-mix(in_oklab,var(--piano-key-black)_30%,transparent)] data-[color=white]:border-x data-[color=white]:bg-(--piano-key-white) data-[color=black]:z-10 data-[color=black]:h-[60%] data-[color=black]:rounded-b-[min(var(--radius-sm),4px)] data-[color=black]:bg-(--piano-key-black) data-[selected]:data-[color]:bg-primary motion-reduce:transition-none cursor-pointer",
});

/** The parts whose look changes with the keyboard's `data-size`, by size. */
export const pianoSizes = Object.freeze({
  piano: Object.freeze({
    default: "h-32",
    lg: "h-40",
    sm: "h-24",
  }),
});

/** Which element each part is. */
const parts = createParts(piano, { key: "button", label: "span", root: "div" });

/** The name of the key it sits in, such as "C4", unless it has content of its own. */
const Label = defineComponent(
  (_props, { attrs, slots }) =>
    () =>
      h(parts.Label, attrs, {
        default:
          slots.default ??
          (({ state }: { state: { name: string } }) => state.name),
      }),
  { inheritAttrs: false, name: "PianoLabel" }
);

/** The parts of the keyboard, unstyled: for a component that draws its own, such as the roll's keys. */
export const PianoPrimitive = { Key: parts.Key, Label, Root: parts.Root };

/**
 * The keyboard, drawn as the React one is: a key for each pitch. Give it
 * `size`; the rest, such as `minPitch`, `activeNotes` and `onNoteOn`, goes to
 * the keyboard.
 */
export const Piano = defineComponent(
  (props: { size?: keyof typeof pianoSizes.piano }, { attrs }) =>
    () => {
      const size = props.size ?? "default";
      const { class: extra, ...rest } = attrs;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(pianoParts.piano, pianoSizes.piano[size], extra as string),
          "data-size": size,
          "data-slot": "piano",
        },
        {
          default: ({ state }: { state: { pitches: readonly number[] } }) =>
            state.pitches.map((pitch) =>
              h(parts.Key, {
                class: pianoParts["piano-key"],
                key: pitch,
                pitch,
              })
            ),
        }
      );
    },
  { inheritAttrs: false, name: "Piano", props: ["size"] }
);

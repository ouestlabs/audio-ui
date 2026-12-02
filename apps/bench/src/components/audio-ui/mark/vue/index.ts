import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { cn } from "@/lib/utils";
import { type MarkLook, mark } from "../core";

/** Which element each part is. */
const parts = createParts(mark, {
  canvas: "canvas",
  root: "span",
  still: "svg",
});

/** How each part of the mark is drawn: the same classes as `react` and `web`. */
export const markParts = Object.freeze({
  mark: "relative inline-flex aspect-[96/101] w-[.92em] flex-none select-none",
  "mark-still": "block size-full overflow-visible data-[hidden]:hidden",
});

/** The two lobes of the still mark. */
const LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
];

/** audio.js's mark, drawn live, as the React one is. */
export const Mark = defineComponent(
  (props: { interactive?: boolean; look?: MarkLook }, { attrs }) =>
    () => {
      const { class: extra, ...rest } = attrs;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(markParts.mark, extra as string),
          "data-slot": "mark",
          interactive: props.interactive,
          look: props.look,
        },
        {
          default: () => [
            h(
              parts.Still,
              {
                class: markParts["mark-still"],
                "data-slot": "mark-still",
                fill: "currentColor",
                stroke: "currentColor",
                "stroke-width": 4.5,
                viewBox: "0 0 96 101",
              },
              { default: () => LOBES.map((d) => h("path", { d, key: d })) }
            ),
            h(parts.Canvas, { "data-slot": "mark-canvas" }),
          ],
        }
      );
    },
  { inheritAttrs: false, name: "Mark", props: ["interactive", "look"] }
);

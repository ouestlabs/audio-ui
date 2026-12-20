import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { type XYPadPublicState, xypad } from "@/components/audio-ui/xypad/core";
import { cn } from "@/lib/utils";

/*
 * What the XY pad wears in Vue: the same classes as `react.tsx` and `web.ts`
 * give its parts. The page edits them here, in its own file.
 */
/**
 * How each part of the XY pad is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the pad's props: the React pad applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-size` and, when it fills a
 * column, `data-fill`; a line of the grid or of the crosshair carries its
 * `data-orientation`.
 */
export const xypadParts = Object.freeze({
  xypad:
    "data-disabled:cursor-not-allowed data-fill:flex data-fill:min-h-0 data-fill:grow data-fill:flex-col",
  // Filling, it takes the room it is given, down to a strip, rather than a size's height.
  "xypad-control":
    "rounded-xl bg-muted/40 in-data-frame:border in-data-frame:border-transparent in-data-frame:bg-card in-data-frame:ring-1 in-data-frame:ring-foreground/10 transition-[color,border-color,box-shadow,opacity] duration-150 ease-out hover:bg-muted/60 in-data-frame:hover:bg-card in-data-frame:hover:ring-3 in-data-frame:hover:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 in-data-frame:has-focus-visible:border-ring in-data-frame:active:border-ring motion-reduce:transition-none relative block w-full cursor-crosshair touch-none select-none overflow-hidden data-disabled:pointer-events-none data-disabled:opacity-50 in-data-fill:min-h-16 in-data-fill:grow in-data-fill:basis-0",
  "xypad-grid": "pointer-events-none absolute inset-0",
  "xypad-grid-line":
    "bg-border opacity-30 absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-crosshair":
    "bg-primary opacity-50 pointer-events-none absolute data-[orientation=horizontal]:inset-x-0 data-[orientation=vertical]:inset-y-0 data-[orientation=vertical]:left-(--xy-pad-x) data-[orientation=horizontal]:top-(--xy-pad-y) data-[orientation=horizontal]:h-px data-[orientation=vertical]:w-px",
  "xypad-thumb": "pointer-events-none absolute size-5",
  "xypad-cursor-glow":
    "rounded-full bg-primary opacity-20 blur-sm absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
  "xypad-cursor-dot":
    "rounded-[min(var(--radius-md),4px)] bg-primary shadow-sm absolute inset-1",
  "xypad-cursor-highlight":
    "rounded-full bg-primary-foreground opacity-30 absolute inset-2",
  "xypad-value":
    "rounded-[min(var(--radius-md),10px)] bg-background/90 px-2 py-1 font-mono text-muted-foreground text-xs ring-1 ring-foreground/10 backdrop-blur-md absolute top-2.5 right-2.5 z-10",
});

/** The parts whose look changes with the pad's `data-size`, by size. */
export const xypadSizes = Object.freeze({
  "xypad-control": Object.freeze({
    default: "h-48",
    lg: "h-64",
    sm: "h-40",
    xl: "h-96",
  }),
});

/** Which element each part is. */
const parts = createParts(xypad, {
  control: "div",
  label: "div",
  root: "div",
  thumb: "div",
  value: "output",
});

/** The lines of the grid, at these shares of the pad. */
const GRID_LINE_POSITIONS = [20, 40, 60, 80];

/**
 * The XY pad, drawn as the React one is: the grid, the crosshair, the thumb
 * with its cursor and the value. Give it `size`, `fill`, `frame`,
 * `valueDisplay` and `formatValue`; the rest, such as `value`, `min-x`, `max-y`
 * and `onValueChange`, goes to the pad.
 */
export const XYPad = defineComponent(
  (
    props: {
      fill?: boolean;
      /** Draws the pad on a card of its own: a border and a ring. */
      frame?: boolean;
      formatValue?: (value: { x: number; y: number }) => string;
      size?: keyof (typeof xypadSizes)["xypad-control"];
      valueDisplay?: "hidden" | "visible";
    },
    { attrs }
  ) =>
    () => {
      const size = props.size ?? "default";
      const { "aria-label": label, class: extra, ...rest } = attrs;
      const line = (position: number, orientation: string) =>
        h("div", {
          class: xypadParts["xypad-grid-line"],
          "data-orientation": orientation,
          "data-slot": "xypad-grid-line",
          key: `${orientation}-${position}`,
          style:
            orientation === "vertical"
              ? { left: `${position}%` }
              : { top: `${position}%` },
        });
      const crosshair = (orientation: string) =>
        h("div", {
          "aria-hidden": "true",
          class: xypadParts["xypad-crosshair"],
          "data-orientation": orientation,
          "data-slot": "xypad-crosshair",
        });
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(xypadParts.xypad, extra as string),
          "data-fill": props.fill ? "" : undefined,
          "data-frame": props.frame ? "" : undefined,
          "data-size": size,
          "data-slot": "xypad",
        },
        {
          default: () => [
            h(
              parts.Control,
              {
                class: cn(
                  xypadParts["xypad-control"],
                  props.fill ? undefined : xypadSizes["xypad-control"][size]
                ),
                "data-slot": "xypad-control",
              },
              {
                default: () => [
                  h(
                    "div",
                    {
                      "aria-hidden": "true",
                      class: xypadParts["xypad-grid"],
                      "data-slot": "xypad-grid",
                    },
                    [
                      ...GRID_LINE_POSITIONS.map((position) =>
                        line(position, "vertical")
                      ),
                      ...GRID_LINE_POSITIONS.map((position) =>
                        line(position, "horizontal")
                      ),
                    ]
                  ),
                  crosshair("vertical"),
                  crosshair("horizontal"),
                  h(
                    parts.Thumb,
                    {
                      "aria-label": label as string,
                      class: xypadParts["xypad-thumb"],
                      "data-slot": "xypad-thumb",
                    },
                    {
                      default: () => [
                        h("div", {
                          class: xypadParts["xypad-cursor-glow"],
                          "data-slot": "xypad-cursor-glow",
                        }),
                        h("div", {
                          class: xypadParts["xypad-cursor-dot"],
                          "data-slot": "xypad-cursor-dot",
                        }),
                        h("div", {
                          class: xypadParts["xypad-cursor-highlight"],
                          "data-slot": "xypad-cursor-highlight",
                        }),
                      ],
                    }
                  ),
                  props.valueDisplay === "hidden"
                    ? null
                    : h(
                        parts.Value,
                        {
                          class: xypadParts["xypad-value"],
                          "data-slot": "xypad-value",
                        },
                        {
                          default: ({ state }: { state: XYPadPublicState }) =>
                            props.formatValue
                              ? props.formatValue(state.value)
                              : state.formattedPair,
                        }
                      ),
                ],
              }
            ),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "XYPad",
    props: ["fill", "formatValue", "frame", "size", "valueDisplay"],
  }
);

import {
  type CSSProperties,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  type VNodeChild,
} from "vue";
import {
  pianoRollLayout,
  pianoRollParts,
  pianoRollSizes,
} from "@/registry/bases/audio-ui/elements/piano-roll-parts";
import { cn } from "@/registry/lib/utils";
import { Piano } from "@/registry/primitives/piano/vue";
import {
  type ActivePitchesSource,
  type Note,
  scaleMarks,
} from "@/registry/primitives/piano-roll/core";
import { PianoRoll as PianoRollPrimitive } from "@/registry/primitives/piano-roll/vue";
import { Timeline } from "@/registry/primitives/timeline/vue";

/** A lane under the grid: the velocities' or the chances'. */
type Level = "chance" | "velocity";

/** Lines every `gridStep` units, firmer every `accentStep`, sized from the lane's own unit so they follow the zoom. */
function linesOf(gridStep?: number, accentStep?: number) {
  const layers = [
    { color: "var(--timeline-grid-accent-color)", step: accentStep },
    { color: "var(--timeline-grid-color)", step: gridStep },
  ].filter(({ step }) => step !== undefined && step > 0);
  const style: CSSProperties = {
    backgroundImage: layers
      .map(
        ({ color }) =>
          `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`
      )
      .join(", "),
    backgroundSize: layers
      .map(({ step }) => `calc(var(--timeline-unit) * ${step}) 100%`)
      .join(", "),
  };
  // On a layer the lane stretches through a zoom as it does its notes: on the lane, they would be painted again at each step.
  return h("div", {
    "aria-hidden": "true",
    class: pianoRollLayout.lines,
    "data-lane-stretch": "",
    style,
  });
}

/** A strip of the roll, with the classes given: `lead` in a column as wide as the keys, the lanes beside it. */
const strip = (
  classes: string,
  lead: VNodeChild[],
  lanes: VNodeChild[],
  key?: string
) =>
  h(
    "div",
    {
      class: cn(pianoRollLayout.strip, classes),
      "data-slot": "piano-roll-strip",
      key,
    },
    [
      h("div", { class: pianoRollLayout.lead }, lead),
      h("div", { class: pianoRollLayout.side }, lanes),
    ]
  );

/** The scale beside a lane: it labels more values as the lane grows taller, velocities from 1 to 127 or chances in percent. */
const VelocityScale = defineComponent(
  (props: { level: Level }) => {
    const element = ref<HTMLElement | null>(null);
    const height = ref(0);
    let observer: ResizeObserver | undefined;
    let frame = 0;
    onMounted(() => {
      if (!element.value) {
        return;
      }
      // Measured on the next frame, outside the layout pass that resized it.
      observer = new ResizeObserver(([entry]) => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          height.value = entry?.contentRect.height ?? 0;
        });
      });
      observer.observe(element.value);
    });
    onBeforeUnmount(() => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    });
    return () =>
      h(
        "div",
        {
          "aria-hidden": "true",
          class: pianoRollParts["piano-roll-velocity-scale"],
          "data-slot": "piano-roll-velocity-scale",
          ref: element,
        },
        scaleMarks(props.level, height.value).map((mark) =>
          h(
            "span",
            {
              class: pianoRollParts["piano-roll-velocity-scale-mark"],
              "data-slot": "piano-roll-velocity-scale-mark",
              key: mark.label,
              style: { bottom: `${mark.at}%` },
            },
            [
              mark.label,
              h("span", {
                class: pianoRollParts["piano-roll-velocity-scale-tick"],
                "data-slot": "piano-roll-velocity-scale-tick",
              }),
            ]
          )
        )
      );
  },
  { name: "PianoRollVelocityScale", props: ["level"] }
);

/** A lane's strip: its scale beside it, and the lane with its handle, its selection and a bar for each note. */
const laneStrip = (level: Level, gridStep?: number, accentStep?: number) =>
  strip(
    "border-t",
    [h(VelocityScale, { level })],
    [
      h(
        PianoRollPrimitive.VelocityLane,
        {
          "aria-label": level === "chance" ? "Chance" : "Velocity",
          class: pianoRollParts["piano-roll-velocity-lane"],
          "data-slot": "piano-roll-velocity-lane",
          level,
        },
        {
          default: (): VNodeChild[] => [
            linesOf(gridStep, accentStep),
            h(PianoRollPrimitive.VelocityResizeHandle, {
              "aria-label":
                level === "chance"
                  ? "Resize chance lane"
                  : "Resize velocity lane",
              class: pianoRollParts["piano-roll-velocity-resize-handle"],
              level,
            }),
            h(PianoRollPrimitive.SelectionSpan, {
              class: pianoRollParts["piano-roll-selection-span"],
            }),
            h(PianoRollPrimitive.Notes, null, {
              default: ({ note }: { note: Note }) =>
                h(PianoRollPrimitive.Velocity, {
                  "aria-label": `Note ${note.id}`,
                  class: pianoRollParts["piano-roll-velocity"],
                  level,
                  note,
                }),
            }),
          ],
        }
      ),
    ],
    level
  );

/** The keys down the side, one for each row: only C names its row, and folded, every row does; a key named in `names` says its name. */
const keysOf = (
  size: keyof typeof pianoRollSizes,
  names: Readonly<Record<number, string>>
) =>
  h(
    PianoRollPrimitive.Keys,
    {
      "aria-label": "Keys",
      class: cn(pianoRollParts["piano-roll-keys"], pianoRollSizes[size]),
      "data-size": size,
      "data-slot": "piano-roll-keys",
    },
    {
      default: ({
        state,
      }: {
        state: {
          activeSource: ActivePitchesSource;
          keyOff: never;
          keyOn: never;
          pitches: readonly number[];
        };
      }) =>
        h(
          Piano.Root,
          {
            activeNotesSource: state.activeSource,
            layout: "even",
            onNoteOff: state.keyOff,
            onNoteOn: state.keyOn,
            orientation: "vertical",
            pitches: state.pitches,
          },
          {
            default: ({
              state: keyboard,
            }: {
              state: { pitches: readonly number[] };
            }) =>
              keyboard.pitches.map((pitch) =>
                h(
                  Piano.Key,
                  {
                    class: pianoRollParts["piano-roll-keys piano-key"],
                    key: pitch,
                    pitch,
                  },
                  {
                    default: () =>
                      names[pitch] === undefined
                        ? h(Piano.Label, {
                            class:
                              pianoRollParts[
                                pitch % 12 === 0
                                  ? "piano-roll-keys piano-label[data-octave]"
                                  : "piano-roll-keys piano-label"
                              ],
                            "data-octave": pitch % 12 === 0 ? "" : undefined,
                            pitch,
                          })
                        : h("span", { class: "truncate" }, names[pitch]),
                  }
                )
              ),
          }
        ),
    }
  );

/** The grid: its lines, its rows, its selection, its notes with an edge each, its marquee, and what the `grid` slot places on it. */
const gridOf = (
  size: keyof typeof pianoRollSizes,
  placed: VNodeChild[],
  gridStep?: number,
  accentStep?: number
) =>
  h(
    PianoRollPrimitive.Grid,
    {
      "aria-label": "Notes",
      class: cn(pianoRollParts["piano-roll-grid"], pianoRollSizes[size]),
      "data-size": size,
      "data-slot": "piano-roll-grid",
    },
    {
      default: (): VNodeChild[] => [
        linesOf(gridStep, accentStep),
        h(PianoRollPrimitive.Rows, null, {
          default: ({ pitch }: { pitch: number }) =>
            h(PianoRollPrimitive.Row, {
              class: pianoRollParts["piano-roll-row"],
              pitch,
            }),
        }),
        h(PianoRollPrimitive.SelectionSpan, {
          class: pianoRollParts["piano-roll-selection-span"],
        }),
        h(PianoRollPrimitive.Notes, null, {
          default: ({ note }: { note: Note }) =>
            h(
              PianoRollPrimitive.Note,
              { class: pianoRollParts["piano-roll-note"], note },
              {
                default: () =>
                  (["start", "end"] as const).map((edge) =>
                    h(PianoRollPrimitive.NoteHandle, {
                      class: pianoRollParts[`piano-roll-note-${edge}`],
                      edge,
                      note,
                    })
                  ),
              }
            ),
        }),
        h(PianoRollPrimitive.Marquee, {
          class: pianoRollParts["piano-roll-marquee"],
        }),
        ...placed,
      ],
    }
  );

/**
 * The styled piano roll in Vue, drawn as the React one is: a strip with the
 * keys down its left edge and the grid beside them, and under it the lanes
 * `velocity` and `chance` ask for, stuck to the bottom, each with its scale.
 * `gridStep` and `accentStep` draw lines across the grid and the lanes,
 * `size` sizes the rows, `names` names some keys; the rest, such as `value`,
 * `selection`, `duration`, `zoom` and `onValueChange`, goes to the roll.
 * With `viewport`, it sits in a `Timeline.Root` and scrolls in its viewport,
 * which zooms it: the `top` slot is a strip over the grid, stuck to the top,
 * such as a lane with a region; the `grid` slot is placed on the grid, such
 * as a `Timeline.Playhead`.
 */
export const PianoRoll = defineComponent(
  (
    props: {
      accentStep?: number;
      chance?: boolean;
      gridStep?: number;
      names?: Readonly<Record<number, string>>;
      size?: "default" | "lg" | "sm";
      velocity?: boolean;
      viewport?: boolean;
    },
    { attrs, slots }
  ) =>
    () => {
      const { class: className, ...rest } = attrs;
      const size = props.size ?? "default";
      const levels = (["velocity", "chance"] as const).filter(
        (level) => props[level]
      );
      const strips = [
        slots.top ? strip(pianoRollLayout["strip-top"], [], slots.top()) : null,
        strip(
          "flex-1",
          [keysOf(size, props.names ?? {})],
          [gridOf(size, slots.grid?.() ?? [], props.gridStep, props.accentStep)]
        ),
        levels.length > 0
          ? h(
              "div",
              { class: pianoRollLayout.lanes, "data-slot": "piano-roll-lanes" },
              levels.map((level) =>
                laneStrip(level, props.gridStep, props.accentStep)
              )
            )
          : null,
      ];
      const wide = h("div", { class: pianoRollLayout.wide }, strips);
      return h(
        PianoRollPrimitive.Root,
        {
          ...rest,
          class: cn(pianoRollParts["piano-roll"], className as string),
          "data-slot": "piano-roll",
        },
        {
          default: (): VNodeChild[] => [
            props.viewport
              ? h(
                  Timeline.Viewport,
                  {
                    class: pianoRollLayout.viewport,
                    "data-slot": "piano-roll-viewport",
                  },
                  { default: () => [wide] }
                )
              : h(
                  "div",
                  {
                    class: pianoRollLayout.viewport,
                    "data-slot": "piano-roll-viewport",
                  },
                  [wide]
                ),
          ],
        }
      );
    },
  {
    inheritAttrs: false,
    name: "PianoRoll",
    props: [
      "accentStep",
      "chance",
      "gridStep",
      "names",
      "size",
      "velocity",
      "viewport",
    ],
  }
);

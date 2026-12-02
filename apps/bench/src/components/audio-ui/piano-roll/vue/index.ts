import { createParts } from "@ui-sdk/vue/primitive";
import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  type VNodeChild,
} from "vue";
import { PianoPrimitive } from "@/components/audio-ui/piano/vue";
import { cn } from "@/lib/utils";
import { type Note, pianoRoll, scaleMarks } from "../core";

/*
 * What the piano roll wears in Vue: the same classes as `react` and `web` give
 * its parts. The page edits them here, in its own file.
 */
const NOTE_HANDLE =
  "transition-colors hover:bg-foreground/30 motion-reduce:transition-none absolute inset-y-0 w-[min(0.375rem,25%)] cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0";
const STRETCH_HANDLE =
  "rounded-[min(var(--radius-sm),2px)] opacity-70 transition-opacity hover:opacity-100 motion-reduce:transition-none z-10 w-2 cursor-ew-resize bg-primary data-[edge=end]:translate-x-1/2 data-[edge=start]:-translate-x-1/2";
const SIZED = (name: string) => ({
  [`${name}:where(:not([data-size]),[data-size=default])`]:
    "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
  [`${name}[data-size=lg]`]: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
  [`${name}[data-size=sm]`]: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
});

/**
 * How each part of the piano roll is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React roll applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework, where the parts are composed as here and laid out by
 * their author. The keys and the grid carry `data-size`; a key's label,
 * `data-octave` on a C, which names its octave.
 */
export const pianoRollParts = Object.freeze({
  "piano-roll":
    "rounded-xl border bg-background group/piano-roll flex min-h-0 w-full min-w-0 flex-col overflow-hidden [--piano-roll-keys-width:3.5rem] data-disabled:opacity-50",
  "piano-roll-keys": "bg-background flex-1 touch-none select-none",
  ...SIZED("piano-roll-keys"),
  "piano-roll-keys piano-key":
    "border-border/60 border-b bg-background text-muted-foreground transition-colors duration-100 ease-out last:border-b-0 hover:bg-muted focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none data-[color=black]:bg-foreground/85 data-[color=black]:text-background data-[color=black]:not-data-[selected]:hover:bg-foreground/70 data-[selected]:data-[color]:bg-primary data-[selected]:data-[color]:text-primary-foreground inset-x-0 flex cursor-pointer items-center justify-end pe-1.5 text-[10px] outline-none",
  // Only C names its row, where octaves are counted from; folded, every row does.
  "piano-roll-keys piano-label": "hidden group-data-folded/piano-roll:inline",
  "piano-roll-keys piano-label[data-octave]": "inline",
  "piano-roll-grid":
    "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 flex-1 touch-none select-none outline-none data-[mode=draw]:cursor-cell",
  ...SIZED("piano-roll-grid"),
  "piano-roll-row":
    "last:border-b-0! data-[color=black]:bg-foreground/13 data-folded:border-t data-folded:border-foreground/25 data-octave:border-b data-octave:border-foreground/25 data-selected:bg-primary/10 data-out-of-scale:bg-foreground/13 data-in-scale:data-[color=black]:bg-transparent data-scale-root:bg-linear-to-r data-scale-root:from-primary/8 data-scale-root:to-primary/8 data-scale-root:shadow-[inset_3px_0_0_var(--primary)] data-in-scale:data-scale-root:border-t data-in-scale:data-scale-root:border-primary/60",
  "piano-roll-note":
    "rounded-[min(var(--radius-sm),3px)] transition-[border-color,background-color] duration-100 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none motion-reduce:transition-none cursor-grab touch-none select-none border border-primary bg-[color-mix(in_oklab,var(--primary)_calc(30%_+_var(--piano-roll-velocity)_*_60%),transparent)] opacity-[calc(0.4+var(--piano-roll-chance)*0.6)] outline-none active:cursor-grabbing data-muted:border-muted-foreground data-muted:bg-muted data-[selected]:border-foreground data-[selected]:bg-primary data-[selected]:ring-1 data-[selected]:ring-foreground data-muted:data-[selected]:bg-muted-foreground/40",
  "piano-roll-note-start": NOTE_HANDLE,
  "piano-roll-note-end": NOTE_HANDLE,
  "piano-roll-marquee": "border border-primary bg-primary/15 z-10",
  "piano-roll-selection-span": "bg-primary/10",
  "piano-roll-velocity-resize-handle":
    "absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize outline-none transition-colors hover:bg-primary/30 focus-within:bg-ring/50 data-resizing:bg-primary/30",
  "piano-roll-velocity-scale":
    "relative my-1.5 flex-1 text-[10px] text-muted-foreground tabular-nums leading-none",
  "piano-roll-velocity-scale-mark":
    "absolute end-1.5 flex translate-y-1/2 items-center gap-1",
  "piano-roll-velocity-scale-tick": "h-px w-1 bg-muted-foreground",
  "piano-roll-velocity-lane":
    "bg-background touch-none select-none data-[mode=draw]:cursor-crosshair",
  "piano-roll-velocity":
    "rounded-t-[min(var(--radius-sm),2px)] bg-primary opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 has-focus-visible:opacity-100 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-[selected]:opacity-100 group-data-has-selection/piano-roll:not-data-selected:opacity-25 data-muted:bg-muted-foreground motion-reduce:transition-none w-1.5 cursor-ns-resize after:absolute after:-inset-x-1 after:inset-y-0 group-data-[mode=draw]/piano-roll:cursor-crosshair",
  "piano-roll-stretch-start": STRETCH_HANDLE,
  "piano-roll-stretch-end": STRETCH_HANDLE,
});

/** The room a row takes, as the default size gives it. */
const ROW_ROOM = "min-h-[calc(var(--piano-roll-rows)*0.75rem)]";
/** The keys' column, in the strip. */
const KEYS_COLUMN =
  "sticky left-0 z-20 flex w-(--piano-roll-keys-width) shrink-0 flex-col border-e bg-background";

/** Which element each part is. */
const parts = createParts(pianoRoll, {
  grid: "div",
  keys: "div",
  marquee: "div",
  note: "div",
  "note-end": "div",
  "note-start": "div",
  notes: "div",
  root: "div",
  row: "div",
  rows: "div",
  "selection-span": "div",
  "stretch-end": "div",
  "stretch-start": "div",
  velocity: "div",
  "velocity-input": "input",
  "velocity-lane": "div",
  "velocity-resize-handle": "div",
  "velocity-resize-input": "input",
});

/** How tall the velocity lane starts, how far a key moves it, and its bounds, in px. */
const VELOCITY_HEIGHT = { default: 56, keyStep: 8, max: 240, min: 32 };

/** The scale beside the velocity lane: it labels more values as the lane grows taller. */
const VelocityScale = defineComponent(
  (props: { level?: "chance" | "velocity" }) => {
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
        scaleMarks(props.level ?? "velocity", height.value).map((mark) =>
          h(
            "span",
            {
              class: pianoRollParts["piano-roll-velocity-scale-mark"],
              key: mark.label,
              style: { bottom: `${mark.at}%` },
            },
            [
              mark.label,
              h("span", {
                class: pianoRollParts["piano-roll-velocity-scale-tick"],
              }),
            ]
          )
        )
      );
  },
  { name: "PianoRollVelocityScale", props: ["level"] }
);

/** The strip under the grid: the velocity lane, with its resize handle and a bar for each note. */
function velocityStrip(
  height: number,
  lines?: { accent?: number; length: number; step: number }
) {
  return h(
    "div",
    {
      class: "sticky bottom-0 z-30 mt-auto flex min-w-full border-t",
      "data-slot": "piano-roll-strip",
    },
    [
      h("div", { class: KEYS_COLUMN }, [
        h(VelocityScale, { level: "velocity" }),
      ]),
      h("div", { class: "flex flex-1 flex-col" }, [
        h(
          parts.VelocityLane,
          {
            class: pianoRollParts["piano-roll-velocity-lane"],
            "data-slot": "piano-roll-velocity-lane",
            height,
            largeStep: VELOCITY_HEIGHT.keyStep * 4,
            level: "velocity",
            maxHeight: VELOCITY_HEIGHT.max,
            minHeight: VELOCITY_HEIGHT.min,
            step: VELOCITY_HEIGHT.keyStep,
            style: gridLines(lines),
          },
          {
            default: (): VNodeChild[] => [
              h(
                parts.VelocityResizeHandle,
                {
                  class: pianoRollParts["piano-roll-velocity-resize-handle"],
                  "data-slot": "piano-roll-velocity-resize-handle",
                  level: "velocity",
                },
                {
                  default: () =>
                    h(parts.VelocityResizeInput, {
                      "aria-label": "Velocity lane height",
                      level: "velocity",
                    }),
                }
              ),
              h(
                parts.Notes,
                {},
                {
                  default: ({ state }: { state: { notes: readonly Note[] } }) =>
                    state.notes.map((note) =>
                      h(
                        parts.Velocity,
                        {
                          class: pianoRollParts["piano-roll-velocity"],
                          "data-slot": "piano-roll-velocity",
                          key: note.id,
                          level: "velocity",
                          note: note.id,
                        },
                        {
                          default: () =>
                            h(parts.VelocityInput, {
                              "aria-label": `Note ${note.id}`,
                              level: "velocity",
                              note: note.id,
                            }),
                        }
                      )
                    ),
                }
              ),
            ],
          }
        ),
      ]),
    ]
  );
}

/** Lines every `step` units across the grid, firmer every `accent`, from the timeline's length. */
function gridLines(lines?: { accent?: number; length: number; step: number }) {
  if (!lines) {
    return;
  }
  const line = (color: string) =>
    `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`;
  const share = (units: number) => `${(units / lines.length) * 100}% 100%`;
  const layers = [
    lines.accent
      ? {
          color: "color-mix(in oklab, var(--foreground) 16%, transparent)",
          units: lines.accent,
        }
      : null,
    {
      color: "color-mix(in oklab, var(--border) 70%, transparent)",
      units: lines.step,
    },
  ].filter((layer) => layer !== null);
  return {
    backgroundImage: layers.map((layer) => line(layer.color)).join(", "),
    backgroundSize: layers.map((layer) => share(layer.units)).join(", "),
  };
}

/**
 * The piano roll, drawn as the React one is: the keys down the left edge of a
 * strip, a key for each row and named by its pitch, and the grid beside them
 * with its rows, its selection, its notes with an edge each and its marquee.
 * Give it `gridLines` (the length of the timeline, the step between lines and,
 * firmer, the step of a bar); the rest, such as `value`, `selection`,
 * `duration`, `snapStep` and `onValueChange`, goes to the roll.
 */
export const PianoRoll = defineComponent(
  (
    props: {
      gridLines?: { accent?: number; length: number; step: number };
      velocity?: boolean;
    },
    { attrs }
  ) => {
    // The lane's height, which its handle asks the roll for and the lane is given.
    const laneHeight = ref(VELOCITY_HEIGHT.default);
    const laneChange = (
      height: number | undefined,
      details: { canceled?: boolean }
    ) => {
      (
        attrs.onLaneHeightChange as
          | ((height: number | undefined, details: object) => void)
          | undefined
      )?.(height, details);
      if (!details.canceled) {
        laneHeight.value = height ?? VELOCITY_HEIGHT.default;
      }
    };
    return () => {
      const { class: extra, ...rest } = attrs;
      return h(
        parts.Root,
        {
          ...rest,
          onLaneHeightChange: laneChange,
          class: cn(pianoRollParts["piano-roll"], extra as string),
          "data-slot": "piano-roll",
        },
        {
          default: (): VNodeChild[] => [
            h(
              "div",
              {
                class:
                  "relative flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden",
                "data-slot": "piano-roll-scroller",
              },
              [
                h(
                  "div",
                  {
                    class: "flex min-w-full flex-1",
                    "data-slot": "piano-roll-strip",
                  },
                  [
                    h("div", { class: KEYS_COLUMN }, [
                      h(
                        parts.Keys,
                        {
                          class: cn(
                            pianoRollParts["piano-roll-keys"],
                            ROW_ROOM
                          ),
                          "data-slot": "piano-roll-keys",
                        },
                        {
                          default: ({
                            state,
                          }: {
                            state: {
                              active: readonly number[];
                              keyOff: never;
                              keyOn: never;
                              pitches: readonly number[];
                            };
                          }) =>
                            h(
                              PianoPrimitive.Root,
                              {
                                activeNotes: state.active,
                                "aria-label": "Keys",
                                layout: "even",
                                onNoteOff: state.keyOff,
                                onNoteOn: state.keyOn,
                                orientation: "vertical",
                                pitches: state.pitches,
                              },
                              {
                                default: ({
                                  state: piano,
                                }: {
                                  state: { pitches: readonly number[] };
                                }) =>
                                  piano.pitches.map((pitch) =>
                                    h(
                                      PianoPrimitive.Key,
                                      {
                                        class:
                                          pianoRollParts[
                                            "piano-roll-keys piano-key"
                                          ],
                                        key: pitch,
                                        pitch,
                                      },
                                      {
                                        default: () => [
                                          h(PianoPrimitive.Label, {
                                            class:
                                              pianoRollParts[
                                                pitch % 12 === 0
                                                  ? "piano-roll-keys piano-label[data-octave]"
                                                  : "piano-roll-keys piano-label"
                                              ],
                                            "data-octave":
                                              pitch % 12 === 0 ? "" : undefined,
                                            pitch,
                                          }),
                                        ],
                                      }
                                    )
                                  ),
                              }
                            ),
                        }
                      ),
                    ]),
                    h("div", { class: "flex flex-1 flex-col" }, [
                      h(
                        parts.Grid,
                        {
                          "aria-label": "Notes",
                          class: cn(
                            pianoRollParts["piano-roll-grid"],
                            ROW_ROOM
                          ),
                          "data-slot": "piano-roll-grid",
                          style: gridLines(props.gridLines),
                        },
                        {
                          default: (): VNodeChild[] => [
                            h(
                              parts.Rows,
                              {},
                              {
                                default: ({
                                  state,
                                }: {
                                  state: { pitches: readonly number[] };
                                }) =>
                                  state.pitches.map((pitch) =>
                                    h(parts.Row, {
                                      class: pianoRollParts["piano-roll-row"],
                                      "data-slot": "piano-roll-row",
                                      key: pitch,
                                      pitch,
                                    })
                                  ),
                              }
                            ),
                            h(parts.SelectionSpan, {
                              class:
                                pianoRollParts["piano-roll-selection-span"],
                              "data-slot": "piano-roll-selection-span",
                            }),
                            h(
                              parts.Notes,
                              {},
                              {
                                default: ({
                                  state,
                                }: {
                                  state: { notes: readonly Note[] };
                                }) =>
                                  state.notes.map((note) =>
                                    h(
                                      parts.Note,
                                      {
                                        class:
                                          pianoRollParts["piano-roll-note"],
                                        "data-slot": "piano-roll-note",
                                        key: note.id,
                                        note: note.id,
                                      },
                                      {
                                        default: () => [
                                          h(parts.NoteStart, {
                                            class: NOTE_HANDLE,
                                            "data-slot":
                                              "piano-roll-note-start",
                                            note: note.id,
                                          }),
                                          h(parts.NoteEnd, {
                                            class: NOTE_HANDLE,
                                            "data-slot": "piano-roll-note-end",
                                            note: note.id,
                                          }),
                                        ],
                                      }
                                    )
                                  ),
                              }
                            ),
                            h(parts.Marquee, {
                              class: pianoRollParts["piano-roll-marquee"],
                              "data-slot": "piano-roll-marquee",
                            }),
                          ],
                        }
                      ),
                    ]),
                  ]
                ),
                props.velocity
                  ? velocityStrip(laneHeight.value, props.gridLines)
                  : null,
              ]
            ),
          ],
        }
      );
    };
  },
  { inheritAttrs: false, name: "PianoRoll", props: ["gridLines", "velocity"] }
);

import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { transport } from "../core";
import { transportIcons } from "../core/icons";

/** Which element each part is. */
const parts = createParts(transport, {
  loop: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
  rewind: "button",
  root: "div",
  seek: "input",
  time: "output",
});

/** How each part of the transport is drawn: the same classes as `react` and `web`. */
export const transportParts = Object.freeze({
  transport: "flex items-center gap-3",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position": "w-16 font-mono text-sm tabular-nums",
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek": "h-1 min-w-24 flex-1 cursor-pointer accent-primary",
  "transport-time": "font-mono text-muted-foreground text-xs tabular-nums",
});

/** A glyph of the transport's buttons. */
const glyph = (name: keyof typeof transportIcons) =>
  h(
    "svg",
    {
      "aria-hidden": "true",
      class: "size-4",
      fill: "currentColor",
      viewBox: "0 0 24 24",
    },
    [h("path", { d: transportIcons[name] })]
  );

/** A transport bar over a player, as the React one is: play, a loop, the position, the time and a seek; `punchable` adds the punch buttons. */
export const Transport = defineComponent(
  (_props, { attrs, slots }) =>
    () => {
      const { class: extra, punchable, ...rest } = attrs;
      const punch = punchable !== undefined && punchable !== false;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(transportParts.transport, extra as string),
          "data-slot": "transport",
        },
        {
          default: ({ state }: { state: { playing: boolean } }) => [
            h(
              parts.Rewind,
              {
                class: transportParts["transport-rewind"],
                "data-slot": "transport-rewind",
              },
              { default: () => glyph("rewind") }
            ),
            h(
              parts.Play,
              {
                class: transportParts["transport-play"],
                "data-slot": "transport-play",
              },
              { default: () => glyph(state.playing ? "pause" : "play") }
            ),
            h(
              parts.Loop,
              {
                "aria-label": "Loop",
                class: transportParts["transport-loop"],
                "data-slot": "transport-loop",
              },
              { default: () => glyph("loop") }
            ),
            ...(punch
              ? (["punch-in", "punch-out"] as const).map((edge) =>
                  h(
                    edge === "punch-in" ? parts.PunchIn : parts.PunchOut,
                    {
                      class: transportParts[`transport-${edge}`],
                      "data-slot": `transport-${edge}`,
                    },
                    { default: () => glyph(edge) }
                  )
                )
              : []),
            h(parts.Position, {
              class: transportParts["transport-position"],
              "data-slot": "transport-position",
            }),
            h(parts.Seek, {
              class: transportParts["transport-seek"],
              "data-slot": "transport-seek",
            }),
            h(parts.Time, {
              class: transportParts["transport-time"],
              "data-slot": "transport-time",
            }),
            slots.default?.(),
          ],
        }
      );
    },
  { inheritAttrs: false, name: "Transport" }
);

import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@ui-sdk/vue";
import { createParts } from "@ui-sdk/vue/primitive";
import { type Component, defineComponent, h } from "vue";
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
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums",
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

/** The tooltip's classes: the same as the React `TooltipContent` and `TooltipShortcut`. */
const tip = {
  content:
    "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-background text-xs",
  shortcut:
    "-my-0.5 ms-0.5 -me-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden",
};

/** A button part with its hint: its name, and its key when it has one. */
const hinted = (
  part: Component,
  attributes: Record<string, unknown>,
  glyphName: keyof typeof transportIcons,
  label: string,
  shortcut?: string
) =>
  h(
    Tooltip,
    { shortcut },
    {
      default: () => [
        h(TooltipTrigger, null, {
          render: ({ props }: { props: Record<string, unknown> }) =>
            h(
              part,
              { ...props, ...attributes },
              { default: () => glyph(glyphName) }
            ),
        }),
        h(
          TooltipContent,
          { class: tip.content },
          {
            default: () => [
              label,
              shortcut ? h(TooltipShortcut, { class: tip.shortcut }) : null,
            ],
          }
        ),
      ],
    }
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
            hinted(
              parts.Rewind,
              {
                class: transportParts["transport-rewind"],
                "data-slot": "transport-rewind",
              },
              "rewind",
              "Back to the start",
              "Home"
            ),
            hinted(
              parts.Play,
              {
                class: transportParts["transport-play"],
                "data-slot": "transport-play",
              },
              state.playing ? "pause" : "play",
              state.playing ? "Pause" : "Play",
              "Space"
            ),
            hinted(
              parts.Loop,
              {
                "aria-label": "Loop",
                class: transportParts["transport-loop"],
                "data-slot": "transport-loop",
              },
              "loop",
              "Loop"
            ),
            ...(punch
              ? (["punch-in", "punch-out"] as const).map((edge) =>
                  hinted(
                    edge === "punch-in" ? parts.PunchIn : parts.PunchOut,
                    {
                      class: transportParts[`transport-${edge}`],
                      "data-slot": `transport-${edge}`,
                    },
                    edge,
                    edge === "punch-in" ? "Punch in" : "Punch out"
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

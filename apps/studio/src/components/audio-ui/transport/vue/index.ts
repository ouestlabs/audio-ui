import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from "@ui-sdk/vue";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuItemIndicator,
  MenuTrigger,
} from "@ui-sdk/vue/menu";
import { createParts } from "@ui-sdk/vue/primitive";
import {
  type Component,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type TransportShortcuts, transport } from "../core";
import { foldExtra, isExtraFolded, openExtra } from "../core/extra";
import { transportIcons } from "../core/icons";

/** Which element each part is. */
const parts = createParts(transport, {
  "automation-arm": "button",
  "count-in": "button",
  loop: "button",
  metronome: "button",
  play: "button",
  position: "output",
  "punch-in": "button",
  "punch-out": "button",
  record: "button",
  rewind: "button",
  root: "div",
  seek: "input",
  time: "output",
});

/** How each part of the transport is drawn: the same classes as `react` and `web`. */
export const transportParts = Object.freeze({
  transport:
    "@container/transport flex w-full min-w-0 items-center gap-3 @max-3xs/transport:gap-1",
  "transport-automation-arm": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-count-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-extra":
    "m-0 shrink-0 overflow-visible border-0 p-0 text-inherit not-in-data-extra-folded:static not-in-data-extra-folded:block not-in-data-extra-folded:bg-transparent in-data-extra-folded:rounded-lg in-data-extra-folded:bg-popover in-data-extra-folded:p-2.5 in-data-extra-folded:shadow-md in-data-extra-folded:ring-1 in-data-extra-folded:ring-foreground/10",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-metronome": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-more": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "not-in-data-extra-folded:@min-lg/transport:hidden"
  ),
  "transport-menu":
    "origin-(--transform-origin) dark isolate rounded-lg border-0 inset-ring-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-32 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
  "transport-menu-item":
    "relative flex w-full cursor-default select-none items-center gap-1.5 rounded-md px-1.5 py-1 pe-8 text-sm outline-none data-highlighted:bg-foreground/10",
  "transport-menu-indicator":
    "absolute inset-e-2 flex size-4 items-center justify-center",
  "transport-needle":
    "origin-[12.1px_15.1px] [transform-box:view-box] motion-safe:in-data-metronome:in-data-playing:rotate-(--transport-swing)",
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position":
    "w-16 shrink-0 font-mono text-sm tabular-nums in-data-counting:text-destructive",
  "transport-record": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "text-destructive aria-pressed:bg-destructive! aria-pressed:text-background! motion-safe:data-counting:animate-pulse"
  ),
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek":
    "h-1 min-w-24 flex-1 cursor-pointer accent-primary @max-2xl/transport:hidden",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums @max-2xl/transport:hidden",
});

/** A glyph of the transport's buttons: the metronome's with its needle, which swings while it clicks. */
const glyph = (name: keyof typeof transportIcons) =>
  h(
    "svg",
    {
      "aria-hidden": "true",
      class: "size-4",
      fill: "currentColor",
      viewBox: "0 0 24 24",
    },
    [
      h("path", { d: transportIcons[name] }),
      name === "metronome"
        ? h("path", {
            class: transportParts["transport-needle"],
            d: transportIcons["metronome-needle"],
            "data-slot": "transport-needle",
          })
        : null,
    ]
  );

/** The tooltip's classes: the same as the React `TooltipContent` and `TooltipShortcut`. */
const tip = {
  content:
    "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md border-0 bg-foreground px-3 py-1.5 inset-ring-0 text-background text-xs",
  shortcut:
    "-my-0.5 ms-0.5 -me-2 inline-flex h-5 rounded-sm min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden",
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

/** The element a template ref gives: the element itself, or a component's root. */
const elementOf = (made: unknown) => {
  const element =
    made && typeof made === "object" && "$el" in made
      ? (made as { $el: unknown }).$el
      : made;
  return element instanceof HTMLElement ? element : null;
};

/** The switches a narrow bar has no room for, by the part each one presses. */
const SWITCHES = [
  { label: "Loop", slot: "loop" },
  { label: "Punch in", slot: "punch-in" },
  { label: "Punch out", slot: "punch-out" },
  { label: "Metronome", slot: "metronome" },
  { label: "Count-in", slot: "count-in" },
  { label: "Automation arm", slot: "automation-arm" },
] as const;

type Switch = (typeof SWITCHES)[number]["slot"];

/** Which switches the bar shows besides the loop, which it always shows. */
interface Shown {
  automatable: boolean;
  countable: boolean;
  metronomable: boolean;
  punchable: boolean;
}

/** Whether the bar shows a switch: the loop always, the others when asked. */
const shown = (
  slot: Switch,
  { automatable, countable, metronomable, punchable }: Shown
) =>
  ({
    "automation-arm": automatable,
    "count-in": countable,
    loop: true,
    metronome: metronomable,
    "punch-in": punchable,
    "punch-out": punchable,
  })[slot];

/**
 * What a narrow bar folds into a menu, as the React one does: the loop, the
 * punch, the metronome, the count-in and the automation arm, each item
 * pressing its own part, which the bar hides but keeps.
 */
const more = (
  on: Record<Switch, boolean>,
  showing: Shown,
  press: (slot: Switch) => void,
  /** What the app put in the bar: its name once it is folded, what opens it, and when to look whether it is. */
  extra: { folded: string | undefined; look: () => void; show: () => void }
) =>
  h(
    Menu,
    { onOpenChange: (open: boolean) => open && extra.look() },
    {
      default: () => [
        hinted(
          MenuTrigger,
          {
            "aria-label": "More",
            class: transportParts["transport-more"],
            "data-slot": "transport-more",
          },
          "more",
          "More"
        ),
        h(
          MenuContent,
          { class: transportParts["transport-menu"] },
          {
            default: () => [
              ...SWITCHES.filter(({ slot }) => shown(slot, showing)).map(
                ({ label, slot }) =>
                  h(
                    MenuCheckboxItem,
                    {
                      checked: on[slot],
                      class: transportParts["transport-menu-item"],
                      key: slot,
                      onCheckedChange: () => press(slot),
                      value: slot,
                    },
                    {
                      default: () => [
                        glyph(slot),
                        label,
                        h(
                          MenuItemIndicator,
                          { class: transportParts["transport-menu-indicator"] },
                          { default: () => glyph("check") }
                        ),
                      ],
                    }
                  )
              ),
              extra.folded
                ? h(
                    MenuItem,
                    {
                      class: transportParts["transport-menu-item"],
                      onSelect: extra.show,
                      value: "extra",
                    },
                    { default: () => [glyph("controls"), extra.folded] }
                  )
                : null,
            ],
          }
        ),
      ],
    }
  );

/** A transport bar over a player, as the React one is: play, a loop, the position, the time and a seek; `punchable` adds the punch buttons, `recordable` the record button, `metronomable` the metronome switch, `countable` the count-in switch, `automatable` the automation arm, `shortcuts` the keys the app answers for them, said in their hints. */
export const Transport = defineComponent(
  (_props, { attrs, slots }) => {
    let root: HTMLElement | null = null;
    const own = (made: unknown) => {
      root = elementOf(made);
    };
    const folded = ref(false);
    const look = () => {
      folded.value = isExtraFolded(root);
    };
    const show = () => {
      const button = root?.querySelector('[aria-haspopup="menu"]');
      if (button) {
        openExtra(root, button);
      }
    };
    // The bar folds what the app put in it while it has no room for it.
    let unfold: (() => void) | undefined;
    onMounted(() => {
      unfold = attrs.extra && root ? foldExtra(root) : undefined;
    });
    onBeforeUnmount(() => unfold?.());
    return () => {
      const {
        automatable,
        class: className,
        countable,
        extra,
        metronomable,
        punchable,
        recordable,
        shortcuts,
        ...rest
      } = attrs;
      const keys = (shortcuts ?? {}) as TransportShortcuts;
      const punch = punchable !== undefined && punchable !== false;
      const metronome = metronomable !== undefined && metronomable !== false;
      const record = recordable !== undefined && recordable !== false;
      const count = countable !== undefined && countable !== false;
      const automate = automatable !== undefined && automatable !== false;
      const press = (slot: Switch) =>
        root
          ?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)
          ?.click();
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(transportParts.transport, className as string),
          "data-slot": "transport",
          ref: own,
        },
        {
          default: ({
            state,
          }: {
            state: {
              automationArm: boolean;
              countIn: boolean;
              loop: boolean;
              metronome: boolean;
              playing: boolean;
              punchIn: boolean;
              punchOut: boolean;
            };
          }) => [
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
            record &&
              hinted(
                parts.Record,
                {
                  class: transportParts["transport-record"],
                  "data-slot": "transport-record",
                },
                "record",
                "Record",
                keys.record
              ),
            hinted(
              parts.Loop,
              {
                "aria-label": "Loop",
                class: transportParts["transport-loop"],
                "data-slot": "transport-loop",
              },
              "loop",
              "Loop",
              keys.loop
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
                    edge === "punch-in" ? "Punch in" : "Punch out",
                    keys[edge]
                  )
                )
              : []),
            metronome &&
              hinted(
                parts.Metronome,
                {
                  class: transportParts["transport-metronome"],
                  "data-slot": "transport-metronome",
                },
                "metronome",
                "Metronome",
                keys.metronome
              ),
            count &&
              hinted(
                parts.CountIn,
                {
                  class: transportParts["transport-count-in"],
                  "data-slot": "transport-count-in",
                },
                "count-in",
                "Count-in",
                keys["count-in"]
              ),
            automate &&
              hinted(
                parts.AutomationArm,
                {
                  class: transportParts["transport-automation-arm"],
                  "data-slot": "transport-automation-arm",
                },
                "automation-arm",
                "Automation arm",
                keys["automation-arm"]
              ),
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
            more(
              {
                "automation-arm": state.automationArm,
                "count-in": state.countIn,
                loop: state.loop,
                metronome: state.metronome,
                "punch-in": state.punchIn,
                "punch-out": state.punchOut,
              },
              {
                automatable: automate,
                countable: count,
                metronomable: metronome,
                punchable: punch,
              },
              press,
              {
                folded: folded.value
                  ? (extra as string | undefined)
                  : undefined,
                look,
                show,
              }
            ),
            extra
              ? h(
                  "div",
                  {
                    class: transportParts["transport-extra"],
                    "data-slot": "transport-extra",
                    popover: "auto",
                  },
                  slots.default?.()
                )
              : slots.default?.(),
          ],
        }
      );
    };
  },
  { inheritAttrs: false, name: "Transport" }
);

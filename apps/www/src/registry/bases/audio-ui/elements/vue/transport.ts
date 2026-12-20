import { iconVNode } from "@audio-ui/icons/vue";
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
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/vue/menu";
import {
  type Component,
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import {
  foldExtra,
  isExtraFolded,
  openExtra,
  playGlyph,
  playLabel,
  SWITCHES,
  transportGlyphs,
} from "@/registry/bases/audio-ui/elements/transport-common";
import {
  ghostButton,
  transportChrome,
  transportMore,
  transportParts,
} from "@/registry/bases/audio-ui/elements/transport-parts";
import { cn } from "@/registry/lib/utils";
import type { TransportShortcuts } from "@/registry/primitives/transport/core";
import { Transport as TransportPrimitive } from "@/registry/primitives/transport/vue";

type Glyph = keyof typeof transportGlyphs;
type Switch = (typeof SWITCHES)[number]["slot"];

/** A glyph of the bar's buttons: the metronome's with its needle, which swings while it clicks. */
const glyph = (name: Glyph) =>
  iconVNode(transportGlyphs[name], {
    class: "size-4",
    parts: {
      needle: {
        class: transportParts["transport-needle"],
        "data-slot": "transport-needle",
      },
    },
  });

/** A part with its hint: its name, and its key when it has one. */
const hinted = (
  part: Component,
  attributes: Record<string, unknown>,
  name: Glyph,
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
              { default: () => glyph(name) }
            ),
        }),
        h(
          TooltipContent,
          { class: transportChrome.hint },
          {
            default: () => [
              label,
              shortcut
                ? h(TooltipShortcut, { class: transportChrome.key })
                : null,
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

/** Which switches the bar shows besides the loop, which it always shows. */
type Shown = Record<
  "automatable" | "countable" | "metronomable" | "punchable",
  boolean
>;

/** Whether the bar shows a switch: the loop always, the others when asked. */
const shown = (slot: Switch, showing: Shown) =>
  ({
    "automation-arm": showing.automatable,
    "count-in": showing.countable,
    loop: true,
    metronome: showing.metronomable,
    "punch-in": showing.punchable,
    "punch-out": showing.punchable,
  })[slot];

/**
 * What a narrow bar folds into a menu, as the React one does: the switches it
 * shows, each item pressing its own part, which the bar hides but keeps.
 * Narrower still, what the app put in the bar is an item too, which opens it;
 * then the app's own items, its `menu` slot, which keep the menu there.
 */
const more = (
  on: Record<Switch, boolean>,
  showing: Shown,
  press: (slot: Switch) => void,
  extra: { folded: string | undefined; look: () => void; show: () => void },
  menu: (() => unknown) | undefined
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
            class: menu ? ghostButton : transportMore,
            "data-part": "transport-more",
          },
          "more",
          "More"
        ),
        h(
          MenuContent,
          { align: "end", class: transportChrome.menu },
          {
            default: () => [
              ...SWITCHES.filter(({ slot }) => shown(slot, showing)).map(
                ({ label, slot }) =>
                  h(
                    MenuCheckboxItem,
                    {
                      checked: on[slot],
                      class: transportChrome["menu-item"],
                      key: slot,
                      onCheckedChange: () => press(slot),
                      value: slot,
                    },
                    {
                      default: () => [
                        h(
                          "span",
                          { class: transportChrome["menu-indicator"] },
                          h(MenuItemIndicator, null, {
                            default: () => glyph("check"),
                          })
                        ),
                        glyph(slot),
                        label,
                      ],
                    }
                  )
              ),
              extra.folded
                ? h(
                    MenuItem,
                    {
                      class: transportChrome["menu-item"],
                      onSelect: extra.show,
                      value: "extra",
                    },
                    { default: () => [glyph("controls"), extra.folded] }
                  )
                : null,
              ...(menu
                ? [
                    h(MenuSeparator, {
                      class: transportChrome["menu-separator"],
                    }),
                    menu(),
                  ]
                : []),
            ],
          }
        ),
      ],
    }
  );

/** Whether a boolean attribute is on: given, and not `false`. */
const given = (value: unknown) => value !== undefined && value !== false;

/**
 * The styled transport bar in Vue, as the React one is: back, play (Stop
 * with `stops`), the loop, the position, a seek unless `seekable` is false,
 * the time and the ⋯ menu; `recordable` adds the record button, `punchable`
 * the punch buttons, `metronomable` the metronome, `countable` the count-in,
 * `automatable` the automation arm, `shortcuts` the keys the app answers for
 * them, said in their hints. Its default slot is what sits at the end of the
 * bar, folded into the menu under the name `extra` says while it has no room;
 * its `menu` slot holds items of the app's own at the end of the ⋯ menu, which
 * is then always there.
 */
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
      const button = root?.querySelector('[data-part="transport-more"]');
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
        seekable,
        shortcuts,
        ...rest
      } = attrs;
      const keys = (shortcuts ?? {}) as TransportShortcuts;
      const showing = {
        automatable: given(automatable),
        countable: given(countable),
        metronomable: given(metronomable),
        punchable: given(punchable),
      };
      const press = (slot: Switch) =>
        root
          ?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)
          ?.click();
      const part = (slot: string) => ({
        class:
          transportParts[`transport-${slot}` as keyof typeof transportParts],
        "data-slot": `transport-${slot}`,
      });
      return h(
        TransportPrimitive.Root,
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
            state: Record<Switch, boolean> & {
              automationArm: boolean;
              countIn: boolean;
              playing: boolean;
              punchIn: boolean;
              punchOut: boolean;
              stops: boolean;
            };
          }) => [
            hinted(
              TransportPrimitive.Rewind,
              part("rewind"),
              "rewind",
              "Back to the start",
              keys.rewind ?? "Home"
            ),
            hinted(
              TransportPrimitive.Play,
              part("play"),
              playGlyph(state.playing, state.stops),
              playLabel(state.playing, state.stops),
              keys.play ?? "Space"
            ),
            given(recordable) &&
              hinted(
                TransportPrimitive.Record,
                part("record"),
                "record",
                "Record",
                keys.record
              ),
            hinted(
              TransportPrimitive.Loop,
              part("loop"),
              "loop",
              "Loop",
              keys.loop
            ),
            ...(showing.punchable
              ? (["punch-in", "punch-out"] as const).map((edge) =>
                  hinted(
                    edge === "punch-in"
                      ? TransportPrimitive.PunchIn
                      : TransportPrimitive.PunchOut,
                    part(edge),
                    edge,
                    edge === "punch-in" ? "Punch in" : "Punch out",
                    keys[edge]
                  )
                )
              : []),
            showing.metronomable &&
              hinted(
                TransportPrimitive.Metronome,
                part("metronome"),
                "metronome",
                "Metronome",
                keys.metronome
              ),
            showing.countable &&
              hinted(
                TransportPrimitive.CountIn,
                part("count-in"),
                "count-in",
                "Count-in",
                keys["count-in"]
              ),
            showing.automatable &&
              hinted(
                TransportPrimitive.AutomationArm,
                part("automation-arm"),
                "automation-arm",
                "Automation arm",
                keys["automation-arm"]
              ),
            h(TransportPrimitive.Position, part("position")),
            seekable === false
              ? null
              : h(TransportPrimitive.Seek, part("seek")),
            h(TransportPrimitive.Time, part("time")),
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
            more(
              {
                "automation-arm": state.automationArm,
                "count-in": state.countIn,
                loop: state.loop,
                metronome: state.metronome,
                "punch-in": state.punchIn,
                "punch-out": state.punchOut,
              },
              showing,
              press,
              {
                folded: folded.value
                  ? (extra as string | undefined)
                  : undefined,
                look,
                show,
              },
              slots.menu
            ),
          ],
        }
      );
    };
  },
  { inheritAttrs: false, name: "Transport" }
);

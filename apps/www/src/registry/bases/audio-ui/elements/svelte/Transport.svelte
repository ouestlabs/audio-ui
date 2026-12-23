<script lang="ts">
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuItemIndicator,
  MenuSeparator,
  MenuTrigger,
} from "@ui-sdk/svelte/menu";
import type { ComponentProps, Snippet } from "svelte";
import TransportButton from "@/registry/bases/audio-ui/elements/svelte/TransportButton.svelte";
import TransportGlyph from "@/registry/bases/audio-ui/elements/svelte/TransportGlyph.svelte";
import {
  foldExtra,
  isExtraFolded,
  openExtra,
  playGlyph,
  playLabel,
  SWITCHES,
} from "@/registry/bases/audio-ui/elements/transport-common";
import {
  ghostButton,
  transportChrome,
  transportMore,
  transportParts,
} from "@/registry/bases/audio-ui/elements/transport-parts";
import { cn } from "@/registry/lib/utils";
import type { TransportShortcuts } from "@/registry/primitives/transport/core";
import { Transport } from "@/registry/primitives/transport/svelte/index";

type Switch = (typeof SWITCHES)[number]["slot"];

/** What the bar's state calls each switch. */
const STATE_KEYS = {
  "automation-arm": "automationArm",
  "count-in": "countIn",
  loop: "loop",
  metronome: "metronome",
  "punch-in": "punchIn",
  "punch-out": "punchOut",
} as const satisfies Record<Switch, string>;

/**
 * The styled transport bar, as the React one is: back, play (Stop with
 * `stops`), the loop, the position, a seek, the time and the ⋯ menu, which
 * holds the switches a narrow bar has no room for.
 */
let {
  automatable = false,
  children: content,
  class: className,
  countable = false,
  extra,
  menu,
  metronomable = false,
  punchable = false,
  recordable = false,
  seekable = true,
  shortcuts = {},
  ...rest
}: ComponentProps<typeof Transport.Root> & {
  /** Shows the automation arm. */
  automatable?: boolean;
  /** What sits at the end of the bar. */
  children?: Snippet;
  class?: string;
  /** Shows the count-in. */
  countable?: boolean;
  /** Names what sits at the end of the bar, which then folds into the ⋯ menu while the bar has no room for it. */
  extra?: string;
  /** Items of the app's own at the end of the ⋯ menu, which is then always there. */
  menu?: Snippet;
  /** Shows the metronome. */
  metronomable?: boolean;
  /** Shows the punch buttons. */
  punchable?: boolean;
  /** Shows the record button. */
  recordable?: boolean;
  /** Shows the seek. */
  seekable?: boolean;
  /** The keys the app answers for the buttons, said in their hints. */
  shortcuts?: TransportShortcuts;
} = $props();

let root: HTMLElement | undefined;
let folded = $state(false);

// The bar folds what the app put in it while it has no room for it.
const fold = (bar: HTMLElement) => {
  root = bar;
  return extra ? foldExtra(bar) : undefined;
};
const look = (open: boolean) => {
  if (open) {
    folded = isExtraFolded(root);
  }
};
const show = () => {
  const button = root?.querySelector('[data-part="transport-more"]');
  if (button) {
    openExtra(root, button);
  }
};

/** An item of the menu presses its own part, which the bar hides but keeps. */
const press = (slot: Switch) =>
  root?.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`)?.click();

/** The switches the bar shows: the loop always, the others when asked. */
const shown = $derived<Record<Switch, boolean>>({
  "automation-arm": automatable,
  "count-in": countable,
  loop: true,
  metronome: metronomable,
  "punch-in": punchable,
  "punch-out": punchable,
});

const part = (slot: string) => ({
  class: transportParts[`transport-${slot}` as keyof typeof transportParts],
  "data-slot": `transport-${slot}`,
});
</script>

<Transport.Root
  {...rest}
  class={cn(transportParts.transport, className)}
  data-slot="transport"
  {@attach fold}
>
  {#snippet children(
    state
  )}
    <TransportButton
      {...part("rewind")}
      glyph="rewind"
      label="Back to the start"
      part={Transport.Rewind}
      shortcut={shortcuts.rewind ?? "Home"}
    />
    <TransportButton
      {...part("play")}
      glyph={playGlyph(state.playing, state.stops)}
      label={playLabel(state.playing, state.stops)}
      part={Transport.Play}
      shortcut={shortcuts.play ?? "Space"}
    />
    {#if recordable}
      <TransportButton
        {...part("record")}
        glyph="record"
        label="Record"
        part={Transport.Record}
        shortcut={shortcuts.record}
      />
    {/if}
    <TransportButton
      {...part("loop")}
      glyph="loop"
      label="Loop"
      part={Transport.Loop}
      shortcut={shortcuts.loop}
    />
    {#if punchable}
      <TransportButton
        {...part("punch-in")}
        glyph="punch-in"
        label="Punch in"
        part={Transport.PunchIn}
        shortcut={shortcuts["punch-in"]}
      />
      <TransportButton
        {...part("punch-out")}
        glyph="punch-out"
        label="Punch out"
        part={Transport.PunchOut}
        shortcut={shortcuts["punch-out"]}
      />
    {/if}
    {#if metronomable}
      <TransportButton
        {...part("metronome")}
        glyph="metronome"
        label="Metronome"
        part={Transport.Metronome}
        shortcut={shortcuts.metronome}
      />
    {/if}
    {#if countable}
      <TransportButton
        {...part("count-in")}
        glyph="count-in"
        label="Count-in"
        part={Transport.CountIn}
        shortcut={shortcuts["count-in"]}
      />
    {/if}
    {#if automatable}
      <TransportButton
        {...part("automation-arm")}
        glyph="automation-arm"
        label="Automation arm"
        part={Transport.AutomationArm}
        shortcut={shortcuts["automation-arm"]}
      />
    {/if}
    <Transport.Position {...part("position")} />
    {#if seekable}
      <Transport.Seek {...part("seek")} />
    {/if}
    <Transport.Time {...part("time")} />
    {#if extra}
      <div {...part("extra")} popover="auto">{@render content?.()}</div>
    {:else}
      {@render content?.()}
    {/if}
    <Menu onOpenChange={look}>
      <TransportButton
        aria-label="More"
        class={menu ? ghostButton : transportMore}
        data-part="transport-more"
        glyph="more"
        label="More"
        part={MenuTrigger}
      />
      <MenuContent align="end" class={transportChrome.menu}>
        {#each SWITCHES.filter(
          ({ slot }) => shown[slot]
        ) as { label, slot } (slot)}
          <MenuCheckboxItem
            class={transportChrome["menu-item"]}
            value={slot}
            bind:checked={() => state[STATE_KEYS[slot]], () => press(slot)}
          >
            <span class={transportChrome["menu-indicator"]}>
              <MenuItemIndicator
                ><TransportGlyph name="check" /></MenuItemIndicator
              >
            </span>
            <TransportGlyph name={slot} />
            {label}
          </MenuCheckboxItem>
        {/each}
        {#if extra && folded}
          <MenuItem
            class={transportChrome["menu-item"]}
            onSelect={show}
            value="extra"
          >
            <TransportGlyph name="controls" />
            {extra}
          </MenuItem>
        {/if}
        {#if menu}
          <MenuSeparator class={transportChrome["menu-separator"]} />
          {@render menu()}
        {/if}
      </MenuContent>
    </Menu>
  {/snippet}
</Transport.Root>

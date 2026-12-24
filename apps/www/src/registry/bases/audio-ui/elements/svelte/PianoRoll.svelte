<script lang="ts">
import type { ComponentProps, Snippet } from "svelte";
import {
  pianoRollLayout,
  pianoRollParts,
  pianoRollSizes,
} from "@/registry/bases/audio-ui/elements/piano-roll-parts";
import PianoRollScale from "@/registry/bases/audio-ui/elements/svelte/PianoRollScale.svelte";
import { cn } from "@/registry/lib/utils";
import { Piano } from "@/registry/primitives/piano/svelte/index";
import { PianoRoll } from "@/registry/primitives/piano-roll/svelte/index";
import { Timeline } from "@/registry/primitives/timeline/svelte/index";

/** A lane under the grid: the velocities' or the chances'. */
type Level = "chance" | "velocity";

/**
 * The styled piano roll, drawn as the React one is: a strip with the keys
 * down its left edge and the grid beside them, and under it the lanes
 * `velocity` and `chance` ask for, stuck to the bottom, each with its scale.
 */
let {
  accentStep,
  chance = false,
  class: className,
  grid: placed,
  gridStep,
  names = {},
  size = "default",
  top,
  velocity = false,
  viewport = false,
  ...rest
}: ComponentProps<typeof PianoRoll.Root> & {
  /** A firmer line every so many units. */
  accentStep?: number;
  /** Shows the chances' lane. */
  chance?: boolean;
  class?: string;
  /** What is placed on the grid, such as a `Timeline.Playhead`. */
  grid?: Snippet;
  /** A line every so many units, across the grid and the lanes. */
  gridStep?: number;
  /** The names of some keys, by pitch. */
  names?: Readonly<Record<number, string>>;
  /** The height of the rows. */
  size?: "default" | "lg" | "sm";
  /** A strip over the grid, stuck to the top, such as a lane with a region. */
  top?: Snippet;
  /** Shows the velocities' lane. */
  velocity?: boolean;
  /** Scrolls in a `Timeline.Root`, whose viewport zooms it. */
  viewport?: boolean;
} = $props();

const levels = $derived<Level[]>([
  ...(velocity ? (["velocity"] as const) : []),
  ...(chance ? (["chance"] as const) : []),
]);

/** Lines every `gridStep` units, firmer every `accentStep`, sized from the lane's own unit so they follow the zoom. */
const linesStyle = $derived.by(() => {
  const layers = [
    { color: "var(--timeline-grid-accent-color)", step: accentStep },
    { color: "var(--timeline-grid-color)", step: gridStep },
  ].filter(({ step }) => step !== undefined && step > 0);
  if (layers.length === 0) {
    return;
  }
  const images = layers.map(
    ({ color }) =>
      `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`
  );
  const sizes = layers.map(
    ({ step }) => `calc(var(--timeline-unit) * ${step}) 100%`
  );
  return `background-image: ${images.join(", ")}; background-size: ${sizes.join(", ")}`;
});
</script>

<!-- On a layer the lane stretches through a zoom as it does its notes: on the lane, they would be painted again at each step. -->
{#snippet lines()}
  <div
    aria-hidden="true"
    class={pianoRollLayout.lines}
    data-lane-stretch=""
    style={linesStyle}
  ></div>
{/snippet}

<!-- A strip of the roll, with the classes given: `lead` in a column as wide as the keys, the lanes beside it. -->
{#snippet strip(
  classes: string,
  lead: Snippet | undefined,
  lanes: Snippet
)}
  <div class={cn(pianoRollLayout.strip, classes)} data-slot="piano-roll-strip">
    <div class={pianoRollLayout.lead}>{@render lead?.()}</div>
    <div class={pianoRollLayout.side}>{@render lanes()}</div>
  </div>
{/snippet}

<!-- The keys, one for each row: only C names its row, and folded, every row does; a key named in `names` says its name. -->
{#snippet keys()}
  <PianoRoll.Keys
    aria-label="Keys"
    class={cn(pianoRollParts["piano-roll-keys"], pianoRollSizes[size])}
    data-size={size}
    data-slot="piano-roll-keys"
  >
    {#snippet children(
      state
    )}
      <Piano.Root
        activeNotesSource={state.activeSource}
        layout="even"
        onNoteOff={state.keyOff}
        onNoteOn={state.keyOn}
        orientation="vertical"
        pitches={state.pitches}
      >
        {#snippet children(
          keyboard
        )}
          {#each keyboard.pitches as pitch (pitch)}
            <Piano.Key
              class={pianoRollParts["piano-roll-keys piano-key"]}
              {pitch}
            >
              {#if names[pitch] === undefined}
                <Piano.Label
                  class={pianoRollParts[
                    pitch % 12 === 0
                      ? "piano-roll-keys piano-label[data-octave]"
                      : "piano-roll-keys piano-label"
                  ]}
                  data-octave={pitch % 12 === 0 ? "" : undefined}
                  {pitch}
                />
              {:else}
                <span class="truncate">{names[pitch]}</span>
              {/if}
            </Piano.Key>
          {/each}
        {/snippet}
      </Piano.Root>
    {/snippet}
  </PianoRoll.Keys>
{/snippet}

<!-- The grid: its lines, its rows, its selection, its notes with an edge each, its marquee, and what the `grid` snippet places on it. -->
{#snippet notes()}
  <PianoRoll.Grid
    aria-label="Notes"
    class={cn(pianoRollParts["piano-roll-grid"], pianoRollSizes[size])}
    data-size={size}
    data-slot="piano-roll-grid"
  >
    {@render lines()}
    <PianoRoll.Rows>
      {#snippet children(
        pitch
      )}
        <PianoRoll.Row class={pianoRollParts["piano-roll-row"]} {pitch} />
      {/snippet}
    </PianoRoll.Rows>
    <PianoRoll.SelectionSpan
      class={pianoRollParts["piano-roll-selection-span"]}
    />
    <PianoRoll.Notes>
      {#snippet children(
        note
      )}
        <PianoRoll.Note class={pianoRollParts["piano-roll-note"]} {note}>
          <PianoRoll.NoteHandle
            class={pianoRollParts["piano-roll-note-start"]}
            edge="start"
            {note}
          />
          <PianoRoll.NoteHandle
            class={pianoRollParts["piano-roll-note-end"]}
            edge="end"
            {note}
          />
        </PianoRoll.Note>
      {/snippet}
    </PianoRoll.Notes>
    <PianoRoll.Marquee class={pianoRollParts["piano-roll-marquee"]} />
    {@render placed?.()}
  </PianoRoll.Grid>
{/snippet}

<!-- A lane's strip: its scale beside it, and the lane with its handle, its selection and a bar for each note. -->
{#snippet lane(
  level: Level
)}
  {#snippet scale()}
    <PianoRollScale {level} />
  {/snippet}
  {#snippet bars()}
    <PianoRoll.VelocityLane
      aria-label={level === "chance" ? "Chance" : "Velocity"}
      class={pianoRollParts["piano-roll-velocity-lane"]}
      data-slot="piano-roll-velocity-lane"
      {level}
    >
      {@render lines()}
      <PianoRoll.VelocityResizeHandle
        aria-label={level === "chance"
          ? "Resize chance lane"
          : "Resize velocity lane"}
        class={pianoRollParts["piano-roll-velocity-resize-handle"]}
        {level}
      />
      <PianoRoll.SelectionSpan
        class={pianoRollParts["piano-roll-selection-span"]}
      />
      <PianoRoll.Notes>
        {#snippet children(
          note
        )}
          <PianoRoll.Velocity
            aria-label="Note {note.id}"
            class={pianoRollParts["piano-roll-velocity"]}
            {level}
            {note}
          />
        {/snippet}
      </PianoRoll.Notes>
    </PianoRoll.VelocityLane>
  {/snippet}
  {@render strip("border-t", scale, bars)}
{/snippet}

<!-- As wide as the lanes, however far the viewport scrolls. -->
{#snippet wide()}
  <div class={pianoRollLayout.wide}>
    {#if top}
      {@render strip(pianoRollLayout["strip-top"], undefined, top)}
    {/if}
    {@render strip("flex-1", keys, notes)}
    {#if levels.length > 0}
      <div class={pianoRollLayout.lanes} data-slot="piano-roll-lanes">
        {#each levels as level (level)}
          {@render lane(level)}
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

<PianoRoll.Root
  {...rest}
  class={cn(pianoRollParts["piano-roll"], className)}
  data-slot="piano-roll"
>
  {#if viewport}
    <Timeline.Viewport
      class={pianoRollLayout.viewport}
      data-slot="piano-roll-viewport"
    >
      {@render wide()}
    </Timeline.Viewport>
  {:else}
    <div class={pianoRollLayout.viewport} data-slot="piano-roll-viewport">
      {@render wide()}
    </div>
  {/if}
</PianoRoll.Root>

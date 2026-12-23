<script lang="ts">
import { pianoRollParts } from "@/registry/bases/audio-ui/elements/piano-roll-parts";
import { scaleMarks } from "@/registry/primitives/piano-roll/core";

/** The scale beside a lane: it labels more values as the lane grows taller, velocities from 1 to 127 or chances in percent. */
let { level }: { level: "chance" | "velocity" } = $props();

let height = $state(0);

// Measured on the next frame, outside the layout pass that resized it.
const measure = (scale: HTMLElement) => {
  let frame = 0;
  const observer = new ResizeObserver(([entry]) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      height = entry?.contentRect.height ?? 0;
    });
  });
  observer.observe(scale);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  };
};
</script>

<div
  aria-hidden="true"
  class={pianoRollParts["piano-roll-velocity-scale"]}
  data-slot="piano-roll-velocity-scale"
  {@attach measure}
>
  {#each scaleMarks(level, height) as mark (mark.label)}
    <span
      class={pianoRollParts["piano-roll-velocity-scale-mark"]}
      data-slot="piano-roll-velocity-scale-mark"
      style:bottom="{mark.at}%"
    >
      {mark.label}
      <span
        class={pianoRollParts["piano-roll-velocity-scale-tick"]}
        data-slot="piano-roll-velocity-scale-tick"
      ></span>
    </span>
  {/each}
</div>

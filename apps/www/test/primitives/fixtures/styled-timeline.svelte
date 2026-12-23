<script lang="ts">
import { Timeline } from "@/registry/bases/audio-ui/elements/svelte/timeline";
</script>

<Timeline.Root duration={8}>
  <Timeline.Viewport>
    <Timeline.Ruler />
    <Timeline.Lane>
      <Timeline.Playhead />
    </Timeline.Lane>
  </Timeline.Viewport>
</Timeline.Root>

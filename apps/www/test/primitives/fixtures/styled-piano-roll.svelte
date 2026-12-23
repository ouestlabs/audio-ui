<script lang="ts">
import PianoRoll from "@/registry/bases/audio-ui/elements/svelte/PianoRoll.svelte";
import { Timeline } from "@/registry/bases/audio-ui/elements/svelte/timeline";

let props = $props();
</script>

<Timeline.Root duration={8}>
  <PianoRoll {...props} />
</Timeline.Root>

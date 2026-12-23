<script lang="ts">
import { Waveform } from "@/registry/bases/audio-ui/elements/svelte/waveform";

let props = $props();
</script>

<Waveform.Root {...props}>
  <Waveform.Control><Waveform.Wave /></Waveform.Control>
</Waveform.Root>

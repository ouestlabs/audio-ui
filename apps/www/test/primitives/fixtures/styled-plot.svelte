<script lang="ts">
import { Plot } from "@/registry/bases/audio-ui/elements/svelte/plot";

const ramp = (x: number) => x;
</script>

<Plot.Root aria-label="Response">
  <Plot.Curve fillTo={0} fn={ramp} />
  <Plot.Curve class="mine" fn={ramp} />
</Plot.Root>

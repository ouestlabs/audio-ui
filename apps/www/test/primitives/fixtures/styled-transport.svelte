<script lang="ts">
import { MenuItem } from "@ui-sdk/svelte/menu";
import Transport from "@/registry/bases/audio-ui/elements/svelte/Transport.svelte";

let props = $props();
</script>

<Transport {...props}>
  <button type="button">Tempo</button>
  {#snippet menu()}
    <MenuItem value="export">Export</MenuItem>
  {/snippet}
</Transport>

<script lang="ts">
import { Transport } from "@/registry/primitives/transport/svelte/index.ts";

/** The bar the shared suite drives: its options, the player among them. */
let { options = {} }: { options?: Record<string, unknown> } = $props();
</script>

<Transport.Root aria-label="Transport" {...options}>
  <Transport.Rewind />
  <Transport.Play />
  <Transport.Loop />
  <Transport.Metronome />
  <Transport.Record />
  <Transport.Position />
  <Transport.Seek />
  <Transport.Time />
</Transport.Root>

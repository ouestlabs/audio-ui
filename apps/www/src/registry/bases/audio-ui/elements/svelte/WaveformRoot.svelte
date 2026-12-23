<script lang="ts">
import type { ComponentProps } from "svelte";
import { dress } from "@/registry/bases/audio-ui/elements/dress";
import { waveformPaint } from "@/registry/bases/audio-ui/elements/waveform-paint";
import { waveformParts } from "@/registry/bases/audio-ui/elements/waveform-parts";
import { Waveform } from "@/registry/primitives/waveform/svelte/index";

/** The waveform's root, which gives each part written in it the React waveform's classes and paints the sound on the GPU, unless given another `paint`. */
let { paint = waveformPaint, ...rest }: ComponentProps<typeof Waveform.Root> =
  $props();

const look = (root: HTMLElement) => dress(root, waveformParts);
</script>

<Waveform.Root {...rest} {paint} {@attach look} />

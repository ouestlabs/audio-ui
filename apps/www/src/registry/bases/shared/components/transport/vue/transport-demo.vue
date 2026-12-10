<script lang="ts" setup>
import { glyphs } from "@audio-ui/icons";
import { iconVNode } from "@audio-ui/icons/vue";
import { type FunctionalComponent, onUnmounted } from "vue";
import { createSilentPlayer } from "@/primitives/transport";
import { Transport } from "@/registry/primitives/transport/vue";

/** Eight bars at 120 BPM, in seconds. */
const LENGTH = 16;
/** The first four bars, in beats. */
const LOOP = { end: 16, on: true, start: 0 };
/** The metronome's needle, a part its sheet swings on the beat. */
const NEEDLE = { needle: { "data-slot": "transport-needle" } };

/** A player on the page's clock standing in for an engine: its time runs while it plays. */
const player = createSilentPlayer(LENGTH);
let frame = 0;
let last = 0;
const tick = (now: number) => {
  player.advance((now - last) / 1000);
  last = now;
  frame = player.playing ? requestAnimationFrame(tick) : 0;
};
const stop = player.subscribe(() => {
  if (player.playing && !frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
});
onUnmounted(() => {
  stop();
  cancelAnimationFrame(frame);
});

/** A glyph of the package. */
const Glyph: FunctionalComponent<{ name: keyof typeof glyphs }> = ({ name }) =>
  iconVNode(glyphs[name], { parts: NEEDLE });
Glyph.props = ["name"];
</script>

<template>
  <Transport.Root
    aria-label="Transport"
    default-metronome
    :beats-per-bar="4"
    :default-loop="LOOP"
    :player="player"
    :tempo="120"
  >
    <template #default="{ state }">
      <Transport.Rewind><Glyph name="skipBack" /></Transport.Rewind>
      <Transport.Play>
        <Glyph :name="state.playing ? 'pause' : 'play'" />
      </Transport.Play>
      <Transport.Loop><Glyph name="loop" /></Transport.Loop>
      <Transport.Metronome><Glyph name="metronome" /></Transport.Metronome>
      <Transport.Position />
      <Transport.Seek />
      <Transport.Time />
    </template>
  </Transport.Root>
</template>

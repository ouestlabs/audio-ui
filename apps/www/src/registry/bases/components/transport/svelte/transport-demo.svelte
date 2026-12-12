<script lang="ts">
import { iconElement } from "@audio-ui/icons/dom";
import { loop, metronome, pause, play, skipBack } from "@audio-ui/icons/glyphs";
import { onDestroy } from "svelte";
import { createSilentPlayer } from "@/primitives/transport";
import { Transport } from "@/registry/primitives/transport/svelte";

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
onDestroy(() => {
  stop();
  cancelAnimationFrame(frame);
});

/** The glyphs the demo draws, by name. */
const GLYPHS = { loop, metronome, pause, play, skipBack };

/** Draws a glyph of the package in `node`, and draws another when it changes. */
function glyph(node: HTMLElement, name: keyof typeof GLYPHS) {
  const draw = (next: keyof typeof GLYPHS) =>
    node.replaceChildren(iconElement(GLYPHS[next], { parts: NEEDLE }));
  draw(name);
  return { update: draw };
}
</script>

<Transport.Root
  aria-label="Transport"
  beatsPerBar={4}
  defaultLoop={LOOP}
  defaultMetronome
  {player}
  tempo={120}
>
  {#snippet children(
    state
  )}
    <Transport.Rewind><span use:glyph={"skipBack"}></span></Transport.Rewind>
    <Transport.Play>
      <span use:glyph={state.playing ? "pause" : "play"}></span>
    </Transport.Play>
    <Transport.Loop><span use:glyph={"loop"}></span></Transport.Loop>
    <Transport.Metronome>
      <span use:glyph={"metronome"}></span>
    </Transport.Metronome>
    <Transport.Position />
    <Transport.Seek />
    <Transport.Time />
  {/snippet}
</Transport.Root>

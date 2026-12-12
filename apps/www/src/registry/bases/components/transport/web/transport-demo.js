import "@/registry/primitives/transport/web";
import { iconElement } from "@audio-ui/icons/dom";
import {
  loop,
  metronome,
  pause,
  play as playGlyph,
  skipBack,
} from "@audio-ui/icons/glyphs";
import { createSilentPlayer } from "@/primitives/transport";

/** Eight bars at 120 BPM, in seconds. */
const LENGTH = 16;
/** The metronome's needle, a part its sheet swings on the beat. */
const NEEDLE = { needle: { "data-slot": "transport-needle" } };

/** The glyphs the demo draws, by name. */
const GLYPHS = { loop, metronome, pause, play: playGlyph, skipBack };

const drawGlyph = (button, name) =>
  button.replaceChildren(iconElement(GLYPHS[name], { parts: NEEDLE }));

/** Draws the transport into `element` over a player on the page's clock, and returns what takes it away. */
export default function transportWebDemo(element) {
  element.innerHTML = `
    <audio-ui-transport aria-label="Transport" beats-per-bar="4" default-loop='{"end":16,"on":true,"start":0}' default-metronome tempo="120">
      <audio-ui-transport-rewind><button data-glyph="skipBack"></button></audio-ui-transport-rewind>
      <audio-ui-transport-play><button data-glyph="play"></button></audio-ui-transport-play>
      <audio-ui-transport-loop><button data-glyph="loop"></button></audio-ui-transport-loop>
      <audio-ui-transport-metronome><button data-glyph="metronome"></button></audio-ui-transport-metronome>
      <audio-ui-transport-position></audio-ui-transport-position>
      <audio-ui-transport-seek><input /></audio-ui-transport-seek>
      <audio-ui-transport-time></audio-ui-transport-time>
    </audio-ui-transport>`;
  for (const button of element.querySelectorAll("[data-glyph]")) {
    drawGlyph(button, button.dataset.glyph);
  }
  const transport = element.querySelector("audio-ui-transport");
  const play = element.querySelector("[data-glyph='play']");

  // A player on the page's clock standing in for an engine: its time runs while it plays.
  const player = createSilentPlayer(LENGTH);
  let frame = 0;
  let last = 0;
  const tick = (now) => {
    player.advance((now - last) / 1000);
    last = now;
    frame = player.playing ? requestAnimationFrame(tick) : 0;
  };
  const stop = player.subscribe(() => {
    if (play) {
      drawGlyph(play, player.playing ? "pause" : "play");
    }
    if (player.playing && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  });
  if (transport) {
    transport.player = player;
  }
  return () => {
    stop();
    cancelAnimationFrame(frame);
    element.innerHTML = "";
  };
}

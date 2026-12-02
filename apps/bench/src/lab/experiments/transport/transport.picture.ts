import { createApp, defineComponent, h } from "vue";
import { Waveform as VueWaveform } from "@/components/audio-ui/waveform/vue";
import "@/components/audio-ui/waveform/web";
import type { Audio } from "@/lab/experiments/transport/transport.sound";
import { type Player, positionOf } from "@/models/player";

/** What the picture wears: the same classes as the React one. */
const wear = {
  control:
    "relative h-full w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  playhead:
    "inset-y-0 w-0.5 -translate-x-1/2 bg-primary group-data-outside/waveform:hidden",
  root: "group/waveform h-full w-full min-w-0",
  thumb:
    "inset-y-0 my-auto size-3.5 rounded-sm border-2 border-background bg-primary shadow-md group-data-outside/waveform:hidden",
  wave: "pointer-events-none block size-full text-foreground/70",
};

/** The shape of the sound as a Vue waveform, with a playhead the player moves and a press that seeks. Returns how to take it away. */
export function mountPictureVue(into: Element, audio: Audio, player: Player) {
  const source = positionOf(player);
  const app = createApp(
    defineComponent(
      () => () =>
        h(
          VueWaveform.Root,
          {
            channels: audio.channels,
            class: wear.root,
            duration: audio.duration,
            onValueChange: (value: number) => {
              player.time = value;
            },
            source,
          },
          {
            default: () =>
              h(
                VueWaveform.Control,
                { "aria-label": "Song", class: wear.control },
                {
                  default: () => [
                    h(VueWaveform.Wave, { class: wear.wave }),
                    h(VueWaveform.Playhead, { class: wear.playhead }),
                    h(VueWaveform.Thumb, { class: wear.thumb }),
                  ],
                }
              ),
          }
        )
    )
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}

/** An element with its attributes and classes. */
function tag(name: string, attributes: Record<string, string> = {}) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

/** The shape of the sound as `audio-ui-waveform`, as the React one is. Returns how to take it away. */
export function mountPictureElement(
  into: Element,
  audio: Audio,
  player: Player
) {
  const control = tag("audio-ui-waveform-control", {
    "aria-label": "Song",
    class: wear.control,
  });
  control.append(
    tag("audio-ui-waveform-wave", { class: wear.wave }),
    tag("audio-ui-waveform-playhead", { class: wear.playhead }),
    tag("audio-ui-waveform-thumb", { class: wear.thumb })
  );
  const root = tag("audio-ui-waveform", {
    class: wear.root,
    duration: String(audio.duration),
  });
  root.append(control);
  Object.assign(root, { channels: audio.channels, source: positionOf(player) });
  root.addEventListener("input", (event: Event) => {
    if (event instanceof CustomEvent) {
      player.time = (event.detail as { value: number }).value;
    }
  });
  into.append(root);
  return { remove: () => root.remove() };
}

import { createApp, defineComponent, h, ref } from "vue";
import { Waveform as VueWaveform } from "@/components/audio-ui/waveform/vue";
import "@/components/audio-ui/waveform/web";
import {
  beatsOf,
  type LoopStore,
  secondsOf,
} from "@/lab/experiments/transport/transport.loop";
import type { Audio } from "@/lab/experiments/transport/transport.sound";
import { type Player, positionOf } from "@/models/player";

/** What the picture wears: the same classes as the React one. */
const wear = {
  control:
    "relative h-full w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  playhead:
    "inset-y-0 w-0.5 -translate-x-1/2 bg-primary group-data-outside/waveform:hidden",
  root: "group/waveform h-full w-full min-w-0",
  handle:
    "rounded-[min(var(--radius-sm),6px)] bg-primary/60 has-focus-visible:bg-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0",
  region:
    "rounded-[min(var(--radius-sm),6px)] bg-primary/15 ring-1 ring-primary/40 ring-inset pointer-events-none inset-y-0",
  thumb:
    "inset-y-0 my-auto size-3.5 rounded-sm border-2 border-background bg-primary shadow-md group-data-outside/waveform:hidden",
  wave: "pointer-events-none block size-full text-foreground/70",
};

/** The shape of the sound as a Vue waveform, with a playhead the player moves and a press that seeks. Returns how to take it away. */
export function mountPictureVue(
  into: Element,
  audio: Audio,
  player: Player,
  loop: LoopStore
) {
  const source = positionOf(player);
  const held = ref(loop.get());
  const stop = loop.subscribe(() => {
    held.value = loop.get();
  });
  const app = createApp(
    defineComponent(
      () => () =>
        h(
          VueWaveform.Root,
          {
            channels: audio.channels,
            class: wear.root,
            duration: audio.duration,
            onRegionChange: (value: readonly [number, number]) => {
              loop.set({
                ...loop.get(),
                end: beatsOf(value[1]),
                start: beatsOf(value[0]),
              });
            },
            onValueChange: (value: number) => {
              player.time = value;
            },
            source,
          },
          {
            default: () => [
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
              h(
                VueWaveform.Region,
                {
                  class: [wear.region, held.value.on ? "" : "opacity-40"],
                  region: "loop",
                  value: [
                    secondsOf(held.value.start),
                    secondsOf(held.value.end),
                  ],
                },
                {
                  default: () => [
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop start",
                      class: wear.handle,
                      edge: "start",
                      region: "loop",
                    }),
                    h(VueWaveform.RegionHandle, {
                      "aria-label": "Loop end",
                      class: wear.handle,
                      edge: "end",
                      region: "loop",
                    }),
                  ],
                }
              ),
            ],
          }
        )
    )
  );
  app.mount(into);
  return {
    remove: () => {
      stop();
      app.unmount();
    },
  };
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
  player: Player,
  loop: LoopStore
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
  const region = tag("audio-ui-waveform-region", { region: "loop" });
  region.append(
    tag("audio-ui-waveform-region-start", {
      "aria-label": "Loop start",
      class: wear.handle,
      region: "loop",
    }),
    tag("audio-ui-waveform-region-end", {
      "aria-label": "Loop end",
      class: wear.handle,
      region: "loop",
    })
  );
  const place = () => {
    const { end, on, start } = loop.get();
    region.setAttribute("class", `${wear.region} ${on ? "" : "opacity-40"}`);
    Object.assign(region, { value: [secondsOf(start), secondsOf(end)] });
  };
  place();
  root.append(control, region);
  Object.assign(root, { channels: audio.channels, source: positionOf(player) });
  root.addEventListener("regionchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      const value = event.detail.value as readonly [number, number];
      loop.set({
        ...loop.get(),
        end: beatsOf(value[1]),
        start: beatsOf(value[0]),
      });
    }
  });
  const stop = loop.subscribe(place);
  root.addEventListener("input", (event: Event) => {
    if (event instanceof CustomEvent) {
      player.time = (event.detail as { value: number }).value;
    }
  });
  into.append(root);
  return {
    remove: () => {
      stop();
      root.remove();
    },
  };
}

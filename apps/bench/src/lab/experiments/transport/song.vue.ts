import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { Waveform } from "@/components/audio-ui/waveform/vue";
import {
  loopOf,
  loopTo,
  PEAKS,
  SONG_BEATS,
  seekTo,
} from "@/lab/experiments/transport/song.model";
import { positionSourceOf, type Transport } from "@/models/transport";

/** What the song wears: the same classes as the React one. */
const songClasses = {
  bar: "h-[calc(var(--waveform-level)*100%)] w-full rounded-full bg-muted-foreground/40 data-played:bg-primary",
  bars: "absolute inset-0 flex items-center gap-px px-1",
  control:
    "h-full cursor-pointer overflow-hidden rounded-lg bg-muted/40 ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  edge: "pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize bg-primary/60 has-focus-visible:bg-primary",
  playhead: "absolute inset-y-0 w-px bg-primary",
  region:
    "pointer-events-none absolute inset-y-0 bg-primary/10 data-[loop=off]:opacity-40",
  root: "relative h-16 w-96",
};

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * The song in Vue, bound to the transport as the React one is: the playhead is
 * the position, a press or a drag seeks, and the region is the loop. Returns
 * how to take it away.
 */
export function mountSongVue(into: Element, transport: Transport) {
  const source = positionSourceOf(transport);
  const say = (value: number) => transport.nameOf(value);
  const app = createApp(
    defineComponent(() => {
      const loop = ref(loopOf(transport));
      const stop = transport.subscribe(() => {
        loop.value = loopOf(transport);
      });
      onBeforeUnmount(stop);
      return () =>
        h(
          Waveform.Root,
          {
            "aria-label": "Song",
            class: songClasses.root,
            "data-agent-hidden": "",
            duration: SONG_BEATS,
            onRegionChange: (
              range: readonly [number, number],
              details: Details
            ) => loopTo(transport, range, details),
            onValueChange: (beat: number, details: Details) =>
              seekTo(transport, beat, details),
            peaks: PEAKS,
            source,
            step: 1,
          },
          {
            default: () => [
              h(
                Waveform.Control,
                {
                  "aria-label": "Song position",
                  class: songClasses.control,
                  getAriaValueText: say,
                },
                {
                  default: () => [
                    h(
                      Waveform.Bars,
                      { class: songClasses.bars, count: 64 },
                      {
                        default: ({ index }: { index: number }) =>
                          h(Waveform.Bar, {
                            class: songClasses.bar,
                            index,
                            key: index,
                          }),
                      }
                    ),
                    h(Waveform.Playhead, { class: songClasses.playhead }),
                  ],
                }
              ),
              h(
                Waveform.Region,
                {
                  class: songClasses.region,
                  "data-loop": loop.value.on ? "on" : "off",
                  region: "loop",
                  value: loop.value.range,
                },
                {
                  default: () =>
                    (["start", "end"] as const).map((edge) =>
                      h(Waveform.RegionHandle, {
                        "aria-label": `Loop ${edge}`,
                        class: `${songClasses.edge} ${edge === "start" ? "left-0" : "right-0"}`,
                        edge,
                        getAriaValueText: say,
                        key: edge,
                        region: "loop",
                      })
                    ),
                }
              ),
            ],
          }
        );
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}

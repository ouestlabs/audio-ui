import { createApp, defineComponent, h, ref, shallowRef } from "vue";
import {
  formatTime,
  type WaveformAudition,
  type WaveformClip,
  type WaveformEdit,
  type WaveformFrameLook,
  type WaveformFrequencyScale,
  type WaveformGuide,
  type WaveformMarker,
  type WaveformSpectrogramLook,
  type WaveformTracksSettings,
  type WaveformViewKind,
  type WaveformWaveLook,
} from "@/components/audio-ui/waveform/core";
import {
  FRAME_LOOK,
  SPECTROGRAM_LOOK,
  WAVE_LOOK,
} from "@/components/audio-ui/waveform/core/look";
import {
  PADLOCK,
  waveformParts,
} from "@/components/audio-ui/waveform/react/styled";
import { Waveform as VueWaveform } from "@/components/audio-ui/waveform/vue";
import "@/components/audio-ui/waveform/web";
import {
  beatsOf,
  type LoopStore,
  secondsOf,
} from "@/lab/experiments/transport/transport.loop";
import {
  type Audio,
  notesIn,
  type Sound,
} from "@/lab/experiments/transport/transport.sound";
import { type Player, positionOf } from "@/models/player";

/** What the rows draw, how a spectrogram spaces its frequencies and how it is drawn. */
export interface Look {
  frameLook: WaveformFrameLook;
  frequencyScale: WaveformFrequencyScale;
  spectrogramLook: WaveformSpectrogramLook;
  view: WaveformViewKind;
  waveLook: WaveformWaveLook;
}

/** What the picture wears: the same classes as the React one. */
const wear = {
  warp: waveformParts["waveform-warp"],
  box: waveformParts["waveform-box"],
  cues: waveformParts["waveform-cues"],
  edit: waveformParts["waveform-edit"],
  fadeIn: waveformParts["waveform-fade-in"],
  fadeOut: waveformParts["waveform-fade-out"],
  gain: waveformParts["waveform-gain"],
  gainLine: waveformParts["waveform-gain-line"],
  gaps: waveformParts["waveform-gaps"],
  markerLines: waveformParts["waveform-marker-lines"],
  markers: waveformParts["waveform-markers"],
  guides: waveformParts["waveform-guides"],
  clipping: waveformParts["waveform-clipping"],
  edges: waveformParts["waveform-edges"],
  grid: waveformParts["waveform-grid"],
  hover: waveformParts["waveform-hover"],
  levelLines: waveformParts["waveform-level-lines"],
  levelRuler: waveformParts["waveform-level-ruler"],
  measure: waveformParts["waveform-measure"],
  move: waveformParts["waveform-move"],
  others: waveformParts["waveform-others"],
  snap: waveformParts["waveform-snap"],
  selection: waveformParts["waveform-selection"],
  selectionStart: waveformParts["waveform-selection-start"],
  selectionEnd: waveformParts["waveform-selection-end"],
  scrollbar: waveformParts["waveform-scrollbar"],
  scrollThumb: waveformParts["waveform-scroll-thumb"],
  ruler: waveformParts["waveform-ruler"],
  control:
    "relative col-start-1 min-h-0 w-full min-w-0 cursor-pointer touch-none select-none overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-aiming:cursor-crosshair data-cue:cursor-col-resize data-[press=add]:cursor-copy data-[press=extend]:cursor-text data-[grab=move]:cursor-grab data-[grab=copy]:cursor-copy data-[grab=open]:cursor-col-resize data-dragging:data-[grab=move]:cursor-grabbing data-[gain=line]:cursor-ns-resize data-[gain=point]:cursor-move",
  playhead:
    "inset-y-0 w-0.5 -translate-x-1/2 bg-primary group-data-outside/waveform:hidden",
  root: "group/waveform grid h-full w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto_auto] has-data-[slot=waveform-markers]:grid-rows-[auto_minmax(0,1fr)_auto_auto]",
  handle:
    "bg-primary/60 has-focus-visible:bg-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50 pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0",
  region:
    "bg-primary/15 ring-1 ring-primary/40 ring-inset pointer-events-none inset-y-0",
  trackFoot: waveformParts["waveform-track-foot"],
  trackHead: waveformParts["waveform-track-head"],
  trackLock: waveformParts["waveform-track-lock"],
  trackMute: waveformParts["waveform-track-mute"],
  trackScrollbar: waveformParts["waveform-track-scrollbar"],
  trackSolo: waveformParts["waveform-track-solo"],
  spectrogram: waveformParts["waveform-spectrogram"],
  notes: waveformParts["waveform-notes"],
  take: waveformParts["waveform-take"],
  wave: waveformParts["waveform-wave"],
};

const PADLOCK_ICON = `<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 16 16"><path d="${PADLOCK}"/></svg>`;

/** What the picture says, and what it shows beside the samples. */
type Heard = Pick<
  Sound,
  | "audition"
  | "copied"
  | "editTrack"
  | "edits"
  | "guides"
  | "mark"
  | "recorder"
  | "scrub"
  | "settings"
>;

/** The shape of the sound as a Vue waveform, with a playhead the player moves, a press that seeks and edits said to `ask`. Returns how to show it edited, and how to take it away. */
export function mountPictureVue(
  into: Element,
  first: Audio,
  player: Player,
  loop: LoopStore,
  ask: Sound["ask"],
  turn: (next: Partial<Look>) => void,
  {
    audition,
    copied,
    editTrack,
    edits,
    guides,
    mark: marked,
    recorder,
    scrub,
    settings,
  }: Heard,
  lined: boolean
) {
  const shown = shallowRef(first);
  const looked = shallowRef<Look>({
    frameLook: FRAME_LOOK,
    frequencyScale: "log",
    spectrogramLook: SPECTROGRAM_LOOK,
    view: "wave",
    waveLook: WAVE_LOOK,
  });
  const source = positionOf(player);
  const held = ref(loop.get());
  const stop = loop.subscribe(() => {
    held.value = loop.get();
  });
  const marks = shallowRef(guides.get());
  const unmark = guides.subscribe(() => {
    marks.value = guides.get();
  });
  const places = shallowRef(edits.markers());
  const unplace = edits.subscribe(() => {
    places.value = edits.markers();
  });
  const set = shallowRef(settings.get());
  const unset = settings.subscribe(() => {
    set.value = settings.get();
  });
  const take = shallowRef(recorder.get());
  const untake = recorder.subscribe(() => {
    take.value = recorder.get();
  });
  const app = createApp(
    defineComponent(() => () => {
      const audio = shown.value;
      return h(
        VueWaveform.Root,
        {
          channels: audio.channels,
          class: wear.root,
          cues: audio.cues,
          pauses: audio.pauses,
          selectable: true,
          duration: audio.duration,
          editable: true,
          gainLine: audio.gainLine,
          guides: marks.value,
          markers: lined ? places.value : undefined,
          onMarkersChange: marked,
          onTrackChange: editTrack,
          onTrackSettingsChange: settings.set,
          recording: take.value,
          trackSettings: set.value,
          onEdit: (edit: WaveformEdit, details: { source: string }) =>
            ask(edit, details.source),
          onClipChange: copied,
          onGuidesChange: guides.set,
          onAudition: audition,
          onScrub: scrub,
          onFrequencyScaleChange: (frequencyScale: WaveformFrequencyScale) =>
            turn({ frequencyScale }),
          onViewChange: (view: WaveformViewKind) => turn({ view }),
          onSpectrogramLookChange: (spectrogramLook: WaveformSpectrogramLook) =>
            turn({ spectrogramLook }),
          onFrameLookChange: (frameLook: WaveformFrameLook) =>
            turn({ frameLook }),
          frameLook: looked.value.frameLook,
          frequencyScale: looked.value.frequencyScale,
          spectrogramLook: looked.value.spectrogramLook,
          view: looked.value.view,
          onWaveLookChange: (waveLook: WaveformWaveLook) => turn({ waveLook }),
          waveLook: looked.value.waveLook,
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
          ...notesIn(audio, looked.value.view),
          zoomable: true,
        },
        {
          default: () => [
            lined &&
              h(VueWaveform.Markers, {
                "aria-label": "Markers",
                class: wear.markers,
              }),
            h(
              VueWaveform.Control,
              { "aria-label": "Song", class: wear.control },
              {
                default: () => [
                  h(VueWaveform.Grid, { class: wear.grid }),
                  h(VueWaveform.LevelLines, { class: wear.levelLines }),
                  h(VueWaveform.Wave, { class: wear.wave }),
                  h(VueWaveform.Spectrogram, { class: wear.spectrogram }),
                  h(VueWaveform.Notes, { class: wear.notes }),
                  h(VueWaveform.Take, { class: wear.take }),
                  h(VueWaveform.Edges, { class: wear.edges }),
                  h(VueWaveform.Clipping, { class: wear.clipping }),
                  h(VueWaveform.Others, { class: wear.others }),
                  h(
                    VueWaveform.Selection,
                    { class: wear.selection },
                    {
                      default: () => [
                        h(VueWaveform.SelectionHandle, {
                          "aria-label": "Selection start",
                          class: wear.selectionStart,
                          edge: "start",
                        }),
                        h(VueWaveform.SelectionHandle, {
                          "aria-label": "Selection end",
                          class: wear.selectionEnd,
                          edge: "end",
                        }),
                        h(VueWaveform.EditHandle, {
                          "aria-label": "Move",
                          class: wear.move,
                          edit: "move",
                        }),
                        h(VueWaveform.EditHandle, {
                          "aria-label": "Fade in",
                          class: wear.fadeIn,
                          edit: "fade-in",
                        }),
                        h(VueWaveform.EditHandle, {
                          "aria-label": "Level",
                          class: wear.gain,
                          edit: "gain",
                        }),
                        h(VueWaveform.EditHandle, {
                          "aria-label": "Fade out",
                          class: wear.fadeOut,
                          edit: "fade-out",
                        }),
                      ],
                    }
                  ),
                  lined &&
                    h(VueWaveform.MarkerLines, { class: wear.markerLines }),
                  h(VueWaveform.Edit, { class: wear.edit }),
                  h(VueWaveform.Warp, {
                    "aria-label": "Cues",
                    class: wear.warp,
                  }),
                  h(VueWaveform.Box, { "aria-label": "Band", class: wear.box }),
                  h(VueWaveform.GainLine, {
                    "aria-label": "Gain line",
                    class: wear.gainLine,
                  }),
                  h(VueWaveform.Guides, { class: wear.guides }),
                  h(VueWaveform.Cues, { class: wear.cues }),
                  h(VueWaveform.Snap, { class: wear.snap }),
                  h(VueWaveform.Measure, { class: wear.measure }),
                  h(VueWaveform.Hover, {
                    class: wear.hover,
                    format: formatTime,
                  }),
                  h(VueWaveform.Playhead, { class: wear.playhead }),
                  h(VueWaveform.Gaps, { class: wear.gaps }),
                  audio.tracks?.flatMap(({ name }) => [
                    h(
                      VueWaveform.TrackHead,
                      { class: wear.trackHead, key: name, value: name },
                      { default: () => name }
                    ),
                    h(
                      VueWaveform.TrackMute,
                      { class: wear.trackMute, key: `${name} M`, value: name },
                      { default: () => "M" }
                    ),
                    h(
                      VueWaveform.TrackSolo,
                      { class: wear.trackSolo, key: `${name} S`, value: name },
                      { default: () => "S" }
                    ),
                    h(
                      VueWaveform.TrackLock,
                      { class: wear.trackLock, key: `${name} L`, value: name },
                      { default: () => h("span", { innerHTML: PADLOCK_ICON }) }
                    ),
                    h(VueWaveform.TrackFoot, {
                      class: wear.trackFoot,
                      key: `${name} foot`,
                      value: name,
                    }),
                  ]),
                  audio.tracks &&
                    h(VueWaveform.TrackScrollbar, {
                      class: wear.trackScrollbar,
                    }),
                  held.value.on &&
                    h(
                      VueWaveform.Region,
                      {
                        class: wear.region,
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
            ),
            h(VueWaveform.LevelRuler, {
              "aria-label": "Levels",
              class: wear.levelRuler,
            }),
            h(
              VueWaveform.Scrollbar,
              { "aria-label": "Scroll", class: wear.scrollbar },
              {
                default: () => [
                  h(VueWaveform.ScrollThumb, { class: wear.scrollThumb }),
                ],
              }
            ),
            h(VueWaveform.Ruler, { class: wear.ruler }),
          ],
        }
      );
    })
  );
  app.mount(into);
  return {
    remove: () => {
      stop();
      unmark();
      unplace();
      unset();
      untake();
      app.unmount();
    },
    show: (next: Audio) => {
      shown.value = next;
    },
    look: (next: Look) => {
      looked.value = next;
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

/** The shape of the sound as `audio-ui-waveform`, as the React one is. Returns how to show it edited, and how to take it away. */
export function mountPictureElement(
  into: Element,
  audio: Audio,
  player: Player,
  loop: LoopStore,
  ask: Sound["ask"],
  turn: (next: Partial<Look>) => void,
  {
    audition,
    copied,
    editTrack,
    edits,
    guides,
    mark: marked,
    recorder,
    scrub,
    settings,
  }: Heard,
  lined: boolean
) {
  const control = tag("audio-ui-waveform-control", {
    "aria-label": "Song",
    class: wear.control,
  });
  const selection = tag("audio-ui-waveform-selection", {
    class: wear.selection,
  });
  selection.append(
    tag("audio-ui-waveform-selection-start", {
      "aria-label": "Selection start",
      class: wear.selectionStart,
    }),
    tag("audio-ui-waveform-selection-end", {
      "aria-label": "Selection end",
      class: wear.selectionEnd,
    }),
    tag("audio-ui-waveform-move", {
      "aria-label": "Move",
      class: wear.move,
    }),
    tag("audio-ui-waveform-fade-in", {
      "aria-label": "Fade in",
      class: wear.fadeIn,
    }),
    tag("audio-ui-waveform-gain", {
      "aria-label": "Level",
      class: wear.gain,
    }),
    tag("audio-ui-waveform-fade-out", {
      "aria-label": "Fade out",
      class: wear.fadeOut,
    })
  );
  const hover = tag("audio-ui-waveform-hover", { class: wear.hover });
  Object.assign(hover, { format: formatTime });
  control.append(
    tag("audio-ui-waveform-grid", { class: wear.grid }),
    tag("audio-ui-waveform-level-lines", { class: wear.levelLines }),
    tag("audio-ui-waveform-wave", { class: wear.wave }),
    tag("audio-ui-waveform-spectrogram", { class: wear.spectrogram }),
    tag("audio-ui-waveform-notes", { class: wear.notes }),
    tag("audio-ui-waveform-take", { class: wear.take }),
    tag("audio-ui-waveform-edges", { class: wear.edges }),
    tag("audio-ui-waveform-clipping", { class: wear.clipping }),
    tag("audio-ui-waveform-others", { class: wear.others }),
    selection,
    ...(lined
      ? [tag("audio-ui-waveform-marker-lines", { class: wear.markerLines })]
      : []),
    tag("audio-ui-waveform-edit", { class: wear.edit }),
    tag("audio-ui-waveform-warp", { "aria-label": "Cues", class: wear.warp }),
    tag("audio-ui-waveform-box", { "aria-label": "Band", class: wear.box }),
    tag("audio-ui-waveform-gain-line", {
      "aria-label": "Gain line",
      class: wear.gainLine,
    }),
    tag("audio-ui-waveform-guides", { class: wear.guides }),
    tag("audio-ui-waveform-cues", { class: wear.cues }),
    tag("audio-ui-waveform-snap", { class: wear.snap }),
    tag("audio-ui-waveform-measure", { class: wear.measure }),
    hover,
    tag("audio-ui-waveform-playhead", { class: wear.playhead }),
    tag("audio-ui-waveform-gaps", { class: wear.gaps }),
    ...(audio.tracks ?? []).flatMap(({ name }) => [
      ...(
        [
          ["head", wear.trackHead, name],
          ["mute", wear.trackMute, "M"],
          ["solo", wear.trackSolo, "S"],
          ["lock", wear.trackLock, PADLOCK_ICON],
        ] as const
      ).map(([part, worn, content]) => {
        const host = tag(`audio-ui-waveform-track-${part}`, { value: name });
        const button = tag("button", { class: worn });
        if (part === "lock") {
          button.innerHTML = content;
        } else {
          button.textContent = content;
        }
        host.append(button);
        return host;
      }),
      tag("audio-ui-waveform-track-foot", {
        class: wear.trackFoot,
        value: name,
      }),
    ]),
    ...(audio.tracks
      ? [
          tag("audio-ui-waveform-track-scrollbar", {
            class: wear.trackScrollbar,
          }),
        ]
      : [])
  );
  const root = tag("audio-ui-waveform", {
    class: wear.root,
    editable: "",
    selectable: "",
    zoomable: "",
  });
  const scrollbar = tag("audio-ui-waveform-scrollbar", {
    "aria-label": "Scroll",
    class: wear.scrollbar,
  });
  scrollbar.append(
    tag("audio-ui-waveform-scroll-thumb", { class: wear.scrollThumb })
  );
  const region = tag("audio-ui-waveform-region", {
    class: wear.region,
    region: "loop",
  });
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
    region.toggleAttribute("hidden", !on);
    Object.assign(region, { value: [secondsOf(start), secondsOf(end)] });
  };
  place();
  control.append(region);
  if (lined) {
    root.append(
      tag("audio-ui-waveform-markers", {
        "aria-label": "Markers",
        class: wear.markers,
      })
    );
  }
  root.append(
    control,
    tag("audio-ui-waveform-level-ruler", {
      "aria-label": "Levels",
      class: wear.levelRuler,
    }),
    scrollbar,
    tag("audio-ui-waveform-ruler", { class: wear.ruler })
  );
  let heardNow = audio;
  let viewed: WaveformViewKind = "wave";
  const show = (next: Audio) => {
    heardNow = next;
    Object.assign(root, {
      channels: next.channels,
      cues: next.cues,
      duration: next.duration,
      gainLine: next.gainLine,
      pauses: next.pauses,
      ...notesIn(next, viewed),
    });
  };
  show(audio);
  Object.assign(root, { source: positionOf(player) });
  root.addEventListener("edit", (event: Event) => {
    if (event instanceof CustomEvent) {
      ask(event.detail.value as WaveformEdit, event.detail.source);
    }
  });
  const mark = () => Object.assign(root, { guides: guides.get() });
  mark();
  const unmark = guides.subscribe(mark);
  const placed = () => {
    if (lined) {
      Object.assign(root, { markers: edits.markers() });
    }
  };
  placed();
  const unplace = edits.subscribe(placed);
  const setTracks = () =>
    Object.assign(root, { trackSettings: settings.get() });
  setTracks();
  const unset = settings.subscribe(setTracks);
  const setTake = () => Object.assign(root, { recording: recorder.get() });
  const untake = recorder.subscribe(setTake);
  root.addEventListener("trackchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      editTrack(event.detail.value as string);
    }
  });
  root.addEventListener("tracksettingschange", (event: Event) => {
    if (event instanceof CustomEvent) {
      settings.set(event.detail.value as WaveformTracksSettings);
    }
  });
  root.addEventListener("markerschange", (event: Event) => {
    if (event instanceof CustomEvent) {
      const { reason, value } = event.detail;
      marked(value as readonly WaveformMarker[], { reason });
    }
  });
  root.addEventListener("clipchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      copied(event.detail.value as WaveformClip | null);
    }
  });
  root.addEventListener("guideschange", (event: Event) => {
    if (event instanceof CustomEvent) {
      guides.set(event.detail.value as readonly WaveformGuide[]);
    }
  });
  root.addEventListener("audition", (event: Event) => {
    if (event instanceof CustomEvent) {
      audition(event.detail.value as WaveformAudition | null);
    }
  });
  root.addEventListener("scrub", (event: Event) => {
    if (event instanceof CustomEvent) {
      const { band, track, value } = event.detail;
      scrub(value, { band, track });
    }
  });
  root.addEventListener("viewchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      turn({ view: event.detail.value as WaveformViewKind });
    }
  });
  root.addEventListener("frequencyscalechange", (event: Event) => {
    if (event instanceof CustomEvent) {
      turn({ frequencyScale: event.detail.value as WaveformFrequencyScale });
    }
  });
  root.addEventListener("wavelookchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      turn({ waveLook: event.detail.value as WaveformWaveLook });
    }
  });
  root.addEventListener("framelookchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      turn({ frameLook: event.detail.value as WaveformFrameLook });
    }
  });
  root.addEventListener("spectrogramlookchange", (event: Event) => {
    if (event instanceof CustomEvent) {
      turn({
        spectrogramLook: event.detail.value as WaveformSpectrogramLook,
      });
    }
  });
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
      unmark();
      unplace();
      unset();
      untake();
      root.remove();
    },
    show,
    look: (next: Look) => {
      viewed = next.view;
      Object.assign(root, notesIn(heardNow, viewed));
      root.setAttribute("view", next.view);
      root.setAttribute("frequency-scale", next.frequencyScale);
      root.setAttribute("frame-look", JSON.stringify(next.frameLook));
      root.setAttribute("wave-look", JSON.stringify(next.waveLook));
      root.setAttribute(
        "spectrogram-look",
        JSON.stringify(next.spectrogramLook)
      );
    },
  };
}

import { h, onScopeDispose, ref, type VNode } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/vue";
import { Waveform } from "@/components/audio-ui/waveform/vue";
import {
  CLIP_EDGE_LABELS,
  CLIP_SOUND_LARGE_STEP,
  clipSoundWear,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  CLIP_REGION,
  clipPanelOf,
  clipPositionOf,
  clipSoundOf,
  openOnNotes,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import { FOLD_GLYPH } from "@/models/arrangement/track-gestures";
import type { ClipView } from "@/models/clip-view";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Transport } from "@/models/transport";
import { useSequence } from "@/models/vue";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** An audio clip's sound: its source's waveform, the transport's playhead in it, and the stretch the clip plays, whose edges trim it. */
function soundOf(
  models: {
    clipView: ClipView;
    sequence: Sequence;
    sources: Sources;
    transport: Transport;
  },
  position: ReturnType<typeof clipPositionOf>
) {
  const { clipView, sequence, sources, transport } = models;
  const sound = clipSoundOf(clipView, sources);
  if (!sound) {
    return null;
  }
  const edge = (side: "end" | "start") =>
    h(Waveform.RegionHandle, {
      "aria-label": CLIP_EDGE_LABELS[side],
      class: clipSoundWear.handle,
      edge: side,
      getAriaValueText: clipView.nameOf,
      region: CLIP_REGION,
    });
  return h(
    Waveform.Root,
    {
      channels: sound.channels,
      class: clipSoundWear.root,
      duration: sound.duration,
      largeStep: CLIP_SOUND_LARGE_STEP,
      onRegionChange: (
        value: readonly [number, number],
        details: { reason?: string }
      ) => trimFromRegion(clipView, value, details),
      onRegionCommitted: sequence.end,
      onValueChange: (value: number, details: { reason?: string }) =>
        seekInClip(clipView, transport, value, details),
      source: position,
      step: sequence.spec.step,
    },
    {
      default: () => [
        h(
          Waveform.Control,
          {
            "aria-label": sound.label,
            class: clipSoundWear.control,
            getAriaValueText: clipView.nameOf,
          },
          {
            default: () => [
              h(Waveform.Wave, { class: clipSoundWear.wave }),
              h(Waveform.Playhead, { class: clipSoundWear.playhead }),
              h(
                Waveform.Region,
                {
                  class: clipSoundWear.region,
                  region: CLIP_REGION,
                  value: sound.window,
                },
                { default: () => [edge("start"), edge("end")] }
              ),
            ],
          }
        ),
      ],
    }
  );
}

/**
 * The clip view under the arrangement, in Vue: its bar, which opens and
 * closes it, and once open the clip shown's notes in the Vue piano roll,
 * made anew for each clip, or its sound. Call it in a component's setup; it
 * returns what to draw.
 */
export function useClipPanel(models: {
  clipView: ClipView;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}) {
  const { clipView, sequence, sources, transport } = models;
  const position = clipPositionOf(clipView, transport);
  // A change of the clip, its name or its source draws it again.
  const version = ref(0);
  const bump = () => {
    version.value += 1;
  };
  const notes = useSequence(clipView.notes);
  let rolled: HTMLElement | null = null;
  let waiting: (() => void) | undefined;
  /** The roll's frame, once drawn for a clip: opened on its notes. */
  const opened = (element: unknown) => {
    const next = element as HTMLElement | null;
    if (next && next !== rolled) {
      rolled = next;
      waiting?.();
      waiting = openOnNotes(next, clipView.notes);
    }
  };
  const stops = [
    clipView.subscribe(bump),
    sequence.subscribe(bump),
    sources.subscribe(bump),
  ];
  onScopeDispose(() => {
    waiting?.();
    for (const stop of stops) {
      stop();
    }
  });

  return () => {
    // Read, so a change draws again.
    const drawn = version.value;
    const said = clipPanelOf(clipView, sources);
    const clip = clipView.shown()?.id;
    let body: VNode | null = null;
    let shown: VNode | null = h(
      "p",
      { class: CLIP_PANEL_MESSAGE_CLASS },
      said.message
    );
    if (said.sound) {
      shown = soundOf(models, position);
    }
    if (said.open) {
      body = h(
        "div",
        { class: CLIP_PANEL_BODY_CLASS, id: CLIP_PANEL_BODY_ID },
        [
          said.notes && clip
            ? h(
                "div",
                {
                  class: "h-full w-full overflow-hidden",
                  key: clip,
                  ref: opened,
                },
                [
                  h(PianoRoll, {
                    class: "h-full rounded-none border-0",
                    gridLines: {
                      accent: BEATS_PER_BAR,
                      length: clipView.notes.length(),
                      step: 1,
                    },
                    ...notes.value.pianoRoll,
                    velocity: true,
                  }),
                ]
              )
            : shown,
        ]
      );
    }
    return h(
      "div",
      {
        class: CLIP_PANEL_CLASS,
        "data-clip-view": "",
        "data-draw": drawn,
        "data-open": said.open ? "" : undefined,
      },
      [
        h(
          "button",
          {
            "aria-controls": said.open ? CLIP_PANEL_BODY_ID : undefined,
            "aria-expanded": String(said.open),
            class: CLIP_PANEL_BAR_CLASS,
            "data-clip-view-action": "toggle",
            type: "button",
          },
          [
            h(
              "svg",
              {
                "aria-hidden": "true",
                class: "size-4 shrink-0",
                fill: "none",
                stroke: "currentColor",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "stroke-width": "1.75",
                viewBox: "0 0 24 24",
              },
              [h("path", { d: FOLD_GLYPH })]
            ),
            h("span", { class: "font-medium" }, said.title),
            h("span", { class: "text-muted-foreground" }, said.detail),
          ]
        ),
        body,
      ]
    );
  };
}

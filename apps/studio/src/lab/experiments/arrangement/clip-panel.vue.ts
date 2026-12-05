import { glyphs } from "@audio-ui/icons";
import { iconVNode } from "@audio-ui/icons/vue";
import { h, onScopeDispose, ref, type VNode } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/vue";
import { Waveform } from "@/components/audio-ui/waveform/vue";
import type { ClipEditor } from "@/lab/experiments/arrangement/clip-editor";
import {
  CLIP_EDGE_LABELS,
  clipSoundWear,
  editorPropsOf,
  placeIn,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  editorControlVue,
  editorFootVue,
  wear,
} from "@/lab/experiments/transport/transport.picture";
import {
  CLIP_LOOP_CLASS,
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_HEAD_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  CLIP_REGION,
  clipPanelOf,
  clipPositionOf,
  loopClipShown,
  openOnNotes,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import type { ClipView } from "@/models/clip-view";
import type { Clips } from "@/models/clips";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Transport } from "@/models/transport";
import { useSequence } from "@/models/vue";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What the clip view is made of. */
interface Models {
  clips: Clips;
  clipView: ClipView;
  editor: ClipEditor;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}

/**
 * An audio clip's sound, edited as the transport's is: its source's waveform
 * with every tool but the markers and the take, the transport's playhead in
 * it, and the stretch the clip plays, whose edges trim it.
 */
function soundOf(models: Models, position: ReturnType<typeof clipPositionOf>) {
  const { clipView, editor, sequence, sources, transport } = models;
  const sound = editor.sound();
  if (!sound) {
    return null;
  }
  const place = placeIn(clipView, editor);
  const edge = (side: "end" | "start") =>
    h(Waveform.RegionHandle, {
      "aria-label": CLIP_EDGE_LABELS[side],
      class: clipSoundWear.handle,
      edge: side,
      getAriaValueText: place,
      region: CLIP_REGION,
    });
  return h(
    Waveform.Root,
    {
      ...editorPropsOf(editor),
      channels: sound.channels,
      class: wear.root,
      cues: sound.cues,
      duration: sound.duration,
      gainLine: sound.gainLine,
      guides: editor.guides.get(),
      largeStep: sound.steps.large,
      notes: editor.notes(),
      onRegionChange: (
        value: readonly [number, number],
        details: { reason?: string }
      ) => trimFromRegion(clipView, sources, value, details),
      onRegionCommitted: sequence.end,
      onValueChange: (value: number, details: { reason?: string }) =>
        seekInClip(clipView, transport, sources, value, details),
      pauses: sound.pauses,
      source: position,
      step: sound.steps.small,
    },
    {
      default: () => [
        h(
          Waveform.Control,
          {
            "aria-label": sound.label,
            class: wear.control,
            getAriaValueText: place,
          },
          {
            default: () => [
              ...editorControlVue(false),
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
        ...editorFootVue(),
      ],
    }
  );
}

/**
 * The clip view under the arrangement, in Vue: its bar, which opens and
 * closes it, and once open the clip shown's notes in the Vue piano roll,
 * made anew for each clip, or its sound, edited. Call it in a component's setup; it
 * returns what to draw.
 */
export function useClipPanel(models: Models) {
  const { clips, clipView, editor, sequence, sources, transport } = models;
  const position = clipPositionOf(clipView, transport, sources);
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
    editor.subscribe(bump),
    editor.guides.subscribe(bump),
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
                  "data-agent-hidden": "",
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
        h("div", { class: CLIP_PANEL_HEAD_CLASS }, [
          h(
            "button",
            {
              "aria-controls": said.open ? CLIP_PANEL_BODY_ID : undefined,
              "aria-expanded": String(said.open),
              class: CLIP_PANEL_BAR_CLASS,
              "data-agent-hidden": "",
              "data-clip-view-action": "toggle",
              type: "button",
            },
            [
              iconVNode(glyphs.chevron, { class: "size-4 shrink-0" }),
              h("span", { class: "font-medium" }, said.title),
              h("span", { class: "text-muted-foreground" }, said.detail),
            ]
          ),
          h(
            "button",
            {
              "aria-label": "Loop clip",
              "aria-pressed": String(said.looped === true),
              class: CLIP_LOOP_CLASS,
              "data-agent-hidden": "",
              "data-clip-view-action": "loop",
              disabled: said.looped === undefined,
              onClick: () => loopClipShown(clipView, clips),
              type: "button",
            },
            [iconVNode(glyphs.loop, { class: "size-4 shrink-0" }), "Loop"]
          ),
        ]),
        body,
      ]
    );
  };
}

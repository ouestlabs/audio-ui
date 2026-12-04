import { h, onScopeDispose, ref, type VNode } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/vue";
import {
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  clipPanelOf,
  openOnNotes,
} from "@/models/arrangement/clip-panel";
import { FOLD_GLYPH } from "@/models/arrangement/track-gestures";
import type { ClipView } from "@/models/clip-view";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import { useSequence } from "@/models/vue";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/**
 * The clip view under the arrangement, in Vue: its bar, which opens and
 * closes it, and the clip shown's notes in the Vue piano roll once open, made
 * anew for each clip. Call it in a component's setup; it returns what to draw.
 */
export function useClipPanel(models: {
  clipView: ClipView;
  sequence: Sequence;
  sources: Sources;
}) {
  const { clipView, sequence, sources } = models;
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
            : h("p", { class: CLIP_PANEL_MESSAGE_CLASS }, said.message),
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

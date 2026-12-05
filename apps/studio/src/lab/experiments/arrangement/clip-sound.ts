import { timelineParts } from "@/components/audio-ui/timeline/react";
import type {
  ScrubDetails,
  WaveformAudition,
  WaveformClip,
  WaveformEdit,
  WaveformFrameLook,
  WaveformFrequencyScale,
  WaveformGuide,
  WaveformSpectrogramLook,
  WaveformViewKind,
  WaveformWaveLook,
} from "@/components/audio-ui/waveform/core";
import { waveformParts } from "@/components/audio-ui/waveform/react";
import type { ClipEditor } from "@/lab/experiments/arrangement/clip-editor";
import { cn } from "@/lib/utils";
import {
  CLIP_BRACE_CLASS,
  CLIP_BRACE_EDGE_CLASS,
  CLIP_BRACE_LANE_CLASS,
  CLIP_TRIM_CLASS,
} from "@/models/arrangement/clip-panel";
import { LOOP_CLASS } from "@/models/arrangement/gestures";
import type { ClipView } from "@/models/clip-view";

/**
 * The stretch an audio clip plays, over the editor's waveform in the clip
 * view, the same in React, Vue and on the web: a region whose edges trim the
 * clip. The rest of the waveform is worn as the transport's is.
 */
export const clipSoundWear = {
  /** The clip's loop, in place of the region while it loops: its brace. */
  brace: cn(waveformParts["waveform-region"], CLIP_BRACE_CLASS),
  braceEdge: cn(waveformParts["waveform-region-start"], CLIP_BRACE_EDGE_CLASS),
  handle: waveformParts["waveform-region-start"],
  region: waveformParts["waveform-region"],
};

/**
 * A clip's notes in the clip view, in Vue and on the web, worn as the React
 * roll is: the timeline around the roll, the transport's playhead across its
 * grid, and in a lane of the strip over the grid, the clip's brace while it
 * loops, else its region, whose edges trim it.
 */
export const clipNotesWear = {
  braceEdge: timelineParts["timeline-region-handle"],
  braceExtent: timelineParts["timeline-region-extent"],
  braceLane: cn(timelineParts["timeline-lane"], CLIP_BRACE_LANE_CLASS),
  brace: cn(timelineParts["timeline-region"], LOOP_CLASS),
  playhead: timelineParts["timeline-playhead"],
  root: cn(timelineParts.timeline, "h-full rounded-none border-0"),
  trim: cn(timelineParts["timeline-region"], CLIP_TRIM_CLASS),
};

/** What its edges are called, to a person and to a screen reader. */
export const CLIP_EDGE_LABELS = { end: "Clip end", start: "Clip start" };

/** A moment of the clip's sound, in its seconds, said in bars and beats of its source, as the clip view says them. */
export const placeIn =
  (clipView: Pick<ClipView, "nameOf">, editor: Pick<ClipEditor, "sound">) =>
  (time: number) =>
    clipView.nameOf((time * (editor.sound()?.tempo ?? 60)) / 60);

/**
 * What the editor's waveform takes from the clip editor, in React and in Vue
 * by the same names: how it draws the sound, and where its edits, what it
 * copies, the marks of an edit, the stretch heard and the moment scrubbed go.
 * It edits, selects and zooms as the transport's does.
 */
export function editorPropsOf(editor: ClipEditor) {
  return {
    ...editor.look(),
    editable: true,
    onAudition: editor.audition,
    onClipChange: editor.copied,
    onEdit: (edit: WaveformEdit, details: { source: string }) => {
      editor.ask(edit, details.source).catch(() => undefined);
    },
    onFrameLookChange: (frameLook: WaveformFrameLook) =>
      editor.turn({ frameLook }),
    onFrequencyScaleChange: (frequencyScale: WaveformFrequencyScale) =>
      editor.turn({ frequencyScale }),
    onGuidesChange: editor.guides.set,
    onScrub: editor.scrub,
    onSpectrogramLookChange: (spectrogramLook: WaveformSpectrogramLook) =>
      editor.turn({ spectrogramLook }),
    onViewChange: (view: WaveformViewKind) => editor.turn({ view }),
    onWaveLookChange: (waveLook: WaveformWaveLook) => editor.turn({ waveLook }),
    selectable: true,
    zoomable: true,
  };
}

/** The same for `audio-ui-waveform`: it edits, selects and zooms, its events go to the clip editor, and it draws as the editor says. Returns how to stop. */
export function bindEditorElement(root: HTMLElement, editor: ClipEditor) {
  for (const name of ["editable", "selectable", "zoomable"]) {
    root.setAttribute(name, "");
  }
  const heard: Record<string, (detail: Detail) => void> = {
    audition: ({ value }) => editor.audition(value as WaveformAudition | null),
    clipchange: ({ value }) => editor.copied(value as WaveformClip | null),
    edit: ({ source, value }) => {
      editor
        .ask(value as WaveformEdit, source ?? "pointer")
        .catch(() => undefined);
    },
    framelookchange: ({ value }) =>
      editor.turn({ frameLook: value as WaveformFrameLook }),
    frequencyscalechange: ({ value }) =>
      editor.turn({ frequencyScale: value as WaveformFrequencyScale }),
    guideschange: ({ value }) =>
      editor.guides.set(value as readonly WaveformGuide[]),
    scrub: ({ band, track, value }) =>
      editor.scrub(
        value as number | null,
        {
          band: band ?? null,
          track: track ?? null,
        } as ScrubDetails
      ),
    spectrogramlookchange: ({ value }) =>
      editor.turn({ spectrogramLook: value as WaveformSpectrogramLook }),
    viewchange: ({ value }) => editor.turn({ view: value as WaveformViewKind }),
    wavelookchange: ({ value }) =>
      editor.turn({ waveLook: value as WaveformWaveLook }),
  };
  const listen = (event: Event) => {
    if (event instanceof CustomEvent) {
      heard[event.type]?.(event.detail as Detail);
    }
  };
  for (const type of Object.keys(heard)) {
    root.addEventListener(type, listen);
  }
  /** Its look, the marks of an edit and the notes heard, as the editor has them. */
  const look = () =>
    Object.assign(root, editor.look(), {
      guides: editor.guides.get(),
      notes: editor.notes(),
    });
  look();
  const stops = [editor.subscribe(look), editor.guides.subscribe(look)];
  return () => {
    for (const stop of stops) {
      stop();
    }
    for (const type of Object.keys(heard)) {
      root.removeEventListener(type, listen);
    }
  };
}

/** What an event of the waveform carries. */
interface Detail {
  band?: readonly [number, number] | null;
  source?: string;
  track?: string | null;
  value: unknown;
}

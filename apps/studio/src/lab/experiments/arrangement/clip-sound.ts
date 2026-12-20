import { timelineParts } from "@/components/audio-ui/timeline-parts";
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
import { waveformParts } from "@/components/audio-ui/waveform-parts";
import type { ClipEditor } from "@/lib/clip-editor";
import {
  CLIP_BRACE_CLASS,
  CLIP_BRACE_EDGE_CLASS,
  CLIP_BRACE_LANE_CLASS,
  CLIP_TRIM_CLASS,
} from "@/lib/models/arrangement/clip-panel";
import { LOOP_CLASS } from "@/lib/models/arrangement/gestures";
import { cn } from "@/lib/utils";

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
 * What a clip shows over its notes in the clip view, in Vue and on the web,
 * worn as in React: in a lane of the strip over the roll's grid, its brace
 * while it loops, else its region, whose edges trim it.
 */
export const clipNotesWear = {
  braceEdge: timelineParts["timeline-region-handle"],
  braceExtent: timelineParts["timeline-region-extent"],
  braceLane: cn(timelineParts["timeline-lane"], CLIP_BRACE_LANE_CLASS),
  brace: cn(timelineParts["timeline-region"], LOOP_CLASS),
  trim: cn(timelineParts["timeline-region"], CLIP_TRIM_CLASS),
};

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

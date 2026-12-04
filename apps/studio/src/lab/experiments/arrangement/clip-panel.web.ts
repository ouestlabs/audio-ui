import "@/components/audio-ui/piano-roll/web";
import {
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  clipPanelOf,
  openOnNotes,
} from "@/models/arrangement/clip-panel";
import { glyphOf } from "@/models/arrangement/menu-parts";
import { FOLD_GLYPH } from "@/models/arrangement/track-gestures";
import type { ClipView } from "@/models/clip-view";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import { bindSequence } from "@/models/web";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** A MIDI clip's notes as `audio-ui-piano-roll`, opened on them. Returns it, and how to take it away. */
function notesRoll(notes: Sequence) {
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "h-full rounded-none border-0";
  roll.setAttribute("velocity", "");
  roll.setAttribute(
    "grid-lines",
    JSON.stringify({ accent: BEATS_PER_BAR, length: notes.length(), step: 1 })
  );
  const frame = document.createElement("div");
  frame.className = "h-full w-full overflow-hidden";
  frame.append(roll);
  const unbind = bindSequence(roll, notes);
  const waiting = openOnNotes(frame, notes);
  return {
    element: frame,
    remove: () => {
      unbind();
      waiting();
      frame.remove();
    },
  };
}

/**
 * The clip view under the arrangement, as elements: its bar, which opens and
 * closes it, and the clip shown's notes once open, drawn anew for each clip.
 * Returns it, and how to stop.
 */
export function mountClipPanel(models: {
  clipView: ClipView;
  sequence: Sequence;
  sources: Sources;
}) {
  const { clipView, sequence, sources } = models;
  const title = document.createElement("span");
  title.className = "font-medium";
  const detail = document.createElement("span");
  detail.className = "text-muted-foreground";
  const bar = document.createElement("button");
  bar.className = CLIP_PANEL_BAR_CLASS;
  bar.setAttribute("data-clip-view-action", "toggle");
  bar.setAttribute("type", "button");
  bar.append(glyphOf(FOLD_GLYPH), title, detail);
  const body = document.createElement("div");
  body.className = CLIP_PANEL_BODY_CLASS;
  body.id = CLIP_PANEL_BODY_ID;
  const message = document.createElement("p");
  message.className = CLIP_PANEL_MESSAGE_CLASS;
  const panel = document.createElement("div");
  panel.className = CLIP_PANEL_CLASS;
  panel.setAttribute("data-clip-view", "");
  panel.append(bar);

  let roll: ReturnType<typeof notesRoll> | undefined;
  /** The clip the roll shows the notes of. */
  let rolled: string | undefined;
  const drop = () => {
    roll?.remove();
    roll = undefined;
    rolled = undefined;
  };

  const show = () => {
    const said = clipPanelOf(clipView, sources);
    title.textContent = said.title;
    detail.textContent = said.detail;
    bar.setAttribute("aria-expanded", String(said.open));
    panel.toggleAttribute("data-open", said.open);
    if (!said.open) {
      bar.removeAttribute("aria-controls");
      drop();
      body.remove();
      return;
    }
    bar.setAttribute("aria-controls", CLIP_PANEL_BODY_ID);
    if (!body.isConnected) {
      panel.append(body);
    }
    const clip = clipView.shown()?.id;
    if (said.notes && clip) {
      if (rolled !== clip) {
        drop();
        roll = notesRoll(clipView.notes);
        rolled = clip;
        body.replaceChildren(roll.element);
      }
      return;
    }
    drop();
    message.textContent = said.message ?? "";
    body.replaceChildren(message);
  };
  show();
  const stops = [
    clipView.subscribe(show),
    sequence.subscribe(show),
    sources.subscribe(show),
  ];
  return {
    element: panel,
    stop: () => {
      for (const stop of stops) {
        stop();
      }
      drop();
      panel.remove();
    },
  };
}

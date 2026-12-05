import { glyphs } from "@audio-ui/icons";
import "@/components/audio-ui/piano-roll/web";
import "@/components/audio-ui/timeline/web";
import "@/components/audio-ui/waveform/web";
import type { ClipEditor } from "@/lab/experiments/arrangement/clip-editor";
import {
  bindEditorElement,
  CLIP_EDGE_LABELS,
  clipBraceWear,
  clipSoundWear,
  placeIn,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  editorControlWeb,
  editorFootWeb,
  wear,
} from "@/lab/experiments/transport/transport.picture";
import {
  CLIP_LOOP_CLASS,
  CLIP_LOOP_LABELS,
  CLIP_LOOP_REGION,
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
  loopFromRegion,
  openOnNotes,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import { glyphOf } from "@/models/arrangement/menu-parts";
import type { ClipView } from "@/models/clip-view";
import type { Clips } from "@/models/clips";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Transport } from "@/models/transport";
import { bindSequence } from "@/models/web";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What the details of an event of a part hold. */
const detailOf = (event: Event) =>
  event instanceof CustomEvent
    ? (event.detail as { reason?: string; region?: string; value: unknown })
    : undefined;

/**
 * The band over a clip's notes that holds its brace: a corner over the roll's
 * keys, then a timeline of the source's length with the brace in its lane.
 * Returns it, and how to show the loop as it is now.
 */
function braceBand(models: Models) {
  const { clipView, sequence, sources } = models;
  const region = tag("audio-ui-timeline-region", {
    class: clipBraceWear.region,
    region: CLIP_LOOP_REGION,
  });
  region.append(
    tag("span", {
      "aria-hidden": "true",
      class: clipBraceWear.extent,
      "data-slot": "timeline-region-extent",
    }),
    ...(["start", "end"] as const).map((side) =>
      tag(`audio-ui-timeline-region-${side}`, {
        "aria-label": CLIP_LOOP_LABELS[side],
        class: clipBraceWear.edge,
        region: CLIP_LOOP_REGION,
      })
    )
  );
  const lane = tag("audio-ui-timeline-lane", {
    "aria-label": "Clip loop",
    class: clipBraceWear.lane,
  });
  lane.append(region);
  const root = tag("audio-ui-timeline", {
    class: clipBraceWear.root,
    "data-slot": "timeline-root",
  });
  root.append(lane);
  root.addEventListener("regionchange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      loopFromRegion(
        clipView,
        sources,
        detail.value as readonly [number, number],
        detail
      );
    }
  });
  root.addEventListener("regioncommit", () => sequence.end());
  const band = tag("div", { class: "flex shrink-0" });
  band.append(
    tag("div", { "aria-hidden": "true", class: clipBraceWear.corner }),
    root
  );
  return {
    element: band,
    show: (loop: readonly [number, number]) => {
      Object.assign(root, {
        duration: clipView.notes.length(),
        // The notes' step, as the roll puts them.
        snapStep: clipView.notes.spec.step,
      });
      Object.assign(region, { value: loop });
    },
  };
}

/** A MIDI clip's notes as `audio-ui-piano-roll`, opened on them, its brace over them while it loops. Returns it, how to show the loop as it is now, and how to take it away. */
function notesRoll(models: Models) {
  const { notes } = models.clipView;
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "min-h-0 flex-1 rounded-none border-0";
  roll.setAttribute("velocity", "");
  roll.setAttribute(
    "grid-lines",
    JSON.stringify({ accent: BEATS_PER_BAR, length: notes.length(), step: 1 })
  );
  const frame = document.createElement("div");
  frame.className = "flex h-full w-full flex-col overflow-hidden";
  frame.setAttribute("data-agent-hidden", "");
  frame.append(roll);
  const band = braceBand(models);
  const unbind = bindSequence(roll, notes);
  const waiting = openOnNotes(frame, notes);
  return {
    element: frame,
    remove: () => {
      unbind();
      waiting();
      frame.remove();
    },
    show: (loop: readonly [number, number] | undefined) => {
      if (loop) {
        band.show(loop);
        if (!band.element.isConnected) {
          frame.prepend(band.element);
        }
      } else {
        band.element.remove();
      }
    },
  };
}

/** An element with its class and attributes. */
function tag(name: string, attributes: Record<string, string>) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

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
 * An audio clip's sound as `audio-ui-waveform`, edited as the transport's
 * is: its source's waveform with every tool but the markers and the take,
 * the transport's playhead in it, and the stretch the clip plays, whose
 * edges trim it. Returns it, how to show the clip as it is now, and how to
 * take it away.
 */
function soundWaveform(models: Models) {
  const { clipView, editor, sequence, sources, transport } = models;
  const place = placeIn(clipView, editor);
  const control = tag("audio-ui-waveform-control", {
    "aria-label": editor.sound()?.label ?? "",
    class: wear.control,
  });
  const region = tag("audio-ui-waveform-region", {
    class: clipSoundWear.region,
    region: CLIP_REGION,
  });
  for (const side of ["start", "end"] as const) {
    const edge = tag(`audio-ui-waveform-region-${side}`, {
      "aria-label": CLIP_EDGE_LABELS[side],
      class: clipSoundWear.handle,
      region: CLIP_REGION,
    });
    Object.assign(edge, { getAriaValueText: place });
    region.append(edge);
  }
  // While the clip loops, its brace in place of the stretch it plays.
  const brace = tag("audio-ui-waveform-region", {
    class: clipSoundWear.brace,
    region: CLIP_LOOP_REGION,
  });
  for (const side of ["start", "end"] as const) {
    const edge = tag(`audio-ui-waveform-region-${side}`, {
      "aria-label": CLIP_LOOP_LABELS[side],
      class: clipSoundWear.braceEdge,
      region: CLIP_LOOP_REGION,
    });
    Object.assign(edge, { getAriaValueText: place });
    brace.append(edge);
  }
  control.append(...editorControlWeb(false), region);
  Object.assign(control, { getAriaValueText: place });
  const root = tag("audio-ui-waveform", { class: wear.root });
  root.append(control, ...editorFootWeb());
  Object.assign(root, { source: clipPositionOf(clipView, transport, sources) });
  const unbind = bindEditorElement(root, editor);
  root.addEventListener("regionchange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      (detail.region === CLIP_LOOP_REGION ? loopFromRegion : trimFromRegion)(
        clipView,
        sources,
        detail.value as readonly [number, number],
        detail
      );
    }
  });
  root.addEventListener("regioncommit", () => sequence.end());
  root.addEventListener("input", (event) => {
    const detail = detailOf(event);
    if (detail) {
      seekInClip(clipView, transport, sources, detail.value as number, detail);
    }
  });
  const show = () => {
    const sound = editor.sound();
    if (!sound) {
      return;
    }
    // The name is the input's once the control holds one.
    (
      control.querySelector('[data-slot="waveform-input"]') ?? control
    ).setAttribute("aria-label", sound.label);
    Object.assign(root, {
      channels: sound.channels,
      cues: sound.cues,
      duration: sound.duration,
      gainLine: sound.gainLine,
      largeStep: sound.steps.large,
      pauses: sound.pauses,
      step: sound.steps.small,
    });
    // The brace while the clip loops, the stretch it plays while it plays once.
    const shown = sound.loop ? brace : region;
    const hidden = sound.loop ? region : brace;
    hidden.remove();
    if (!shown.isConnected) {
      control.append(shown);
    }
    Object.assign(shown, { value: sound.loop ?? sound.window });
  };
  show();
  return {
    element: root,
    remove: () => {
      unbind();
      root.remove();
    },
    show,
  };
}

/**
 * The clip view under the arrangement, as elements: its bar, which opens and
 * closes it, and once open the clip shown's notes, drawn anew for each clip,
 * or its sound, edited. Returns it, and how to stop.
 */
export function mountClipPanel(models: Models) {
  const { clips, clipView, sequence, sources } = models;
  const title = document.createElement("span");
  title.className = "font-medium";
  const detail = document.createElement("span");
  detail.className = "text-muted-foreground";
  const bar = document.createElement("button");
  bar.className = CLIP_PANEL_BAR_CLASS;
  bar.setAttribute("data-agent-hidden", "");
  bar.setAttribute("data-clip-view-action", "toggle");
  bar.setAttribute("type", "button");
  bar.append(glyphOf(glyphs.chevron), title, detail);
  const loop = document.createElement("button");
  loop.className = CLIP_LOOP_CLASS;
  loop.setAttribute("aria-label", "Loop clip");
  loop.setAttribute("data-agent-hidden", "");
  loop.setAttribute("data-clip-view-action", "loop");
  loop.setAttribute("type", "button");
  loop.append(glyphOf(glyphs.loop), "Loop");
  loop.addEventListener("click", () => loopClipShown(clipView, clips));
  const head = document.createElement("div");
  head.className = CLIP_PANEL_HEAD_CLASS;
  head.append(bar, loop);
  const body = document.createElement("div");
  body.className = CLIP_PANEL_BODY_CLASS;
  body.id = CLIP_PANEL_BODY_ID;
  const message = document.createElement("p");
  message.className = CLIP_PANEL_MESSAGE_CLASS;
  const panel = document.createElement("div");
  panel.className = CLIP_PANEL_CLASS;
  panel.setAttribute("data-clip-view", "");
  panel.append(head);

  let roll: ReturnType<typeof notesRoll> | undefined;
  let sound: ReturnType<typeof soundWaveform> | undefined;
  /** The clip the roll or the sound is of. */
  let rolled: string | undefined;
  const drop = () => {
    roll?.remove();
    sound?.remove();
    roll = undefined;
    sound = undefined;
    rolled = undefined;
  };

  const show = () => {
    const said = clipPanelOf(clipView, sources);
    title.textContent = said.title;
    detail.textContent = said.detail;
    bar.setAttribute("aria-expanded", String(said.open));
    loop.setAttribute("aria-pressed", String(said.looped === true));
    loop.disabled = said.looped === undefined;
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
      if (rolled !== clip || !roll) {
        drop();
        roll = notesRoll(models);
        rolled = clip;
        body.replaceChildren(roll.element);
      }
      roll.show(said.loop);
      return;
    }
    if (said.sound && clip) {
      if (rolled !== clip || !sound) {
        drop();
        sound = soundWaveform(models);
        rolled = clip;
        body.replaceChildren(sound.element);
      }
      sound.show();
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

import { glyphs } from "@audio-ui/icons";
// The roll's keys are a piano.
import "@/components/audio-ui/piano/web";
import "@/components/audio-ui/piano-roll/web";
import "@/components/audio-ui/timeline/web";
import "@/components/audio-ui/waveform/web";
import type { ClipEditor } from "@/lab/experiments/arrangement/clip-editor";
import {
  bindEditorElement,
  CLIP_EDGE_LABELS,
  clipNotesWear,
  clipSoundWear,
  placeIn,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  editorControlWeb,
  editorFootWeb,
  wear,
} from "@/lab/experiments/transport/transport.picture";
import {
  CLIP_DETAIL_CLASS,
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
  CLIP_SHADE_CLASS,
  CLIP_TITLE_CLASS,
  CLIP_TOOLS_CLASS,
  clipNotesShown,
  clipPanelOf,
  clipPositionOf,
  clipShadeStyles,
  loopClipShown,
  loopFromRegion,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import { glyphOf } from "@/models/arrangement/menu-parts";
import type { ClipView } from "@/models/clip-view";
import type { Clips } from "@/models/clips";
import { bindNoteTools } from "@/models/note-editor/bar";
import { bindNoteRows } from "@/models/note-editor/rows";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Transport } from "@/models/transport";
import { bindSequence, bindTimeAxis } from "@/models/web";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What the details of an event of a part hold. */
const detailOf = (event: Event) =>
  event instanceof CustomEvent
    ? (event.detail as {
        reason?: string;
        region?: string;
        value: unknown;
        velocity?: number;
      })
    : undefined;

/** A lane over a clip's notes, for the strip over the roll's grid, as in React and Vue: its brace while it loops, else its region, whose edges trim it, a step of the notes long at least. Returns it, and how to show the stretch it marks, none hiding it. */
function regionLane(step: number, looping: boolean) {
  const name = looping ? CLIP_LOOP_REGION : CLIP_REGION;
  const labels = looping ? CLIP_LOOP_LABELS : CLIP_EDGE_LABELS;
  const region = tag("audio-ui-timeline-region", {
    class: looping ? clipNotesWear.brace : clipNotesWear.trim,
    "min-length": String(step),
    region: name,
  });
  region.append(
    tag("span", {
      "aria-hidden": "true",
      class: clipNotesWear.braceExtent,
      "data-slot": "timeline-region-extent",
    }),
    ...(["start", "end"] as const).map((side) =>
      tag(`audio-ui-timeline-region-${side}`, {
        "aria-label": labels[side],
        class: clipNotesWear.braceEdge,
        region: name,
      })
    )
  );
  const lane = tag("audio-ui-timeline-lane", {
    "aria-label": looping ? "Clip loop" : "Clip",
    class: clipNotesWear.braceLane,
    slot: "top",
  });
  lane.append(region);
  return {
    element: lane,
    show: (value: readonly [number, number] | undefined) => {
      lane.hidden = !value;
      if (value) {
        Object.assign(region, { value });
      }
    },
  };
}

/** What a clip's notes show of the clip, as in React and Vue: over them its brace while it loops, else its region, and on the grid, what it does not play shaded. Returns the lanes and the shades, and how to show the clip as it is now. */
function clipBand(step: number) {
  const brace = regionLane(step, true);
  const trim = regionLane(step, false);
  const shades = (["before", "after"] as const).map((side) => ({
    element: tag("div", {
      "aria-hidden": "true",
      class: CLIP_SHADE_CLASS,
      "data-clip-shade": side,
      slot: "grid",
    }),
    side,
  }));
  return {
    elements: [
      brace.element,
      trim.element,
      ...shades.map((shade) => shade.element),
    ],
    show: (
      loop: readonly [number, number] | undefined,
      window: readonly [number, number] | undefined
    ) => {
      brace.show(loop);
      trim.show(loop ? undefined : window);
      const played = loop ?? window;
      const style = played ? clipShadeStyles(played) : undefined;
      for (const { element, side } of shades) {
        element.hidden = !style;
        if (style) {
          element.removeAttribute("style");
          Object.assign(element.style, style[side]);
        }
      }
    },
  };
}

/**
 * A MIDI clip's notes as `audio-ui-piano-roll`, in an `audio-ui-timeline`
 * over its source as the React roll: zoomed and scrolled in its viewport,
 * the grid following the zoom and firmer each bar, the transport's playhead
 * across the notes, opened on them, and over them, its brace while the clip
 * loops, else its region, whose edges trim it, what it does not play shaded.
 * Returns it, how to show the clip as it is now, and how to take it away.
 */
function notesRoll(models: Models) {
  const { clipView, sequence, sources, transport } = models;
  const { notes, notesAxis: axis, notesRows, notesView, tools } = clipView;
  const { step } = notes.spec;
  const position = clipPositionOf(clipView, transport, sources);
  const band = clipBand(step);
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "h-full rounded-none border-0";
  roll.setAttribute("viewport", "");
  roll.append(
    ...band.elements,
    tag("audio-ui-timeline-playhead", {
      class: clipNotesWear.playhead,
      slot: "grid",
    })
  );
  const timeline = tag("audio-ui-timeline", {
    class: clipNotesWear.root,
    "data-slot": "timeline-root",
  });
  timeline.append(roll);
  const frame = document.createElement("div");
  frame.className = "h-full w-full overflow-hidden";
  frame.setAttribute("data-agent-hidden", "");
  frame.append(timeline);
  timeline.addEventListener("regionchange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      (detail.region === CLIP_REGION ? trimFromRegion : loopFromRegion)(
        clipView,
        sources,
        detail.value as readonly [number, number],
        detail
      );
    }
  });
  timeline.addEventListener("regioncommit", () => sequence.end());
  timeline.addEventListener("rangechange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      notesView.report(detail.value as readonly [number, number]);
    }
  });
  // A key pressed, a note drawn or moved is heard while the tools preview, as in React and Vue.
  roll.addEventListener("noteon", (event) => {
    const detail = detailOf(event);
    if (detail) {
      clipView.audition(detail.value as number, detail.velocity ?? 1);
    }
  });
  roll.addEventListener("noteoff", (event) => {
    const detail = detailOf(event);
    if (detail) {
      clipView.audition(detail.value as number, 0);
    }
  });
  const unbindSequence = bindSequence(roll, notes);
  const unbindAxis = bindTimeAxis(timeline, axis, step);
  const unbindRows = bindNoteRows(frame, notes, notesRows);
  /** The zoom, the grid, the window asked for and the tools, on the timeline and on the roll. */
  const follow = () => {
    const state = axis.state();
    const { lanes } = tools.get();
    Object.assign(timeline, {
      duration: notes.length(),
      reveal: notesView.asked(),
      source: position,
      // The keys step by the notes' step at every zoom.
      step,
    });
    Object.assign(roll, {
      // Draw or select, the rows folded and the scale lit, as in React and Vue.
      ...tools.roll(),
      snapStep: axis.snapStep(step),
      source: position,
      step,
      zoom: state.zoom,
    });
    roll.toggleAttribute("velocity", lanes.includes("velocity"));
    roll.toggleAttribute("chance", lanes.includes("chance"));
    roll.setAttribute(
      "grid-lines",
      JSON.stringify({ accent: BEATS_PER_BAR, step: state.lines })
    );
  };
  follow();
  const stops = [
    axis.subscribe(follow),
    notesView.subscribe(follow),
    notes.subscribe(follow),
    tools.subscribe(follow),
  ];
  return {
    element: frame,
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      unbindSequence();
      unbindAxis();
      unbindRows();
      frame.remove();
    },
    show: band.show,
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
  title.className = CLIP_TITLE_CLASS;
  const detail = document.createElement("span");
  detail.className = CLIP_DETAIL_CLASS;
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
  // Where the tools of the notes go, between the bar and the Loop switch.
  const tools = document.createElement("div");
  tools.className = CLIP_TOOLS_CLASS;
  tools.setAttribute("data-note-tools", "");
  const head = document.createElement("div");
  head.className = CLIP_PANEL_HEAD_CLASS;
  head.append(bar, tools, loop);
  const body = document.createElement("div");
  body.className = CLIP_PANEL_BODY_CLASS;
  body.id = CLIP_PANEL_BODY_ID;
  const message = document.createElement("p");
  message.className = CLIP_PANEL_MESSAGE_CLASS;
  const panel = document.createElement("div");
  panel.className = CLIP_PANEL_CLASS;
  panel.setAttribute("data-clip-view", "");
  panel.append(head);
  // The tools of the notes in its bar, and B, as in React and Vue.
  const unbindTools = bindNoteTools(panel, clipView, () =>
    clipNotesShown(clipView, sources)
  );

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
    tools.hidden = !(said.open && said.notes);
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
      roll.show(said.loop, said.window);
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
      unbindTools();
      drop();
      panel.remove();
    },
  };
}

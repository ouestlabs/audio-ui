/** A notes lane drawn on a 2D canvas: its rows a piano's keys, each note a shape over its span at its pitch. */

import {
  BLACK_KEYS,
  keyHeight,
  keysOf,
  keyY,
  midiOf,
  shifted,
  type WaveformNote,
} from "./notes";

/** A row of notes: those of a track, or of the sound, and how they are drawn. */
export interface NotesLane {
  /** It is the track edited, drawn whole; another's is softer. */
  edited: boolean;
  notes: readonly WaveformNote[];
  /** How far the notes with their middle in `[start, end]` are moved while a pitch is dragged. */
  pitch: { range: readonly [number, number]; semitones: number } | null;
  row: readonly [number, number];
}

export interface NotesView {
  lanes: (height: number) => readonly NotesLane[];
  range: readonly [number, number];
  /** What is selected: the notes with their middle in it are drawn bright. */
  selection: readonly [number, number] | null;
}

/** The least a note is thick, in CSS px. */
const LEAST_THICK = 6;

const loudestOf = (notes: readonly WaveformNote[]) =>
  Math.max(1e-9, ...notes.flatMap(({ level }) => level ?? []));

const middleOf = (note: WaveformNote) => note.time + note.duration / 2;

const within = (time: number, range: readonly [number, number] | null) =>
  range !== null && time >= range[0] && time <= range[1];

/** How far a note is moved by a pitch being dragged. */
const bendOf = (note: WaveformNote, pitch: NotesLane["pitch"]) =>
  pitch && within(middleOf(note), pitch.range) ? pitch.semitones : 0;

/** What a lane is drawn with: its keys, where a pitch is and how thick a note. */
interface LaneDrawing {
  context: CanvasRenderingContext2D;
  keys: readonly [number, number];
  lane: NotesLane;
  loudest: number;
  thick: number;
  width: number;
  x: (time: number) => number;
}

/** The black keys' rows, faint under the notes. */
function drawKeys({ context, keys, lane, width }: LaneDrawing) {
  const rowHeight = keyHeight(lane.row, keys);
  const [low, high] = keys;
  context.globalAlpha = 0.05;
  for (let midi = low; midi <= high; midi += 1) {
    if (BLACK_KEYS.has(((midi % 12) + 12) % 12)) {
      const y = keyY(midi, lane.row, keys) - rowHeight / 2;
      // A pixel short of the next, so two rows side by side stay two.
      context.fillRect(
        0,
        Math.round(y),
        width,
        Math.max(1, Math.round(rowHeight) - 1)
      );
    }
  }
}

/** A note's body: as thick as it is loud, frame by frame, or a bar with no levels. */
function drawBody(
  drawing: LaneDrawing,
  note: WaveformNote,
  xs: readonly number[],
  y: number
) {
  const { context, loudest, thick, x } = drawing;
  const [from, to] = [x(note.time), x(note.time + note.duration)];
  const half = (note.level ?? []).map((level) =>
    Math.max(1, thick * Math.sqrt(level / loudest))
  );
  if (!xs.length) {
    context.fillRect(from, y - thick / 2, Math.max(1, to - from), thick);
    return;
  }
  context.beginPath();
  context.moveTo(from, y);
  for (const [index, at] of xs.entries()) {
    context.lineTo(at, y - (half[index] ?? 1));
  }
  context.lineTo(to, y);
  for (let index = xs.length - 1; index >= 0; index -= 1) {
    context.lineTo(xs[index] ?? to, y + (half[index] ?? 1));
  }
  context.closePath();
  context.fill();
}

/** A note's pitch as it goes, a line broken where it has none. */
function drawPitch(
  { context, keys, lane }: LaneDrawing,
  note: WaveformNote,
  xs: readonly number[],
  bend: number
) {
  context.beginPath();
  let open = false;
  for (const [index, hertz] of (note.f0 ?? []).entries()) {
    const at = xs[index];
    if (!hertz || at === undefined) {
      open = false;
      continue;
    }
    const y = keyY(midiOf(shifted(hertz, bend)), lane.row, keys);
    if (open) {
      context.lineTo(at, y);
    } else {
      context.moveTo(at, y);
    }
    open = true;
  }
  context.stroke();
}

function drawNote(
  drawing: LaneDrawing,
  note: WaveformNote,
  ink: { pitch: string; selection: readonly [number, number] | null }
) {
  const { context, keys, lane, width, x } = drawing;
  const [from, to] = [x(note.time), x(note.time + note.duration)];
  if (to < 0 || from > width) {
    return;
  }
  const bend = bendOf(note, lane.pitch);
  const chosen = within(middleOf(note), ink.selection);
  const soft = lane.edited ? 0.55 : 0.3;
  context.globalAlpha = chosen ? 0.9 : soft;
  const y = keyY(midiOf(shifted(note.freq, bend)), lane.row, keys);
  const first = note.t0 ?? note.time;
  const xs = (note.level ?? note.f0 ?? []).map((_, index) =>
    Math.min(to, Math.max(from, x(first + index * (note.hop ?? 0))))
  );
  drawBody(drawing, note, xs, y);
  context.globalAlpha = 1;
  context.strokeStyle = ink.pitch;
  context.lineWidth = 1;
  drawPitch(drawing, note, xs, bend);
}

/** Draws a notes lane whenever `draw` is called, in the canvas's text colour, its pitch line in `--waveform-pitch`; it fits the canvas to its box. */
export function attachNotes(canvas: HTMLCanvasElement, view: () => NotesView) {
  // Nothing to draw on in an element that is not a canvas, or on a server.
  const context =
    typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  // Its box as its observer last gave it: a draw on every change of the window reads no layout.
  let box: { height: number; width: number } | undefined;
  const measure = () => {
    const { height, width } = canvas.getBoundingClientRect();
    box = { height, width };
    return box;
  };
  // Its inks as last read: read again with its size, or once a class or a style changed on it or around it, as a theme does; not on every draw.
  let inks: { color: string; pitch: string } | undefined;
  const readInks = () => {
    const style = getComputedStyle(canvas);
    inks = {
      color: style.color,
      pitch: style.getPropertyValue("--waveform-pitch").trim() || style.color,
    };
    return inks;
  };
  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          measure();
          inks = undefined;
          draw();
        });
  const page = canvas.ownerDocument?.defaultView;
  const restyled = page?.MutationObserver
    ? new page.MutationObserver(() => {
        inks = undefined;
        // Drawn again where it shows; a hidden lane reads its inks when it shows.
        if (box && box.width > 0) {
          draw();
        }
      })
    : null;
  for (let node: Element | null = canvas; node; node = node.parentElement) {
    restyled?.observe(node, { attributeFilter: ["class", "style"] });
  }
  const draw = () => {
    // With no observer to say when it changes, measured each time.
    const { height, width } = (observer ? box : undefined) ?? measure();
    const ratio = globalThis.devicePixelRatio || 1;
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      [canvas.width, canvas.height] = pixels as [number, number];
    }
    if (!context) {
      return;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const { lanes, range, selection } = view();
    // With no observer to say when they change, read each time.
    const { color, pitch } = (restyled ? inks : undefined) ?? readInks();
    const span = Math.max(range[1] - range[0], 1e-9);
    const x = (time: number) => ((time - range[0]) / span) * width;
    for (const lane of lanes(height)) {
      const keys = keysOf(lane.notes);
      const drawing = {
        context,
        keys,
        lane,
        loudest: loudestOf(lane.notes),
        thick: Math.max(LEAST_THICK, keyHeight(lane.row, keys)) / 2,
        width,
        x,
      };
      context.save();
      context.beginPath();
      context.rect(0, lane.row[0], width, lane.row[1]);
      context.clip();
      context.fillStyle = color;
      drawKeys(drawing);
      for (const note of lane.notes) {
        drawNote(drawing, note, { pitch, selection });
      }
      context.restore();
    }
  };
  observer?.observe(canvas);
  return {
    destroy: () => {
      observer?.disconnect();
      restyled?.disconnect();
    },
    draw,
  };
}

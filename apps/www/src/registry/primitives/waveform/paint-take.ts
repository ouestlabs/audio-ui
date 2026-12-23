/** A take being recorded, drawn as it comes on a 2D canvas over the sound it replaces. */

/** A take being recorded, as the app has it: drawn over what it replaces, as it comes. */
export interface WaveformRecording {
  /** Where it goes in, in `duration` units. */
  at: number;
  /** Its samples so far, a channel each, drawn averaged in a track's row; those past `length` have not come. */
  channels: readonly Float32Array[];
  /** How many samples have come. */
  length: number;
  /** How many samples a `duration` unit holds. */
  rate: number;
  /** The track it goes into. @default the one edited */
  track?: string | null;
}

/** Where a take is, in `duration` units, and the track it goes into, as an agent reads it. */
export interface WaveformTake {
  at: number;
  end: number;
  track: string | null;
}

/** The same take for the same recording, so a render that gives it again changes nothing. */
const takes = new WeakMap<WaveformRecording, WaveformTake>();

export function takeOf(
  recording: WaveformRecording | null | undefined
): WaveformTake | null {
  if (!recording) {
    return null;
  }
  const known = takes.get(recording);
  if (known) {
    return known;
  }
  const take = {
    at: recording.at,
    end: recording.at + recording.length / Math.max(recording.rate, 1e-9),
    track: recording.track ?? null,
  };
  takes.set(recording, take);
  return take;
}

/**
 * The lowest and highest sample of each of `count` columns across `[from, to]`
 * in `duration` units: `[low, high]` pairs, `NaN` where none has come.
 */
export function takeColumns(
  { at, channels, length, rate }: WaveformRecording,
  channel: number,
  [from, to]: readonly [number, number],
  count: number
) {
  const columns = new Float32Array(count * 2).fill(Number.NaN);
  const samples = channels[Math.min(channel, channels.length - 1)];
  if (!samples || count <= 0 || to <= from) {
    return columns;
  }
  const perColumn = ((to - from) / count) * rate;
  for (let column = 0; column < count; column += 1) {
    const first = Math.max(
      0,
      Math.floor((from - at) * rate + column * perColumn)
    );
    const last = Math.min(
      length,
      Math.ceil((from - at) * rate + (column + 1) * perColumn)
    );
    let low = Number.POSITIVE_INFINITY;
    let high = Number.NEGATIVE_INFINITY;
    for (let index = first; index < last; index += 1) {
      const value = samples[index] ?? 0;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    if (last > first) {
      columns[column * 2] = low;
      columns[column * 2 + 1] = high;
    }
  }
  return columns;
}

/** What the take is drawn in: the rows, the stretch shown and the levels. */
export interface TakeView {
  levels: readonly [number, number];
  range: readonly [number, number];
  recording: WaveformRecording | null;
  /** The rows it is drawn in, as `[channel, y, height]` in CSS px. */
  rows: (height: number) => readonly (readonly [number, number, number])[];
}

/** Draws a row's columns, each from its least level to its most. */
function drawColumns(
  context: CanvasRenderingContext2D,
  columns: ReturnType<typeof takeColumns>,
  {
    levels: [low, high],
    ratio,
    row: [top, tall],
  }: Pick<TakeView, "levels"> & {
    ratio: number;
    row: readonly [number, number];
  }
) {
  const y = (value: number) =>
    top + (1 - (value - low) / Math.max(high - low, 1e-9)) * tall;
  for (let column = 0; column * 2 < columns.length; column += 1) {
    const least = columns[column * 2] ?? Number.NaN;
    const most = columns[column * 2 + 1] ?? Number.NaN;
    if (!Number.isNaN(least)) {
      const from = Math.max(top, y(most));
      const to = Math.min(top + tall, y(least));
      context.fillRect(
        column / ratio,
        from,
        1 / ratio,
        Math.max(to - from, 1 / ratio)
      );
    }
  }
}

/** Draws a take on `canvas`, in its text colour, whenever `draw` is called; it fits the canvas to its box. */
export function attachTake(canvas: HTMLCanvasElement, view: () => TakeView) {
  // Nothing to draw on in an element that is not a canvas, or on a server.
  const context =
    typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  let blank = true;
  const draw = () => {
    const { levels, range, recording, rows } = view();
    // With no take, and none drawn, nothing to measure: a read here would lay the page out at each step of a zoom.
    if (blank && !recording?.length) {
      return;
    }
    blank = !recording?.length;
    const { height, width } = canvas.getBoundingClientRect();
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
    if (!recording?.length) {
      return;
    }
    context.fillStyle = getComputedStyle(canvas).color;
    const count = Math.max(1, Math.round(width * ratio));
    for (const [channel, top, tall] of rows(height)) {
      const columns = takeColumns(recording, channel, range, count);
      drawColumns(context, columns, { levels, ratio, row: [top, tall] });
    }
  };
  const observer =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(draw);
  observer?.observe(canvas);
  return { destroy: () => observer?.disconnect(), draw };
}

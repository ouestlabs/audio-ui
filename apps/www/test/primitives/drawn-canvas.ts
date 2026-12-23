import { afterEach, beforeEach } from "bun:test";

/** What a canvas last had drawn or copied on it: each label with its x, each line with its x, top and strength, how many times it was drawn, and how many labels were written on it itself. */
export interface Drawing {
  draws: number;
  labels: { text: string; x: number }[];
  lines: { alpha: number; top: number; x: number }[];
  written: number;
}

const blank = (): Drawing => ({ draws: 0, labels: [], lines: [], written: 0 });

/** Keeps what the canvases of a file's tests are asked to draw: happy-dom has no 2D context. */
export function recordDrawings() {
  const drawings = new WeakMap<HTMLCanvasElement, Drawing>();
  const drawnOn = (canvas: HTMLCanvasElement) => {
    const drawing = drawings.get(canvas) ?? blank();
    drawings.set(canvas, drawing);
    return drawing;
  };
  const recorder = (drawing: Drawing) => ({
    clearRect: () => {
      drawing.draws += 1;
      drawing.labels = [];
      drawing.lines = [];
    },
    drawImage: (source: HTMLCanvasElement) => {
      const { labels, lines } = drawnOn(source);
      drawing.labels = [...labels];
      drawing.lines = [...lines];
    },
    fillRect(x: number, top: number) {
      drawing.lines.push({ alpha: this.globalAlpha, top, x });
    },
    fillStyle: "",
    fillText: (text: string, x: number) => {
      drawing.written += 1;
      drawing.labels.push({ text, x });
    },
    font: "",
    globalAlpha: 1,
    setTransform: () => undefined,
    textBaseline: "",
  });
  const { getContext } = HTMLCanvasElement.prototype;
  beforeEach(() => {
    HTMLCanvasElement.prototype.getContext = function record(
      this: HTMLCanvasElement
    ) {
      return recorder(drawnOn(this)) as unknown as CanvasRenderingContext2D;
    } as unknown as HTMLCanvasElement["getContext"];
  });
  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = getContext;
  });
  return { drawnOn };
}

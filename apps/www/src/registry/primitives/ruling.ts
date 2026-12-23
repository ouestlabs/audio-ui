/** What a ruler, or a grid behind it, draws at each step of a zoom: lines, and labels beside them, on one canvas, with no element per line to style and lay out. */

/** A line down the canvas and what is written beside it, in CSS px. */
export interface Ruled {
  /** How strong it is, a share of its ink. @default 1 */
  alpha?: number;
  height: number;
  label?: string | null;
  top: number;
  x: number;
}

/** What it is drawn in. */
export interface Inks {
  font: string;
  label: string;
  line: string;
}

/** Where a label starts after its line, in px. */
const LABEL_INSET = 5;
/** The middle of the line a label is written on, from the top, in px. */
const LABEL_MIDDLE = 10;

/** An element's inks, from its own style: the labels in its text colour and font, the lines in its border colour. */
export function inksOf(el: Element): Inks {
  const style = getComputedStyle(el);
  return {
    font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
    label: style.color,
    line: style.borderTopColor,
  };
}

/**
 * Calls `changed` when the inks of `el` may have: a class changed on it or
 * around it, as a theme does, one of its own `attributes` its style reads, or
 * a font came in. Not on a style, which a zoom rewrites at every step.
 * Returns how to stop.
 */
export function watchInks(
  el: Element,
  changed: () => void,
  attributes: readonly string[] = []
) {
  const { defaultView: page, fonts } = el.ownerDocument;
  const observer = page?.MutationObserver
    ? new page.MutationObserver(changed)
    : undefined;
  observer?.observe(el, { attributeFilter: ["class", ...attributes] });
  for (let node = el.parentElement; node; node = node.parentElement) {
    observer?.observe(node, { attributeFilter: ["class"] });
  }
  fonts?.addEventListener?.("loadingdone", changed);
  return () => {
    observer?.disconnect();
    fonts?.removeEventListener?.("loadingdone", changed);
  };
}

const contextOf = (canvas: HTMLCanvasElement) =>
  typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;

/**
 * What rules the canvas `shown`, `width` by `height` px, each line on a device
 * pixel so it stays sharp. The lines are drawn on a canvas out of the page,
 * then copied: a text written on one in the page has the browser style and lay
 * the page out first, at every step of a zoom. The font is set only once that
 * canvas is cleared by a new size or the inks change.
 */
export function rulerOn(shown: HTMLCanvasElement) {
  const canvas = shown.ownerDocument.createElement("canvas");
  const context = contextOf(canvas);
  const copy = contextOf(shown);
  let styled: Inks | undefined;
  return (
    lines: readonly Ruled[],
    { height, width }: { height: number; width: number },
    inks: Inks
  ) => {
    const ratio = globalThis.devicePixelRatio || 1;
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
      [canvas.width, canvas.height] = pixels as [number, number];
      [shown.width, shown.height] = pixels as [number, number];
      styled = undefined;
    }
    if (!(context && copy)) {
      return;
    }
    if (styled !== inks) {
      context.font = inks.font;
      context.textBaseline = "middle";
      styled = inks;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const sharp = (x: number) => Math.round(x * ratio) / ratio;
    context.fillStyle = inks.line;
    for (const line of lines) {
      context.globalAlpha = line.alpha ?? 1;
      context.fillRect(sharp(line.x), line.top, 1, line.height);
    }
    context.globalAlpha = 1;
    context.fillStyle = inks.label;
    for (const { label, x } of lines) {
      if (label) {
        context.fillText(label, sharp(x) + LABEL_INSET, LABEL_MIDDLE);
      }
    }
    copy.clearRect(0, 0, shown.width, shown.height);
    copy.drawImage(canvas, 0, 0);
  };
}

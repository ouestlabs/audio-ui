import {
  css,
  definePrimitive,
  type PrimitiveInstance,
  type PropSpec,
  type SlotDefinition,
} from "@ui-sdk/core";
import { logo } from "./audiojs/logo.ts";
import { type Motion, motion } from "./audiojs/motion.ts";

/**
 * The mark: a sine through a window, drawn live on a canvas, which copies the
 * pointer's sideways moves while it is hovered and turns under a drag, then
 * spins on. The drawing and the motion are audio.js's (`audiojs/`, MIT, used
 * with their agreement); this is what sits around them: the parts, the look
 * as an option, and a still mark that stays until the first frame is drawn
 * and for good where WebGL 2 is missing.
 */

/** What the logo draws, by name: the signal, the window, the gradient and how it is printed. */
export interface MarkLook {
  amplitude?: number;
  axis?: number;
  cycles?: number;
  gap?: number;
  gradient?: string;
  print?: string;
  signal?: string;
  size?: number;
  window?: string;
}

/** The looks the mark has: audio.js's flat one, which they draw their own header with, and audio/ui's. */
export const looks = {
  audioUi: { gradient: "bartlett", window: "hann" },
  flat: { gradient: "rectangular", window: "cosine" },
} as const satisfies Record<string, MarkLook>;

export interface MarkPrimitiveOptions {
  /** Whether it answers the hand: a hover copies the pointer, a drag turns it. @default true */
  interactive?: boolean;
  /** What it draws. @default looks.flat */
  look?: MarkLook;
}

export interface MarkState {
  /** Whether the live mark has drawn its first frame at its size, which takes the still one's place. */
  drawn: boolean;
  interactive: boolean;
  look: MarkLook;
}

/** What every part reads of the mark. */
export interface MarkPublicState {
  drawn: boolean;
  interactive: boolean;
}

export interface MarkApi {
  /** Draws the mark on `canvas`, with `area` for what answers the hand and gives it its colour. Returns how to take it away. Where there is no WebGL 2, or no browser, the still mark stays. */
  attach: (canvas: HTMLCanvasElement, area: HTMLElement) => () => void;
}

interface PartProps {
  id?: string;
}

export type MarkSlots = {
  canvas: SlotDefinition<MarkState, MarkApi, PartProps, object>;
  root: SlotDefinition<MarkState, MarkApi, PartProps, MarkPublicState>;
  still: SlotDefinition<MarkState, MarkApi, PartProps, object>;
};

/** The type of `mark`, written out so a declaration can print it. */
export interface MarkPrimitive {
  options: Record<string, PropSpec> | undefined;
  slots: MarkSlots;
  (
    initialOptions: MarkPrimitiveOptions & { id: string }
  ): Omit<PrimitiveInstance, "api" | "get" | "types"> & {
    api: MarkApi;
    get: () => MarkState;
    types: {
      api: MarkApi;
      options: MarkPrimitiveOptions;
      slots: MarkSlots;
      state: MarkState;
    };
  };
}

const publicOf = (state: MarkState): MarkPublicState => ({
  drawn: state.drawn,
  interactive: state.interactive,
});

const stateAttrs = (state: MarkState) => ({
  "data-drawn": state.drawn ? "" : undefined,
  "data-interactive": state.interactive ? "" : undefined,
});

/** What draws the mark once their modules are loaded: the view, its motion, and what keeps it in the text's colour and in its look. */
function draw(
  context: {
    store: {
      get: () => MarkState;
      set: (next: Partial<MarkState>) => void;
      subscribe: (listener: () => void) => () => void;
    };
  },
  canvas: HTMLCanvasElement,
  area: HTMLElement
): (() => void) | undefined {
  const held = () => context.store.get();
  let it: Motion | undefined;
  let sized = false;
  const view = logo(canvas, {
    clear: true,
    fit: "width",
    onresize: () => {
      sized = canvas.clientWidth > 0;
      it?.set({});
    },
  });
  if (!view) {
    return;
  }
  // The first frame at the canvas's own size takes the still mark's place.
  it = motion(view, canvas, {
    area,
    hover: held().interactive ? "mimic" : "none",
    ondraw: () => {
      if (sized && !held().drawn) {
        context.store.set({ drawn: true });
      }
    },
  });
  const paint = () =>
    view.set({
      figure: getComputedStyle(area).color,
      morph: 0,
      ...held().look,
    });
  paint();
  // In the colour of the text around it, as that changes with the theme, and in the look it is given.
  const theme = new MutationObserver(() => {
    if (getComputedStyle(area).color !== view.state.figure) {
      paint();
      it?.set({});
    }
  });
  theme.observe(document.documentElement, {
    attributeFilter: ["style", "class"],
    attributes: true,
  });
  let { look } = held();
  const unsubscribe = context.store.subscribe(() => {
    if (held().look !== look) {
      ({ look } = held());
      paint();
      it?.set({});
    }
  });
  return () => {
    theme.disconnect();
    unsubscribe();
    it?.stop();
  };
}

export const mark: MarkPrimitive = definePrimitive({
  api: (context) => ({
    attach: (canvas: HTMLCanvasElement, area: HTMLElement) => {
      // No canvas to draw on where there is no browser (a server, a test's stand-in element).
      if (!(canvas instanceof HTMLCanvasElement)) {
        return () => undefined;
      }
      return draw(context, canvas, area) ?? (() => undefined);
    },
  }),
  name: "mark",
  options: { interactive: "boolean", look: "value" },
  slots: (slot) => ({
    // The live mark, on a canvas: drawn over the still one, which hides once it has drawn.
    canvas: slot<PartProps, object>({
      attrs: () => ({
        style: css({
          height: "168%",
          left: "0",
          "pointer-events": "none",
          position: "absolute",
          top: "50%",
          translate: "0 -50%",
          width: "100%",
        }),
      }),
      bind: (el, part) => {
        const area = el.closest<HTMLElement>('[data-slot="mark"]') ?? el;
        return part.api.attach(el as HTMLCanvasElement, area);
      },
    }),
    root: slot<PartProps, MarkPublicState>({
      attrs: (state: MarkState) => ({
        ...stateAttrs(state),
        "aria-hidden": "true",
        style: css({ position: "relative" }),
      }),
      state: publicOf,
    }),
    // The mark as a picture, for the first frame and for where there is no WebGL 2.
    still: slot<PartProps, object>({
      attrs: (state: MarkState) => ({
        "aria-hidden": "true",
        hidden: state.drawn ? "" : undefined,
      }),
    }),
  }),
  state: (options: MarkPrimitiveOptions): MarkState => ({
    drawn: false,
    interactive: options.interactive ?? true,
    look: options.look ?? looks.flat,
  }),
  // What the options give, not whether the mark has drawn.
  sync: (options: MarkPrimitiveOptions) => ({
    interactive: options.interactive ?? true,
    look: options.look ?? looks.flat,
  }),
});

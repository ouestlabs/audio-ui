/** happy-dom returns an all-zero rect; a test of pointer geometry pins one. */
export function mockRect(element: Element, rect: Partial<DOMRect>): void {
  element.getBoundingClientRect = () =>
    ({
      bottom: 0,
      height: 0,
      left: 0,
      right: 0,
      toJSON: () => ({}),
      top: 0,
      width: 0,
      x: 0,
      y: 0,
      ...rect,
    }) as DOMRect;
}

/** A pointer event of the primary button, bubbling, as a mouse sends it. */
export function pointer(
  target: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  init: PointerEventInit
) {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      cancelable: true,
      ...init,
    })
  );
}

/** A key pressed on `target`, bubbling and cancelable. */
export function key(
  target: Element,
  name: string,
  init: KeyboardEventInit = {}
) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: name,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

/** What the `input` and `change` events of a control reported, in order. */
export function listen(element: Element) {
  const changes: [number, string][] = [];
  const commits: [number, string][] = [];
  element.addEventListener("input", (event) => {
    const { detail } = event as CustomEvent<{ reason: string; value: number }>;
    changes.push([detail.value, detail.reason]);
  });
  element.addEventListener("change", (event) => {
    const { detail } = event as CustomEvent<{ reason: string; value: number }>;
    commits.push([detail.value, detail.reason]);
  });
  return { changes, commits };
}

/**
 * Replaces requestAnimationFrame and the clock with hand-cranked ones, so a
 * test decides when frames run and what time it is: `performance.now()`
 * reports the time of the last frame fired, starting at 0. Call `restore()`
 * when done.
 */
export function installFrames() {
  const original = {
    cancel: globalThis.cancelAnimationFrame,
    now: performance.now,
    request: globalThis.requestAnimationFrame,
  };
  let nextId = 1;
  let now = 0;
  const pending = new Map<number, FrameRequestCallback>();
  globalThis.requestAnimationFrame = (callback) => {
    pending.set(nextId, callback);
    nextId += 1;
    return nextId - 1;
  };
  globalThis.cancelAnimationFrame = (id) => {
    pending.delete(id);
  };
  performance.now = () => now;
  return {
    /** Runs the frames requested so far, at `nowMs`. */
    fire(nowMs: number) {
      now = nowMs;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) {
        callback(nowMs);
      }
    },
    restore() {
      globalThis.requestAnimationFrame = original.request;
      globalThis.cancelAnimationFrame = original.cancel;
      performance.now = original.now;
    },
  };
}

/** The numbers 0 to length - 1: indexes that keys can be made from. */
export const range = (length: number) =>
  Array.from({ length }, (_, index) => index);

/** Lets the microtasks queued so far run, then the timers due now. */
export async function flush(ticks = 3): Promise<void> {
  if (ticks > 0) {
    await Promise.resolve();
    await flush(ticks - 1);
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** The transform an element shows: where its last animation ends, or else its style's. */
export function shownTransform(element: HTMLElement | null | undefined) {
  const effect = element?.getAnimations().at(-1)?.effect;
  const end =
    effect instanceof KeyframeEffect ? effect.getKeyframes().at(-1) : undefined;
  return String(end?.transform ?? element?.style.transform ?? "");
}

/** Runs `check` on a page written in `lang`. */
export async function onPageIn(lang: string, check: () => Promise<void>) {
  const page = document.documentElement;
  const before = page.lang;
  page.lang = lang;
  try {
    await check();
  } finally {
    page.lang = before;
  }
}

/** Sets a native input as a screen reader or a voice command does: its value, then `input` and `change`, one after the other. */
export function assist(input: HTMLInputElement, value: number) {
  // Past the setter React puts on the input to know what it wrote itself.
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set?.call(input, String(value));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Sets every native range input of `container` twice, as assistive technology
 * does, and says of each time that went wrong what the input shows and what was
 * told: it must show the value asked, and each of the counts `told` gives, of
 * the changes and the commits, must go up by one.
 */
export async function assistEach(
  {
    act,
    container,
  }: {
    act: (interact: () => void) => Promise<void>;
    container: HTMLElement;
  },
  told: () => number[]
) {
  const inputs = container.querySelectorAll<HTMLInputElement>(
    'input[type="range"]:not(:disabled)'
  );
  if (inputs.length === 0) {
    throw new Error("No native range input to set.");
  }
  const wrong: string[] = [];
  for (const input of inputs) {
    // Never the value already shown.
    for (const share of [0.26, 0.51]) {
      const [min, max] = [Number(input.min), Number(input.max)];
      const asked = min + (max - min) * share;
      const before = told();
      // biome-ignore lint/performance/noAwaitInLoops: one input after the other
      await act(() => assist(input, asked));
      const more = told().map((count, index) => count - Number(before[index]));
      if (
        Math.abs(Number(input.value) - asked) > 1e-6 ||
        more.some((count) => count !== 1)
      ) {
        const name = input.closest<HTMLElement>("[data-slot]")?.dataset.slot;
        wrong.push(
          `${name}: asked ${asked}, shows ${input.value}, told ${more}`
        );
      }
    }
  }
  return wrong;
}

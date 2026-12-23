/** What a hand does on a component, for as long as a measure lasts: the same path whatever the page's speed. */
import type { Locator, Page } from "playwright-core";

/** A page open on a component, and the preview the hand is on. */
export interface Stage {
  page: Page;
  preview: Locator;
}

export type Gesture = (stage: Stage) => Promise<void>;

/** How long a gesture lasts, in ms: about 70 frames at 60 a second. */
export const GESTURE_MS = 1200;
/** How far apart presses are, in ms: a hand playing sixteenths at 125 bpm. */
const PRESS_MS = 120;
/** What a pinch on a trackpad sends, in wheel pixels a second. */
const PINCH_SPEED = 480;
/** What two fingers scroll, in wheel pixels a second. */
const SCROLL_SPEED = 2000;

/** Runs `step` with how far the gesture is, 0 to 1, as often as the page takes it. */
async function during(
  step: (share: number, elapsed: number) => Promise<unknown>,
  from = performance.now(),
  last = from
): Promise<void> {
  const now = performance.now();
  const share = Math.min(1, (now - from) / GESTURE_MS);
  await step(share, now - last);
  return share < 1 ? during(step, from, now) : undefined;
}

/** The box of the first element of the preview `selector` finds, once it is there. */
async function boxOf({ preview }: Stage, selector: string) {
  const element = preview.locator(selector).first();
  await element.waitFor();
  const box = await element.boundingBox();
  if (!box) {
    throw new Error(`${selector} is not on screen`);
  }
  return box;
}

/** Out one way, back, then the other way: ends an eighth of the way from where it began, since a component can take a press released where it began for a click. */
const swing = (share: number) => Math.sin(share * Math.PI * 1.96);

/** Holds the element and moves it `x` and `y` pixels both ways, from `at` of its box. */
export const drag =
  (selector: string, x: number, y: number, at = [0.5, 0.5]): Gesture =>
  async (stage) => {
    const { mouse } = stage.page;
    const box = await boxOf(stage, selector);
    const left = box.x + box.width * (at[0] ?? 0.5);
    const top = box.y + box.height * (at[1] ?? 0.5);
    await mouse.move(left, top);
    await mouse.down();
    await during((share) =>
      mouse.move(left + swing(share) * x, top + swing(share) * y)
    );
    await mouse.up();
  };

/** Slides a held pointer over a row of keys and back. */
export const glide =
  (selector: string): Gesture =>
  async (stage) => {
    const { mouse } = stage.page;
    const first = await boxOf(stage, selector);
    const last = await stage.preview.locator(selector).last().boundingBox();
    const top = first.y + first.height * 0.8;
    const width = (last?.x ?? first.x) - first.x;
    await mouse.move(first.x + 4, top);
    await mouse.down();
    await during((share) =>
      mouse.move(first.x + 4 + width * Math.sin(share * Math.PI), top)
    );
    await mouse.up();
  };

/** Presses the elements one after the other: the hand comes to each, presses it and lifts, a third of the time apart, so none falls in the frame of another. */
export const press =
  (selector: string): Gesture =>
  async ({ page, preview }) => {
    const items = preview.locator(selector);
    await items.first().waitFor();
    // One question for all of them: asked one by one, a sequencer's 144 answers fill the first frames.
    const centers = await items.evaluateAll((elements) =>
      elements.map((element) => {
        const { height, width, x, y } = element.getBoundingClientRect();
        return [x + width / 2, y + height / 2] as const;
      })
    );
    let index = 0;
    await during(async () => {
      const [x, y] = centers[index % centers.length] ?? [0, 0];
      await page.mouse.move(x, y);
      await page.waitForTimeout(PRESS_MS / 3);
      await page.mouse.down();
      await page.waitForTimeout(PRESS_MS / 3);
      await page.mouse.up();
      await page.waitForTimeout(PRESS_MS / 3);
      index += 1;
    });
  };

/** Zooms in then out where the pointer is, as a trackpad's pinch or the wheel with Ctrl does. */
export const pinch =
  (selector: string): Gesture =>
  async (stage) => {
    const { keyboard, mouse } = stage.page;
    const box = await boxOf(stage, selector);
    await mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await keyboard.down("Control");
    await during((share, elapsed) =>
      mouse.wheel(0, ((share < 0.5 ? -1 : 1) * PINCH_SPEED * elapsed) / 1000)
    );
    await keyboard.up("Control");
  };

/** Presses one element, and lets what it changes settle. */
export const click =
  (selector: string): Gesture =>
  async ({ page, preview }) => {
    await preview.locator(selector).first().click();
    await page.waitForTimeout(400);
  };

/** Zooms in one way and stays there: `by` wheel pixels, out when positive. */
export const zoomBy =
  (selector: string, by: number): Gesture =>
  async (stage) => {
    const { keyboard, mouse } = stage.page;
    const box = await boxOf(stage, selector);
    await mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await keyboard.down("Control");
    await mouse.wheel(0, by);
    await keyboard.up("Control");
    await stage.page.waitForTimeout(400);
  };

/** Scrolls away and back, across or down. */
export const scroll =
  (selector: string, axis: "x" | "y"): Gesture =>
  async (stage) => {
    const { mouse } = stage.page;
    const box = await boxOf(stage, selector);
    await mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await during((share, elapsed) => {
      const by = ((share < 0.5 ? 1 : -1) * SCROLL_SPEED * elapsed) / 1000;
      return axis === "x" ? mouse.wheel(by, 0) : mouse.wheel(0, by);
    });
  };

/** Leaves the component to itself: what moves is what it plays. */
export const watch: Gesture = ({ page }) => page.waitForTimeout(GESTURE_MS);

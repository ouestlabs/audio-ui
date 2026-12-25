import { act } from "react";
import { mockRect, pointer } from "../primitives/helpers.ts";

const WIDTH = 100;

/** The next frame and the tasks after it: a drag moves by the frame, and what is let go is over a task later. */
export const settled = (ms = 5) =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, ms));
      })
  );

/**
 * Takes an item of a row by its `handle` to where the item `to` stands, as a
 * mouse does, and lets it go there: held, moved by the frame, let go, then the
 * click the browser sends after it. `items` are the row's, given a place each
 * since happy-dom lays nothing out.
 */
export async function dragAlong(
  items: readonly HTMLElement[],
  handle: HTMLElement,
  to: HTMLElement
) {
  for (const [index, item] of items.entries()) {
    mockRect(item, {
      bottom: 30,
      height: 30,
      left: index * WIDTH,
      right: (index + 1) * WIDTH,
      width: WIDTH,
    });
  }
  const placeOf = (element: HTMLElement) =>
    items.findIndex((item) => item.contains(element));
  const from = (placeOf(handle) + 0.5) * WIDTH;
  const later = placeOf(to) > placeOf(handle);
  const at = (placeOf(to) + (later ? 0.8 : 0.2)) * WIDTH;
  const send = (type: "pointerdown" | "pointermove" | "pointerup", x: number) =>
    act(() =>
      pointer(handle, type, {
        buttons: type === "pointerup" ? 0 : 1,
        clientX: x,
        clientY: 15,
        isPrimary: true,
        pointerId: 1,
        pointerType: "mouse",
      })
    );
  send("pointerdown", from);
  act(() => handle.focus());
  send("pointermove", from + 10);
  await settled();
  send("pointermove", at);
  await settled();
  send("pointerup", at);
  act(() => handle.click());
  // What was carried settles in its place first.
  await settled(220);
  await settled();
}

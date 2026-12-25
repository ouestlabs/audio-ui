import { expect, test } from "bun:test";
import { subscribe } from "@ui-sdk/core/renderer";
import { timeline } from "@/registry/primitives/timeline/core.ts";

/** The parts that show the window: the scrollbar's. */
const SHOW_THE_WINDOW = ["scroll-input", "scroll-thumb", "scrollbar"];

test("a step of a zoom, and a scroll, reach the parts that show the window, and no other", () => {
  const instance = timeline({
    defaultZoom: 50,
    duration: 16,
    id: "arrangement",
  });
  const heard = new Set<string>();
  const stops = Object.keys(timeline.slots).map((slot) =>
    subscribe(
      instance.part(
        slot as "clip",
        {
          clip: "kick",
          mark: "verse",
          region: "loop",
          track: "drums",
          value: { length: 4, start: 0 },
        } as never
      ),
      () => heard.add(slot)
    )
  );
  const reached = (change: () => void) => {
    heard.clear();
    change();
    return [...heard].sort();
  };
  const lay = (scrollStart: number, zoom: number) => () =>
    instance.api.viewport.set({ origin: 0, scrollStart, width: 400, zoom });
  try {
    expect(stops.length).toBeGreaterThan(20);
    expect(reached(lay(0, 50))).toEqual(SHOW_THE_WINDOW);
    expect(reached(lay(200, 50))).toEqual(SHOW_THE_WINDOW);
    // The zoom itself is written straight to the lanes.
    expect(
      reached(() =>
        instance.api.controller.zoomTo(80, {
          event: new WheelEvent("wheel"),
          reason: "wheel",
        })
      )
    ).toEqual(SHOW_THE_WINDOW);
    expect(reached(lay(200, 80))).toEqual(SHOW_THE_WINDOW);
  } finally {
    for (const stop of stops) {
      stop();
    }
  }
});

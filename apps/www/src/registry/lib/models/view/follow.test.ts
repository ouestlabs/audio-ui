import { describe, expect, it } from "bun:test";
import type { ModelChange } from "../model";
import { placesOf } from "../time";
import { createView } from ".";
import { createFollow } from "./follow";

/** A transport played by hand: its position and whether it plays, set by the test. */
function fakeTransport() {
  const listeners = new Set<(change: ModelChange) => void>();
  let beat = 0;
  let playing = false;
  return {
    beat: () => beat,
    play: (on: boolean) => {
      playing = on;
      for (const listener of listeners) {
        listener({
          previous: undefined,
          reason: on ? "play" : "stop",
          source: "programmatic",
          type: "commit",
          value: undefined,
        });
      }
    },
    seek: (to: number) => {
      beat = to;
    },
    state: () => ({ playing }),
    subscribe: (listener: (change: ModelChange) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** A song of 64 beats showing 16 at a time, the transport and the frames run by hand. */
function following() {
  const view = createView({
    duration: 64,
    places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
    selection: () => null,
  });
  view.show(0, 16);
  const transport = fakeTransport();
  let next: (() => void) | undefined;
  const follow = createFollow({
    frame: (step) => {
      next = step;
      return () => {
        next = undefined;
      };
    },
    on: true,
    transport,
    view,
  });
  const tick = () => next?.();
  return { follow, tick, transport, view };
}

describe("TRN-014 the view following the playhead", () => {
  it("turns the window once the playhead leaves it, near its start", () => {
    const { tick, transport, view } = following();
    transport.play(true);
    transport.seek(12);
    tick();
    expect(view.shown()).toEqual([0, 16]);
    transport.seek(17);
    tick();
    expect(view.shown()).toEqual([16.2, 32.2]);
  });

  it("pauses on a scroll by hand and follows again when playback stops or starts", () => {
    const { follow, tick, transport, view } = following();
    transport.play(true);
    view.report([4, 20]);
    expect(follow.get()).toEqual({ on: true, paused: true });
    transport.seek(30);
    tick();
    expect(view.shown()).toEqual([4, 20]);
    transport.play(false);
    expect(follow.get()).toEqual({ on: true, paused: false });
    // Stopped where it was, the playhead is shown.
    expect(view.shown()).toEqual([29.2, 45.2]);
  });

  it("pauses on an edit by hand, not on one the program makes", () => {
    const listeners = new Set<(change: ModelChange) => void>();
    const edit = (source: string) => {
      for (const listener of listeners) {
        listener({
          previous: undefined,
          reason: "edit",
          source,
          type: "commit",
          value: undefined,
        });
      }
    };
    const follow = createFollow({
      edited: [
        {
          subscribe: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
          },
        },
      ],
      frame: () => () => undefined,
      on: true,
      transport: fakeTransport(),
      view: following().view,
    });
    edit("programmatic");
    expect(follow.get().paused).toBe(false);
    edit("pointer");
    expect(follow.get().paused).toBe(true);
  });

  it("is a switch an agent turns, and leaves the view alone while off", () => {
    const { follow, tick, transport, view } = following();
    expect(
      follow.agent.call("set", [false], { reason: "agent", source: "agent" })
    ).toEqual({ ok: true, on: false });
    transport.play(true);
    transport.seek(40);
    tick();
    expect(view.shown()).toEqual([0, 16]);
    expect(follow.set()).toEqual({ ok: true, on: true });
    expect(view.shown()).toEqual([39.2, 55.2]);
    expect(follow.set("yes").ok).toBe(false);
  });
});

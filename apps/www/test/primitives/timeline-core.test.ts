import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { createSource } from "@/registry/primitives/primitive";
import {
  type PositionSource,
  timeline,
} from "@/registry/primitives/timeline/core.ts";

const markup =
  '<root aria-label="Arrangement"><ruler><ruler-input aria-label="Position"/></ruler><playhead/></root>';

type Details = { cancel: () => void; reason: string };

const press = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, ...init });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

/** A timeline of 16 units that records what it reports. */
function make(options: Record<string, unknown> = {}) {
  const moves: { reason: string; value: number }[] = [];
  const commits: { reason: string; value: number }[] = [];
  const zooms: { reason: string; value: number }[] = [];
  const view = mount(
    timeline,
    {
      defaultPosition: 8,
      defaultZoom: 50,
      duration: 16,
      maxZoom: 400,
      minZoom: 10,
      onPositionChange: (value: number, details: Details) => {
        moves.push({ reason: details.reason, value });
      },
      onPositionCommitted: (value: number, details: { reason: string }) => {
        commits.push({ reason: details.reason, value });
      },
      onZoomChange: (value: number, details: Details) => {
        zooms.push({ reason: details.reason, value });
      },
      ...options,
    },
    markup
  );
  return { commits, moves, view, zooms };
}

function source(first: number) {
  let value = first;
  const listeners = new Set<() => void>();
  const live: PositionSource = {
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    live,
    move: (next: number) => {
      value = next;
      for (const listener of listeners) {
        listener();
      }
    },
    watchers: () => listeners.size,
  };
}

describe("the timeline primitive's position", () => {
  it("takes the arrows on the ruler's input, a hundredth of the duration each, and reports the keyboard", async () => {
    const { commits, moves, view } = make();
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.api.position.get()).toBeCloseTo(8.16, 6);
      expect(moves.at(-1)?.reason).toBe("keyboard");
      expect(commits.at(-1)?.reason).toBe("keyboard");
      await view.keys("ArrowLeft", "ArrowLeft");
      expect(view.api.position.get()).toBeCloseTo(7.84, 6);
    } finally {
      view.unmount();
    }
  });

  it("goes to the ends with Home and End, and stays inside", async () => {
    const { view } = make();
    try {
      await view.keys("Tab", "End", "ArrowRight");
      expect(view.api.position.get()).toBe(16);
      await view.keys("Home", "ArrowLeft");
      expect(view.api.position.get()).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("takes the step asked for", async () => {
    const { view } = make({ largeStep: 4, step: 1 });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.api.position.get()).toBe(9);
      await view.keys("PageUp");
      expect(view.api.position.get()).toBe(13);
    } finally {
      view.unmount();
    }
  });

  it("keeps its position when the app refuses the change", async () => {
    const { commits, view } = make({
      onPositionChange: (_value: number, details: Details) => details.cancel(),
    });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.api.position.get()).toBe(8);
      expect(commits).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("answers no key while it is disabled", () => {
    const { moves, view } = make({ disabled: true });
    try {
      expect(view.api.controller.keyDown(press("ArrowRight"))).toBe(false);
      expect(moves).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("does not take a key it has no use for", () => {
    const { moves, view } = make();
    try {
      expect(view.api.controller.keyDown(press("q"))).toBe(false);
      expect(moves).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("follows a value typed into the input, clamped to the duration", () => {
    const { commits, moves, view } = make();
    try {
      view.api.controller.typeAt(4, new Event("change"));
      expect(view.api.position.get()).toBe(4);
      view.api.controller.typeAt(99, new Event("change"));
      expect(view.api.position.get()).toBe(16);
      expect(moves.at(-1)?.reason).toBe("input-change");
      expect(commits.at(-1)?.reason).toBe("input-change");
    } finally {
      view.unmount();
    }
  });

  it("puts the focus on its input when the ruler is pressed", () => {
    const { view } = make();
    try {
      const input = document.querySelector(
        'input[aria-label="Position"]'
      ) as HTMLInputElement;
      const ruler = input.parentElement as HTMLElement;
      ruler.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          cancelable: true,
          clientX: 10,
          pointerId: 1,
        })
      );
      expect(document.activeElement).toBe(input);
    } finally {
      view.unmount();
    }
  });

  it("snaps a scrub to the grid unless asked not to", () => {
    const { view } = make({ snapStep: 1 });
    try {
      const lane = document.createElement("div");
      lane.getBoundingClientRect = () =>
        ({ left: 0, right: 800, width: 800 }) as DOMRect;
      expect(view.api.controller.valueAt(lane, 175)).toBeCloseTo(3.5, 6);
    } finally {
      view.unmount();
    }
  });
});

describe("the timeline's zoom", () => {
  it("zooms within its bounds, and reports a zoom", () => {
    const { view, zooms } = make();
    try {
      const details = {
        cancel: () => undefined,
        event: new Event("x"),
        reason: "keyboard",
      } as never;
      expect(view.api.controller.zoomTo(100, details)).toBe(true);
      expect(view.api.zoom.get()).toBe(100);
      expect(view.api.controller.zoomTo(10_000, details)).toBe(true);
      expect(view.api.zoom.get()).toBe(400);
      expect(view.api.controller.zoomTo(1, details)).toBe(true);
      expect(view.api.zoom.get()).toBe(10);
      expect(zooms.at(-1)?.value).toBe(10);
    } finally {
      view.unmount();
    }
  });

  it("refuses a zoom that is not a positive number", () => {
    const { view, zooms } = make();
    try {
      const details = {
        cancel: () => undefined,
        event: new Event("x"),
        reason: "keyboard",
      } as never;
      expect(view.api.controller.zoomTo(0, details)).toBe(false);
      expect(view.api.controller.zoomTo(Number.NaN, details)).toBe(false);
      expect(view.api.zoom.get()).toBe(50);
      expect(zooms).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("keeps its zoom when the app refuses it", () => {
    const { view } = make({
      onZoomChange: (_value: number, details: Details) => details.cancel(),
    });
    try {
      const details = {
        cancel: () => undefined,
        event: new Event("x"),
        reason: "keyboard",
      } as never;
      expect(view.api.controller.zoomTo(100, details)).toBe(false);
      expect(view.api.zoom.get()).toBe(50);
    } finally {
      view.unmount();
    }
  });

  it("asks the owner of a zoom held outside, and zooms when it changes", () => {
    const held = createSource<number | null>(50);
    const { view, zooms } = make({ zoomSource: held });
    try {
      const details = {
        cancel: () => undefined,
        event: new Event("x"),
        reason: "keyboard",
      } as never;
      expect(view.api.controller.zoomTo(100, details)).toBe(true);
      expect(zooms).toStrictEqual([{ reason: "keyboard", value: 100 }]);
      expect(view.api.zoom.get()).toBe(50);
      held.set(100);
      expect(view.api.zoom.get()).toBe(100);
    } finally {
      view.unmount();
    }
  });

  it("stops following a zoom held outside when the timeline goes", () => {
    const held = createSource<number | null>(50);
    let watchers = 0;
    const counted = {
      getSnapshot: held.getSnapshot,
      subscribe: (listener: () => void) => {
        watchers += 1;
        const stop = held.subscribe(listener);
        return () => {
          watchers -= 1;
          stop();
        };
      },
    };
    const { view } = make({ zoomSource: counted });
    expect(watchers).toBe(1);
    view.unmount();
    expect(watchers).toBe(0);
  });

  it("follows a zoom held outside only once its root is in the page: one never shown, as a render thrown away makes, keeps no listener", () => {
    const held = createSource<number | null>(50);
    let watchers = 0;
    const counted = {
      getSnapshot: held.getSnapshot,
      subscribe: (listener: () => void) => {
        watchers += 1;
        const stop = held.subscribe(listener);
        return () => {
          watchers -= 1;
          stop();
        };
      },
    };
    const made = timeline({
      duration: 16,
      id: "never-shown",
      zoomSource: counted,
    });
    expect(watchers).toBe(0);
    held.set(100);
    // Its zoom is the source's from the start all the same.
    expect(made.get().zoom).toBe(50);
  });
});

describe("what the timeline shows", () => {
  it("gives its input a range, and a value text", () => {
    const { view } = make();
    try {
      const input = view.part("ruler-input") as HTMLInputElement | undefined;
      expect(input?.type).toBe("range");
      expect(input?.getAttribute("min")).toBe("0");
      expect(input?.getAttribute("max")).toBe("16");
      expect(input?.value).toBe("8");
      expect(input?.getAttribute("aria-valuetext")).toBeTruthy();
    } finally {
      view.unmount();
    }
  });
});

describe("a live source", () => {
  it("moves the input outside any render", () => {
    const feed = source(2);
    const { view } = make({ source: feed.live });
    try {
      feed.move(10);
      expect(view.api.position.get()).toBe(10);
      expect((view.part("ruler-input") as HTMLInputElement).value).toBe("10");
    } finally {
      view.unmount();
    }
  });

  it("stops listening when the timeline goes", () => {
    const feed = source(0);
    const { view } = make({ source: feed.live });
    expect(feed.watchers()).toBeGreaterThan(0);
    view.unmount();
    expect(feed.watchers()).toBe(0);
  });
});

describe("the timeline on the server", () => {
  it("renders with a ruler", () => {
    checkServer(timeline, { duration: 16 }, markup);
  });
});

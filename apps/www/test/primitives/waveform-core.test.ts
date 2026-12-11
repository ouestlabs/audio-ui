import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import {
  type PositionSource,
  waveform,
} from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/><playhead/><thumb/></control></root>';

type Details = { cancel: () => void; reason: string };

/** A waveform of 100 seconds that records what it reports. */
function make(options: Record<string, unknown> = {}, extra = "") {
  const changes: { reason: string; value: number }[] = [];
  const commits: { reason: string; value: number }[] = [];
  const view = mount(
    waveform,
    {
      defaultValue: 50,
      duration: 100,
      onValueChange: (value: number, details: Details) => {
        changes.push({ reason: details.reason, value });
      },
      onValueCommit: (value: number, details: { reason: string }) => {
        commits.push({ reason: details.reason, value });
      },
      ...options,
    },
    extra || markup
  );
  return { changes, commits, view };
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

const key = (name: string, shiftKey = false) =>
  new KeyboardEvent("keydown", { key: name, shiftKey });

describe("the waveform primitive's position", () => {
  it("takes the arrows on its input, a hundredth of the duration each, and reports the keyboard", async () => {
    const { changes, commits, view } = make();
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toBe(51);
      await view.keys("ArrowLeft", "ArrowLeft");
      expect(view.state.value).toBe(49);
      expect(changes.at(-1)).toStrictEqual({ reason: "keyboard", value: 49 });
      expect(commits.at(-1)?.reason).toBe("keyboard");
    } finally {
      view.unmount();
    }
  });

  it("moves a tenth with Shift or Page Up and Page Down", async () => {
    const { view } = make();
    try {
      await view.keys("Tab", "Shift+ArrowRight");
      expect(view.state.value).toBe(60);
      await view.keys("PageDown", "PageDown");
      expect(view.state.value).toBe(40);
      await view.keys("PageUp");
      expect(view.state.value).toBe(50);
    } finally {
      view.unmount();
    }
  });

  it("goes to the ends with Home and End, and stays inside", async () => {
    const { view } = make();
    try {
      await view.keys("Tab", "End", "ArrowRight");
      expect(view.state.value).toBe(100);
      await view.keys("Home", "ArrowLeft");
      expect(view.state.value).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("takes the step asked for", async () => {
    const { view } = make({ largeStep: 25, step: 5 });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toBe(55);
      await view.keys("PageUp");
      expect(view.state.value).toBe(80);
    } finally {
      view.unmount();
    }
  });

  it("keeps the keys inside the stretch shown", async () => {
    const { view } = make({ defaultValue: 30, range: [20, 40] });
    try {
      await view.keys("Tab", "End");
      expect(view.state.value).toBe(40);
      await view.keys("Home");
      expect(view.state.value).toBe(20);
    } finally {
      view.unmount();
    }
  });

  it("keeps its value when the app refuses the change", async () => {
    const { commits, view } = make({
      onValueChange: (_value: number, details: Details) => details.cancel(),
    });
    try {
      await view.keys("Tab", "ArrowRight");
      expect(view.state.value).toBe(50);
      expect(commits).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("answers no key while it is disabled or loading", () => {
    for (const option of [{ disabled: true }, { loading: true }]) {
      const { changes, view } = make(option);
      try {
        expect(view.api.keyDown(key("ArrowRight"))).toBe(false);
        expect(view.api.keyDown(key("End"))).toBe(false);
        expect(changes).toStrictEqual([]);
      } finally {
        view.unmount();
      }
    }
  });

  it("does not take a key it has no use for", () => {
    const { changes, view } = make();
    try {
      expect(view.api.keyDown(key("a"))).toBe(false);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("follows a value typed into the input, clamped to the duration", () => {
    const { changes, commits, view } = make();
    try {
      view.api.typeAt(75, new Event("change"));
      expect(view.state.value).toBe(75);
      view.api.typeAt(500, new Event("change"));
      expect(view.state.value).toBe(100);
      expect(changes.at(-1)?.reason).toBe("input-change");
      expect(commits.at(-1)?.reason).toBe("input-change");
    } finally {
      view.unmount();
    }
  });
});

describe("what the waveform shows", () => {
  it("gives its input a range, and a value text as a percent of the duration", () => {
    const { view } = make({ range: [20, 80] });
    try {
      const input = view.part("input") as HTMLInputElement | undefined;
      expect(input?.type).toBe("range");
      expect(input?.getAttribute("min")).toBe("20");
      expect(input?.getAttribute("max")).toBe("80");
      expect(input?.getAttribute("aria-valuetext")).toBe("50%");
    } finally {
      view.unmount();
    }
  });

  it("puts the playhead where the position is, along the stretch shown", () => {
    const { view } = make({ duration: 200 });
    try {
      expect(
        view.part("playhead")?.style.getPropertyValue("--waveform-position")
      ).toBe("25%");
    } finally {
      view.unmount();
    }
  });

  it("marks a state on the root: disabled, loading", () => {
    const { view } = make({ disabled: true, loading: true });
    try {
      expect(view.root.hasAttribute("data-disabled")).toBe(true);
      expect(view.root.hasAttribute("data-loading")).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("places a marker at its share of the stretch, and holds it inside", () => {
    const { view } = make(
      {},
      '<root aria-label="Take"><marker value="25"/><marker value="150"/></root>'
    );
    try {
      expect(view.part("marker", "25")?.style.left).toBe("25%");
      expect(view.part("marker", "150")?.style.left).toBe("100%");
    } finally {
      view.unmount();
    }
  });
});

describe("a live source", () => {
  it("moves the playhead and the input's text without a render", () => {
    const feed = source(0);
    const { view } = make({ source: feed.live });
    try {
      feed.move(25);
      expect(
        view.part("playhead")?.style.getPropertyValue("--waveform-position")
      ).toBe("25%");
      expect(view.root.style.getPropertyValue("--waveform-position")).toBe("");
      expect(view.part("input")?.getAttribute("aria-valuetext")).toBe("25%");
    } finally {
      view.unmount();
    }
  });

  it("stops listening when the waveform goes", () => {
    const feed = source(0);
    const { view } = make({ source: feed.live });
    expect(feed.watchers()).toBe(1);
    view.unmount();
    expect(feed.watchers()).toBe(0);
  });
});

describe("a pointer on the waveform", () => {
  const box = {
    bottom: 40,
    height: 40,
    left: 0,
    right: 200,
    top: 0,
    width: 200,
    x: 0,
    y: 0,
  };

  it("seeks where it presses, and scrubs where it drags", async () => {
    const { changes, commits, view } = make({ defaultValue: 0 });
    try {
      const control = view.part("control");
      if (!control) {
        throw new Error("No control.");
      }
      control.getBoundingClientRect = () =>
        ({ ...box, toJSON: () => box }) as DOMRect;
      await view.drag(control, { by: { x: 50, y: 0 } });
      expect(changes.map((change) => change.reason)).toContain("press");
      expect(changes.map((change) => change.reason)).toContain("drag");
      expect(view.state.value).toBeGreaterThan(50);
      expect(commits.at(-1)?.reason).toBe("drag");
    } finally {
      view.unmount();
    }
  });

  it("does nothing while loading", async () => {
    const { changes, view } = make({ loading: true });
    try {
      const control = view.part("control");
      if (!control) {
        throw new Error("No control.");
      }
      control.getBoundingClientRect = () =>
        ({ ...box, toJSON: () => box }) as DOMRect;
      await view.click(control);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });
});

describe("a region", () => {
  type Edge = "start" | "end";
  type Region = {
    changes: { edge: Edge; reason: string; value: readonly number[] }[];
    commits: { reason: string; value: readonly number[] }[];
    view: ReturnType<typeof make>["view"];
  };
  function region(props = ""): Region {
    const changes: Region["changes"] = [];
    const commits: Region["commits"] = [];
    const { view } = make(
      {
        onRegionChange: (
          value: readonly number[],
          details: { edge: Edge; reason: string }
        ) =>
          changes.push({
            edge: details.edge,
            reason: details.reason,
            value,
          }),
        onRegionCommitted: (
          value: readonly number[],
          details: { reason: string }
        ) => commits.push({ reason: details.reason, value }),
      },
      `<root aria-label="Take"><region region="loop" ${props}/></root>`
    );
    return { changes, commits, view };
  }
  const handleOf = (view: Region["view"]) =>
    view.api.regionFor({ region: "loop" }).getSnapshot();

  it("starts as the whole duration unless given another", () => {
    const { view } = region();
    try {
      expect(handleOf(view).value).toStrictEqual([0, 100]);
    } finally {
      view.unmount();
    }
  });

  it("moves an edge with the arrows, a hundredth each, and reports its name", () => {
    const { changes, commits, view } = region('defaultValue="[20,80]"');
    try {
      const loop = view.api.regionFor({ region: "loop" });
      expect(loop.keyDown("start", key("ArrowRight"))).toBe(true);
      expect(handleOf(view).value).toStrictEqual([21, 80]);
      expect(loop.keyDown("end", key("ArrowLeft", true))).toBe(true);
      expect(handleOf(view).value).toStrictEqual([21, 70]);
      expect(changes.at(-1)).toMatchObject({ edge: "end", reason: "keyboard" });
      expect(commits.at(-1)?.reason).toBe("keyboard");
    } finally {
      view.unmount();
    }
  });

  it("stops an edge short of the other, by the minimum length", () => {
    const { view } = region('defaultValue="[20,80]" minLength="10"');
    try {
      const loop = view.api.regionFor({ region: "loop" });
      loop.keyDown("start", key("End"));
      expect(handleOf(view).value[0]).toBe(70);
      loop.keyDown("end", key("Home"));
      expect(handleOf(view).value[1]).toBe(80);
      expect(loop.edgeRange("start")).toStrictEqual([0, 70]);
    } finally {
      view.unmount();
    }
  });

  it("keeps a step between the edges unless it is given another minimum", () => {
    const { view } = region('defaultValue="[20,80]"');
    try {
      const loop = view.api.regionFor({ region: "loop" });
      loop.keyDown("start", key("End"));
      expect(handleOf(view).value[0]).toBe(79);
    } finally {
      view.unmount();
    }
  });

  it("sends an edge to the ends of its range with Home and End", () => {
    const { view } = region('defaultValue="[20,80]"');
    try {
      const loop = view.api.regionFor({ region: "loop" });
      loop.keyDown("start", key("Home"));
      expect(handleOf(view).value[0]).toBe(0);
      loop.keyDown("end", key("End"));
      expect(handleOf(view).value[1]).toBe(100);
    } finally {
      view.unmount();
    }
  });

  it("follows an edge typed into its input", () => {
    const { changes, view } = region('defaultValue="[20,80]"');
    try {
      view.api
        .regionFor({ region: "loop" })
        .typeAt("start", 30, new Event("change"));
      expect(handleOf(view).value).toStrictEqual([30, 80]);
      expect(changes.at(-1)?.reason).toBe("input-change");
    } finally {
      view.unmount();
    }
  });

  it("answers no key when it is disabled", () => {
    const { changes, view } = region('defaultValue="[20,80]" disabled');
    try {
      const loop = view.api.regionFor({ region: "loop" });
      expect(loop.keyDown("start", key("ArrowRight"))).toBe(false);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("sits at its share of the duration", () => {
    const { view } = region('defaultValue="[20,80]"');
    try {
      const part = view.part("region");
      expect(part?.style.left).toBe("20%");
      expect(part?.style.width).toBe("60%");
    } finally {
      view.unmount();
    }
  });
});

describe("the waveform on the server", () => {
  it("renders", () => {
    checkServer(waveform, { defaultValue: 50, duration: 100 }, markup);
  });
});

describe("the grid", () => {
  it("draws no line at the window's edges: the frame around the sound draws them", () => {
    const width = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientWidth"
    );
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 400,
    });
    const { view } = make(
      { duration: 8 },
      '<root aria-label="Take"><control><grid/></control></root>'
    );
    try {
      const lefts = [
        ...view.root.querySelectorAll<HTMLElement>(
          '[data-slot="waveform-grid-line"]'
        ),
      ].map((line) => line.style.left);
      expect(lefts.length).toBeGreaterThan(0);
      expect(lefts).not.toContain("0%");
      expect(lefts).not.toContain("100%");
    } finally {
      view.unmount();
      if (width) {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", width);
      }
    }
  });
});

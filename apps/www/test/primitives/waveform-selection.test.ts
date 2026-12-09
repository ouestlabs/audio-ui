import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import {
  selectionOf,
  type WaveformStretch,
  waveform,
} from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/><selection><selection-start><selection-start-input aria-label="Selection start"/></selection-start><selection-end><selection-end-input aria-label="Selection end"/></selection-end></selection></control></root>';

/** An editor of 100 seconds, 200 px wide, that records its selections and what is heard. */
function make(options: Record<string, unknown> = {}) {
  const selections: { range: WaveformStretch | null; reason: string }[] = [];
  const heard: (number | null)[] = [];
  const view = mount(
    waveform,
    {
      defaultValue: 50,
      duration: 100,
      onScrub: (time: number | null) => heard.push(time),
      onSelectionCommitted: (
        range: WaveformStretch | null,
        details: { reason: string }
      ) => {
        selections.push({ range, reason: details.reason });
      },
      selectable: true,
      step: 1,
      ...options,
    },
    markup
  );
  const control = document.querySelector<HTMLElement>("[data-slot$=control]");
  if (control) {
    control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 80);
  }
  const press = (type: string, clientX: number, target?: EventTarget | null) =>
    (target ?? control)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        // As a browser's: a press can be prevented, which a behavior must live with.
        cancelable: true,
        clientX,
        pointerId: 1,
        pointerType: "mouse",
      })
    );
  const click = (clientX: number, detail: number) => {
    const event = new MouseEvent("click", { bubbles: true, clientX, detail });
    control?.dispatchEvent(event);
  };
  return { click, control, heard, press, selections, view };
}

const rounded = (view: ReturnType<typeof make>["view"]) =>
  selectionOf(view.state)?.map((time) => Math.round(time)) ?? null;

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("selecting in an editor", () => {
  it("puts the caret on a press, heard until release", () => {
    const { heard, press, view } = make();
    try {
      press("pointerdown", 20);
      expect(view.state.value).toBe(10);
      expect(heard).toStrictEqual([10]);
      press("pointerup", 20);
      expect(heard.at(-1)).toBeNull();
      expect(rounded(view)).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("draws a selection with a drag, and puts the caret at its start", async () => {
    const { press, selections, view } = make();
    try {
      press("pointerdown", 40);
      press("pointermove", 80);
      press("pointermove", 120);
      await settled();
      expect(rounded(view)).toStrictEqual([20, 60]);
      press("pointerup", 120);
      await settled();
      expect(rounded(view)).toStrictEqual([20, 60]);
      expect(selections.at(-1)?.reason).toBe("drag");
      expect(view.state.value).toBeCloseTo(20);
    } finally {
      view.unmount();
    }
  });

  it("snaps a press onto a cue within a few pixels", () => {
    const { press, view } = make({ cues: [12] });
    try {
      press("pointerdown", 20);
      expect(view.state.value).toBe(12);
    } finally {
      view.unmount();
    }
  });

  it("takes the fragment on a double-click and the phrase on a triple-click", () => {
    const { click, selections, view } = make({
      cues: [10, 20, 30, 40],
      pauses: [
        [0, 10],
        [40, 100],
      ],
    });
    try {
      click(50, 2);
      expect(rounded(view)).toStrictEqual([20, 30]);
      expect(selections.at(-1)?.reason).toBe("double-click");
      click(50, 3);
      expect(rounded(view)).toStrictEqual([10, 40]);
      expect(view.state.value).toBe(10);
    } finally {
      view.unmount();
    }
  });

  it("extends from the caret with Shift and the arrows, and Escape clears", async () => {
    const { view } = make();
    try {
      await view.keys("Tab", "Shift+ArrowRight", "Shift+ArrowRight");
      expect(rounded(view)).toStrictEqual([50, 52]);
      await view.keys("Shift+ArrowLeft", "Shift+ArrowLeft", "Shift+ArrowLeft");
      expect(rounded(view)).toStrictEqual([49, 50]);
      expect(view.state.value).toBe(49);
      await view.keys("Escape");
      expect(rounded(view)).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("moves an edge from its input, never past the other", () => {
    const { view } = make({ defaultSelection: [20, 40] });
    try {
      const arrow = (key: string) => new KeyboardEvent("keydown", { key });
      view.api.edgeKey("end", arrow("ArrowRight"));
      expect(rounded(view)).toStrictEqual([20, 41]);
      view.api.edgeKey("start", arrow("End"));
      expect(rounded(view)).toBeNull();
    } finally {
      view.unmount();
    }
  });

  // Off the drag's own steps, as an edge on a cue is.
  const range = [20.123_456_78, 40.123_456_78] as const;
  it.each([
    ["end", 80, 0, range[0]],
    ["start", 40, 180, range[1]],
  ] as const)(
    "leaves a caret where the %s edge, dragged from %i to %i, meets the other",
    async (edge, from, to, at) => {
      const { press, view } = make({ defaultSelection: range });
      try {
        const handle = document.querySelector(`[data-slot$=selection-${edge}]`);
        press("pointerdown", from, handle);
        press("pointermove", to);
        press("pointerup", to);
        await settled();
        expect(view.state.selected).toStrictEqual([]);
        expect(view.state.value).toBeCloseTo(at, 2);
      } finally {
        view.unmount();
      }
    }
  );

  it("holds the selection an app gives, and reports what is asked", () => {
    const { click, selections, view } = make({
      cues: [10, 20],
      selection: [60, 70],
    });
    try {
      click(30, 2);
      expect(selections.at(-1)?.range).toStrictEqual([10, 20]);
      expect(rounded(view)).toStrictEqual([60, 70]);
    } finally {
      view.unmount();
    }
  });

  it("leaves a plain waveform to scrub", () => {
    const { press, view } = make({ selectable: false });
    try {
      press("pointerdown", 40);
      press("pointermove", 120);
      press("pointerup", 120);
      expect(rounded(view)).toBeNull();
    } finally {
      view.unmount();
    }
  });
});

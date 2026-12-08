import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount, setPlatform } from "@ui-sdk/core/testing";
import { selectionOf, waveform } from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/><selection><selection-start><selection-start-input aria-label="Selection start"/></selection-start><selection-end><selection-end-input aria-label="Selection end"/></selection-end></selection></control><ruler></ruler></root>';

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

/** An editor of 100 seconds, 200 px wide: a pixel is half a second. */
function make(options: Record<string, unknown> = {}) {
  const view = mount(
    waveform,
    {
      cues: [10, 20, 30, 40],
      defaultValue: 50,
      duration: 100,
      pauses: [
        [0, 10],
        [40, 100],
      ],
      selectable: true,
      step: 1,
      ...options,
    },
    markup
  );
  const part = (name: string) =>
    document.querySelector<HTMLElement>(`[data-slot=waveform-${name}]`);
  for (const name of ["control", "ruler"]) {
    const element = part(name);
    if (element) {
      element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 80);
    }
  }
  const press = (
    type: string,
    clientX: number,
    on = "control",
    shift = false
  ) =>
    part(on)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        pointerId: 1,
        pointerType: "mouse",
        shiftKey: shift,
      })
    );
  const tap = (clientX: number, on = "control", shift = false) => {
    press("pointerdown", clientX, on, shift);
    press("pointerup", clientX, on, shift);
  };
  const selected = () =>
    selectionOf(view.state)?.map((time) => Math.round(time)) ?? null;
  return { part, press, selected, tap, view };
}

describe("Shift sums", () => {
  it("extends the caret to the press, and the drag goes on", async () => {
    const { press, selected, view } = make();
    try {
      press("pointerdown", 130, "control", true);
      expect(selected()).toStrictEqual([50, 65]);
      press("pointermove", 150, "control", true);
      // A drag's moves are heard at the next frame.
      await settled();
      expect(selected()).toStrictEqual([50, 75]);
      press("pointermove", 70, "control", true);
      await settled();
      expect(selected()).toStrictEqual([35, 50]);
      press("pointerup", 70, "control", true);
      expect(view.state.value).toBe(35);
    } finally {
      view.unmount();
    }
  });

  it("extends from where the selection was begun, either way", async () => {
    const { press, selected, tap, view } = make();
    try {
      // Drawn from 60 back to 45: it was begun at 60.
      press("pointerdown", 120);
      press("pointermove", 100);
      press("pointermove", 90);
      press("pointerup", 90);
      await settled();
      expect(selected()).toStrictEqual([45, 60]);
      tap(150, "control", true);
      expect(selected()).toStrictEqual([60, 75]);
    } finally {
      view.unmount();
    }
  });

  it("sums on the ruler and on a selection's edge too", () => {
    const { selected, tap, view } = make({ defaultSelection: [20, 30] });
    try {
      tap(100, "ruler", true);
      expect(selected()).toStrictEqual([20, 50]);
      // The edge pressed is not dragged: the selection reaches from where it was begun to the press.
      tap(70, "selection-start", true);
      expect(selected()).toStrictEqual([20, 35]);
    } finally {
      view.unmount();
    }
  });

  it("takes in the fragment of a Shift double-click", () => {
    const { part, selected, view } = make({ defaultSelection: [10, 20] });
    try {
      part("control")?.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX: 70,
          detail: 2,
          shiftKey: true,
        })
      );
      expect(selected()).toStrictEqual([10, 40]);
    } finally {
      view.unmount();
    }
  });
});

describe("stepping by cues", () => {
  it("goes to the next cue or sound with Alt or Ctrl, Shift extending", async () => {
    const { selected, view } = make({ defaultValue: 25 });
    try {
      await view.keys("Tab", "Alt+ArrowRight");
      expect(view.state.value).toBe(30);
      await view.keys("Control+ArrowLeft");
      expect(view.state.value).toBe(20);
      await view.keys("Alt+Shift+ArrowRight", "Alt+Shift+ArrowRight");
      expect(selected()).toStrictEqual([20, 40]);
      await view.keys("Escape", "Alt+ArrowDown");
      expect(view.state.value).toBe(40);
    } finally {
      view.unmount();
    }
  });
});

describe("the cue a time goes onto", () => {
  it("lights while the pointer holds it", () => {
    const { press, view } = make();
    try {
      press("pointerdown", 41);
      expect(view.state.lit).toBe(20);
      press("pointerup", 41);
      expect(view.state.lit).toBeNull();
      press("pointerdown", 50);
      expect(view.state.lit).toBeNull();
      press("pointerup", 50);
    } finally {
      view.unmount();
    }
  });
});

describe("an agent extends too", () => {
  it("reaches the selection, or the caret, out to a time", async () => {
    const { selected, view } = make();
    try {
      const agent = createAgent();
      const result = await agent.act({
        steps: [{ action: "extendSelection", args: [70], ref: "Take" }],
      });
      expect(result.ok).toBe(true);
      expect(selected()).toStrictEqual([50, 70]);
    } finally {
      view.unmount();
    }
  });
});

describe("focus after a press", () => {
  it("goes to the position's input, not a hidden edge's before it", () => {
    const view = mount(
      waveform,
      { duration: 100, selectable: true },
      '<root aria-label="Take"><control><selection><selection-start><selection-start-input aria-label="Selection start"/></selection-start></selection><input aria-label="Position"/></control></root>'
    );
    try {
      document.querySelector("[data-slot=waveform-control]")?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          cancelable: true,
          pointerId: 1,
        })
      );
      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "Position"
      );
    } finally {
      view.unmount();
    }
  });
});

describe("the shortcuts", () => {
  it("selects all with the platform's own modifier, and says its keys", () => {
    for (const [platform, ctrlSelects, hint] of [
      ["apple", false, "Meta+A"],
      ["other", true, "Control+A"],
    ] as const) {
      setPlatform(platform);
      const { part, selected, view } = make();
      try {
        const input = part("control")?.querySelector("input");
        expect(input?.getAttribute("aria-keyshortcuts")).toContain(hint);
        input?.dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            ctrlKey: true,
            key: "a",
          })
        );
        expect(selected() !== null).toBe(ctrlSelects);
      } finally {
        view.unmount();
      }
    }
  });
});

import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount, setPlatform } from "@ui-sdk/core/testing";
import {
  type WaveformStretch,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import { heldList, joined } from "@/registry/primitives/waveform/selections.ts";

setPlatform("other");

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/><others></others><selection><selection-start><selection-start-input aria-label="Selection start"/></selection-start><selection-end><selection-end-input aria-label="Selection end"/></selection-end></selection></control><ruler></ruler></root>';

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

/** An editor of 100 seconds, 200 px wide: a pixel is half a second. */
function make(options: Record<string, unknown> = {}) {
  const lists: (readonly WaveformStretch[])[] = [];
  const view = mount(
    waveform,
    {
      defaultValue: 50,
      duration: 100,
      onSelectionsChange: (next: readonly WaveformStretch[]) => {
        lists.push(next);
      },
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
  const point = (
    type: string,
    clientX: number,
    {
      alt = false,
      on = part("control"),
      shift = false,
    }: { alt?: boolean; on?: Element | null; shift?: boolean } = {}
  ) =>
    on?.dispatchEvent(
      new PointerEvent(type, {
        altKey: alt,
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
  const click = (clientX: number, keys = {}) => {
    point("pointerdown", clientX, keys);
    point("pointerup", clientX, keys);
  };
  const drag = async (from: number, to: number, keys = {}) => {
    point("pointerdown", from, keys);
    point("pointermove", to, { ...keys, on: part("control") });
    await settled();
    point("pointerup", to, { ...keys, on: part("control") });
    await settled();
  };
  const list = () =>
    view.state.selections.map(([start, end]) => [
      Math.round(start),
      Math.round(end),
    ]);
  return { click, drag, list, lists, part, point, view };
}

describe("joining", () => {
  it("takes in what it meets, and leaves ranges that only touch", () => {
    expect(
      joined(
        [
          [0, 10],
          [15, 15],
          [18, 30],
          [40, 50],
        ],
        [10, 20]
      )
    ).toStrictEqual([
      [0, 10],
      [40, 50],
      [10, 30],
    ]);
  });

  it("holds a list inside the sound, and a caret alone as none", () => {
    expect(heldList([[4, 4]], 10)).toStrictEqual([]);
    expect(
      heldList(
        [
          [8, 2],
          [9, 20],
        ],
        10
      )
    ).toStrictEqual([
      [2, 8],
      [9, 10],
    ]);
  });
});

describe("Alt adds", () => {
  it("a caret with a click, and takes it away with another", () => {
    const { click, list, part, view } = make();
    try {
      click(20, { alt: true });
      click(60, { alt: true });
      expect(list()).toStrictEqual([
        [50, 50],
        [10, 10],
        [30, 30],
      ]);
      expect(view.state.value).toBe(30);
      expect(part("others")?.querySelectorAll("[data-caret]")).toHaveLength(2);
      click(20, { alt: true });
      expect(list()).toStrictEqual([
        [50, 50],
        [30, 30],
      ]);
      // The active caret's own line adds none.
      click(62, { alt: true });
      expect(list()).toHaveLength(2);
      // A plain press leaves one caret alone.
      click(150);
      expect(list()).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("a range with a drag, the last one active, which Shift extends", async () => {
    const { click, drag, list, lists, view } = make({
      defaultSelection: [10, 20],
    });
    try {
      await drag(80, 120, { alt: true });
      expect(list()).toStrictEqual([
        [10, 20],
        [40, 60],
      ]);
      expect(lists.at(-1)).toHaveLength(2);
      expect(view.state.selection?.map(Math.round)).toStrictEqual([40, 60]);
      click(140, { shift: true });
      expect(list()).toStrictEqual([
        [10, 20],
        [40, 70],
      ]);
    } finally {
      view.unmount();
    }
  });

  it("joins ranges that overlap, once let go", async () => {
    const { drag, list, part, point, view } = make({
      defaultSelections: [
        [10, 20],
        [40, 60],
      ],
    });
    try {
      point("pointerdown", 70, { alt: true });
      point("pointermove", 90, { alt: true });
      await settled();
      expect(part("others")?.children).toHaveLength(2);
      point("pointerup", 90, { alt: true });
      await settled();
      expect(list()).toStrictEqual([
        [10, 20],
        [35, 60],
      ]);
      // Without Alt, another drag is alone.
      await drag(160, 180);
      expect(list()).toStrictEqual([[80, 90]]);
    } finally {
      view.unmount();
    }
  });

  it("on the ruler and with a double-click too", async () => {
    const { drag, list, part, view } = make({
      cues: [60, 70, 80],
      defaultSelection: [10, 20],
    });
    try {
      await drag(60, 80, { alt: true, on: part("ruler") });
      expect(list()).toStrictEqual([
        [10, 20],
        [30, 40],
      ]);
      part("control")?.dispatchEvent(
        new MouseEvent("click", {
          altKey: true,
          bubbles: true,
          clientX: 150,
          detail: 2,
        })
      );
      expect(list()).toStrictEqual([
        [10, 20],
        [30, 40],
        [70, 80],
      ]);
    } finally {
      view.unmount();
    }
  });

  it("says what a press would do while the key is held", () => {
    const { part, point, view } = make();
    try {
      point("pointermove", 30);
      window.dispatchEvent(
        new KeyboardEvent("keydown", { altKey: true, key: "Alt" })
      );
      expect(part("control")?.dataset.press).toBe("add");
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "Alt" }));
      expect(part("control")?.dataset.press).toBeUndefined();
      point("pointermove", 30, { shift: true });
      expect(part("control")?.dataset.press).toBe("extend");
    } finally {
      view.unmount();
    }
  });
});

describe("several at once", () => {
  const several = [
    [10, 20],
    [40, 60],
  ];

  it("resizes another by its edge, which makes it the active one", async () => {
    const { drag, list, part, view } = make({ defaultSelections: several });
    try {
      const edge = part("others")?.querySelector("[data-edge=end]");
      await drag(40, 60, { on: edge });
      expect(list()).toStrictEqual([
        [40, 60],
        [10, 30],
      ]);
      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "Position"
      );
      // An edge's own input lets the others go too.
      view.api.edgeKey("end", new KeyboardEvent("keydown", { key: "Escape" }));
      expect(list()).toStrictEqual([[10, 30]]);
    } finally {
      view.unmount();
    }
  });

  it("drags another caret by its line, and a click leaves it alone", async () => {
    const { click, drag, list, view } = make({
      defaultSelections: [
        [10, 20],
        [40, 40],
        [60, 60],
      ],
      defaultValue: undefined,
    });
    try {
      await drag(80, 100);
      expect(list()).toStrictEqual([
        [10, 20],
        [60, 60],
        [50, 50],
      ]);
      expect(view.state.value).toBe(50);
      click(120);
      expect(list()).toStrictEqual([]);
      expect(view.state.value).toBe(60);
    } finally {
      view.unmount();
    }
  });

  it("gives back a range a Shift drag went over", async () => {
    const { list, point, view } = make({
      defaultSelections: [
        [60, 70],
        [40, 50],
      ],
    });
    try {
      point("pointerdown", 130, { shift: true });
      expect(list()).toStrictEqual([[40, 70]]);
      point("pointermove", 110, { shift: true });
      await settled();
      expect(list()).toStrictEqual([
        [60, 70],
        [40, 55],
      ]);
      point("pointerup", 110, { shift: true });
    } finally {
      view.unmount();
    }
  });

  it("goes with Escape, the others first, and adds the next with mod+D", async () => {
    const { list, view } = make({
      cues: [10, 20, 30, 40],
      defaultValue: 15,
      pauses: [[20, 30]],
    });
    try {
      await view.keys("Tab", "Control+d");
      expect(list()).toStrictEqual([[10, 20]]);
      await view.keys("Control+d");
      expect(list()).toStrictEqual([
        [10, 20],
        [30, 40],
      ]);
      await view.keys("Escape");
      expect(list()).toStrictEqual([[30, 40]]);
      await view.keys("Escape");
      expect(list()).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("holds the list an app gives, and keeps everything when one is refused", () => {
    const given = make({ selections: several });
    try {
      given.click(160, { alt: true });
      expect(given.lists.at(-1)).toHaveLength(3);
      expect(given.list()).toStrictEqual(several);
    } finally {
      given.view.unmount();
    }
    const refused = make({
      defaultSelections: several,
      onSelectionChange: (_: unknown, details: { cancel: () => void }) =>
        details.cancel(),
    });
    try {
      refused.click(160, { alt: true });
      expect(refused.list()).toStrictEqual(several);
      expect(refused.view.state.selection).toStrictEqual([40, 60]);
    } finally {
      refused.view.unmount();
    }
  });
});

describe("an agent adds too", () => {
  it("adds carets and ranges, sets several, and reads them", async () => {
    const { view } = make({ cues: [10, 20, 30] });
    try {
      const agent = createAgent();
      const read = () =>
        (
          agent.snapshot().find((found) => found.label === "Take") as
            | Record<string, unknown>
            | undefined
        )?.selections;
      const act = (action: string, ...args: unknown[]) =>
        agent.act({ steps: [{ action, args, ref: "Take" }] });
      await act("setSelection", [10, 20]);
      await act("addNext");
      await act("addCaret", 70);
      expect(read()).toStrictEqual([
        [10, 20],
        [20, 30],
        [70, 70],
      ]);
      await act("addSelection", [80, 90]);
      expect(read()).toHaveLength(4);
      const several = [
        [5, 5],
        [40, 60],
      ];
      expect((await act("setSelections", several)).ok).toBe(true);
      expect(read()).toStrictEqual(several);
      await act("clearSelection");
      expect(read()).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });
});

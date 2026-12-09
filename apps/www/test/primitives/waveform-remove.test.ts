import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import {
  type WaveformEdit,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  piecesOf,
  removedOf,
  timeAfter,
} from "@/registry/primitives/waveform/edits.ts";

const cut = removedOf(
  [
    [60, 70],
    [30, 30],
    [10, 20],
  ],
  null
) as WaveformEdit;

describe("ranges taken out", () => {
  it("are in order, without the carets", () => {
    expect(cut).toStrictEqual({
      range: [10, 70],
      ranges: [
        [10, 20],
        [60, 70],
      ],
      track: null,
      type: "remove",
    });
    expect(removedOf([[30, 30]], null)).toBeNull();
  });

  it("leave what is between them, closed up", () => {
    expect(
      piecesOf(cut, 100).map(({ from, to }) => [...from, to])
    ).toStrictEqual([
      [0, 10, 0],
      [20, 60, 10],
      [70, 100, 50],
    ]);
    expect([5, 15, 40, 65, 90].map((at) => timeAfter(at, cut))).toStrictEqual([
      5, 10, 30, 50, 70,
    ]);
    expect(describeEdit(cut, String)).toBe("Deleted 20, 2 ranges");
  });
});

describe("Delete on the waveform", () => {
  const make = (options: Record<string, unknown> = {}) => {
    const asked: [string, WaveformEdit][] = [];
    const view = mount(
      waveform,
      {
        duration: 100,
        editable: true,
        onEdit: (edit: WaveformEdit, { source }: { source: string }) => {
          asked.push([source, edit]);
        },
        selectable: true,
        ...options,
      },
      '<root aria-label="Take"><control><input aria-label="Position"/></control></root>'
    );
    const input = document.querySelector("input") as HTMLInputElement;
    const press = (key: string) =>
      input.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key })
      );
    const agent = createAgent();
    const read = () =>
      agent.snapshot().find(({ label }) => label === "Take") as unknown as {
        selection: unknown;
        value: number;
      };
    return { agent, asked, input, press, read, view };
  };

  for (const key of ["Delete", "Backspace"]) {
    it(`takes out what is selected with ${key}, and leaves the caret there`, () => {
      const { asked, press, read, view } = make({ defaultSelection: [10, 20] });
      try {
        press(key);
        expect(asked.map(([, edit]) => edit)).toMatchObject([
          { range: [10, 20], ranges: [[10, 20]], type: "remove" },
        ]);
        expect(read()).toMatchObject({ selection: null, value: 10 });
        press(key);
        expect(asked).toHaveLength(1);
      } finally {
        view.unmount();
      }
    });
  }

  it("takes out every range at once", () => {
    const { asked, press, read, view } = make({
      defaultSelections: [
        [10, 20],
        [60, 70],
      ],
    });
    try {
      press("Delete");
      expect(asked.map(([, edit]) => edit)).toStrictEqual([cut]);
      expect(read()).toMatchObject({ selection: null, value: 50 });
    } finally {
      view.unmount();
    }
  });

  it("does nothing where nothing can be edited, and says the key only where it can", () => {
    const { asked, input, press, view } = make({
      defaultSelection: [10, 20],
      editable: false,
    });
    try {
      press("Delete");
      expect(asked).toStrictEqual([]);
      expect(input.getAttribute("aria-keyshortcuts")).not.toContain("Delete");
    } finally {
      view.unmount();
    }
    const editor = make();
    expect(editor.input.getAttribute("aria-keyshortcuts")).toContain("Delete");
    editor.view.unmount();
  });

  it("is an agent's too, told when nothing is selected", async () => {
    const { agent, asked, view } = make({ defaultSelection: [10, 20] });
    const act = () =>
      agent.act({
        steps: [{ action: "removeSelection", args: [], ref: "Take" }],
      });
    try {
      expect((await act()).ok).toBe(true);
      expect(asked).toMatchObject([["agent", { type: "remove" }]]);
      expect((await act()).error?.message).toContain("Nothing is selected");
    } finally {
      view.unmount();
    }
  });
});

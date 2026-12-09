import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { pastedAt, pastedIn } from "@/registry/primitives/waveform/clip.ts";
import {
  type WaveformClip,
  type WaveformEdit,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import {
  describeEdit,
  piecesOf,
  timeAfter,
} from "@/registry/primitives/waveform/edits.ts";

const clip: WaveformClip = {
  ranges: [
    [10, 20],
    [60, 65],
  ],
  track: null,
};
const paste = pastedAt(clip, [50, 30, 50], null) as WaveformEdit & {
  type: "paste";
};

describe("a paste", () => {
  it("goes in at each time, in order, what follows coming later", () => {
    expect(paste).toMatchObject({ at: [30, 50], range: [30, 50] });
    expect(pastedIn(paste)).toStrictEqual([
      [30, 45],
      [65, 80],
    ]);
    expect([20, 30, 40, 60].map((at) => timeAfter(at, paste))).toStrictEqual([
      20, 45, 55, 90,
    ]);
    expect(pastedAt(clip, [], null)).toBeNull();
    expect(describeEdit(paste, String)).toBe("Pasted 15, 2 places");
  });

  it("is drawn from the sound that still has it, else as silence", () => {
    const drawn = (known: boolean) =>
      piecesOf(paste, 100, [], known)
        .filter(({ to }) => to >= 30 && to < 45)
        .map(({ from, gain, length, to }) => [...from, gain, length, to]);
    expect(drawn(true)).toStrictEqual([
      [10, 20, 1, undefined, 30],
      [60, 65, 1, undefined, 40],
    ]);
    expect(drawn(false)).toStrictEqual([[0, 100, 0, 15, 30]]);
  });
});

describe("the clipboard on the waveform", () => {
  const make = (options: Record<string, unknown> = {}) => {
    const said: [string, unknown][] = [];
    const view = mount(
      waveform,
      {
        duration: 100,
        editable: true,
        onClipChange: (next: unknown) => {
          said.push(["clip", next]);
        },
        onEdit: ({ type }: WaveformEdit) => {
          said.push(["edit", type]);
        },
        selectable: true,
        ...options,
      },
      '<root aria-label="Take"><control><input aria-label="Position"/></control></root>'
    );
    const input = document.querySelector("input") as HTMLInputElement;
    const press = (key: string, held = true) => {
      const event = new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ctrlKey: held,
        key,
      });
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const agent = createAgent();
    const read = () =>
      agent.snapshot().find(({ label }) => label === "Take") as unknown as {
        clip: WaveformClip | null;
        edit: WaveformEdit | null;
        selection: unknown;
        selections: unknown;
        value: number;
      };
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    return { act, input, press, read, said, view };
  };
  const one = { ranges: [[10, 20]], track: null };

  it("copies, and pastes at the caret, what was pasted selected", () => {
    const { press, read, said, view } = make({ defaultSelection: [10, 20] });
    try {
      expect(press("v")).toBe(false);
      expect(press("c")).toBe(true);
      expect(read()).toMatchObject({ clip: one, selection: [10, 20] });
      view.api.setSelections([]);
      view.api.setValue(50);
      expect(press("v")).toBe(true);
      expect(said).toStrictEqual([
        ["clip", one],
        ["edit", "paste"],
      ]);
      expect(read()).toMatchObject({
        edit: { at: [50], clip: one, type: "paste" },
        selection: [50, 60],
        value: 50,
      });
    } finally {
      view.unmount();
    }
  });

  it("says a copy again: the same ranges may be of another sound", () => {
    const { press, said, view } = make({ defaultSelection: [10, 20] });
    try {
      press("c");
      press("c");
      expect(said).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });

  it("cuts: kept, then taken out", () => {
    const { press, read, said, view } = make({ defaultSelection: [10, 20] });
    try {
      press("x");
      expect(said).toStrictEqual([
        ["clip", one],
        ["edit", "remove"],
      ]);
      expect(read()).toMatchObject({ selection: null, value: 10 });
    } finally {
      view.unmount();
    }
  });

  it("pastes at every caret", () => {
    const { press, read, view } = make({
      defaultClip: one,
      defaultSelections: [
        [30, 30],
        [50, 50],
      ],
    });
    try {
      press("v");
      expect(read()).toMatchObject({
        edit: { at: [30, 50] },
        selections: [
          [30, 40],
          [60, 70],
        ],
      });
    } finally {
      view.unmount();
    }
  });

  it("keeps a range alone with K", () => {
    const { press, read, view } = make({ defaultSelection: [10, 20] });
    try {
      press("k", false);
      const { edit } = read();
      expect(edit).toStrictEqual({
        range: [10, 20],
        track: null,
        type: "crop",
      });
      expect(
        piecesOf(edit as WaveformEdit, 100).map(({ from, to }) => [...from, to])
      ).toStrictEqual([[10, 20, 0]]);
      expect(read()).toMatchObject({ selection: null, value: 0 });
      expect(press("k", false)).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("only copies from a sound not to edit", () => {
    const { input, press, said, view } = make({
      defaultSelection: [10, 20],
      editable: false,
    });
    try {
      press("c");
      press("x");
      press("v");
      press("k", false);
      expect(said).toStrictEqual([["clip", one]]);
      expect(input.getAttribute("aria-keyshortcuts")).toContain("Control+C");
      expect(input.getAttribute("aria-keyshortcuts")).not.toContain(
        "Control+V"
      );
    } finally {
      view.unmount();
    }
  });

  it("is an agent's too, told why it cannot", async () => {
    const { act, read, said, view } = make({ defaultSelection: [10, 20] });
    const why = async (action: string, ...args: unknown[]) =>
      (await act(action, ...args)).error?.message;
    try {
      expect(await why("paste")).toContain("Nothing was copied");
      expect((await act("copySelection")).ok).toBe(true);
      expect((await act("paste", 70)).ok).toBe(true);
      expect(read().selection).toStrictEqual([70, 80]);
      expect((await act("cropSelection")).ok).toBe(true);
      expect(await why("cutSelection")).toContain("Nothing is selected");
      expect(said.map(([, what]) => what)).toStrictEqual([
        one,
        "paste",
        "crop",
      ]);
    } finally {
      view.unmount();
    }
  });
});

import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import {
  piecesOf,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits.ts";
import { markersAfter } from "@/registry/primitives/waveform/markers.ts";

const samples = () => new Float32Array(1000);
const tracks = [
  { channels: [samples()], cues: [], name: "Chime" },
  { channels: [samples()], cues: [], name: "Pan" },
];
const markup =
  '<root aria-label="Song"><control><wave/><selection/><track-head value="Chime">Chime</track-head><track-head value="Pan">Pan</track-head><input aria-label="Position"/></control></root>';
/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** Two tracks of 100 seconds over 200 px: Chime's row from 22 to 122, Pan's from 148 to 248. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      tracks,
      ...options,
    },
    markup
  );
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  const control = part("control");
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 248);
  const send = (type: string, clientX: number, clientY: number, init = {}) =>
    control.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  /** Presses at the first place, goes through the others, and lets go. */
  const drag = async (places: readonly (readonly [number, number])[]) => {
    const [[x, y] = [0, 0], ...rest] = places;
    send("pointerdown", x, y);
    for (const [toX, toY] of rest) {
      send("pointermove", toX, toY);
      // biome-ignore lint/performance/noAwaitInLoops: one frame after another
      await frame();
    }
    const [lastX, lastY] = places.at(-1) ?? [x, y];
    return () => send("pointerup", lastX, lastY);
  };
  return { asked, drag, part, view };
}

describe("a selection through several tracks", () => {
  it("is drawn from one track's row into another's, and an edit of it is made in each", async () => {
    const { asked, drag, part, view } = make();
    try {
      const release = await drag([
        [40, 60],
        [60, 100],
        [80, 200],
      ]);
      release();
      expect(view.state).toMatchObject({
        across: ["Chime", "Pan"],
        selection: [20, 40],
        track: "Chime",
      });
      expect(part("selection").dataset.across).toBe("");
      view.api.removeSelection();
      expect(asked.at(-1)).toMatchObject({
        across: ["Chime", "Pan"],
        track: "Chime",
        type: "remove",
      });
      // What was taken leaves a caret, in the edited track alone.
      expect(view.state.across).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("is its own track's again back in its row, and with a locked track left out", async () => {
    const { drag, view } = make({
      defaultTrackSettings: { Pan: { locked: true } },
    });
    try {
      const release = await drag([
        [40, 60],
        [80, 200],
      ]);
      expect(view.state.across).toBeNull();
      release();
    } finally {
      view.unmount();
    }
  });

  it("is set and read by an agent", async () => {
    const { view } = make({ defaultSelection: [10, 30] });
    try {
      const agent = createAgent();
      const act = (action: string, ...args: unknown[]) =>
        agent.act({ steps: [{ action, args, ref: "Song" }] });
      expect((await act("selectAcross", ["Chime", "Pan"])).ok).toBe(true);
      const entry = agent
        .snapshot()
        .find((found) => found.label === "Song") as Record<string, unknown>;
      expect(entry.across).toStrictEqual(["Chime", "Pan"]);
      expect((await act("selectAcross", ["Bell"])).ok).toBe(false);
      expect((await act("selectAcross")).error?.message).toContain(
        "takes a list of tracks"
      );
      expect((await act("selectAcross", null)).ok).toBe(true);
      expect(view.state.across).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("moves the markers of every track it is made in", () => {
    const markers = [
      { id: "a", label: "", length: 0, time: 50, track: "Chime" },
      { id: "b", label: "", length: 0, time: 50, track: "Pan" },
    ];
    const edit: WaveformEdit = {
      across: ["Chime", "Pan"],
      range: [10, 20],
      ranges: [[10, 20]],
      track: "Chime",
      type: "remove",
    };
    expect(markersAfter(markers, edit, 100).map(({ time }) => time)).toEqual([
      40, 40,
    ]);
  });
});

describe("what is selected, carried into another track", () => {
  it("goes there over what is there, and is selected there, that track edited", async () => {
    const { asked, drag, part, view } = make({ defaultSelection: [20, 40] });
    try {
      const release = await drag([
        [60, 60],
        [80, 100],
        [100, 200],
      ]);
      expect(view.state.edit).toMatchObject({
        into: "Pan",
        over: true,
        to: 40,
        type: "move",
      });
      expect(part("selection").dataset.into).toBe("");
      release();
      expect(asked.at(-1)).toMatchObject({
        copy: false,
        into: "Pan",
        over: true,
        range: [20, 40],
        to: 40,
        track: "Chime",
      });
      expect(view.state).toMatchObject({ selection: [40, 60], track: "Pan" });
    } finally {
      view.unmount();
    }
  });

  it("goes under the last for a new track, as an agent asks too", async () => {
    const { asked, drag, view } = make({ defaultSelection: [20, 40] });
    try {
      const release = await drag([
        [60, 60],
        [60, 300],
      ]);
      release();
      expect(asked.at(-1)).toMatchObject({ into: null, to: 20 });
      view.api.select([10, 20]);
      view.api.move(30, { copy: true, into: "Pan" });
      expect(asked.at(-1)).toMatchObject({ copy: true, into: "Pan", to: 30 });
      expect(() => view.api.move(30, { into: view.state.track })).toThrow(
        "another"
      );
    } finally {
      view.unmount();
    }
  });

  it("leaves silence where it was, unless a copy, and the markers where they are", () => {
    const edit: WaveformEdit = {
      copy: false,
      into: "Pan",
      over: true,
      range: [20, 40],
      to: 0,
      track: "Chime",
      type: "move",
    };
    expect(piecesOf(edit, 100)).toEqual([
      { from: [0, 20], gain: 1, to: 0 },
      { from: [20, 40], gain: 0, to: 20 },
      { from: [40, 100], gain: 1, to: 40 },
    ]);
    expect(piecesOf({ ...edit, copy: true }, 100)).toEqual([
      { from: [0, 100], gain: 1, to: 0 },
    ]);
    const markers = [
      { id: "a", label: "", length: 0, time: 30, track: "Chime" },
    ];
    expect(markersAfter(markers, edit, 100)).toBe(markers);
  });
});

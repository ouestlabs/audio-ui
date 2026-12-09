import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import {
  type WaveformEdit,
  type WaveformMarker,
  waveform,
} from "@/registry/primitives/waveform/core.ts";
import {
  markerName,
  markersAfter,
  nextId,
  timesWith,
} from "@/registry/primitives/waveform/markers.ts";

const list: WaveformMarker[] = [
  { id: "a", label: "Verse", length: 20, time: 10 },
  { id: "b", time: 50 },
];

/** Where they are once an edit is made of a sound of 100. */
const placed = (
  edit: object,
  range: readonly [number, number] = [0, 0],
  markers = list
) =>
  markersAfter(
    markers,
    { range, track: null, ...edit } as unknown as WaveformEdit,
    100
  ).map(({ id, length = 0, time }) => [id, time, time + length]);

describe("markers an edit moves", () => {
  it("come sooner with what follows, and go with their sound", () => {
    const remove = (from: number, to: number) =>
      placed({ ranges: [[from, to]], type: "remove" }, [from, to]);
    expect(remove(0, 5)).toStrictEqual([
      ["a", 5, 25],
      ["b", 45, 45],
    ]);
    expect(remove(20, 60)).toStrictEqual([["a", 10, 20]]);
    expect(remove(5, 40)).toStrictEqual([["b", 15, 15]]);
    expect(placed({ type: "crop" }, [20, 45])).toStrictEqual([["a", 0, 10]]);
  });

  it("are carried, make room, or are gone over", () => {
    const move = (
      to: number,
      way: object,
      range: readonly [number, number] = [45, 55]
    ) => placed({ copy: false, over: false, to, type: "move", ...way }, range);
    expect(move(0, {})).toStrictEqual([
      ["a", 20, 40],
      ["b", 5, 5],
    ]);
    expect(move(0, { copy: true })).toStrictEqual([
      ["a", 20, 40],
      ["b", 60, 60],
    ]);
    expect(move(45, { over: true }, [80, 90])).toStrictEqual([["a", 10, 30]]);
  });

  it("stretch with the sound between two cues", () => {
    const warp = { from: 50, pins: [30, 70], to: 60, type: "warp" };
    expect(placed(warp)).toStrictEqual([
      ["a", 10, 30],
      ["b", 60, 60],
    ]);
  });

  it("stay in another track, and as they are for a level", () => {
    const tracked = [{ id: "c", time: 50, track: "bass" }];
    const edit = { ranges: [[0, 10]], type: "remove" };
    expect(
      markersAfter(
        tracked,
        { range: [0, 10], track: "drums", ...edit } as unknown as WaveformEdit,
        100
      )
    ).toBe(tracked);
    const gain: WaveformEdit = {
      db: 3,
      range: [0, 100],
      track: null,
      type: "gain",
    };
    expect(markersAfter(list, gain, 100)).toBe(list);
  });

  it("are numbered as they were made, and are times to go onto", () => {
    expect(list.map((marker) => markerName(marker, list))).toStrictEqual([
      "Verse",
      "2",
    ]);
    expect(nextId([{ id: "marker-2", time: 0 }])).toBe("marker-3");
    const times = timesWith([5], list, null);
    expect(times).toStrictEqual([5, 10, 30, 50]);
    expect(timesWith([5], list, null, "a")).toStrictEqual([5, 50]);
  });
});

describe("the markers on the waveform", () => {
  const make = (options: Record<string, unknown> = {}) => {
    const reports: [string, readonly WaveformMarker[]][] = [];
    const view = mount(
      waveform,
      {
        channels: [new Float32Array(1000)],
        defaultMarkers: list,
        duration: 100,
        editable: true,
        onMarkersChange: (
          markers: readonly WaveformMarker[],
          { reason }: { reason: string }
        ) => {
          reports.push([reason, markers]);
        },
        selectable: true,
        ...options,
      },
      '<root aria-label="Take"><markers><markers-input aria-label="Markers"/></markers><control><marker-lines/><selection><selection-end><selection-end-input aria-label="End"/></selection-end></selection><input aria-label="Position"/></control></root>'
    );
    const strip = document.querySelector(
      '[data-slot="waveform-markers"]'
    ) as HTMLElement;
    strip.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 24);
    const keys = strip.querySelector("input[type=range]") as HTMLInputElement;
    const position = document.querySelector(
      'input[aria-label="Position"]'
    ) as HTMLInputElement;
    const press = (on: Element, key: string, init: KeyboardEventInit = {}) =>
      on.dispatchEvent(
        new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          key,
          ...init,
        })
      );
    const agent = createAgent();
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Take" }] });
    const read = () =>
      agent.snapshot().find(({ label }) => label === "Take") as unknown as {
        marker: string | null;
        markers: readonly WaveformMarker[];
        selection: unknown;
      };
    const names = () =>
      [...strip.querySelectorAll('[data-slot="waveform-marker-name"]')].map(
        (each) => each.textContent
      );
    return { act, keys, names, position, press, read, reports, strip, view };
  };

  it("shows their names, and their lines over the sound", () => {
    const { names, view } = make();
    try {
      expect(names()).toStrictEqual(["Verse", "2"]);
      expect(
        document.querySelectorAll('[data-slot="waveform-marker-line"]')
      ).toHaveLength(3);
    } finally {
      view.unmount();
    }
  });

  it("M marks what is selected, and asks its name", () => {
    const { names, position, press, read, strip, view } = make({
      defaultSelection: [60, 80],
    });
    try {
      press(position, "m");
      expect(read().markers.at(-1)).toStrictEqual({
        id: "marker-3",
        length: 20,
        time: 60,
      });
      const field = strip.querySelector(
        '[data-slot="waveform-marker-field"]'
      ) as HTMLInputElement;
      expect(document.activeElement).toBe(field);
      field.value = "Chorus";
      press(field, "Enter");
      expect(read().markers.at(-1)?.label).toBe("Chorus");
      expect(names()).toContain("Chorus");
    } finally {
      view.unmount();
    }
  });

  it("the keys go from one to the next, move it, select it and take it off", () => {
    const { keys, press, read, view } = make();
    try {
      expect(keys.getAttribute("aria-valuetext")).toBe(
        "Verse, 0:10.00 to 0:30.00, marker 1 of 2"
      );
      press(keys, "ArrowRight");
      expect(read().marker).toBe("b");
      press(keys, "ArrowUp");
      expect(read().markers[1]?.time).toBe(51);
      press(keys, "ArrowUp", { altKey: true });
      expect(read().markers[1]).toStrictEqual({ id: "b", length: 1, time: 51 });
      press(keys, " ");
      expect(read().selection).toStrictEqual([51, 52]);
      press(keys, "Delete");
      expect(read().markers.map(({ id }) => id)).toStrictEqual(["a"]);
    } finally {
      view.unmount();
    }
  });

  it("the selection made from one takes its edges along", async () => {
    const { act, press, read, view } = make();
    try {
      await act("selectMarker", "a");
      expect(read().selection).toStrictEqual([10, 30]);
      const end = document.querySelector(
        '[data-slot="waveform-selection-end"] input'
      ) as HTMLInputElement;
      press(end, "ArrowRight");
      expect(read().markers[0]).toMatchObject({ length: 21, time: 10 });
      // Another stretch is not the marker's.
      await act("setSelection", [10, 25]);
      press(end, "ArrowRight");
      expect(read().markers[0]).toMatchObject({ length: 21, time: 10 });
    } finally {
      view.unmount();
    }
  });

  it("they go with an edit, said apart from it", async () => {
    const { act, read, reports, view } = make({ defaultSelection: [0, 5] });
    try {
      await act("removeSelection");
      expect(reports.map(([reason]) => reason)).toStrictEqual(["edit"]);
      expect(read().markers.map(({ time }) => time)).toStrictEqual([5, 45]);
    } finally {
      view.unmount();
    }
  });

  it("an agent puts, changes and removes them, and is told why not", async () => {
    const { act, read, view } = make();
    try {
      await act("addMarker", { label: "Outro", time: 90 });
      expect(read().markers).toHaveLength(3);
      await act("updateMarker", "b", { label: "Hit", length: 2 });
      expect(read().markers[1]).toStrictEqual({
        id: "b",
        label: "Hit",
        length: 2,
        time: 50,
      });
      await act("removeMarker", "a");
      expect(read().markers.map(({ id }) => id)).toStrictEqual([
        "b",
        "marker-3",
      ]);
      const why = async (...args: [string, ...unknown[]]) =>
        (await act(...args)).error?.message ?? "";
      expect(await why("updateMarker", "b", { time: 200 })).toContain("inside");
      expect(await why("removeMarker", "z")).toContain("marker-3");
      expect(await why("addMarker", { time: 1, track: "bass" })).toContain(
        "No track"
      );
      expect(
        await why("setMarkers", [
          { id: "x", time: 1 },
          { id: "x", time: 2 },
        ])
      ).toContain("id of its own");
    } finally {
      view.unmount();
    }
  });
});

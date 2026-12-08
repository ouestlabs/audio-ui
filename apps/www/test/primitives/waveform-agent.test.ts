import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><input aria-label="Position"/></control></root>';

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

/** An editor of 100 seconds, and an agent on its page. */
async function make(options: Record<string, unknown> = {}) {
  const reports: { source: string; what: unknown }[] = [];
  const report = (what: unknown, details: { source: string }) => {
    reports.push({ source: details.source, what });
  };
  const view = mount(
    waveform,
    {
      cues: [10, 20, 30, 40],
      duration: 100,
      onRangeChange: report,
      onRegionChange: report,
      onSelectionChange: report,
      pauses: [
        [0, 10],
        [40, 100],
      ],
      selectable: true,
      zoomable: true,
      ...options,
    },
    markup
  );
  view.api.regionFor({ region: "loop", value: [2, 4] }, true);
  await settled();
  const agent = createAgent();
  const entry = () =>
    agent.snapshot().find((found) => found.label === "Take") as
      | Record<string, unknown>
      | undefined;
  const act = (action: string, ...args: unknown[]) =>
    agent.act({ steps: [{ action, args, ref: "Take" }] });
  return { act, entry, reports, view };
}

describe("an agent on the waveform", () => {
  it("reads the position, the selection, the window and the regions", async () => {
    const { entry, view } = await make({ defaultSelection: [10, 20] });
    try {
      expect(entry()).toMatchObject({
        duration: 100,
        range: null,
        regions: { loop: [2, 4] },
        selection: [10, 20],
        value: 0,
      });
    } finally {
      view.unmount();
    }
  });

  it("selects, takes a fragment and a phrase, and clears", async () => {
    const { act, entry, reports, view } = await make();
    try {
      expect((await act("setSelection", [20, 60])).ok).toBe(true);
      expect(entry()).toMatchObject({ selection: [20, 60], value: 20 });
      expect(reports.at(-1)).toStrictEqual({
        source: "agent",
        what: [20, 60],
      });
      await act("selectFragment", 25);
      expect(entry()?.selection).toStrictEqual([20, 30]);
      await act("selectPhrase", 25);
      expect(entry()?.selection).toStrictEqual([10, 40]);
      await act("clearSelection");
      expect(entry()?.selection).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("zooms to a window and back", async () => {
    const { act, entry, view } = await make();
    try {
      await act("setRange", [10, 30]);
      expect(entry()?.range).toStrictEqual([10, 30]);
      await act("showAll");
      expect(entry()?.range).toStrictEqual([0, 100]);
    } finally {
      view.unmount();
    }
  });

  it("moves a region by its name", async () => {
    const { act, reports, view } = await make();
    try {
      expect((await act("setRegion", "loop", [8, 16])).ok).toBe(true);
      expect(reports.at(-1)).toStrictEqual({ source: "agent", what: [8, 16] });
    } finally {
      view.unmount();
    }
  });

  it("is told why a step can't be done", async () => {
    const { act, view } = await make({ selectable: false, zoomable: false });
    try {
      const why = async (action: string, ...args: unknown[]) =>
        (await act(action, ...args)).error?.message;
      expect(await why("setSelection", [1, 2])).toContain("selectable");
      expect(await why("setRange", [1, 2])).toContain("zoomable");
      expect(await why("setRegion", "intro", [1, 2])).toContain("loop");
    } finally {
      view.unmount();
    }
  });
});

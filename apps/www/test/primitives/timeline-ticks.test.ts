import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { timeline } from "@/registry/primitives/timeline/core.ts";

/** A timeline of 32 beats laid out over 800 px of lanes past 100 px of headers. */
function make(options: Record<string, unknown> = {}) {
  const view = mount(
    timeline,
    { duration: 32, ...options },
    '<root aria-label="Arrangement"><ruler><bar-ticks/><ruler-input aria-label="Position"/></ruler><lane><time-ticks/></lane></root>'
  );
  const lay = (scrollStart: number, zoom: number) =>
    view.api.viewport.set({ origin: 100, scrollStart, width: 900, zoom });
  lay(0, 25);
  const [bars, time] = [
    ...document.querySelectorAll<HTMLElement>("[data-scale]"),
  ] as [HTMLElement, HTMLElement];
  const labels = (el: HTMLElement) =>
    [...el.children]
      .filter((span) => span.hasAttribute("data-major"))
      .map((span) => span.textContent);
  return { bars, labels, lay, time, view };
}

describe("the ruler's ticks", () => {
  it("paints the bars and beats of the window, labelled by bar", () => {
    const { bars, labels, view } = make();
    try {
      expect(bars.dataset.scale).toBe("bars");
      expect(labels(bars).slice(0, 4)).toEqual(["1", "2", "3", "4"]);
      expect(bars.children[1]?.getAttribute("style")).toContain(
        "--timeline-offset: 1"
      );
    } finally {
      view.unmount();
    }
  });

  it("paints the time at the tempo", () => {
    const quick = make();
    try {
      expect(quick.labels(quick.time).slice(0, 2)).toEqual(["0:00", "0:02"]);
    } finally {
      quick.view.unmount();
    }
    const slow = make({ tempo: 60 });
    try {
      expect(slow.labels(slow.time).slice(0, 2)).toEqual(["0:00", "0:05"]);
    } finally {
      slow.view.unmount();
    }
  });

  it("follows the window as it scrolls and zooms", () => {
    const { bars, labels, lay, view } = make();
    try {
      lay(1600, 200);
      expect(labels(bars)).toContain("3.2");
      expect(labels(bars)).not.toContain("1");
    } finally {
      view.unmount();
    }
  });

  it("counts the bars of the signature", () => {
    const { bars, labels, view } = make({
      signature: { beatsPerBar: 3, beatUnit: 4 },
    });
    try {
      expect(bars.children[3]?.textContent).toBe("2");
      expect(labels(bars)[1]).toBe("2");
    } finally {
      view.unmount();
    }
  });

  it("counts the bars and reads the time through the changes it is given", () => {
    const { bars, labels, time, view } = make({
      signatures: [{ at: 8, beatUnit: 4, beatsPerBar: 3 }],
      tempi: [{ at: 8, bpm: 60 }],
    });
    try {
      // 25 px a quarter note: bars 1 and 2 of 4/4, then bars of three.
      const bar = (label: string) =>
        [...bars.children]
          .find((span) => span.textContent === label)
          ?.getAttribute("style");
      expect(bar("3")).toContain("--timeline-offset: 8");
      expect(bar("4")).toContain("--timeline-offset: 11");
      // 4 s to bar 3, then a second a quarter note.
      expect(labels(time)).toContain("0:08");
      const at = [...time.children]
        .find((span) => span.textContent === "0:08")
        ?.getAttribute("style");
      expect(at).toContain("--timeline-offset: 12");
    } finally {
      view.unmount();
    }
  });
});

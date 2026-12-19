import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import {
  channelLabel,
  channelView,
  GLIDE,
  type MeterFrame,
  type MeterSource,
  meter,
  SAY_EVERY,
} from "@/registry/primitives/meter/core.ts";
import { shownTransform } from "./helpers";

/** Waits until a channel may say its level again. */
const untilSaid = () =>
  new Promise((resolve) => setTimeout(resolve, SAY_EVERY + 20));

/** Waits until an indicator has glided to the last level. */
const untilGlided = () =>
  new Promise((resolve) => setTimeout(resolve, GLIDE + 10));

const one =
  '<root aria-label="Master"><channel index="0"><indicator/><peak/><value>x</value></channel></root>';

const two =
  '<root aria-label="Master"><channel index="0"><indicator/></channel><channel index="1"><indicator/></channel></root>';

function source(first: MeterFrame) {
  let frame = first;
  const listeners = new Set<() => void>();
  const live: MeterSource = {
    getSnapshot: () => frame,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    live,
    push: (next: MeterFrame) => {
      frame = next;
      for (const listener of listeners) {
        listener();
      }
    },
    watchers: () => listeners.size,
  };
}

describe("the meter primitive", () => {
  it("has a channel for each level it holds", () => {
    const view = mount(meter, { max: 0, min: -60, value: [-12, -6] }, two);
    try {
      expect(view.state.channelCount).toBe(2);
    } finally {
      view.unmount();
    }
  });

  it("is a meter: its role, range, value and text", () => {
    const view = mount(meter, { max: 0, min: -60, value: [-12.34] }, one);
    try {
      const channel = view.part("channel");
      expect(channel?.getAttribute("role")).toBe("meter");
      expect(channel?.getAttribute("aria-valuemin")).toBe("-60");
      expect(channel?.getAttribute("aria-valuemax")).toBe("0");
      expect(channel?.getAttribute("aria-valuenow")).toBe("-12.3");
      expect(channel?.getAttribute("aria-valuetext")).toBe("-12.3");
    } finally {
      view.unmount();
    }
  });

  it("says nothing of a live level while it is hidden from a screen reader", async () => {
    const { live, push } = source({ levels: [-20] });
    const view = mount(
      meter,
      { max: 0, min: -60, source: live },
      `<div aria-hidden="true">${one}</div>`
    );
    try {
      push({ levels: [-6] });
      await untilSaid();
      const channel = view.part("channel");
      expect(channel?.getAttribute("aria-valuenow")).toBe("-20");
      expect(shownTransform(view.part("indicator"))).toBe("scaleY(0.9)");
    } finally {
      view.unmount();
    }
  });

  it("keeps aria-valuenow inside the range when a level goes past it", () => {
    const view = mount(meter, { max: 0, min: -60, value: [6] }, one);
    try {
      expect(view.part("channel")?.getAttribute("aria-valuenow")).toBe("0");
    } finally {
      view.unmount();
    }
  });

  it("scales the indicator to the level, along the orientation", () => {
    const vertical = mount(meter, { max: 0, min: -60, value: [-30] }, one);
    const horizontal = mount(
      meter,
      { max: 0, min: -60, orientation: "horizontal", value: [-30] },
      one
    );
    try {
      expect(vertical.part("indicator", "0")?.style.transform).toBe(
        "scaleY(0.5)"
      );
      expect(horizontal.part("indicator", "0")?.style.transform).toBe(
        "scaleX(0.5)"
      );
    } finally {
      vertical.unmount();
      horizontal.unmount();
    }
  });

  it("hides the peak mark of a channel that has no peak, and places one that has", () => {
    const without = mount(meter, { max: 0, min: -60, value: [-30] }, one);
    const held = mount(
      meter,
      { max: 0, min: -60, peak: [-15], value: [-30] },
      one
    );
    try {
      expect(without.part("peak", "0")?.hasAttribute("hidden")).toBe(true);
      expect(held.part("peak", "0")?.hasAttribute("hidden")).toBe(false);
      expect(held.part("peak", "0")?.style.bottom).toBe("75%");
    } finally {
      without.unmount();
      held.unmount();
    }
  });

  it("spreads levels along an IEC scale with more room at the top", () => {
    const iec = mount(
      meter,
      { max: 0, min: -70, scale: "iec", value: [-20] },
      one
    );
    try {
      expect(iec.part("indicator", "0")?.style.transform).toBe("scaleY(0.5)");
    } finally {
      iec.unmount();
    }
  });

  it("names a channel by its label part", () => {
    const view = mount(
      meter,
      { max: 0, min: -60, value: [-6] },
      '<root aria-label="Master"><channel index="0"><label index="0">L</label></channel></root>'
    );
    try {
      const label = view.part("label", "0");
      expect(label?.id).toBeTruthy();
      expect(view.part("channel")?.getAttribute("aria-labelledby")).toBe(
        label?.id
      );
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(meter, { max: 0, min: -60, value: [-12, -6] }, two);
  });
});

describe("a channel's name", () => {
  it("is the meter's for one channel, its side for two, its number past two", () => {
    expect(channelLabel("Output", 0, 1)).toBe("Output");
    expect([0, 1].map((index) => channelLabel("Output", index, 2))).toEqual([
      "Output, left",
      "Output, right",
    ]);
    expect(channelLabel("Output", 2, 6)).toBe("Output 3");
  });
});

describe("what a channel shows for a level", () => {
  const view = mount(
    meter,
    { clipThreshold: 0, max: 6, min: -60, value: [0], warnThreshold: -6 },
    one
  );
  const { state } = view;
  view.unmount();
  const at = (level: number) => channelView(state, 0, { levels: [level] });

  it("is quiet below the warning level", () => {
    expect(at(-20)).toMatchObject({ clipping: false, warning: false });
  });

  it("warns from the warning level up to the clip threshold, not at it", () => {
    expect(at(-6).warning).toBe(true);
    expect(at(-0.1)).toMatchObject({ clipping: false, warning: true });
  });

  it("clips at the clip threshold, and stops warning", () => {
    expect(at(0)).toMatchObject({ clipping: true, warning: false });
    expect(at(3).clipping).toBe(true);
  });

  it("rests at the bottom for a channel with no reading", () => {
    expect(channelView(state, 3)).toMatchObject({ percent: 0, valueNow: -60 });
  });

  it("never warns when there is no warning level", () => {
    const plain = mount(meter, { max: 6, min: -60, value: [-1] }, one);
    try {
      expect(channelView(plain.state, 0).warning).toBe(false);
    } finally {
      plain.unmount();
    }
  });
});

describe("a live source", () => {
  it("paints each frame onto the channel's elements, without a render, the indicator gliding there", async () => {
    const feed = source({ levels: [-60], peaks: [-60] });
    const view = mount(
      meter,
      { max: 0, min: -60, source: feed.live, warnThreshold: -12 },
      one
    );
    try {
      const indicator = view.part("indicator", "0");
      const channel = view.part("channel");
      feed.push({ levels: [-30], peaks: [-15] });
      await untilGlided();
      expect(shownTransform(indicator)).toBe("scaleY(0.5)");
      expect(indicator?.style.transform).toBe("scaleY(0)");
      await untilSaid();
      expect(channel?.getAttribute("aria-valuenow")).toBe("-30");
      expect(view.part("value", "0")?.textContent).toBe("-30");
      expect(view.part("peak", "0")?.style.bottom).toBe("75%");
      feed.push({ levels: [-6] });
      expect(indicator?.hasAttribute("data-warning")).toBe(true);
      expect(view.part("peak", "0")?.hasAttribute("hidden")).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("latches a clip until a click on the meter clears it", () => {
    const feed = source({ levels: [-60] });
    const view = mount(meter, { max: 6, min: -60, source: feed.live }, one);
    try {
      const indicator = view.part("indicator", "0");
      feed.push({ levels: [3] });
      expect(indicator?.hasAttribute("data-clipping")).toBe(true);
      feed.push({ levels: [-30] });
      expect(indicator?.hasAttribute("data-clipping")).toBe(false);
      expect(indicator?.hasAttribute("data-clipped")).toBe(true);
      view.root.click();
      expect(indicator?.hasAttribute("data-clipped")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("shows the clip the frames hold in place of its own latch, and leaves it to the app on a click", () => {
    const feed = source({ clipped: [false], levels: [-60] });
    const view = mount(meter, { max: 6, min: -60, source: feed.live }, one);
    try {
      const indicator = view.part("indicator", "0");
      const channel = view.part("channel");
      feed.push({ clipped: [false], levels: [3] });
      expect(indicator?.hasAttribute("data-clipping")).toBe(true);
      expect(indicator?.hasAttribute("data-clipped")).toBe(false);
      feed.push({ clipped: [true], levels: [-30] });
      expect(indicator?.hasAttribute("data-clipped")).toBe(true);
      expect(channel?.hasAttribute("data-clipped")).toBe(true);
      view.root.click();
      expect(channel?.hasAttribute("data-clipped")).toBe(true);
      feed.push({ clipped: [false], levels: [-30] });
      expect(channel?.hasAttribute("data-clipped")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("says its level at most every 250 ms, and always the last one, while the indicator glides at most every 50 ms", async () => {
    const feed = source({ levels: [-60] });
    const view = mount(meter, { max: 0, min: -60, source: feed.live }, one);
    try {
      const channel = view.part("channel");
      const indicator = view.part("indicator", "0");
      await untilSaid();
      feed.push({ levels: [-30] });
      expect(channel?.getAttribute("aria-valuenow")).toBe("-30");
      feed.push({ levels: [-15] });
      expect(shownTransform(indicator)).toBe("scaleY(0.5)");
      await untilGlided();
      expect(shownTransform(indicator)).toBe("scaleY(0.75)");
      expect(channel?.getAttribute("aria-valuenow")).toBe("-30");
      await untilSaid();
      expect(channel?.getAttribute("aria-valuenow")).toBe("-15");
      expect(channel?.getAttribute("aria-valuetext")).toBe("-15");
    } finally {
      view.unmount();
    }
  });

  it("keeps aria-valuenow inside the range on a live frame, silence and a level past the top said by their text", async () => {
    const feed = source({ levels: [-12] });
    const view = mount(
      meter,
      { max: 0, min: -60, source: feed.live },
      `<root aria-label="Master"><channel index="0"><indicator/><peak/></channel></root>`
    );
    try {
      const channel = view.part("channel");
      feed.push({ levels: [Number.NEGATIVE_INFINITY] });
      await untilSaid();
      expect(channel?.getAttribute("aria-valuenow")).toBe("-60");
      expect(channel?.getAttribute("aria-valuetext")).toBe("-∞");
      feed.push({ levels: [2.5] });
      await untilSaid();
      expect(channel?.getAttribute("aria-valuenow")).toBe("0");
      expect(channel?.getAttribute("aria-valuetext")).toBe("2.5");
    } finally {
      view.unmount();
    }
  });

  it("draws no peak at the floor or under it", () => {
    const feed = source({ levels: [-30], peaks: [-20] });
    const view = mount(meter, { max: 0, min: -60, source: feed.live }, one);
    try {
      const peak = view.part("peak", "0");
      expect(peak?.hidden).toBe(false);
      feed.push({ levels: [-70], peaks: [-60] });
      expect(peak?.hidden).toBe(true);
      feed.push({
        levels: [Number.NEGATIVE_INFINITY],
        peaks: [Number.NEGATIVE_INFINITY],
      });
      expect(peak?.hidden).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("follows a frame with more channels by the count it reports", () => {
    const feed = source({ levels: [-60] });
    const view = mount(meter, { max: 0, min: -60, source: feed.live }, one);
    try {
      feed.push({ levels: [-30, -20] });
      expect(view.state.channelCount).toBe(2);
    } finally {
      view.unmount();
    }
  });

  it("stops listening when the meter goes", () => {
    const feed = source({ levels: [-60] });
    const view = mount(meter, { max: 0, min: -60, source: feed.live }, one);
    expect(feed.watchers()).toBe(1);
    view.unmount();
    expect(feed.watchers()).toBe(0);
  });
});

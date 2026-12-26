import { afterEach, describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><wave/><input aria-label="Position"/></control><ruler/></root>';

/** A pointer's moves are heard once a frame. */
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

/** 100 seconds over 200 px, and a button of the page beside it. */
function make(options: Record<string, unknown> = {}) {
  const heard: (number | null)[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      duration: 100,
      onScrub: (time: number | null) => {
        heard.push(time);
      },
      selectable: true,
      ...options,
    },
    markup
  );
  const elsewhere = document.createElement("button");
  document.body.appendChild(elsewhere);
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  for (const slot of ["control", "ruler"]) {
    part(slot).getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  }
  const finger = (pointerId: number, on: HTMLElement) => {
    const send = (type: string, clientX: number) =>
      on.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          cancelable: true,
          clientX,
          clientY: 50,
          isPrimary: pointerId !== 2,
          pointerId,
          pointerType: "touch",
        })
      );
    return {
      cancel: (x: number) => send("pointercancel", x),
      down: (x: number) => send("pointerdown", x),
      lift: (x: number) => send("pointerup", x),
      move: async (x: number) => {
        send("pointermove", x);
        await frame();
      },
    };
  };
  return { elsewhere, finger, heard, part, view };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("a finger that scrubs", () => {
  for (const end of ["lift", "cancel"] as const) {
    it(`is heard until it lifts, whatever another does on the page: ${end}`, async () => {
      const { elsewhere, finger, heard, part, view } = make();
      const first = finger(1, part("control"));
      const second = finger(2, elsewhere);
      first.down(40);
      await first.move(80);
      expect(heard.at(-1)).toBe(40);
      second.down(10);
      second[end](10);
      expect(heard).not.toContain(null);
      await first.move(100);
      expect(heard.at(-1)).toBe(50);
      first.lift(100);
      expect(heard.at(-1)).toBeNull();
      expect(view.state.selection).toEqual([20, 50]);
      view.unmount();
    });
  }

  for (const slot of ["control", "ruler"]) {
    it(`keeps its selection when another presses the ${slot}`, async () => {
      const { finger, heard, part, view } = make();
      const first = finger(1, part("control"));
      const second = finger(2, part(slot));
      first.down(40);
      await first.move(80);
      second.down(160);
      await second.move(180);
      second.lift(180);
      expect(heard.at(-1)).toBe(40);
      await first.move(100);
      first.lift(100);
      expect(heard.at(-1)).toBeNull();
      expect(view.state.selection).toEqual([20, 50]);
      view.unmount();
    });
  }

  it("on the ruler, leaves nothing of a finger refused for the next to pinch with", async () => {
    const { finger, part, view } = make({ zoomable: true });
    const first = finger(1, part("ruler"));
    const refused = finger(2, part("control"));
    first.down(10);
    refused.down(160);
    refused.lift(160);
    first.lift(10);
    const next = finger(3, part("control"));
    next.down(40);
    await next.move(60);
    await next.move(80);
    next.lift(80);
    expect(view.state.selection).toEqual([20, 40]);
    view.unmount();
  });

  it("is no longer heard once another makes it a pinch", async () => {
    const { finger, heard, part, view } = make({ zoomable: true });
    const first = finger(1, part("control"));
    const second = finger(2, part("control"));
    first.down(40);
    await first.move(80);
    expect(heard.at(-1)).toBe(40);
    second.down(160);
    expect(heard.at(-1)).toBeNull();
    const { length } = heard;
    await second.move(180);
    second.lift(180);
    first.lift(80);
    expect(heard.slice(length).every((time) => time === null)).toBe(true);
    view.unmount();
  });
});

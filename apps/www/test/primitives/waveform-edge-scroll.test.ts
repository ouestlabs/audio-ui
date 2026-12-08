import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import { edgeSpeed } from "@/registry/primitives/waveform/edge-scroll.ts";
import type { WaveformEdit } from "@/registry/primitives/waveform/edits.ts";

const markup = `<root aria-label="Take"><control><wave/><selection>
  <selection-start/><selection-end/>
</selection><input aria-label="Position"/></control></root>`;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 100 seconds over 200 px, 40 to 60 shown: ten pixels are one second. */
function make(options: Record<string, unknown> = {}) {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      defaultRange: [40, 60],
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
      zoomable: true,
      ...options,
    },
    markup
  );
  const control = document.querySelector<HTMLElement>(
    '[data-slot="waveform-control"]'
  ) as HTMLElement;
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const send = (type: string, clientX: number, init = {}) =>
    control.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons: type === "pointerup" ? 0 : 1,
        cancelable: true,
        clientX,
        clientY: 50,
        isPrimary: true,
        pointerId: 1,
        pointerType: "mouse",
        ...init,
      })
    );
  const start = () => view.state.range?.[0] ?? 0;
  return { asked, send, start, view };
}

describe("a drag at the edge of the window", () => {
  it("is faster the further it goes, and still in the middle", () => {
    const sides = [0, 200] as const;
    expect(edgeSpeed(100, 50, sides)).toBe(0);
    expect(edgeSpeed(195, 100, sides)).toBeGreaterThan(0);
    expect(edgeSpeed(200, 100, sides)).toBeGreaterThan(
      edgeSpeed(190, 100, sides)
    );
    expect(edgeSpeed(900, 100, sides)).toBe(edgeSpeed(400, 100, sides));
    expect(edgeSpeed(-5, 100, sides)).toBeLessThan(0);
  });

  it("waits for a press beside an edge to go toward it", () => {
    expect(edgeSpeed(195, 195, [0, 200])).toBe(0);
    expect(edgeSpeed(199, 190, [0, 200])).toBeGreaterThan(0);
    expect(edgeSpeed(5, 2, [0, 200])).toBe(0);
  });

  it("draws a selection past what was shown", async () => {
    const { send, start, view } = make();
    send("pointerdown", 100);
    send("pointermove", 150);
    send("pointermove", 205);
    await wait(900);
    send("pointerup", 205);
    await wait(20);
    expect(start()).toBeGreaterThan(42);
    const [from, to] = view.state.selection ?? [0, 0];
    expect(from).toBeCloseTo(50, 1);
    expect(to).toBeGreaterThan(62);
    // The edge is where the pointer is, however long that makes it.
    expect(to).toBeCloseTo(start() + 20, 1);
    const there = start();
    await wait(60);
    expect(start()).toBe(there);
    view.unmount();
  });

  it("takes audio carried, and a Shift drag, with it", async () => {
    const held = make({ defaultSelection: [45, 50] });
    held.send("pointerdown", 70);
    held.send("pointermove", 120);
    held.send("pointermove", 205);
    await wait(200);
    held.send("pointerup", 205);
    expect(held.start()).toBeGreaterThan(42);
    const [edit] = held.asked;
    expect(edit?.type === "move" && edit.to).toBeGreaterThan(60);
    held.view.unmount();

    const reach = make({ defaultValue: 50 });
    const shift = { shiftKey: true };
    reach.send("pointerdown", 60, shift);
    reach.send("pointermove", -5, shift);
    await wait(200);
    reach.send("pointerup", -5, shift);
    expect(reach.start()).toBeLessThan(38);
    expect(reach.view.state.selection?.[0]).toBeLessThan(38);
    reach.view.unmount();
  });

  it("leaves the window where it is with nothing to zoom", async () => {
    const { send, start, view } = make({ zoomable: false });
    send("pointerdown", 100);
    send("pointermove", 205);
    await wait(80);
    send("pointerup", 205);
    expect(start()).toBe(40);
    view.unmount();
  });
});

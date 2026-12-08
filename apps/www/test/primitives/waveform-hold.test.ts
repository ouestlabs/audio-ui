import { describe, expect, it } from "bun:test";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";

const markup =
  '<root aria-label="Take"><control><wave/><input aria-label="Position"/></control></root>';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 100 seconds over 200 px, 60 to 80 selected. */
function make(pointerType: string) {
  const heard: (number | null)[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      defaultSelection: [60, 80],
      duration: 100,
      onScrub: (time: number | null) => {
        heard.push(time);
      },
      selectable: true,
      zoomable: true,
    },
    markup
  );
  const control = document.querySelector<HTMLElement>(
    '[data-slot="waveform-control"]'
  ) as HTMLElement;
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const send = (type: string, clientX: number) =>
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
        pointerType,
      })
    );
  return { heard, send, view };
}

describe("a press held still", () => {
  for (const pointerType of ["mouse", "touch"]) {
    it(`takes the caret, and draws nothing: ${pointerType}`, async () => {
      const { heard, send, view } = make(pointerType);
      send("pointerdown", 40);
      await wait(450);
      expect(heard).toContain(20);
      send("pointermove", 100);
      await wait(30);
      expect(heard.at(-1)).toBe(50);
      send("pointerup", 100);
      expect(view.state.value).toBe(50);
      expect(view.state.selection).toBeNull();
      expect(heard.at(-1)).toBeNull();
      view.unmount();
    });
  }

  it("draws a selection when it goes before that", async () => {
    const { send, view } = make("touch");
    send("pointerdown", 40);
    send("pointermove", 60);
    await wait(450);
    send("pointermove", 100);
    await wait(30);
    send("pointerup", 100);
    expect(view.state.selection).toEqual([20, 50]);
    view.unmount();
  });
});

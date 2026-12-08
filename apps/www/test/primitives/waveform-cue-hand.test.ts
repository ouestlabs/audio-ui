import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import type { WaveformEdit } from "@/registry/primitives/waveform/edits.ts";

const markup = `<root aria-label="Take"><control><wave/>
  <warp><warp-input aria-label="Cues"/></warp>
  <input aria-label="Position"/></control></root>`;

/** 100 seconds over 200 px, cues at 20 and 60, the caret at 40. */
function make() {
  const asked: WaveformEdit[] = [];
  const view = mount(
    waveform,
    {
      channels: [new Float32Array(1000)],
      cues: [20, 60],
      defaultValue: 40,
      duration: 100,
      editable: true,
      onEdit: (edit: WaveformEdit) => {
        asked.push(edit);
      },
      selectable: true,
    },
    markup
  );
  const part = (slot: string) =>
    document.querySelector<HTMLElement>(
      `[data-slot="waveform-${slot}"]`
    ) as HTMLElement;
  part("control").getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const key = (slot: string, name: string) =>
    part(slot).dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: name,
      })
    );
  return { asked, key, part, view };
}

const cue = (time: number, on: boolean): WaveformEdit => ({
  on,
  range: [time, time],
  time,
  track: null,
  type: "cue",
});

describe("a cue put or taken off by hand", () => {
  it("is said with C at the caret, and Delete on the cue the keys are on", () => {
    const { asked, key, part, view } = make();
    key("input", "c");
    part("warp-input").focus();
    key("warp-input", "End");
    key("warp-input", "Delete");
    expect(asked).toEqual([cue(40, true), cue(60, false)]);
    // The sound is as it was: nothing waits for its samples.
    expect(view.state.edit).toBeNull();
    view.unmount();
  });

  it("is said by a double-click with mod held: off on a cue, on elsewhere", () => {
    const { asked, part, view } = make();
    const twice = (clientX: number) =>
      part("control").dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          clientX,
          ctrlKey: true,
          detail: 2,
          metaKey: true,
        })
      );
    twice(41);
    twice(160);
    expect(asked).toEqual([cue(20, false), cue(80, true)]);
    expect(view.state.selection).toBeNull();
    view.unmount();
  });

  it("is said by an agent, refused where it changes nothing", async () => {
    const { asked, view } = make();
    const agent = createAgent();
    const act = (action: string, time: number) =>
      agent.act({ steps: [{ action, args: [time], ref: "Take" }] });
    expect((await act("addCue", 30)).ok).toBe(true);
    expect((await act("removeCue", 20)).ok).toBe(true);
    expect((await act("addCue", 60)).error?.message).toContain("is a cue");
    expect((await act("removeCue", 50)).error?.message).toContain("nearest");
    expect(asked).toEqual([cue(30, true), cue(20, false)]);
    view.unmount();
  });
});

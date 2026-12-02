import { afterEach, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { createAgent } from "@ui-sdk/core/agent";
import type { WaveformEdit } from "../core";
import { Waveform } from "./styled";

afterEach(cleanup);

const FIRST = [new Float32Array(100)];
const SECOND = [new Float32Array(100)];
const SELECTED = [2, 4] as const;
const frame = () => new Promise((resolve) => setTimeout(resolve, 30));

it("asks an edit from its handle, leaves the caret, and draws it until the new samples come", async () => {
  const asked: WaveformEdit[] = [];
  const times: number[] = [];
  const ask = (edit: WaveformEdit) => asked.push(edit);
  const seek = (value: number) => times.push(value);
  const view = (channels: readonly Float32Array[]) => (
    <Waveform
      aria-label="Song"
      channels={channels}
      defaultSelection={SELECTED}
      duration={10}
      editable
      onEdit={ask}
      onValueChange={seek}
      selectable
    />
  );
  const { container, rerender } = render(view(FIRST));
  const control = container.querySelector(
    '[data-slot="waveform-control"]'
  ) as HTMLElement;
  control.getBoundingClientRect = () => new DOMRect(0, 0, 200, 96);
  const level = screen.getByRole("slider", { name: "Level" });
  const pill = level.parentElement as HTMLElement;
  const at = (clientY: number) => ({
    button: 0,
    buttons: 1,
    clientX: 60,
    clientY,
    pointerId: 1,
  });
  fireEvent.pointerDown(pill, at(50));
  fireEvent.pointerMove(pill, at(38));
  await act(frame);
  expect(level.getAttribute("aria-valuetext")).toBe("+3 dB");
  fireEvent.pointerUp(pill, at(38));
  fireEvent.click(pill, { detail: 1 });
  expect(asked).toStrictEqual([
    { db: 3, range: [2, 4], track: null, type: "gain" },
  ]);
  expect(times).toStrictEqual([]);
  const agent = createAgent();
  const waiting = () =>
    (
      agent.snapshot().find(({ label }) => label === "Song") as {
        edit?: unknown;
      }
    ).edit;
  expect(waiting()).toMatchObject({ db: 3 });
  rerender(view(SECOND));
  expect(waiting()).toBeNull();
});

it("holds what was moved past the end once the longer sound comes", async () => {
  const view = (channels: readonly Float32Array[], duration: number) => (
    <Waveform
      aria-label="Song"
      channels={channels}
      defaultSelection={SELECTED}
      duration={duration}
      editable
      selectable
    />
  );
  const { rerender } = render(view(FIRST, 10));
  await act(frame);
  const agent = createAgent();
  await act(async () => {
    await agent.act({
      steps: [{ action: "move", args: [9, { over: true }], ref: "Song" }],
    });
  });
  const selected = () =>
    (
      agent.snapshot().find(({ label }) => label === "Song") as {
        selection?: unknown;
      }
    ).selection;
  expect(selected()).toEqual([9, 10]);
  rerender(view(SECOND, 11));
  await act(frame);
  expect(selected()).toEqual([9, 11]);
});

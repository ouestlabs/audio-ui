import { afterEach, expect, it } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Waveform } from "@/registry/bases/shared/audio-ui/elements/waveform";

afterEach(cleanup);

it("edits a track from its name, and leaves the caret where it was", () => {
  const went: string[] = [];
  const times: number[] = [];
  const edit = (name: string) => went.push(name);
  const seek = (value: number) => times.push(value);
  render(
    <Waveform
      aria-label="Song"
      defaultValue={4}
      duration={10}
      onTrackChange={edit}
      onValueChange={seek}
      selectable
      tracks={[
        { channels: [[0, 1]], name: "Chime" },
        { channels: [[0, 1]], name: "Pan" },
      ]}
    />
  );
  const pan = screen.getByRole("button", { name: "Pan" });
  fireEvent.pointerDown(pan, { button: 0, clientX: 5, pointerId: 1 });
  fireEvent.pointerUp(pan, { button: 0, clientX: 5, pointerId: 1 });
  fireEvent.click(pan, { detail: 1 });
  expect(went).toStrictEqual(["Pan"]);
  expect(times).toStrictEqual([]);
  expect(pan.getAttribute("aria-pressed")).toBe("true");
});

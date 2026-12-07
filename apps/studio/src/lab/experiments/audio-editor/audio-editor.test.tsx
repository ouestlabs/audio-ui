import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { AudioEditorBench } from "@/lab/experiments/audio-editor/audio-editor.bench";
import type { Settings } from "@/lab/types";

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const onChange = () => true;
const SILENT = /silent player stands in/;

async function bench(settings: Settings = {}) {
  const view = render(
    <AudioEditorBench onChange={onChange} settings={settings} />
  );
  // The sound is made after the page: here audio.js's build is not served, so a silent player stands in.
  await act(() => wait(50));
  return view;
}

describe("Transport, over a sound", () => {
  it("draws a bar with its parts, and says a silent player stands in", async () => {
    await bench();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Back to the start" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Loop" })).toBeTruthy();
    expect(screen.getByLabelText("Position in time")).toBeTruthy();
    expect(screen.getByText(SILENT)).toBeTruthy();
  });

  it("plays and pauses the player from its button", async () => {
    await bench();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("goes to a time from its seek, and says where in bars and in time", async () => {
    await bench();
    const seek = screen.getByLabelText("Position in time") as HTMLInputElement;
    fireEvent.input(seek, { target: { value: "4" } });
    expect(screen.getByLabelText("Position").textContent).toBe("3.1.1");
    expect(screen.getByLabelText("Time").textContent).toBe("0:04 / 0:08");
  });

  it("switches its loop on", async () => {
    await bench();
    const loop = screen.getByRole("button", { name: "Loop" });
    expect(loop.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(loop);
    expect(loop.getAttribute("aria-pressed")).toBe("true");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Transport in %s, recording", (_, settings) => {
  it("records from its own record button, after play, and from no other in the bar", async () => {
    await bench(settings);
    await act(() => wait(100));
    const records = screen.getAllByRole("button", { name: "Record" });
    expect(records).toHaveLength(1);
    const transport = records[0]?.closest('[data-slot="transport"]');
    expect(transport).not.toBeNull();
    const names = [...(transport?.querySelectorAll("button") ?? [])].map(
      (button) => button.getAttribute("aria-label")
    );
    expect(names.indexOf("Record")).toBe(names.indexOf("Play") + 1);
  });
});

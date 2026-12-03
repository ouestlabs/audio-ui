import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { useState } from "react";
import { ChoiceRow } from "@/lab/elements/inspector/settings/choice-row";

const METHODS = ["Reassigned", "Frames", "By band"].map((label) => ({
  label,
  value: label,
}));

function Method() {
  const [value, setValue] = useState("Reassigned");
  return (
    <ChoiceRow
      label="method"
      onValueChange={setValue}
      options={METHODS}
      value={value}
    />
  );
}

function mount() {
  const view = render(<Method />);
  const row = view.container.querySelector<HTMLElement>("[data-slot=field]");
  if (!row) {
    throw new Error("No row");
  }
  const parts = view.getAllByRole("radio");
  // jsdom lays nothing out: three parts of 100 px.
  row.getBoundingClientRect = () => new DOMRect(0, 0, 300, 36);
  row.setPointerCapture = () => undefined;
  for (const [index, part] of parts.entries()) {
    part.getBoundingClientRect = () => new DOMRect(index * 100, 0, 100, 36);
  }
  return {
    chosen: () =>
      parts.find((part) => part.getAttribute("aria-checked") === "true")
        ?.textContent,
    isOpen: () => "open" in row.dataset,
    parts,
    row,
  };
}

const press = (element: HTMLElement, clientX: number) =>
  fireEvent.pointerDown(element, { button: 0, clientX, pointerId: 1 });

describe("a setting whose row opens on its values", () => {
  afterEach(cleanup);

  it("opens on a press, and chooses nothing by it", () => {
    const { chosen, isOpen, row } = mount();
    expect(isOpen()).toBe(false);
    press(row, 250);
    fireEvent.pointerUp(row, { clientX: 250, pointerId: 1 });
    expect(isOpen()).toBe(true);
    expect(chosen()).toBe("Reassigned");
  });

  it("chooses where a drag from the press is let go, out of the row too", () => {
    const { chosen, row } = mount();
    press(row, 50);
    fireEvent.pointerMove(row, { clientX: 150, pointerId: 1 });
    expect(chosen()).toBe("Frames");
    fireEvent.pointerMove(row, { clientX: 900, pointerId: 1 });
    fireEvent.pointerUp(row, { clientX: 900, pointerId: 1 });
    expect(chosen()).toBe("By band");
  });

  it("keeps its value when the drag is cancelled", () => {
    const { chosen, row } = mount();
    press(row, 50);
    fireEvent.pointerMove(row, { clientX: 150, pointerId: 1 });
    fireEvent.pointerCancel(row, { pointerId: 1 });
    expect(chosen()).toBe("Reassigned");
  });

  it("opens on the focus, closes on Escape and opens on Enter", () => {
    const { isOpen, parts } = mount();
    const [first] = parts;
    act(() => first?.focus());
    expect(isOpen()).toBe(true);
    fireEvent.keyDown(first as HTMLElement, { key: "Escape" });
    expect(isOpen()).toBe(false);
    fireEvent.keyDown(first as HTMLElement, { key: "Enter" });
    expect(isOpen()).toBe(true);
  });

  it("is read and set by an agent while closed", async () => {
    const { chosen } = mount();
    const agent = createAgent();
    const entry = agent.snapshot().find((found) => found.label === "method");
    expect(entry?.value).toBe("Reassigned");
    const done = await agent.act({
      steps: [{ action: "setValue", args: ["Frames"], ref: "method" }],
    });
    expect(done.error?.message ?? "").toBe("");
    expect(chosen()).toBe("Frames");
  });
});

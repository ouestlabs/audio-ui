import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { Sequencer } from "../sequencer";

afterEach(cleanup);

const cells = () => [
  ...document.querySelectorAll<HTMLElement>('[data-slot="sequencer-cell"]'),
];

const press = (cell: HTMLElement | undefined, init: KeyboardEventInit) => {
  const event = new KeyboardEvent("keydown", { bubbles: true, ...init });
  Object.defineProperty(event, "isTrusted", { value: true });
  act(() => {
    cell?.dispatchEvent(event);
  });
};

describe("the sequencer's block of cells", () => {
  it("Shift and an arrow select a block, and Delete turns its steps off", () => {
    const values: boolean[][][] = [];
    const record = (value: unknown) => values.push(value as boolean[][]);
    render(
      <Sequencer
        aria-label="Drums"
        defaultValue={[
          [true, true, true, false],
          [true, true, true, false],
        ]}
        onValueChange={record}
      />
    );
    const [first] = cells();
    act(() => {
      first?.focus();
    });
    press(first, { key: "ArrowRight", shiftKey: true });
    const selected = cells().filter((cell) =>
      cell.hasAttribute("data-selected")
    );
    expect(selected.length).toBe(2);
    press(cells()[0], { key: "Delete" });
    expect(values.at(-1)?.[0]).toStrictEqual([false, false, true, false]);
    expect(values.at(-1)?.[1]).toStrictEqual([true, true, true, false]);
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { Envelope } from "./react";

afterEach(cleanup);

const points = () =>
  [
    ...document.querySelectorAll<HTMLElement>('[role="slider"][data-index]'),
  ].filter((element) => element.getAttribute("data-slot")?.endsWith("-point"));

describe("the envelope's points, one tab stop", () => {
  it("only one point is in the tab order, and End takes the focus to the last", () => {
    render(
      <Envelope.Root aria-label="Amp">
        <Envelope.Graph>
          {[0, 1, 2, 3, 4].map((index) => (
            <Envelope.Point index={index} key={String(index)} />
          ))}
        </Envelope.Graph>
      </Envelope.Root>
    );
    const all = points();
    expect(all.length).toBe(5);
    expect(all.filter((point) => point.tabIndex === 0).length).toBe(1);
    act(() => {
      all[0]?.focus();
    });
    const end = new KeyboardEvent("keydown", { bubbles: true, key: "End" });
    Object.defineProperty(end, "isTrusted", { value: true });
    act(() => {
      all[0]?.dispatchEvent(end);
    });
    expect(document.activeElement).toBe(all[4]);
    expect(all[4]?.tabIndex).toBe(0);
    expect(all[0]?.tabIndex).toBe(-1);
  });
});

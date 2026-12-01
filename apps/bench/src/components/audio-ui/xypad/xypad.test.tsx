import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
} from "@testing-library/react";
import { XYPad } from "./react";

afterEach(cleanup);

const thumb = () =>
  document.querySelector<HTMLElement>('[data-slot="xypad-thumb"]');

type Report = (x: number, y: number, reason: string) => void;

/** The pad, reporting each change to `onChange`: one listener for the whole test, so the prop is stable. */
let listener: Report = () => undefined;
const report = (value: { x: number; y: number }, details: { reason: string }) =>
  listener(value.x, value.y, details.reason);

function pad(onChange: Report) {
  listener = onChange;
  return render(
    <XYPad
      aria-label="Cutoff and resonance"
      defaultValue={{ x: 50, y: 50 }}
      onValueChange={report}
    />
  );
}

describe("the XY pad, built on ui-sdk's area", () => {
  it("is one slider, the thumb", () => {
    pad(() => undefined);
    expect(thumb()?.getAttribute("role")).toBe("slider");
    expect(document.querySelectorAll('input[type="range"]').length).toBe(0);
  });

  it("moves a step on an arrow key", () => {
    const changes: [number, number, string][] = [];
    pad((x, y, reason) => changes.push([x, y, reason]));
    const key = createEvent.keyDown(thumb() as HTMLElement, {
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    act(() => {
      fireEvent(thumb() as HTMLElement, key);
    });
    expect(changes).toStrictEqual([[51, 50, "step-key"]]);
  });

  it("goes back to the center on Delete", () => {
    const changes: [number, number, string][] = [];
    pad((x, y, reason) => changes.push([x, y, reason]));
    act(() => {
      fireEvent.keyDown(thumb() as HTMLElement, { key: "ArrowUp" });
      fireEvent.keyDown(thumb() as HTMLElement, { key: "Delete" });
    });
    expect(changes.at(-1)).toStrictEqual([50, 50, "reset"]);
  });

  it("takes a press a mouse makes, which can be canceled", () => {
    const changes: [number, number, string][] = [];
    pad((x, y, reason) => changes.push([x, y, reason]));
    const control = document.querySelector(
      '[data-slot="xypad-control"]'
    ) as HTMLElement;
    act(() => {
      fireEvent.pointerDown(control, {
        button: 0,
        cancelable: true,
        pointerId: 1,
        pointerType: "mouse",
      });
    });
    expect(changes.at(0)?.[2]).toBe("track-press");
  });
});

describe("the XY pad's double click", () => {
  it("does not send the point back to the center", () => {
    const changes: [number, number, string][] = [];
    const record = (
      value: { x: number; y: number },
      details: { reason: string }
    ) => changes.push([value.x, value.y, details.reason]);
    render(
      <XYPad
        aria-label="Filter"
        defaultValue={{ x: 20, y: 80 }}
        onValueChange={record}
      />
    );
    const control = document.querySelector(
      '[data-slot="xypad-control"]'
    ) as HTMLElement;
    act(() => {
      fireEvent.doubleClick(control);
    });
    expect(changes.some(([, , reason]) => reason === "reset")).toBe(false);
  });
});

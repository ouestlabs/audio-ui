import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { Fader } from ".";

afterEach(cleanup);

const readout = () =>
  document.querySelector<HTMLElement>('[data-slot="fader-value"]');

describe("the fader's readout, typed into", () => {
  it("opens a field on a double click, and Enter gives the fader the number", () => {
    const values: number[] = [];
    const record = (value: number) => values.push(value);
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        editableValue
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    act(() => {
      fireEvent.doubleClick(readout() as HTMLElement);
    });
    const field = document.querySelector<HTMLInputElement>(
      '[data-slot="fader-value-input"]'
    );
    expect(field).not.toBeNull();
    act(() => {
      fireEvent.change(field as HTMLInputElement, { target: { value: "64" } });
      fireEvent.keyDown(field as HTMLInputElement, { key: "Enter" });
    });
    expect(values).toStrictEqual([64]);
    expect(
      document.querySelector('[data-slot="fader-value-input"]')
    ).toBeNull();
    expect(readout()?.textContent).toBe("64");
  });

  it("keeps the value on Escape", () => {
    const values: number[] = [];
    const record = (value: number) => values.push(value);
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        editableValue
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    act(() => {
      fireEvent.doubleClick(readout() as HTMLElement);
    });
    const field = document.querySelector(
      '[data-slot="fader-value-input"]'
    ) as HTMLInputElement;
    act(() => {
      fireEvent.change(field, { target: { value: "99" } });
      fireEvent.keyDown(field, { key: "Escape" });
    });
    expect(values).toStrictEqual([]);
    expect(readout()?.textContent).toBe("20");
  });
  it("is one tab stop: Enter or F2 on the fader types its value, the fader getting the focus back once it is taken", async () => {
    const values: number[] = [];
    const record = (value: number) => values.push(value);
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        editableValue
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    const control = document.querySelector(
      '[data-slot="fader-input"]'
    ) as HTMLInputElement;
    expect(readout()?.tabIndex).toBe(-1);
    expect(control.getAttribute("aria-keyshortcuts")).toBe("Enter F2");
    control.focus();
    act(() => {
      fireEvent.keyDown(control, { key: "Enter" });
    });
    const field = document.querySelector(
      '[data-slot="fader-value-input"]'
    ) as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    // The focus comes back once the field is gone, a moment after.
    await act(async () => {
      fireEvent.change(field, { target: { value: "64" } });
      fireEvent.keyDown(field, { key: "Enter" });
      await Promise.resolve();
    });
    expect(values).toStrictEqual([64]);
    expect(document.activeElement).toBe(control);
    act(() => {
      fireEvent.keyDown(control, { key: "F2" });
    });
    expect(
      document.querySelector('[data-slot="fader-value-input"]')
    ).not.toBeNull();
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import { fourierTransform, note } from "@audio-ui/icons/glyphs";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import {
  ChoiceControl,
  OrderedControl,
} from "@/lab/elements/inspector/settings/control-field";
import { WidthControl } from "@/lab/elements/inspector/settings/width-control";

afterEach(cleanup);

const optionsOf = (...labels: string[]) =>
  labels.map((label) => ({ label, value: label }));
const nothing = () => undefined;

const SIZES = [
  { label: "Auto", value: "auto" },
  { label: "2048", value: "2048" },
  { label: "512", value: "512" },
  { label: "1024", value: "1024" },
];

function Sizes() {
  const [value, setValue] = useState("auto");
  return (
    <OrderedControl
      icon={fourierTransform}
      label="FFT size"
      onValueChange={setValue}
      options={SIZES}
      value={value}
    />
  );
}

describe("a setting with a few values", () => {
  it("shows them in its field where they fit, and in a menu where they do not", () => {
    const { queryByRole, rerender } = render(
      <ChoiceControl
        icon={note}
        label="view"
        onValueChange={nothing}
        options={optionsOf("Wave", "Spectrogram", "Notes")}
        value="Wave"
      />
    );
    expect(queryByRole("radiogroup", { name: "view" })).not.toBeNull();
    rerender(
      <ChoiceControl
        icon={note}
        label="notes"
        onValueChange={nothing}
        options={optionsOf("Notes made in code", "MIDI devices")}
        value="MIDI devices"
      />
    );
    expect(queryByRole("radiogroup")).toBeNull();
    expect(queryByRole("combobox", { name: "notes" })).not.toBeNull();
  });
});

describe("a setting whose values are in order", () => {
  it("is a slider over them, the word first, read and typed as its values", () => {
    const { container, getByRole } = render(<Sizes />);
    const slider = getByRole("slider", { name: "FFT size" });
    expect(slider.getAttribute("aria-valuetext")).toBe("Auto");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.getAttribute("aria-valuetext")).toBe("512");
    const type = (text: string) => {
      fireEvent.keyDown(slider, { key: "Enter" });
      const input = container.querySelector(
        "[data-part=slider-field-input]"
      ) as HTMLInputElement;
      fireEvent.change(input, { target: { value: text } });
      fireEvent.keyDown(input, { key: "Enter" });
      return input;
    };
    type("2000");
    expect(slider.getAttribute("aria-valuetext")).toBe("2048");
    type("auto");
    expect(slider.getAttribute("aria-valuetext")).toBe("Auto");
    expect(type("wide").getAttribute("aria-invalid")).toBe("true");
  });
});

describe("the bench's width", () => {
  it("previews a width as it is dragged, and sets it once it is let go", () => {
    const set: (number | null)[] = [];
    const seen: number[] = [];
    const keep = (width: number | null) => {
      set.push(width);
    };
    const preview = (width: number) => {
      seen.push(width);
    };
    const { getByRole } = render(
      <WidthControl onWidthChange={keep} onWidthPreview={preview} width={240} />
    );
    const slider = getByRole("slider", { name: "Pixels" });
    act(() => slider.focus());
    fireEvent.keyDown(slider, { key: "ArrowRight", shiftKey: true });
    expect(seen).toEqual([280]);
    expect(set).toEqual([]);
    fireEvent.keyUp(slider, { key: "ArrowRight", shiftKey: true });
    expect(set).toEqual([280]);
    fireEvent.click(getByRole("radio", { name: "Auto" }));
    expect(set).toEqual([280, null]);
  });
});

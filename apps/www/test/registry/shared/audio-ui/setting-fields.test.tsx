import { describe, expect, it } from "bun:test";
import { fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { ChoiceField } from "@/registry/bases/audio-ui/elements/choice-field";
import { SelectField } from "@/registry/bases/audio-ui/elements/select-field";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";
import { SwitchField } from "@/registry/bases/audio-ui/elements/switch-field";

/** A gain, in dB. */
const decibels = (value: number) => `${value} dB`;

describe("SliderField", () => {
  it("names its slider, and says its value as format writes it", () => {
    const { getByRole } = render(
      <SliderField
        defaultValue={-6}
        format={decibels}
        label="Gain"
        max={24}
        min={-36}
      />
    );
    const slider = getByRole("slider", { name: "Gain" });
    expect(slider.getAttribute("aria-valuetext")).toBe("-6 dB");
  });

  it("fills a pan from its centre, either way, its centre marked", () => {
    const { container } = render(
      <SliderField
        defaultValue={-20}
        label="Pan"
        max={50}
        min={-50}
        origin={0}
      />
    );
    const track = container.querySelector(
      '[data-slot="slider-track"]'
    ) as HTMLElement;
    expect(track.style.getPropertyValue("--slider-field-from")).toBe("30%");
    expect(track.style.getPropertyValue("--slider-field-size")).toBe("20%");
    expect(
      container.querySelector('[data-part="slider-field-fill"]')
    ).not.toBeNull();
    expect(
      (container.querySelector(".cn-slider-field-origin") as HTMLElement).style
        .insetInlineStart
    ).toBe("50%");
  });

  it("fills from its start where it has no origin", () => {
    const { container } = render(
      <SliderField defaultValue={25} label="Mix" max={100} min={0} />
    );
    expect(
      container.querySelector('[data-part="slider-field-fill"]')
    ).toBeNull();
    expect(
      container.querySelector('[data-slot="slider-indicator"]')
    ).not.toBeNull();
  });
});

describe("ChoiceField", () => {
  const SLOPES = [
    { label: "12", value: "12" },
    { label: "24", value: "24" },
  ];

  function Slope() {
    const [slope, setSlope] = useState("12");
    return (
      <ChoiceField
        label="Slope"
        onValueChange={setSlope}
        options={SLOPES}
        value={slope}
      />
    );
  }

  it("is a radio group named by its label, the value chosen checked", () => {
    const { getByRole } = render(<Slope />);
    expect(getByRole("radiogroup", { name: "Slope" })).toBeTruthy();
    const twelve = getByRole("radio", { name: "12" });
    const twentyFour = getByRole("radio", { name: "24" });
    expect(twelve.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(twentyFour);
    expect(twentyFour.getAttribute("aria-checked")).toBe("true");
    expect(twelve.getAttribute("aria-checked")).toBe("false");
  });
});

describe("SwitchField", () => {
  it("is a switch named by its label, toggled by a press on its name", () => {
    const heard: boolean[] = [];
    const hear = (on: boolean) => {
      heard.push(on);
    };
    const { container, getByRole } = render(
      <SwitchField label="Bypass" onCheckedChange={hear} />
    );
    const toggle = getByRole("switch", { name: "Bypass" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(
      container.querySelector(".cn-setting-field-label") as HTMLElement
    );
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(heard).toEqual([true, false]);
  });

  it("dims and refuses a press when disabled", () => {
    const { container, getByRole } = render(
      <SwitchField disabled label="Sync" />
    );
    const field = container.querySelector(
      '[data-part="switch-field"]'
    ) as HTMLElement;
    expect(field.hasAttribute("data-disabled")).toBe(true);
    fireEvent.click(field);
    expect(
      getByRole("switch", { name: "Sync" }).getAttribute("aria-checked")
    ).toBe("false");
  });
});

describe("SelectField", () => {
  const TYPES = [
    { label: "lowpass", value: "lowpass" },
    { label: "highpass", value: "highpass" },
    { label: "notch", value: "notch" },
  ];

  it("is a combobox named by its label, which writes the value it has", () => {
    const { getByRole } = render(
      <SelectField defaultValue="highpass" label="Type" options={TYPES} />
    );
    const trigger = getByRole("combobox", { name: "Type" });
    expect(trigger.textContent).toContain("highpass");
  });
});

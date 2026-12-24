import { describe, expect, it } from "bun:test";
import { act, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { AngleField } from "@/registry/bases/audio-ui/elements/angle-field";
import { RangeField } from "@/registry/bases/audio-ui/elements/range-field";
import { SliderField } from "@/registry/bases/audio-ui/elements/slider-field";
import { VectorField } from "@/registry/bases/audio-ui/elements/vector-field";
import { XYField } from "@/registry/bases/audio-ui/elements/xy-field";
import { key, mockRect, onPageIn, pointer } from "../../../primitives/helpers";

/** A list, and a callback that adds a copy of each value it is given to it. */
function heard<Value>() {
  const values: Value[] = [];
  const add = (value: Value) => {
    values.push(Array.isArray(value) ? ([...value] as Value) : value);
  };
  return [values, add] as const;
}

const BOX = {
  left: 0,
  top: 0,
  width: 100,
  height: 100,
  right: 100,
  bottom: 100,
};

const press = (el: Element, name: string, init: KeyboardEventInit = {}) =>
  act(() => {
    key(el, name, init);
    el.dispatchEvent(
      new KeyboardEvent("keyup", { bubbles: true, key: name, ...init })
    );
  });

const drag = (el: Element, from: [number, number], to: [number, number]) =>
  act(() => {
    pointer(el, "pointerdown", {
      clientX: from[0],
      clientY: from[1],
      pointerId: 1,
    });
    pointer(el, "pointermove", {
      clientX: to[0],
      clientY: to[1],
      movementX: to[0] - from[0],
      movementY: to[1] - from[1],
      pointerId: 1,
    });
  });

/** Waits for the frame a drag reports its moves on. */
const frame = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

const release = (el: Element) =>
  act(() => {
    pointer(el, "pointerup", { pointerId: 1 });
  });

describe("Shift steps by ten", () => {
  it("slider", async () => {
    const [changes, hear] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={20}
        label="Gain"
        max={100}
        onValueChange={hear}
      />
    );
    const input = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    input.focus();
    await press(input, "ArrowRight", { shiftKey: true });
    expect(changes.at(-1)).toBe(30);
  });

  it("range", async () => {
    const [changes, hear] = heard<number[]>();
    const { container } = render(
      <RangeField defaultValue={[20, 80]} label="Band" onValueChange={hear} />
    );
    const low = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    low.focus();
    await press(low, "ArrowRight", { shiftKey: true });
    expect(changes.at(-1)).toEqual([30, 80]);
  });

  it("angle, by ten of its own steps", async () => {
    const [changes, hear] = heard<number>();
    const { container } = render(
      <AngleField
        defaultValue={15}
        label="Pan"
        onValueChange={hear}
        step={15}
      />
    );
    const thumb = container.querySelector(
      "[data-slot=knob-input]"
    ) as HTMLElement;
    thumb.focus();
    await press(thumb, "ArrowRight", { shiftKey: true });
    expect(changes.at(-1)).toBe(165);
  });

  it("vector", async () => {
    const [changes, hear] = heard<number[]>();
    const { container } = render(
      <VectorField
        defaultValue={[0, 0]}
        label="Offset"
        max={10}
        min={-10}
        onValueChange={hear}
        step={0.1}
      />
    );
    const input = container.querySelector("input") as HTMLInputElement;
    input.focus();
    await press(input, "ArrowUp", { shiftKey: true });
    expect(changes.at(-1)).toEqual([1, 0]);
  });
});

describe("Home and End go to the ends", () => {
  it("slider", async () => {
    const [changes, hear] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={40}
        label="Gain"
        max={100}
        onValueChange={hear}
      />
    );
    const input = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    input.focus();
    await press(input, "End");
    expect(changes.at(-1)).toBe(100);
    await press(input, "Home");
    expect(changes.at(-1)).toBe(0);
  });

  it("angle, the last degree before the turn", async () => {
    const [changes, hear] = heard<number>();
    const { container } = render(
      <AngleField defaultValue={90} label="Pan" onValueChange={hear} />
    );
    const thumb = container.querySelector(
      "[data-slot=knob-input]"
    ) as HTMLElement;
    thumb.focus();
    await press(thumb, "End");
    expect(changes.at(-1)).toBe(359);
    await press(thumb, "Home");
    expect(changes.at(-1)).toBe(0);
  });
});

describe("Steps fall on the grid from min, with no float noise", () => {
  it("slider", async () => {
    const [changes, hear] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={0.1}
        label="Mix"
        max={1}
        min={0.1}
        onValueChange={hear}
        step={0.2}
      />
    );
    const input = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    input.focus();
    await press(input, "ArrowRight");
    await press(input, "ArrowRight");
    expect(changes).toEqual([0.3, 0.5]);
  });

  it("vector", async () => {
    const [changes, hear] = heard<number[]>();
    const { container } = render(
      <VectorField
        defaultValue={[0.1, 0]}
        label="Offset"
        max={1}
        min={0.1}
        onValueChange={hear}
        step={0.2}
      />
    );
    const input = container.querySelector("input") as HTMLInputElement;
    input.focus();
    await press(input, "ArrowUp");
    expect(changes.at(-1)).toEqual([0.3, 0]);
  });
});

describe("Escape gives a drag up: the value back, nothing committed", () => {
  it("slider", async () => {
    const [changes, hear] = heard<number>();
    const [commits, keep] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={20}
        label="Gain"
        max={100}
        onValueChange={hear}
        onValueCommit={keep}
      />
    );
    const control = container.querySelector(
      "[data-slot=slider-control]"
    ) as HTMLElement;
    mockRect(control, BOX);
    mockRect(
      container.querySelector("[data-slot=slider-track]") as Element,
      BOX
    );
    const input = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    await drag(control, [50, 5], [90, 5]);
    expect(changes.at(-1)).toBe(90);
    await act(() => {
      key(input, "Escape");
    });
    expect(changes.at(-1)).toBe(20);
    expect(input.value).toBe("20");
    await release(control);
    expect(commits).toEqual([]);
  });

  it("range", async () => {
    const [changes, hear] = heard<number[]>();
    const [commits, keep] = heard<number[]>();
    const { container } = render(
      <RangeField
        defaultValue={[20, 80]}
        label="Band"
        onValueChange={hear}
        onValueCommit={keep}
      />
    );
    const control = container.querySelector(
      "[data-slot=slider-control]"
    ) as HTMLElement;
    mockRect(control, BOX);
    mockRect(
      container.querySelector("[data-slot=slider-track]") as Element,
      BOX
    );
    const low = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    await drag(control, [20, 5], [40, 5]);
    expect(changes.at(-1)).toEqual([40, 80]);
    await act(() => {
      key(low, "Escape");
    });
    expect(changes.at(-1)).toEqual([20, 80]);
    await release(control);
    expect(commits).toEqual([]);
  });

  it("angle", async () => {
    const [changes, hear] = heard<number>();
    const [commits, keep] = heard<number>();
    const { container } = render(
      <AngleField
        defaultValue={0}
        label="Pan"
        onValueChange={hear}
        onValueCommit={keep}
      />
    );
    const dial = container.querySelector(
      "[data-slot=knob-control]"
    ) as HTMLElement;
    mockRect(dial, BOX);
    const thumb = container.querySelector(
      "[data-slot=knob-input]"
    ) as HTMLElement;
    await drag(dial, [50, 10], [90, 50]);
    await frame();
    expect(changes.at(-1)).toBeGreaterThan(0);
    await act(() => {
      key(thumb, "Escape");
    });
    expect(changes.at(-1)).toBe(0);
    await release(dial);
    expect(commits).toEqual([]);
  });

  it("xy", async () => {
    const [changes, hear] = heard<{ x: number; y: number }>();
    const [commits, keep] = heard<{ x: number; y: number }>();
    const { container } = render(
      <XYField
        defaultValue={{ x: 0, y: 0 }}
        label="Position"
        onValueChange={hear}
        onValueCommit={keep}
      />
    );
    const control = container.querySelector(
      "[data-slot=xypad-control]"
    ) as HTMLElement;
    mockRect(control, BOX);
    await drag(control, [50, 50], [90, 10]);
    await frame();
    expect(changes.at(-1)?.x).toBeGreaterThan(0);
    await act(() => {
      key(document.body, "Escape");
    });
    expect(changes.at(-1)).toEqual({ x: 0, y: 0 });
    await release(control);
    expect(commits).toEqual([]);
  });

  it("vector, scrubbing an axis", async () => {
    const [changes, hear] = heard<number[]>();
    const [commits, keep] = heard<number[]>();
    const { container } = render(
      <VectorField
        defaultValue={[0.1, 0]}
        label="Offset"
        max={1}
        min={0.1}
        onValueChange={hear}
        onValueCommit={keep}
        step={0.2}
      />
    );
    const scrub = container.querySelector(
      "[data-slot=number-input-scrub-area]"
    ) as HTMLElement;
    await drag(scrub, [10, 5], [60, 5]);
    await frame();
    expect(changes.at(-1)?.[0]).toBeGreaterThan(0.1);
    await act(() => {
      key(document.body, "Escape");
    });
    expect(changes.at(-1)).toEqual([0.1, 0]);
    await release(scrub);
    expect(commits).toEqual([]);
  });
});

describe("A drag let go commits once", () => {
  it("vector, scrubbing an axis", async () => {
    const [commits, keep] = heard<number[]>();
    const { container } = render(
      <VectorField
        defaultValue={[0.1, 0]}
        label="Offset"
        max={1}
        min={0.1}
        onValueCommit={keep}
        step={0.2}
      />
    );
    const scrub = container.querySelector(
      "[data-slot=number-input-scrub-area]"
    ) as HTMLElement;
    await drag(scrub, [10, 5], [60, 5]);
    await frame();
    await release(scrub);
    expect(commits).toHaveLength(1);
    expect(commits[0]?.[0]).toBeGreaterThan(0.1);
  });
});

describe("Enter on a slider opens its value for typing", () => {
  const typed = () => {
    const [changes, hear] = heard<number>();
    const [commits, keep] = heard<number>();
    const view = render(
      <SliderField
        defaultValue={20}
        label="Gain"
        max={100}
        onValueChange={hear}
        onValueCommit={keep}
        step={5}
      />
    );
    const slider = view.container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    const typing = () =>
      view.container.querySelector(
        "[data-part=slider-field-input]"
      ) as HTMLInputElement | null;
    return { changes, commits, slider, typing, view };
  };

  it("takes a number on Enter, on the step and in the range, and gives the slider the focus back", async () => {
    const { changes, commits, slider, typing } = typed();
    slider.focus();
    await act(() => {
      key(slider, "Enter");
    });
    const input = typing() as HTMLInputElement;
    expect(input.getAttribute("aria-label")).toBe("Gain");
    expect(input.value).toBe("20");
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "43" } });
    await act(() => {
      key(input, "Enter");
    });
    expect(changes.at(-1)).toBe(45);
    expect(commits).toEqual([45]);
    expect(typing()).toBeNull();
    expect(document.activeElement).toBe(slider);
    await act(() => {
      key(slider, "F2");
    });
    fireEvent.change(typing() as HTMLInputElement, {
      target: { value: "1000" },
    });
    await act(() => {
      key(typing() as HTMLInputElement, "Enter");
    });
    expect(commits).toEqual([45, 100]);
  });

  it("refuses text that is no number, and Escape leaves the value as it was", async () => {
    const { changes, commits, slider, typing } = typed();
    await act(() => {
      key(slider, "Enter");
    });
    fireEvent.change(typing() as HTMLInputElement, {
      target: { value: "loud" },
    });
    await act(() => {
      key(typing() as HTMLInputElement, "Enter");
    });
    expect(typing()?.getAttribute("aria-invalid")).toBe("true");
    await act(() => {
      key(typing() as HTMLInputElement, "Escape");
    });
    expect(typing()).toBeNull();
    expect(slider.value).toBe("20");
    expect(changes).toEqual([]);
    expect(commits).toEqual([]);
  });
});

describe("A value typed into a slider held outside", () => {
  it("commits the value the slider took", async () => {
    const [commits, keep] = heard<number>();
    const Held = () => {
      const [value, setValue] = useState(20);
      return (
        <SliderField
          label="Gain"
          max={100}
          onValueChange={setValue}
          onValueCommit={keep}
          step={5}
          value={value}
        />
      );
    };
    const { container } = render(<Held />);
    const slider = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    await act(() => {
      key(slider, "Enter");
    });
    const input = container.querySelector(
      "[data-part=slider-field-input]"
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "43" } });
    await act(() => {
      key(input, "Enter");
    });
    expect(commits).toEqual([45]);
    expect(slider.value).toBe("45");
  });
});

/** Steps with a name each, the slider's value their place. */
const DIVISIONS = ["1/4", "1/8", "1/16"];
const writeDivision = (at: number) => DIVISIONS[at] ?? "";
const readDivision = (text: string) => {
  const at = DIVISIONS.indexOf(text.trim());
  return at < 0 ? undefined : at;
};

describe("A slider whose value reads as more than a number", () => {
  it("types in that text, which parse reads", async () => {
    const [commits, keep] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={0}
        format={writeDivision}
        label="Rate"
        max={2}
        onValueCommit={keep}
        parse={readDivision}
      />
    );
    const slider = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    await act(() => {
      key(slider, "Enter");
    });
    const input = container.querySelector(
      "[data-part=slider-field-input]"
    ) as HTMLInputElement;
    expect(input.value).toBe("1/4");
    // A number `parse` does not know is refused: it reads alone.
    fireEvent.change(input, { target: { value: "2" } });
    await act(() => {
      key(input, "Enter");
    });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(input, { target: { value: "1/16" } });
    await act(() => {
      key(input, "Enter");
    });
    expect(commits).toEqual([2]);
  });
});

describe("A decimal typed into a slider", () => {
  /** Opens the value for typing, types over it when there is a text, and takes it: the text it opened on. */
  const type = async (container: HTMLElement, text?: string) => {
    const slider = container.querySelector(
      "[data-slot=slider-thumb-input]"
    ) as HTMLInputElement;
    await act(() => {
      key(slider, "Enter");
    });
    const input = container.querySelector(
      "[data-part=slider-field-input]"
    ) as HTMLInputElement;
    const shown = input.value;
    if (text !== undefined) {
      fireEvent.change(input, { target: { value: text } });
    }
    await act(() => {
      key(input, "Enter");
    });
    return shown;
  };

  for (const [lang, opens] of [
    ["en", "1.125"],
    ["de", "1,125"],
  ] as const) {
    it(`opens and reads as a page in ${lang} writes it, 2,5 and 2.5 being the same`, () =>
      onPageIn(lang, async () => {
        const [commits, keep] = heard<number>();
        const { container } = render(
          <SliderField
            defaultValue={1.125}
            label="Gain"
            onValueCommit={keep}
            step={0.125}
          />
        );
        expect(await type(container)).toBe(opens);
        expect(commits).toEqual([]);
        await type(container, "2,5");
        await type(container, "7");
        await type(container, "2.5");
        expect(commits).toEqual([2.5, 7, 2.5]);
      }));
  }

  it("follows the locale it is given over the page's", () =>
    onPageIn("en", async () => {
      const { container } = render(
        <SliderField
          defaultValue={1.125}
          label="Gain"
          locale="de"
          step={0.125}
        />
      );
      expect(await type(container)).toBe("1,125");
    }));

  it("opens a percentage as one, and reads it back as one", async () => {
    const [commits, keep] = heard<number>();
    const { container } = render(
      <SliderField
        defaultValue={0.5}
        format={{ style: "percent" }}
        label="Mix"
        locale="en"
        max={1}
        onValueCommit={keep}
        step={0.01}
      />
    );
    expect(await type(container)).toBe("50%");
    expect(commits).toEqual([]);
    await type(container, "25");
    expect(commits).toEqual([0.25]);
  });

  it("leaves a value between two steps where it is when nothing is typed", async () => {
    const [commits, keep] = heard<number>();
    const [changes, hear] = heard<number>();
    const { container } = render(
      <SliderField
        label="Gain"
        onValueChange={hear}
        onValueCommit={keep}
        step={5}
        value={12}
      />
    );
    await type(container);
    expect(changes).toEqual([]);
    expect(commits).toEqual([]);
  });
});

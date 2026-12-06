import { afterEach, describe, expect, it } from "bun:test";
import { bindTypedValue, type TypedValue, typedValueOf } from ".";

/** A character that is no digit: what a number input refuses as it is typed. */
const NOT_A_DIGIT = /\D/;

/** Reads `2k` or `2 kHz` as 2000, as a parameter's parse does: a number, times a thousand with a k. */
const kilo = (text: string) => {
  const read = Number.parseFloat(text);
  if (!Number.isFinite(read)) {
    return;
  }
  return text.toLowerCase().includes("k") ? read * 1000 : read;
};

const cutoff = typedValueOf({
  format: { useGrouping: false },
  locale: "en",
  max: 20_000,
  min: 20,
  parse: kilo,
  unit: "Hz",
  value: 1000,
});

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  document.body.replaceChildren();
});

/** A field as ui-sdk's number input is to it: an input that refuses a letter as it is typed, and reads its text on Enter. */
function field(read: () => TypedValue | undefined = () => cutoff) {
  const host = document.createElement("div");
  const input = document.createElement("input");
  input.value = "1000";
  host.append(input);
  document.body.append(host);
  const entered: string[] = [];
  input.addEventListener("beforeinput", (event) => {
    if (NOT_A_DIGIT.test((event as InputEvent).data ?? "")) {
      event.preventDefault();
    }
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      entered.push(input.value);
    }
  });
  stops.push(bindTypedValue(host, read));
  const press = (key: string) =>
    input.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key })
    );
  const typeIn = (data: string) => {
    const event = new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      data,
      inputType: "insertText",
    });
    input.dispatchEvent(event);
    return event;
  };
  return { entered, input, press, typeIn };
}

describe("a value typed in its unit, in a parameter field", () => {
  it("says what the field takes, in its unit and as it writes numbers", () => {
    expect(cutoff.hint).toBe("Type a value from 20 Hz to 20000 Hz.");
    expect(cutoff.shown).toBe("1000");
    expect(typedValueOf({ parse: kilo, value: 0 }).hint).toBe("Type a number.");
  });

  it("lets the letters of a unit in, where the number input refuses them", () => {
    const { typeIn } = field();
    expect(typeIn("k").defaultPrevented).toBe(false);
  });

  it("writes what the parse reads as the number the input reads, before the input reads it on Enter", () => {
    const { entered, input, press } = field();
    input.value = "2.5k";
    press("Enter");
    expect(entered).toStrictEqual(["2500"]);
  });

  it("refuses text that is no value on Enter: the text stays, said refused, and the input never sees the Enter", () => {
    const { entered, input, press } = field();
    input.value = "open";
    press("Enter");
    expect(entered).toStrictEqual([]);
    expect(input.value).toBe("open");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.title).toBe("Type a value from 20 Hz to 20000 Hz.");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });

  it("puts the value back on Escape, and as the field is left with text that is no value", () => {
    const { input, press } = field();
    input.value = "open";
    press("Enter");
    press("Escape");
    expect(input.value).toBe("1000");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    input.value = "loud";
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(input.value).toBe("1000");
  });

  it("writes a value read as the field is left", () => {
    const { input } = field();
    input.value = "500 Hz";
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(input.value).toBe("500");
  });

  it("leaves the input to itself with nothing to read with", () => {
    const { entered, input, press, typeIn } = field(() => undefined);
    expect(typeIn("k").defaultPrevented).toBe(true);
    input.value = "open";
    input.title = "The app's own";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    press("Enter");
    expect(entered).toStrictEqual(["open"]);
    expect(input.title).toBe("The app's own");
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import {
  bindReset,
  bindTypedValue,
  type FieldReset,
  type TypedValue,
  typedValueOf,
} from "@/registry/primitives/typed-value.ts";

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
  host.appendChild(input);
  document.body.appendChild(host);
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

/**
 * A field as the number input draws it, its name a scrub area, holding its
 * own value as its owner would, at 100 with a default of 50, and what it
 * told: each change with its reason, and each commit.
 */
function resettable(options: Partial<FieldReset> = {}) {
  const host = document.createElement("div");
  const name = document.createElement("span");
  name.setAttribute("data-slot", "number-input-scrub-area");
  name.innerHTML = "<span>Gain</span>";
  const input = document.createElement("input");
  host.appendChild(name);
  host.appendChild(input);
  document.body.appendChild(host);
  const changes: [string, number][] = [];
  const commits: number[] = [];
  let value = options.value ?? 100;
  stops.push(
    bindReset(host, () => ({
      defaultValue: 50,
      onValueChange: (next, details) => {
        changes.push([details.reason, next]);
        if (!details.canceled) {
          value = next;
        }
      },
      onValueCommit: (next) => commits.push(next),
      ...options,
      value,
    }))
  );
  const doubleClick = (target: Element) =>
    target.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  return { changes, commits, doubleClick, input, name, value: () => value };
}

describe("a parameter field returned to its default", () => {
  it("returns on a double click on its name or its unit: one change, committed", () => {
    const { changes, commits, doubleClick, name, value } = resettable();
    doubleClick(name.firstElementChild as Element);
    expect(changes).toStrictEqual([["reset", 50]]);
    expect(commits).toStrictEqual([50]);
    expect(value()).toBe(50);
  });

  it("leaves a double click on the text to the text", () => {
    const { changes, doubleClick, input } = resettable();
    doubleClick(input);
    expect(changes).toStrictEqual([]);
  });

  it("does nothing with no default, at its default, or disabled", () => {
    const fields = [
      resettable({ defaultValue: undefined }),
      resettable({ value: 50 }),
      resettable({ disabled: true }),
    ];
    for (const { doubleClick, name } of fields) {
      doubleClick(name);
    }
    expect(fields.map(({ changes }) => changes)).toStrictEqual([[], [], []]);
  });

  it("commits nothing when the owner refuses it", () => {
    const { commits, doubleClick, name } = resettable({
      onValueChange: (_next, details) => details.cancel(),
    });
    doubleClick(name);
    expect(commits).toStrictEqual([]);
  });
});

describe("the language of a typed value", () => {
  /** A value whose own reading is not the page's: what a field must not ask it to read back. */
  const english = (text: string) => Number.parseFloat(text.replace(",", ""));

  it("is the one of the field's place on the page, where none is given", () => {
    const host = document.createElement("div");
    host.lang = "fr";
    document.body.appendChild(host);
    const options = { host, max: 5, min: 0.5, parse: english, value: 2.5 };
    expect(typedValueOf(options).shown).toBe("2,5");
    expect(typedValueOf(options).hint).toBe("Type a value from 0,5 to 5.");
    expect(typedValueOf({ ...options, locale: "en" }).shown).toBe("2.5");
  });

  it("leaves a text the person did not change to the field, unread", () => {
    const committed: number[] = [];
    const typed = typedValueOf({
      commit: (value) => committed.push(value),
      locale: "fr",
      parse: english,
      value: 1.234,
    });
    const { input, press } = field(() => typed);
    input.value = "1,234";
    press("Enter");
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(input.value).toBe("1,234");
    expect(committed).toEqual([]);
  });
});

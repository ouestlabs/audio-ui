import { describe, expect, it } from "bun:test";
import { checkPattern, checkServer, mount } from "@ui-sdk/core/testing";
import { fader } from "@/registry/primitives/fader/core.ts";

const markup =
  '<root aria-label="Level"><control><track><indicator/></track><thumb><input aria-label="Level"/></thumb></control><value/></root>';

describe("the fader primitive", () => {
  it("takes the arrows, Home, End and Page keys on its native input", async () => {
    const view = mount(fader, { defaultValue: 50, max: 100, min: 0 }, markup);
    try {
      await view.keys("Tab", "ArrowUp");
      expect(view.state.value).toBe(51);
      await view.keys("End");
      expect(view.state.value).toBe(100);
      await view.keys("Home");
      expect(view.state.value).toBe(0);
      await view.keys("PageUp");
      expect(view.state.value).toBe(10);
      // The primitive's own key handler reports "keyboard"; the input's native step would report "input-change".
      expect(view.changes.at(-1)).toMatchObject({
        key: "value",
        reason: "keyboard",
        source: "keyboard",
      });
    } finally {
      view.unmount();
    }
  });

  it("is a slider: its role, name, value and keys", async () => {
    const view = mount(fader, { defaultValue: 50, max: 100, min: 0 }, markup);
    try {
      await checkPattern(view.root, "slider");
    } finally {
      view.unmount();
    }
  });

  it("keeps the value when the app refuses a change", async () => {
    const view = mount(
      fader,
      {
        defaultValue: 50,
        max: 100,
        min: 0,
        onValueChange: (_value: number, details: { cancel: () => void }) =>
          details.cancel(),
      },
      markup
    );
    try {
      await view.keys("Tab", "ArrowUp");
      expect(view.state.value).toBe(50);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(fader, { defaultValue: 50 }, markup);
  });
});

/** A pointer event of a mouse at `clientY`, its button held but on a release, Alt or Shift held as `keys` say. */
const pointer = (
  type: string,
  clientY: number,
  keys: { altKey?: boolean; shiftKey?: boolean } = {}
) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
    clientX: 0,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
    ...keys,
  });

/** A key pressed or let go, held down with `repeat`. */
const key = (type: "keydown" | "keyup", name: string, repeat = false) =>
  new KeyboardEvent(type, {
    bubbles: true,
    cancelable: true,
    key: name,
    repeat,
  });

const wheel = (deltaY: number) =>
  new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY });

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("the fader primitive, one gesture one change", () => {
  /** A fader moved up and down, with what it told: its changes and its commits. */
  const turned = () => {
    const changes: { reason: string; value: number }[] = [];
    const commits: { reason: string; value: number }[] = [];
    const view = mount(
      fader,
      {
        defaultValue: 50,
        max: 100,
        min: 0,
        onValueChange: (value: number, { reason }: { reason: string }) =>
          changes.push({ reason, value }),
        onValueCommit: (value: number, { reason }: { reason: string }) =>
          commits.push({ reason, value }),
      },
      markup
    );
    return { changes, commits, view };
  };
  /** Presses the track at its middle, where the value is, and drags 30 px up: the track is 100 px tall, its top the max. */
  const drag = async (view: ReturnType<typeof turned>["view"]) => {
    const control = view.part("control") as HTMLElement;
    control.getBoundingClientRect = () => new DOMRect(0, 0, 20, 100);
    control.dispatchEvent(pointer("pointerdown", 50));
    document.dispatchEvent(pointer("pointermove", 20));
    await view.settle();
    return control;
  };
  const moved = 80;

  it("takes a key held as one change: its repeats move the value, its release commits once", () => {
    const { changes, commits, view } = turned();
    try {
      const input = view.part("input") as HTMLElement;
      input.dispatchEvent(key("keydown", "ArrowUp"));
      input.dispatchEvent(key("keydown", "ArrowUp", true));
      input.dispatchEvent(key("keydown", "ArrowUp", true));
      expect(changes.map((each) => each.value)).toStrictEqual([51, 52, 53]);
      expect(commits).toStrictEqual([]);
      input.dispatchEvent(key("keyup", "ArrowUp"));
      expect(commits).toStrictEqual([{ reason: "keyboard", value: 53 }]);
    } finally {
      view.unmount();
    }
  });

  it("commits what the keys changed as the focus leaves", () => {
    const { commits, view } = turned();
    try {
      const input = view.part("input") as HTMLElement;
      input.dispatchEvent(key("keydown", "ArrowDown"));
      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      expect(commits).toStrictEqual([{ reason: "keyboard", value: 49 }]);
    } finally {
      view.unmount();
    }
  });

  it("takes a run of the wheel as one change, committed once it rests", async () => {
    const { changes, commits, view } = turned();
    try {
      const control = view.part("control") as HTMLElement;
      control.dispatchEvent(wheel(-1));
      control.dispatchEvent(wheel(-1));
      control.dispatchEvent(wheel(-1));
      control.dispatchEvent(wheel(-1));
      expect(changes.map((each) => each.value)).toStrictEqual([51, 52, 53, 54]);
      expect(commits).toStrictEqual([]);
      await wait(350);
      expect(commits).toStrictEqual([{ reason: "wheel", value: 54 }]);
    } finally {
      view.unmount();
    }
  });

  it("ends a run of the wheel at a press, before the press's own change", async () => {
    const { commits, view } = turned();
    try {
      const control = view.part("control") as HTMLElement;
      control.dispatchEvent(wheel(-1));
      await drag(view);
      expect(commits).toStrictEqual([{ reason: "wheel", value: 51 }]);
    } finally {
      view.unmount();
    }
  });

  it("gives a drag up on Escape: the value back, told as a cancel, nothing committed", async () => {
    const { changes, commits, view } = turned();
    try {
      const control = await drag(view);
      expect(view.state.value).toBe(moved);
      expect(control.hasAttribute("data-dragging")).toBe(true);
      document.dispatchEvent(key("keydown", "Escape"));
      expect(view.state.value).toBe(50);
      expect(changes).toStrictEqual([
        { reason: "drag", value: moved },
        { reason: "cancel", value: 50 },
      ]);
      expect(commits).toStrictEqual([]);
      await view.settle();
      expect(control.hasAttribute("data-dragging")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("gives a drag up on a pointercancel", async () => {
    const { changes, commits, view } = turned();
    try {
      await drag(view);
      document.dispatchEvent(pointer("pointercancel", 20));
      expect(view.state.value).toBe(50);
      expect(changes.at(-1)).toStrictEqual({ reason: "cancel", value: 50 });
      expect(commits).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("gives a drag up as it goes in the middle of one", async () => {
    const { changes, commits, view } = turned();
    await drag(view);
    view.unmount();
    expect(changes.at(-1)).toStrictEqual({ reason: "cancel", value: 50 });
    expect(commits).toStrictEqual([]);
  });

  it("commits a drag let go, once", async () => {
    const { commits, view } = turned();
    try {
      await drag(view);
      document.dispatchEvent(pointer("pointerup", 20));
      expect(commits).toStrictEqual([{ reason: "drag", value: moved }]);
    } finally {
      view.unmount();
    }
  });
});

describe("the fader primitive, a value typed in its unit", () => {
  /** Reads `2k` or `2 kHz` as 2000, as a parameter's parse does: a number, times a thousand with a k. */
  const kilo = (text: string) => {
    const read = Number.parseFloat(text);
    if (!Number.isFinite(read)) {
      return;
    }
    return text.toLowerCase().includes("k") ? read * 1000 : read;
  };
  /** An editable fader from 20 to 20,000, its readout opened with a double click, and what it told. */
  const opened = (parse?: (text: string) => number | undefined) => {
    const changes: { reason: string; value: number }[] = [];
    const commits: { reason: string; value: number }[] = [];
    const view = mount(
      fader,
      {
        defaultValue: 1000,
        editable: true,
        max: 20_000,
        min: 20,
        onValueChange: (value: number, { reason }: { reason: string }) =>
          changes.push({ reason, value }),
        onValueCommit: (value: number, { reason }: { reason: string }) =>
          commits.push({ reason, value }),
        parse,
      },
      '<root aria-label="Cutoff"><control><track><indicator/></track><thumb><input aria-label="Cutoff"/></thumb></control><value><value-input/></value></root>'
    );
    view
      .part("value")
      ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    const field = view.part("value-input") as HTMLInputElement;
    /** Types `text` in the readout, then presses Enter or leaves it. */
    const type = (text: string, end: "enter" | "leave" = "enter") => {
      field.value = text;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(
        end === "enter"
          ? key("keydown", "Enter")
          : new FocusEvent("focusout", { bubbles: true })
      );
    };
    return { changes, commits, field, type, view };
  };

  it("reads what is typed with the parse it is given: one change, committed", () => {
    const { changes, commits, type, view } = opened(kilo);
    try {
      expect(view.state.editing).toBe("value");
      type("2 kHz");
      expect(view.state.value).toBe(2000);
      expect(view.state.editing).toBeNull();
      expect(changes).toStrictEqual([{ reason: "input-change", value: 2000 }]);
      expect(commits).toStrictEqual([{ reason: "input-change", value: 2000 }]);
    } finally {
      view.unmount();
    }
  });

  it("holds what the parse reads to the range", () => {
    const { type, view } = opened(kilo);
    try {
      type("50k");
      expect(view.state.value).toBe(20_000);
    } finally {
      view.unmount();
    }
  });

  it("commits what is typed as the readout is left", () => {
    const { commits, type, view } = opened(kilo);
    try {
      type("500", "leave");
      expect(view.state.editing).toBeNull();
      expect(commits).toStrictEqual([{ reason: "input-change", value: 500 }]);
    } finally {
      view.unmount();
    }
  });

  it("with no parse, takes a number and refuses a unit it cannot read", () => {
    const { type, view } = opened();
    try {
      type("2 kHz");
      expect(view.state.value).toBe(1000);
      expect(view.state.editing).toBe("value");
      type("440");
      expect(view.state.value).toBe(440);
    } finally {
      view.unmount();
    }
  });

  it("refuses text that is no value: the readout stays open, said refused with what it takes, the value kept", () => {
    const { changes, commits, field, type, view } = opened(kilo);
    try {
      type("open");
      expect(view.state.value).toBe(1000);
      expect(view.state.editing).toBe("value");
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(field.title).toBe("Type a value from 20 to 20,000.");
      expect(view.announced).toStrictEqual(["Type a value from 20 to 20,000."]);
      expect(changes).toStrictEqual([]);
      expect(commits).toStrictEqual([]);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      expect(field.hasAttribute("aria-invalid")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("closes on the value as it was when left with text that is no value", () => {
    const { changes, commits, field, type, view } = opened(kilo);
    try {
      type("open", "leave");
      expect(view.state.value).toBe(1000);
      expect(view.state.editing).toBeNull();
      expect(field.hasAttribute("aria-invalid")).toBe(false);
      expect(view.announced).toStrictEqual([]);
      expect(changes).toStrictEqual([]);
      expect(commits).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });
});

describe("the fader primitive, reset and finer", () => {
  /** A fader from 0 to 100 held at 50 by the app, its default 30, its track 100 px tall, with what it told. */
  const held = (value?: number) => {
    const changes: { reason: string; value: number }[] = [];
    const commits: { reason: string; value: number }[] = [];
    const view = mount(
      fader,
      {
        defaultValue: 30,
        max: 100,
        min: 0,
        onValueChange: (next: number, { reason }: { reason: string }) =>
          changes.push({ reason, value: next }),
        onValueCommit: (next: number, { reason }: { reason: string }) =>
          commits.push({ reason, value: next }),
        value,
      },
      markup
    );
    const control = view.part("control") as HTMLElement;
    control.getBoundingClientRect = () => new DOMRect(0, 0, 20, 100);
    return { changes, commits, control, view };
  };
  const once = [{ reason: "reset", value: 30 }];

  it("returns to its default on a double click, Alt and a press, Delete or Backspace: each one change, committed", () => {
    const gestures = {
      "a double click": (control: HTMLElement) =>
        control.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })),
      "Alt and a press": (control: HTMLElement) =>
        control.dispatchEvent(pointer("pointerdown", 70, { altKey: true })),
      Backspace: (control: HTMLElement) =>
        control.dispatchEvent(key("keydown", "Backspace")),
      Delete: (control: HTMLElement) =>
        control.dispatchEvent(key("keydown", "Delete")),
    };
    for (const [name, gesture] of Object.entries(gestures)) {
      const { changes, commits, control, view } = held(50);
      try {
        gesture(control);
        expect({ changes, commits, name }).toStrictEqual({
          changes: once,
          commits: once,
          name,
        });
      } finally {
        view.unmount();
      }
    }
  });

  it("moves a quarter as far with Shift held through a drag, and on at full speed once it is let go, the thumb behind the pointer", async () => {
    const { changes, commits, control, view } = held();
    try {
      // Pressed where it is, at 30: 40 px up with Shift is 10 px of travel, 10 px more without is 10 px.
      control.dispatchEvent(pointer("pointerdown", 70));
      document.dispatchEvent(pointer("pointermove", 30, { shiftKey: true }));
      await view.settle();
      document.dispatchEvent(pointer("pointermove", 20));
      await view.settle();
      document.dispatchEvent(pointer("pointerup", 20));
      expect(changes).toStrictEqual([
        { reason: "drag", value: 40 },
        { reason: "drag", value: 50 },
      ]);
      expect(commits).toStrictEqual([{ reason: "drag", value: 50 }]);
    } finally {
      view.unmount();
    }
  });
});

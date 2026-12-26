import {
  afterEach,
  beforeEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { matchesShortcut } from "@ui-sdk/core";
import { act } from "react";
import { ScriptSound } from "@/engine/sound";
import { linkOfScript } from "@/registry/lib/editing/audio-editor-sound";
import { key, mockRect, pointer } from "../primitives/helpers.ts";
import { dragAlong, settled } from "./drag-row.ts";

// The editor draws shadcn's icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

// Imported once its modules are replaced.
const { default: BlockAudioEditor } = await import(
  "@/registry/bases/components/audio-editor/react/block-audio-editor"
);

// happy-dom lays nothing out: nothing is under a pointer for a drag's scroll to find.
document.elementsFromPoint = () => [];

const SCRIPT = `audio('chime.wav')
  .gain(-3)
  .highpass(80)
  .fade(0.5, 0.5)
  .normalize(-1)`;

/** Longer than a setting dragged pauses before its sound is made. */
const PAUSE = 400;

/** The key held with Z to undo, as the platform has it. */
const MOD = matchesShortcut(
  new KeyboardEvent("keydown", { key: "z", metaKey: true }),
  "mod+z"
)
  ? { metaKey: true }
  : { ctrlKey: true };

/** The editor on a sound with `script`'s steps, opened as a link opens it, and what a hand does to them. */
async function edited(script = SCRIPT) {
  window.location.hash = await linkOfScript(script);
  const { container } = render(<BlockAudioEditor />);
  const pills = () => [
    ...container.querySelectorAll<HTMLElement>('[data-part="chain-step"]'),
  ];
  await waitFor(() => expect(pills().length).toBeGreaterThan(0));
  await settled();
  const pill = (name: string) =>
    pills().find((each) =>
      each.getAttribute("aria-label")?.startsWith(name)
    ) as HTMLElement;
  /** The settings open. */
  const popup = () =>
    [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
      (each) => each.querySelector("code") && !each.hidden
    );
  /** A press, as the browser sends it: the pointer, then the click. */
  const click = async (target: HTMLElement) => {
    act(() => {
      pointer(target, "pointerdown", { isPrimary: true, pointerId: 1 });
      target.focus();
      pointer(target, "pointerup", { isPrimary: true, pointerId: 1 });
      target.click();
    });
    await settled();
  };
  return {
    click,
    /** Takes the step `name` along the row to where the step `to` stands, and lets it go there. */
    drag: (name: string, to: string) =>
      dragAlong(pills(), pill(name), pill(to)),
    names: () => pills().map((each) => each.getAttribute("aria-label")),
    open: () => popup()?.querySelector("code")?.textContent ?? null,
    pill,
    popup,
    /** A key pressed on the element that has the focus, a click with it where it is a button's Enter. */
    press: async (name: string, init: KeyboardEventInit = {}) => {
      const target = document.activeElement as HTMLElement;
      act(() => {
        const event = key(target, name, init);
        if (
          name === "Enter" &&
          target.tagName === "BUTTON" &&
          !event.defaultPrevented
        ) {
          target.click();
        }
        target.dispatchEvent(
          new KeyboardEvent("keyup", { bubbles: true, key: name })
        );
      });
      await settled();
    },
    /** The slider of the settings open, held by the pointer: moved, let go. */
    slider: () => {
      const control = popup()?.querySelector<HTMLElement>(
        '[data-slot="slider-control"]'
      ) as HTMLElement;
      const track = control.querySelector<HTMLElement>(
        '[data-slot="slider-track"]'
      ) as HTMLElement;
      mockRect(track, { bottom: 10, height: 10, right: 100, width: 100 });
      const send = async (
        type: "pointerdown" | "pointermove" | "pointerup",
        x: number
      ) => {
        act(() =>
          pointer(control, type, {
            buttons: type === "pointerup" ? 0 : 1,
            clientX: x,
            clientY: 5,
            isPrimary: true,
            pointerId: 1,
            pointerType: "mouse",
          })
        );
        await settled();
      };
      return {
        hold: (x: number) => send("pointerdown", x),
        release: (x: number) => send("pointerup", x),
        to: (x: number) => send("pointermove", x),
      };
    },
    /** The switch `name` of the settings open. */
    switchOf: (name: string) =>
      [...(popup()?.querySelectorAll<HTMLElement>("label") ?? [])]
        .find((each) => each.textContent?.includes(name))
        ?.querySelector<HTMLElement>('[role="switch"]') as HTMLElement,
  };
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  window.location.hash = "";
});

describe("the steps of the audio editor", () => {
  test("a step dragged, Enter on another opens its settings at once", async () => {
    const editor = await edited();
    await editor.drag("Gain", "Fade");
    expect(editor.names()).toEqual([
      "Highpass 80Hz",
      "Fade 0.5s, 0.5s",
      "Gain −3dB",
      "Normalize −1dB",
    ]);
    expect(editor.open()).toBeNull();
    act(() => editor.pill("Highpass").focus());
    await editor.press("Enter");
    expect(editor.open()).toBe(".highpass(80)");
  });

  test("a step dropped has the keys: Delete takes it away, not the one in its place", async () => {
    const editor = await edited();
    await editor.drag("Gain", "Fade");
    expect(document.activeElement).toBe(editor.pill("Gain"));
    await editor.press("Delete");
    expect(editor.names()).toEqual([
      "Highpass 80Hz",
      "Fade 0.5s, 0.5s",
      "Normalize −1dB",
    ]);
  });

  test("a step carried away closes its settings", async () => {
    const editor = await edited();
    await editor.click(editor.pill("Fade"));
    expect(editor.open()).toBe(".fade(0.5, 0.5)");
    await editor.drag("Fade", "Fade");
    expect(editor.open()).toBeNull();
  });

  test("the settings open stay those of their step when one comes back before it", async () => {
    const editor = await edited();
    act(() => editor.pill("Highpass").focus());
    await editor.press("Delete");
    await editor.click(editor.pill("Fade"));
    const popup = editor.popup();
    expect(editor.open()).toBe(".fade(0.5, 0.5)");
    await editor.press("z", MOD);
    expect(editor.names()).toContain("Highpass 80Hz");
    expect(editor.open()).toBe(".fade(0.5, 0.5)");
    // The same popup, beside its step where it is now: none closed for another to open.
    expect(editor.popup()).toBe(popup);
    expect(editor.pill("Fade").getAttribute("aria-expanded")).toBe("true");
  });

  test("the settings of a step that goes away close, and stay closed when one takes its place", async () => {
    const editor = await edited(
      "audio('chime.wav')\n  .gain(-3)\n  .highpass(80)"
    );
    act(() => editor.pill("Highpass").focus());
    await editor.press("Delete");
    await editor.press("z", MOD);
    await editor.click(editor.pill("Highpass"));
    expect(editor.open()).toBe(".highpass(80)");
    await editor.press("z", { ...MOD, shiftKey: true });
    expect(editor.names()).toEqual(["Gain −3dB"]);
    expect(editor.open()).toBeNull();
    await editor.press("z", MOD);
    expect(editor.names()).toEqual(["Gain −3dB", "Highpass 80Hz"]);
    expect(editor.open()).toBeNull();
  });
});

describe("the line of the steps heard", () => {
  /** The line taken from after the last step to before the third, and held there: 100 px a step. */
  const held = async () => {
    const editor = await edited();
    const line = document.querySelector<HTMLElement>(
      '[data-part="chain-heard"]'
    ) as HTMLElement;
    const pills = editor.names().length;
    for (const [index, pill] of document
      .querySelectorAll<HTMLElement>('[data-part="chain-step"]')
      .entries()) {
      Object.defineProperty(pill, "offsetLeft", { value: index * 100 });
      Object.defineProperty(pill, "offsetWidth", { value: 100 });
    }
    const send = (type: string, clientX: number) =>
      act(() => {
        line.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            clientX,
            isPrimary: true,
            pointerId: 1,
          })
        );
      });
    send("pointerdown", pills * 100);
    send("pointermove", 200);
    await settled();
    return {
      editor,
      /** The steps after the line, drawn as not heard. */
      dimmed: () =>
        editor.names().filter((name) => name?.endsWith(", not heard")).length,
      heard: () => line.getAttribute("aria-valuenow"),
      left: () => line.parentElement?.style.left,
      send,
    };
  };

  test("dragged, is where it is let go", async () => {
    const { dimmed, heard, send } = await held();
    expect([heard(), dimmed()]).toEqual(["4", 2]);
    send("pointerup", 200);
    await settled();
    expect([heard(), dimmed()]).toEqual(["2", 2]);
  });

  test("given up by Escape, is back as it was, whatever the pointer does then", async () => {
    const { dimmed, editor, heard, left, send } = await held();
    await editor.press("Escape");
    expect([heard(), dimmed(), left()]).toEqual(["4", 0, "400px"]);
    send("pointermove", 100);
    send("pointerup", 100);
    await settled();
    expect([heard(), dimmed(), left()]).toEqual(["4", 0, "400px"]);
  });

  test("taken by the browser, is back as it was", async () => {
    const { dimmed, heard, left, send } = await held();
    send("pointercancel", 0);
    await settled();
    expect([heard(), dimmed(), left()]).toEqual(["4", 0, "400px"]);
  });
});

describe("a setting of a step", () => {
  /** Turns two steps off, each an edit of its own, then takes the last back: what is left. */
  const bypassedThenUndone = async (
    editor: Awaited<ReturnType<typeof edited>>
  ) => {
    await editor.press("Escape");
    for (const name of ["Fade", "Normalize"]) {
      act(() => editor.pill(name).focus());
      // biome-ignore lint/performance/noAwaitInLoops: one key after the other
      await editor.press("b");
    }
    await editor.press("z", MOD);
    return editor.names();
  };

  test("dragged is one step of undo", async () => {
    const editor = await edited();
    await editor.click(editor.pill("Gain"));
    const slider = editor.slider();
    await slider.hold(50);
    await slider.to(60);
    await slider.to(70);
    await slider.release(70);
    const [set] = editor.names();
    expect(set).not.toBe("Gain −3dB");
    await editor.press("z", MOD);
    expect(editor.names()[0]).toBe("Gain −3dB");
    await editor.press("z", { ...MOD, shiftKey: true });
    expect(editor.names()[0]).toBe(set);
  });

  test("given up by Escape is back as it was, and the next edits are each a step", async () => {
    const editor = await edited();
    await editor.click(editor.pill("Gain"));
    const slider = editor.slider();
    await slider.hold(50);
    await slider.to(70);
    expect(editor.names()[0]).not.toBe("Gain −3dB");
    await editor.press("Escape");
    expect(editor.names()[0]).toBe("Gain −3dB");
    await slider.release(70);
    expect(editor.names()[0]).toBe("Gain −3dB");
    expect(await bypassedThenUndone(editor)).toEqual([
      "Gain −3dB",
      "Highpass 80Hz",
      "Fade 0.5s, 0.5s, bypassed",
      "Normalize −1dB",
    ]);
  });

  test("brought back to where it began is no step, and the next edits are each one", async () => {
    const editor = await edited();
    await editor.click(editor.pill("Gain"));
    const slider = editor.slider();
    await slider.hold(50);
    await slider.release(50);
    const [set] = editor.names();
    await slider.hold(50);
    await slider.to(70);
    await slider.to(50);
    await slider.release(50);
    expect(editor.names()[0]).toBe(set);
    expect(await bypassedThenUndone(editor)).toEqual([
      set,
      "Highpass 80Hz",
      "Fade 0.5s, 0.5s, bypassed",
      "Normalize −1dB",
    ]);
    await editor.press("z", MOD);
    // The setting itself is the step before: the turn that came to nothing made none.
    await editor.press("z", MOD);
    expect(editor.names()[0]).toBe("Gain −3dB");
  });

  test("goes to its next value with an arrow, and says it", async () => {
    const editor = await edited(
      "audio('chime.wav')\n  .gain(-2.4)\n  .highpass(101)\n  .azimuth(1.998)"
    );
    /** The setting of the step `name`, what it says and what the step reads after each key. */
    const pressed = async (
      name: string,
      keys: [string, KeyboardEventInit?][]
    ) => {
      await editor.click(editor.pill(name));
      const input = editor
        .popup()
        ?.querySelector<HTMLElement>('input[type="range"]') as HTMLElement;
      act(() => input.focus());
      const read = [input.getAttribute("aria-valuetext")];
      for (const [each, init] of keys) {
        // biome-ignore lint/performance/noAwaitInLoops: one key after the other
        await editor.press(each, init);
        read.push(input.getAttribute("aria-valuetext"));
      }
      const call = editor.open();
      await editor.press("Escape");
      return [...read, call];
    };
    expect(
      await pressed("Gain", [["ArrowRight"], ["ArrowUp"], ["ArrowLeft"]])
    ).toEqual(["−2.4dB", "−2.3dB", "−2.2dB", "−2.3dB", ".gain(-2.3)"]);
    expect(
      await pressed("Highpass", [
        ["ArrowRight"],
        ["ArrowLeft"],
        ["ArrowLeft"],
        ["ArrowLeft"],
      ])
    ).toEqual([
      "101Hz",
      "102Hz",
      "101Hz",
      "100Hz",
      "99.9Hz",
      ".highpass(99.9, 2)",
    ]);
    // Finer than the slider's places: the last value is reached, and the end's keys still go to the end.
    expect(
      (await pressed("Azimuth", [["ArrowRight"], ["ArrowRight"]])).at(-1)
    ).toBe(".azimuth(2)");
    expect(
      (await pressed("Azimuth", [["ArrowLeft"], ["ArrowLeft"], ["End"]])).at(-1)
    ).toBe(".azimuth(2)");
    expect(
      (await pressed("Azimuth", [["ArrowLeft", { shiftKey: true }]])).at(-1)
    ).toBe(".azimuth(1.6)");
  });

  test("typed, takes the value written, and opens on its own", async () => {
    const editor = await edited(
      "audio('chime.wav')\n  .gain(-3)\n  .highpass(80)\n  .azimuth(2)"
    );
    /** Types `text` in the setting of the step `name`: what it opened on, and what the step reads then. */
    const typed = async (name: string, text: string) => {
      await editor.click(editor.pill(name));
      const popup = editor.popup() as HTMLElement;
      act(() =>
        popup.querySelector<HTMLElement>('input[type="range"]')?.focus()
      );
      await editor.press("Enter");
      const input = popup.querySelector<HTMLInputElement>(
        '[data-part="slider-field-input"]'
      ) as HTMLInputElement;
      const opened = input.value;
      fireEvent.change(input, { target: { value: text } });
      await editor.press("Enter");
      const call = editor.open();
      await editor.press("Escape");
      await editor.press("Escape");
      return [opened, call];
    };
    expect(await typed("Gain", "-6")).toEqual(["−3dB", ".gain(-6)"]);
    await editor.press("z", MOD);
    expect(editor.names()[0]).toBe("Gain −3dB");
    expect(await typed("Gain", "loud")).toEqual(["−3dB", ".gain(-3)"]);
    expect(await typed("Highpass", "1.2k")).toEqual([
      "80Hz",
      ".highpass(1200, 2)",
    ]);
    expect(await typed("Highpass", "100 Hz")).toEqual([
      "1.2kHz",
      ".highpass(100, 2)",
    ]);
    // At the slider's own place, finer than it holds.
    expect(await typed("Azimuth", "1.999")).toEqual(["2ms", ".azimuth(1.999)"]);
  });

  test("given up, the sound is made again as it was; of a step not heard, it is not", async () => {
    const editor = await edited();
    const made: string[] = [];
    const run = spyOn(ScriptSound.prototype, "run").mockImplementation(
      function (this: ScriptSound) {
        made.push(this.script);
        return Promise.resolve(null);
      }
    );
    await editor.click(editor.pill("Gain"));
    const gain = editor.slider();
    await gain.hold(50);
    await gain.to(70);
    await editor.press("Escape");
    await gain.release(70);
    await settled(PAUSE);
    expect(made.at(-1)).toContain(".gain(-3)");
    // Heard up to it, those after it are not.
    await editor.click(editor.switchOf("Heard up to here"));
    await editor.press("Escape");
    made.length = 0;
    await editor.click(editor.pill("Fade"));
    const fade = editor.slider();
    await fade.hold(50);
    await fade.to(70);
    await fade.release(70);
    await settled(PAUSE);
    expect(editor.names()[2]).not.toBe("Fade 0.5s, 0.5s");
    expect(made).toEqual([]);
    run.mockRestore();
  });
});

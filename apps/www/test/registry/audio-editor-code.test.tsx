import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { EditorView } from "@codemirror/view";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { act } from "react";
import { linkOfScript } from "@/registry/lib/editing/audio-editor-sound";
import { mockRect } from "../primitives/helpers.ts";
import { settled } from "./drag-row.ts";

// The editor draws shadcn's icons through the registry, which a test has no bundler for.
mock.module("@/components/icon-placeholder", () => ({
  IconPlaceholder: () => null,
}));
mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));
/** What the code waits for as it loads: over at once, unless a test holds or refuses it. */
let loading = () => Promise.resolve();
const engine = { ...(await import("@/engine/sound")) };
mock.module("@/engine/sound", () => ({
  ...engine,
  soundCalls: async () => {
    await loading();
    return engine.soundCalls();
  },
}));

// Imported once its modules are replaced.
const { default: BlockAudioEditor } = await import(
  "@/registry/bases/components/audio-editor/react/block-audio-editor"
);

// CodeMirror and audio.js's calls take a while the first time: read here, not in a test's time.
await Promise.all([
  import("@/registry/lib/editing/script-editor"),
  engine.soundCalls(),
]);

const LINES = ["audio('chime.wav')", "  .gain(-3)", "  .fade(0.5, 0.5)"];
const LINE = 20;

/** The editor with its code shown, its lines one under the other. */
async function coded() {
  window.location.hash = await linkOfScript(LINES.join("\n"));
  const { container } = render(<BlockAudioEditor />);
  const find = (selector: string) =>
    container.querySelector(selector) as HTMLElement;
  await waitFor(() => expect(find('[data-part="chain-step"]')).toBeTruthy());
  await settled();
  act(() => find('button[aria-label="Code"]').click());
  const code = await waitFor(() => {
    const shown = find('[data-part="code-panel"] [aria-label="Script"]');
    expect(shown.querySelectorAll("[data-from]")).toHaveLength(LINES.length);
    return shown;
  });
  for (const [index, line] of [
    ...code.querySelectorAll<HTMLElement>("[data-from]"),
  ].entries()) {
    mockRect(line, {
      bottom: (index + 1) * LINE,
      height: LINE,
      top: index * LINE,
    });
  }
  /** What the pointer does past the end of the line `line`: whether the page let it be. */
  const send = (
    type: "mousedown" | "pointercancel" | "pointerdown" | "pointerup",
    line: number,
    pointerType = "mouse"
  ) => {
    const at = {
      bubbles: true,
      cancelable: true,
      clientX: 200,
      clientY: (line + 0.5) * LINE,
    };
    let left = true;
    act(() => {
      left = code.dispatchEvent(
        type === "mousedown"
          ? new MouseEvent(type, at)
          : new PointerEvent(type, { ...at, isPrimary: true, pointerType })
      );
    });
    return left;
  };
  return {
    code,
    /** Whether CodeMirror holds the code. */
    loaded: () => find('[data-part="code-panel"] .cm-editor') !== null,
    /** The pointer comes over it. */
    over: async () => {
      act(() => {
        fireEvent.pointerEnter(code);
      });
      await settled(30);
    },
    /** A press past the end of the line `line`, as a browser sends it: the mouse's own unless the pointer's was taken, then the focus unless that was. */
    press: async (line: number, pointerType = "mouse") => {
      const left = send("pointerdown", line, pointerType);
      send("pointerup", line, pointerType);
      if (left && send("mousedown", line)) {
        act(() => code.focus());
      }
      await settled(30);
    },
    send,
    step: find('[data-part="chain-step"]'),
    /** Where what is typed goes in the script: `null` while the keys are elsewhere. */
    typing: () => {
      const { activeElement } = document;
      return activeElement?.closest(".cm-editor")
        ? EditorView.findFromDOM(activeElement as HTMLElement)?.state.selection
            .main.head
        : null;
    },
  };
}

/** Where the line `line` ends in the script. */
const endOf = (line: number) => LINES.slice(0, line + 1).join("\n").length;

/** Holds what the code loads, until the function returned lets it come. */
function held() {
  const { promise, resolve } = Promise.withResolvers<void>();
  loading = () => promise;
  return async () => {
    resolve();
    await settled(30);
  };
}

/** The window is left, or come back to: what has the keys in the page stays the one that has them. */
function windowed(there: boolean) {
  document.hasFocus = () => there;
  act(() => {
    document.activeElement?.dispatchEvent(
      new FocusEvent(there ? "focusin" : "focusout", { bubbles: true })
    );
  });
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  Reflect.deleteProperty(document, "hasFocus");
  loading = () => Promise.resolve();
  cleanup();
  window.location.hash = "";
});

describe("the code of the audio editor", () => {
  test("is there to type in once the pointer is over it, the keys left where they are", async () => {
    const { loaded, over, typing } = await coded();
    expect(loaded()).toBe(false);
    await over();
    expect(loaded()).toBe(true);
    expect(typing()).toBeNull();
  });

  test("pressed, has the caret where it was, the last place pressed while it loads", async () => {
    const { code, loaded, press, typing } = await coded();
    const come = held();
    await press(0);
    await press(1);
    expect(loaded()).toBe(false);
    await come();
    expect(code.isConnected).toBe(true);
    expect(typing()).toBe(endOf(1));
  });

  test("reached with Tab, has the caret at its start", async () => {
    const { code, typing } = await coded();
    act(() => code.focus());
    await settled(30);
    expect(typing()).toBe(0);
  });

  test("whose file did not load is asked for again under the pointer", async () => {
    const { loaded, over } = await coded();
    loading = () => Promise.reject(new Error("offline"));
    await over();
    expect(loaded()).toBe(false);
    loading = () => Promise.resolve();
    await over();
    expect(loaded()).toBe(true);
  });

  test("whose file did not load is asked for again by a press, the caret where it is", async () => {
    const { loaded, press, typing } = await coded();
    loading = () => Promise.reject(new Error("offline"));
    await press(1);
    expect(loaded()).toBe(false);
    loading = () => Promise.resolve();
    await press(2);
    expect(typing()).toBe(endOf(2));
  });

  test("whose file did not load is asked for again with Tab", async () => {
    const { code, step, typing } = await coded();
    loading = () => Promise.reject(new Error("offline"));
    act(() => code.focus());
    await settled(30);
    loading = () => Promise.resolve();
    act(() => step.focus());
    act(() => code.focus());
    await settled(30);
    expect(typing()).toBe(0);
  });

  test("pressed, then left for a step while it loads, leaves the keys to the step", async () => {
    const { loaded, press, step, typing } = await coded();
    const come = held();
    await press(1);
    act(() => step.focus());
    await come();
    expect(loaded()).toBe(true);
    expect(typing()).toBeNull();
    expect(document.activeElement).toBe(step);
  });

  test("pressed, then the window left and come back to while it loads, has the caret where it was", async () => {
    const { press, typing } = await coded();
    const come = held();
    await press(1);
    windowed(false);
    windowed(true);
    await come();
    expect(typing()).toBe(endOf(1));
  });

  test("pressed, then loaded in a window left, has the keys on the way back", async () => {
    const { code, loaded, press, typing } = await coded();
    const come = held();
    await press(1);
    windowed(false);
    await come();
    expect(loaded()).toBe(true);
    // Taken now, they would be taken from where the window's went.
    expect(document.activeElement).toBe(code);
    windowed(true);
    expect(typing()).toBe(endOf(1));
  });

  test("under a finger that scrolls the page, leaves the keys where they are", async () => {
    const { loaded, over, send, step, typing } = await coded();
    act(() => step.focus());
    const come = held();
    await over();
    send("pointerdown", 1, "touch");
    send("pointercancel", 1, "touch");
    await come();
    expect(loaded()).toBe(true);
    expect(typing()).toBeNull();
    expect(document.activeElement).toBe(step);
  });

  test("tapped with a finger, has the caret where it was", async () => {
    const { press, typing } = await coded();
    const come = held();
    await press(2, "touch");
    await come();
    expect(typing()).toBe(endOf(2));
  });
});

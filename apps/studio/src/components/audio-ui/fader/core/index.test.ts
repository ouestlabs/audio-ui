import { describe, expect, it } from "bun:test";
import { checkPattern, checkServer, mount } from "@ui-sdk/core/testing";
import { fader } from ".";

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

/** A pointer event of a mouse at `clientY`, its button held but on a release. */
const pointer = (type: string, clientY: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
    clientX: 0,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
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

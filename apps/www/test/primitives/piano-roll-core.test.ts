import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { type Note, pianoRoll } from "@/registry/primitives/piano-roll/core.ts";
import { createSource } from "@/registry/primitives/primitive";

const notes = (): Note[] => [
  { id: "a", length: 1, pitch: 60, start: 0, velocity: 0.8 },
  { id: "b", length: 1, pitch: 64, start: 2, velocity: 0.6 },
];

const markup = '<root aria-label="Melody"><grid aria-label="Notes"/></root>';

type Details = { cancel: () => void; reason: string };

const press = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key, ...init });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

/** A roll of eight units with two notes, and what it reports. */
function roll(options: Record<string, unknown> = {}) {
  const changes: { reason: string; value: Note[] }[] = [];
  const commits: { reason: string; value: Note[] }[] = [];
  const selections: { ids: readonly (number | string)[]; reason: string }[] =
    [];
  const view = mount(
    pianoRoll,
    {
      defaultValue: notes(),
      duration: 8,
      maxPitch: 72,
      minPitch: 48,
      onSelectionChange: (
        ids: readonly (number | string)[],
        details: Details
      ) => {
        selections.push({ ids, reason: details.reason });
      },
      onValueChange: (value: Note[], details: Details) => {
        changes.push({ reason: details.reason, value });
      },
      onValueCommit: (value: Note[], details: { reason: string }) => {
        commits.push({ reason: details.reason, value });
      },
      step: 0.25,
      ...options,
    },
    markup
  );
  const { controller } = view.api;
  const held = () => view.state.view.notes;
  const select = (...ids: string[]) =>
    controller.setOptions({
      ...controller.getSnapshot(),
      selection: ids,
    } as never);
  return { changes, commits, controller, held, select, selections, view };
}

const byId = (list: readonly Note[], id: string) =>
  list.find((each) => each.id === id);

describe("the piano roll primitive", () => {
  it("follows a zoom held outside only while its root is in the page: one never shown, as a render thrown away makes, keeps no listener", () => {
    const held = createSource<number | null>(50);
    let watchers = 0;
    const counted = {
      getSnapshot: held.getSnapshot,
      subscribe: (listener: () => void) => {
        watchers += 1;
        const stop = held.subscribe(listener);
        return () => {
          watchers -= 1;
          stop();
        };
      },
    };
    const made = pianoRoll({
      duration: 8,
      id: "never-shown",
      zoomSource: counted,
    });
    expect(watchers).toBe(0);
    expect(made.get().zoom).toBe(50);
    const { view } = roll({ zoomSource: counted });
    expect(watchers).toBe(1);
    held.set(100);
    expect(view.state.zoom).toBe(100);
    view.unmount();
    expect(watchers).toBe(0);
  });

  it("holds the notes it is given, in the order they play", () => {
    const { held, view } = roll();
    try {
      expect(held().map((each) => each.id)).toStrictEqual(["a", "b"]);
      expect(view.state.view.rows.pitches[0]).toBe(72);
      expect(view.state.view.rows.pitches.at(-1)).toBe(48);
    } finally {
      view.unmount();
    }
  });

  it("moves a note by a step with the arrows, and says it was the keyboard", () => {
    const { changes, commits, controller, held, view } = roll();
    try {
      expect(controller.keyNote("a", press("ArrowRight"))).toBe(true);
      expect(byId(held(), "a")?.start).toBe(0.25);
      expect(changes.at(-1)?.reason).toBe("keyboard");
      expect(commits.at(-1)?.reason).toBe("keyboard");
      controller.keyNote("a", press("ArrowUp"));
      expect(byId(held(), "a")?.pitch).toBe(61);
      controller.keyNote("a", press("ArrowUp", { shiftKey: true }));
      expect(byId(held(), "a")?.pitch).toBe(72);
    } finally {
      view.unmount();
    }
  });

  it("lengthens a note with Shift and Right, and shortens it with Shift and Left", () => {
    const { controller, held, view } = roll();
    try {
      controller.keyNote("a", press("ArrowRight", { shiftKey: true }));
      expect(byId(held(), "a")?.length).toBe(1.25);
      controller.keyNote("a", press("ArrowLeft", { shiftKey: true }));
      controller.keyNote("a", press("ArrowLeft", { shiftKey: true }));
      expect(byId(held(), "a")?.length).toBe(0.75);
    } finally {
      view.unmount();
    }
  });

  it("keeps a note on the roll when a key would take it off", () => {
    const { controller, held, view } = roll();
    try {
      controller.keyNote("a", press("ArrowLeft"));
      expect(byId(held(), "a")?.start).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("draws and reports the notes it is given as they are, under a grid coarser than them", () => {
    // Zoomed out, the grid a bar: a sixteenth stays a sixteenth.
    const { changes, controller, held, view } = roll({
      defaultValue: [
        { id: "a", length: 0.25, pitch: 60, start: 0, velocity: 0.8 },
        { id: "b", length: 0.5, pitch: 64, start: 2, velocity: 0.6 },
      ],
      snapStep: 4,
    });
    try {
      expect(held().map((each) => each.length)).toStrictEqual([0.25, 0.5]);
      controller.keyNote("a", press("ArrowUp"));
      expect(
        changes.at(-1)?.value.map((each) => [each.id, each.length, each.pitch])
      ).toStrictEqual([
        ["a", 0.25, 61],
        ["b", 0.5, 64],
      ]);
      // Shift and Left shorten no further than the shortest an edit makes, and never lengthen it.
      controller.keyNote("b", press("ArrowLeft", { shiftKey: true }));
      expect(byId(held(), "b")?.length).toBe(0.5);
      // An agent's notes are given too.
      controller.setValue([
        { id: "c", length: 0.25, pitch: 62, start: 1, velocity: 1 },
      ]);
      expect(held().map((each) => each.length)).toStrictEqual([0.25]);
    } finally {
      view.unmount();
    }
  });

  it("removes a note with Delete", () => {
    const { changes, controller, held, view } = roll();
    try {
      expect(controller.keyNote("a", press("Delete"))).toBe(true);
      expect(held().map((each) => each.id)).toStrictEqual(["b"]);
      expect(changes.at(-1)?.value).toHaveLength(1);
    } finally {
      view.unmount();
    }
  });

  it("keeps the notes when the app refuses the change", () => {
    const { controller, held, view } = roll({
      onValueChange: (_value: Note[], details: Details) => details.cancel(),
    });
    try {
      controller.keyNote("a", press("ArrowRight"));
      controller.keyNote("b", press("Delete"));
      expect(held()).toStrictEqual(notes());
    } finally {
      view.unmount();
    }
  });

  it("edits nothing while disabled", () => {
    const { changes, controller, held, view } = roll({ disabled: true });
    try {
      controller.keyNote("a", press("ArrowRight"));
      controller.keyNote("a", press("Delete"));
      expect(held()).toStrictEqual(notes());
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("ignores a key it has no use for", () => {
    const { changes, controller, view } = roll();
    try {
      expect(controller.keyNote("a", press("q"))).toBe(false);
      expect(changes).toStrictEqual([]);
    } finally {
      view.unmount();
    }
  });

  it("selects a note with Enter, and takes it out with Enter again", () => {
    const { controller, selections, view } = roll();
    try {
      controller.keyNote("a", press("Enter"));
      expect(view.state.view.selection.has("a")).toBe(true);
      expect(selections.at(-1)?.ids).toStrictEqual(["a"]);
      controller.keyNote("a", press("Enter"));
      expect(view.state.view.selection.has("a")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("selects every note with Cmd+A, and clears the selection with Escape", () => {
    const { controller, view } = roll();
    try {
      expect(controller.keyGrid(press("a", { metaKey: true }))).toBe(true);
      expect(view.state.view.selection.size).toBe(2);
      expect(controller.keyGrid(press("Escape"))).toBe(true);
      expect(view.state.view.selection.size).toBe(0);
    } finally {
      view.unmount();
    }
  });

  it("deletes the selection with Delete or Backspace on the grid, in one step: Cmd+A's, then nothing left to take", () => {
    const { changes, commits, controller, held, view } = roll();
    try {
      // Nothing selected, the key is left to what is around the roll.
      expect(controller.keyGrid(press("Backspace"))).toBe(false);
      controller.keyGrid(press("a", { metaKey: true }));
      expect(controller.keyGrid(press("Backspace"))).toBe(true);
      expect(held()).toStrictEqual([]);
      expect(view.state.view.selection.size).toBe(0);
      expect(changes).toHaveLength(1);
      expect(commits.map((each) => each.reason)).toStrictEqual(["keyboard"]);
    } finally {
      view.unmount();
    }
  });

  it("leaves a Delete a note has taken, and one with a modifier, to others than the grid", () => {
    const { controller, held, view } = roll({ defaultSelection: ["a"] });
    try {
      const taken = press("Delete", { cancelable: true });
      taken.preventDefault();
      expect(controller.keyGrid(taken)).toBe(false);
      expect(
        controller.keyGrid(press("Delete", { metaKey: true, shiftKey: true }))
      ).toBe(false);
      expect(held()).toStrictEqual(notes());
    } finally {
      view.unmount();
    }
  });

  it("moves the selection with the arrows on the grid as a note with the focus would, each one step: Cmd+A's, then nothing selected leaves them", () => {
    const { commits, controller, held, view } = roll();
    try {
      // Nothing selected, the arrows are left to what is around the roll, its scroll.
      expect(controller.keyGrid(press("ArrowRight"))).toBe(false);
      controller.keyGrid(press("a", { metaKey: true }));
      expect(controller.keyGrid(press("ArrowRight"))).toBe(true);
      expect(controller.keyGrid(press("ArrowUp", { shiftKey: true }))).toBe(
        true
      );
      expect(controller.keyGrid(press("ArrowLeft", { shiftKey: true }))).toBe(
        true
      );
      expect(
        held().map(({ id, length, pitch, start }) => ({
          id,
          length,
          pitch,
          start,
        }))
      ).toStrictEqual([
        // Up an octave held under the top of the range, the chord kept whole.
        { id: "a", length: 0.75, pitch: 68, start: 0.25 },
        { id: "b", length: 0.75, pitch: 72, start: 2.25 },
      ]);
      expect(commits.map((each) => each.reason)).toStrictEqual([
        "keyboard",
        "keyboard",
        "keyboard",
      ]);
      // An arrow a note took, or one with a modifier, is left to others.
      const taken = press("ArrowRight", { cancelable: true });
      taken.preventDefault();
      expect(controller.keyGrid(taken)).toBe(false);
      expect(controller.keyGrid(press("ArrowRight", { altKey: true }))).toBe(
        false
      );
    } finally {
      view.unmount();
    }
  });

  it("moves the whole selection together", () => {
    const { controller, held, view } = roll({ defaultSelection: ["a", "b"] });
    try {
      controller.keyNote("a", press("ArrowRight"));
      expect(byId(held(), "a")?.start).toBe(0.25);
      expect(byId(held(), "b")?.start).toBe(2.25);
    } finally {
      view.unmount();
    }
  });

  it("duplicates the selection with Cmd+D, under new ids", () => {
    const { controller, held, view } = roll({ defaultSelection: ["a"] });
    try {
      expect(controller.shortcut(press("d", { metaKey: true }))).toBe(true);
      expect(held()).toHaveLength(3);
      expect(new Set(held().map((each) => each.id)).size).toBe(3);
    } finally {
      view.unmount();
    }
  });

  it("takes the ids of new notes from the app", () => {
    const { controller, held, view } = roll({
      createNoteId: () => "mine-1",
      defaultSelection: ["a"],
    });
    try {
      controller.shortcut(press("d", { metaKey: true }));
      expect(held().some((each) => each.id === "mine-1")).toBe(true);
    } finally {
      view.unmount();
    }
  });

  it("sets a velocity from its input, within 0 to 1, as the input's own change", () => {
    const { changes, commits, controller, held, view } = roll();
    try {
      controller.setVelocity("a", 0.3, new Event("change"));
      expect(byId(held(), "a")?.velocity).toBeCloseTo(0.3, 6);
      expect(changes.at(-1)?.reason).toBe("input-change");
      expect(commits.at(-1)?.reason).toBe("input-change");
      controller.setVelocity("a", 5, new Event("change"));
      expect(byId(held(), "a")?.velocity).toBe(1);
    } finally {
      view.unmount();
    }
  });

  it("changes a velocity with the arrows on its input", () => {
    const { controller, held, view } = roll();
    try {
      expect(controller.keyVelocity("a", press("ArrowUp"))).toBe(true);
      expect(byId(held(), "a")?.velocity ?? 0).toBeGreaterThan(0.8);
      controller.keyVelocity("a", press("ArrowDown"));
      controller.keyVelocity("a", press("ArrowDown"));
      expect(byId(held(), "a")?.velocity ?? 1).toBeLessThan(0.8);
    } finally {
      view.unmount();
    }
  });

  it("sounds the pitch of a key, and lets the app keep it silent", () => {
    const sounded: number[] = [];
    const { controller, view } = roll({
      onNoteOn: (pitch: number) => sounded.push(pitch),
    });
    try {
      const taken = controller.keyOn(64, {
        cancel: () => undefined,
        event: new Event("pointerdown"),
        reason: "press",
      } as never);
      expect(taken).toBe(true);
      expect(sounded).toContain(64);
    } finally {
      view.unmount();
    }
  });

  it("lights the rows and keys of pitches sounding from outside", () => {
    const { view } = roll({ activePitches: [60, 64] });
    try {
      expect([...view.state.view.active].sort()).toStrictEqual([60, 64]);
    } finally {
      view.unmount();
    }
  });

  it("holds a roll with a folded view to the pitches its notes use", () => {
    const { view } = roll({ folded: true });
    try {
      expect(view.state.view.rows.pitches).toStrictEqual([64, 60]);
    } finally {
      view.unmount();
    }
  });

  it("renders on the server", () => {
    checkServer(
      pianoRoll,
      { defaultValue: notes(), duration: 8, maxPitch: 72, minPitch: 48 },
      markup
    );
  });
});

/** A pointer event of a mouse at `clientX`, its button held but on a release. */
const pointer = (type: string, clientX: number, pointerId = 1) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
    clientX,
    clientY: 0,
    isPrimary: pointerId === 1,
    pointerId,
    pointerType: "mouse",
  });

describe("the piano roll primitive, its gestures", () => {
  /** A press on note `id`'s body, over a grid 800 px wide: eight units, a unit 100 px. */
  const pressOn = (
    { controller, view }: ReturnType<typeof roll>,
    id: string,
    pointerId = 1
  ) => {
    const grid = view.part("grid") as HTMLElement;
    grid.getBoundingClientRect = () => new DOMRect(0, 0, 800, 250);
    const handle = document.createElement("div");
    grid.appendChild(handle);
    controller.pressNote(
      id,
      "move",
      pointer("pointerdown", 0, pointerId),
      handle,
      grid
    );
  };

  it("gives a drag up with Escape: the notes as they were, told once as a cancel and never committed, the selection put back", async () => {
    const rolled = roll();
    const { changes, commits, held, selections, view } = rolled;
    try {
      pressOn(rolled, "b");
      expect(view.state.view.gesture).toBe("move");
      await view.settle();
      expect(view.root.getAttribute("data-gesture")).toBe("move");
      expect(view.root.hasAttribute("data-editing")).toBe(true);
      // Said once, by the root: every part of a long roll would otherwise be written at the press.
      expect(
        view.root.querySelector("[data-gesture], [data-editing]")
      ).toBeNull();
      document.dispatchEvent(pointer("pointermove", 200));
      // The move still pending goes first, then the drag is given up.
      document.dispatchEvent(press("Escape"));
      expect(changes.map((each) => each.reason)).toStrictEqual([
        "drag",
        "cancel",
      ]);
      expect(changes.at(-1)?.value).toStrictEqual(notes());
      expect(commits).toStrictEqual([]);
      expect(byId(held(), "b")?.start).toBe(2);
      expect(selections.map((each) => [each.ids, each.reason])).toStrictEqual([
        [["b"], "press"],
        [[], "cancel"],
      ]);
      expect(view.state.view.gesture).toBeNull();
      await view.settle();
      expect(view.root.hasAttribute("data-gesture")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  it("gives a drag up when the browser takes the pointer, never committed", () => {
    const rolled = roll();
    const { changes, commits, held, view } = rolled;
    try {
      pressOn(rolled, "a");
      document.dispatchEvent(pointer("pointermove", 300));
      document.dispatchEvent(pointer("pointercancel", 300));
      expect(changes.map((each) => each.reason)).toStrictEqual([
        "drag",
        "cancel",
      ]);
      expect(commits).toStrictEqual([]);
      expect(byId(held(), "a")?.start).toBe(0);
      expect(view.state.view.gesture).toBeNull();
    } finally {
      view.unmount();
    }
  });

  it("ends a drag going on when another press begins, each its own commit", async () => {
    const rolled = roll();
    const { commits, held, view } = rolled;
    try {
      pressOn(rolled, "a", 1);
      document.dispatchEvent(pointer("pointermove", 100, 1));
      await view.settle();
      // A second finger: the first drag ends where it was, then the second one goes.
      pressOn(rolled, "b", 2);
      expect(commits.map((each) => each.reason)).toStrictEqual(["drag"]);
      expect(byId(held(), "a")?.start).toBe(1);
      expect(view.state.view.gesture).toBe("move");
      document.dispatchEvent(pointer("pointermove", 100, 2));
      document.dispatchEvent(pointer("pointerup", 100, 2));
      expect(commits).toHaveLength(2);
      expect(byId(held(), "b")?.start).toBe(3);
      // The first pointer let go, late: it ends nothing more.
      document.dispatchEvent(pointer("pointerup", 100, 1));
      expect(commits).toHaveLength(2);
    } finally {
      view.unmount();
    }
  });

  it("gives a drag up when the view goes in the middle of it", async () => {
    const rolled = roll();
    const { changes, commits, view } = rolled;
    pressOn(rolled, "a");
    document.dispatchEvent(pointer("pointermove", 300));
    await view.settle();
    expect(changes.at(-1)?.reason).toBe("drag");
    view.unmount();
    expect(changes.at(-1)).toMatchObject({ reason: "cancel", value: notes() });
    expect(commits).toStrictEqual([]);
  });
});

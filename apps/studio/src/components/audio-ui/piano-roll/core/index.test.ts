import { describe, expect, it } from "bun:test";
import { checkServer, mount } from "@ui-sdk/core/testing";
import { type Note, pianoRoll } from ".";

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

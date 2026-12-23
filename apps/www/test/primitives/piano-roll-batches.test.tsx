import { describe, expect, it } from "bun:test";
import { act, Profiler } from "react";
import { createRoot } from "react-dom/client";
import type { Note } from "@/registry/primitives/piano-roll/edits.ts";
import { PianoRoll } from "@/registry/primitives/piano-roll/react/index.tsx";

const LONG = 260;
const PASTED = 200;

const noteAt = (at: number): Note => ({
  id: at,
  length: 1,
  pitch: 60 + (at % 12),
  start: at,
});

/** The notes drawn, by id, each time one is, and how many were there at each commit. */
const drawn: string[] = [];
const counts: number[] = [];
const shown = () => [...document.querySelectorAll("[data-note-test]")];
const noted = (id: string) => {
  drawn.push(id);
};
const counted = () => {
  counts.push(shown().length);
};

/** One function for every render, so a commit more draws no note again. */
const draw = (note: Note) => (
  <Profiler id={String(note.id)} onRender={noted}>
    <PianoRoll.Note data-note-test={String(note.id)} note={note} />
  </Profiler>
);

/** A roll of `notes`, and how to give it others. */
async function rollOf(notes: readonly Note[]) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  drawn.length = 0;
  counts.length = 0;
  const give = (value: readonly Note[]) =>
    act(() => {
      root.render(
        <Profiler id="roll" onRender={counted}>
          <PianoRoll.Root
            duration={LONG * 2}
            maxPitch={72}
            minPitch={60}
            value={value}
          >
            <PianoRoll.Grid>
              <PianoRoll.Notes>{draw}</PianoRoll.Notes>
            </PianoRoll.Grid>
          </PianoRoll.Root>
        </Profiler>
      );
    });
  await give(notes);
  return {
    give,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("the notes of a roll that opens, in React", () => {
  it("are drawn a batch a render, each once, until all are there", async () => {
    const roll = await rollOf(
      Array.from({ length: LONG }, (_, at) => noteAt(at))
    );
    try {
      expect(counts[0]).toBeLessThan(LONG / 4);
      expect(shown().length).toBe(LONG);
      expect(drawn.length).toBe(LONG);
    } finally {
      roll.unmount();
    }
  });

  it("take the notes added once it is open all at once, the others in their place", async () => {
    const notes = Array.from({ length: LONG }, (_, at) => noteAt(at + PASTED));
    const roll = await rollOf(notes);
    try {
      const last = shown().at(-1);
      counts.length = 0;
      const pasted = Array.from({ length: PASTED }, (_, at) => noteAt(at));
      await roll.give([...pasted, ...notes]);
      expect(new Set(counts)).toEqual(new Set([LONG, LONG + PASTED]));
      expect(shown().at(-1)).toBe(last as Element);
    } finally {
      roll.unmount();
    }
  });

  it("draws none of its notes again for a list of the same notes, and of a list where one changed, that one", async () => {
    const notes = Array.from({ length: LONG }, (_, at) => noteAt(at));
    const roll = await rollOf(notes);
    try {
      drawn.length = 0;
      await roll.give([...notes]);
      expect(drawn).toEqual([]);
      await roll.give([...notes.slice(1), { ...noteAt(0), length: 2 }]);
      expect(new Set(drawn)).toEqual(new Set(["0"]));
    } finally {
      roll.unmount();
    }
  });
});

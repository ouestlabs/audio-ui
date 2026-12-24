import { describe, expect, test } from "bun:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { Piano } from "@/registry/primitives/piano/react/index.tsx";
import { PianoRoll } from "@/registry/primitives/piano-roll/react/index.tsx";
import { flush, mockRect, pointer } from "./helpers.ts";

const notes = [
  { id: "a", length: 1, pitch: 60, start: 0 },
  { id: "b", length: 1, pitch: 62, start: 1 },
];

async function render(onNoteOn?: (pitch: number) => void) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  await act(() => {
    root.render(
      <PianoRoll.Root
        duration={4}
        maxPitch={64}
        minPitch={60}
        onNoteOn={onNoteOn}
        value={notes}
      >
        <PianoRoll.Keys>
          {({ activeSource, keyOff, keyOn, pitches }) => (
            <Piano.Root
              activeNotesSource={activeSource}
              layout="even"
              onNoteOff={keyOff}
              onNoteOn={keyOn}
              orientation="vertical"
              pitches={pitches}
            >
              {({ pitches: drawn }) =>
                drawn.map((pitch) => <Piano.Key key={pitch} pitch={pitch} />)
              }
            </Piano.Root>
          )}
        </PianoRoll.Keys>
        <PianoRoll.Grid>
          <PianoRoll.Notes>
            {(note) => <PianoRoll.Note note={note} />}
          </PianoRoll.Notes>
        </PianoRoll.Grid>
      </PianoRoll.Root>
    );
  });
  return { container, unmount: () => act(() => root.unmount()) };
}

describe("PianoRoll.Keys over a Piano", () => {
  test("renders a key for each pitch without looping", async () => {
    const { container, unmount } = await render();
    expect(container.querySelectorAll('[data-slot="piano-key"]').length).toBe(
      5
    );
    await unmount();
  });

  test("a key sounds its pitch, and Shift selects the notes on its row", async () => {
    const sounded: number[] = [];
    const { container, unmount } = await render((pitch) => sounded.push(pitch));
    const piano = container.querySelector('[data-slot="piano"]') as Element;
    // A 100×100 keyboard of five keys, the lowest pitch at the bottom.
    mockRect(piano, { bottom: 100, height: 100, right: 100, width: 100 });
    const at = { clientX: 50, clientY: 90, pointerId: 1 };
    await act(() => pointer(piano, "pointerdown", at));
    expect(sounded).toEqual([60]);
    const lit = () =>
      [...container.querySelectorAll('[data-slot="piano-key"]')].filter((one) =>
        one.hasAttribute("data-selected")
      ).length;
    expect(lit()).toBe(1);
    await act(() => pointer(piano, "pointerup", at));
    expect(lit()).toBe(0);
    await act(() => {
      pointer(piano, "pointerdown", { ...at, shiftKey: true });
      pointer(piano, "pointerup", { ...at, shiftKey: true });
    });
    expect(
      container.querySelector('[data-note="a"]')?.hasAttribute("data-selected")
    ).toBe(true);
    await unmount();
  });
});

describe("an audio-ui-piano in the web roll's keys", () => {
  test("its keys follow the rows, sound through the roll, and Shift selects a row's notes", async () => {
    await import("@/registry/primitives/piano/web/index.ts");
    await import("@/registry/primitives/piano-roll/web/index.ts");
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML =
      `<audio-ui-piano-roll duration="4" max-pitch="64" min-pitch="60" default-value='${JSON.stringify(notes)}'>` +
      '<audio-ui-piano-roll-keys><audio-ui-piano layout="even" orientation="vertical"></audio-ui-piano></audio-ui-piano-roll-keys>' +
      "<audio-ui-piano-roll-grid><audio-ui-piano-roll-notes></audio-ui-piano-roll-notes></audio-ui-piano-roll-grid>" +
      "</audio-ui-piano-roll>";
    await flush(6);
    const roll = container.querySelector("audio-ui-piano-roll") as Element;
    const piano = container.querySelector("audio-ui-piano") as Element;
    expect(piano.getAttribute("pitches")).toBe("[64,63,62,61,60]");
    const sounded: number[] = [];
    roll.addEventListener("noteon", (event) => {
      if (event.target === roll) {
        sounded.push((event as CustomEvent<{ value: number }>).detail.value);
      }
    });
    mockRect(piano, { bottom: 100, height: 100, right: 100, width: 100 });
    const at = { clientX: 50, clientY: 90, pointerId: 1 };
    pointer(piano, "pointerdown", at);
    await flush();
    expect(sounded).toEqual([60]);
    expect(piano.getAttribute("active-notes")).toBe("[60]");
    pointer(piano, "pointerup", at);
    pointer(piano, "pointerdown", { ...at, shiftKey: true });
    pointer(piano, "pointerup", { ...at, shiftKey: true });
    await flush();
    expect(
      container.querySelector('[data-note="a"]')?.hasAttribute("data-selected")
    ).toBe(true);
    container.remove();
  });
});

import { describe, expect, test } from "bun:test";
import { Window } from "happy-dom";
import {
  createComputerKeys,
  mergeNotes,
  noteOfKey,
} from "@/lib/daw/computer-keys";
import type { NoteEvent } from "@/lib/models/recording";
import type { NoteSource } from "@/lib/note-input";

/** The computer keys on a page of their own, what they play, and what reaches the page's own keys. */
function keyboard() {
  const window = new Window();
  const keys = createComputerKeys();
  keys.attach(window as unknown as globalThis.Window);
  const played: NoteEvent[] = [];
  keys.listen((event) => played.push(event));
  const reached: string[] = [];
  window.document.addEventListener("keydown", (event) =>
    reached.push((event as unknown as KeyboardEvent).code)
  );
  const press = (code: string, extra: Record<string, unknown> = {}) =>
    window.document.body.dispatchEvent(
      new window.KeyboardEvent("keydown", { bubbles: true, code, ...extra })
    );
  const release = (code: string) =>
    window.document.body.dispatchEvent(
      new window.KeyboardEvent("keyup", { bubbles: true, code })
    );
  return { keys, played, press, reached, release, window };
}

describe("REC-002 the computer keyboard", () => {
  test("the middle row from A plays from middle C, the row above the black keys", () => {
    expect(noteOfKey("KeyA", 0)).toBe(60);
    expect(noteOfKey("KeyW", 0)).toBe(61);
    expect(noteOfKey("KeyK", 0)).toBe(72);
    expect(noteOfKey("KeyA", -1)).toBe(48);
    expect(noteOfKey("KeyQ", 0)).toBeNull();
  });

  test("off, its keys play nothing and stay the page's", () => {
    const { played, press, reached } = keyboard();
    press("KeyA");
    expect(played).toEqual([]);
    expect(reached).toEqual(["KeyA"]);
  });

  test("on, a key held is a note, and no shortcut", () => {
    const { keys, played, press, reached, release } = keyboard();
    keys.setEnabled(true);
    press("KeyA");
    press("KeyA", { repeat: true });
    release("KeyA");
    expect(played).toEqual([
      { on: true, pitch: 60, velocity: 0.8 },
      { on: false, pitch: 60, velocity: 0 },
    ]);
    expect(reached).toEqual([]);
  });

  test("Z and X move an octave, C and V the velocity", () => {
    const { keys, played, press } = keyboard();
    keys.setEnabled(true);
    press("KeyZ");
    press("KeyC");
    press("KeyA");
    expect(played).toEqual([{ on: true, pitch: 48, velocity: 0.65 }]);
    expect(keys.get()).toEqual({ octave: -1, velocity: 0.65 });
  });

  test("a key with Cmd or Ctrl, or typed into a field, is left alone", () => {
    const { keys, played, press, reached, window } = keyboard();
    keys.setEnabled(true);
    press("KeyS", { metaKey: true });
    const field = window.document.createElement("input");
    window.document.body.appendChild(field);
    field.dispatchEvent(
      new window.KeyboardEvent("keydown", { bubbles: true, code: "KeyD" })
    );
    expect(played).toEqual([]);
    expect(reached).toEqual(["KeyS", "KeyD"]);
  });

  test("switched off, the notes held are let go", () => {
    const { keys, played, press } = keyboard();
    keys.setEnabled(true);
    press("KeyD");
    keys.setEnabled(false);
    expect(played.at(-1)).toEqual({ on: false, pitch: 64, velocity: 0 });
  });
});

describe("notes from several sources", () => {
  const source = (opens: boolean, why = "no"): NoteSource => ({
    listen: () => () => undefined,
    open: () => (opens ? Promise.resolve() : Promise.reject(new Error(why))),
  });

  test("are ready when one source is", async () => {
    await expect(
      mergeNotes([source(false), source(true)]).open()
    ).resolves.toBeUndefined();
  });

  test("are ready without waiting for a source still asking", async () => {
    const pending: NoteSource = {
      listen: () => () => undefined,
      open: () => new Promise(() => undefined),
    };
    await expect(
      mergeNotes([pending, source(true)]).open()
    ).resolves.toBeUndefined();
  });

  test("are refused with the first source's reason when none is", async () => {
    await expect(
      mergeNotes([source(false, "No MIDI."), source(false, "Off.")]).open()
    ).rejects.toThrow("No MIDI.");
  });
});

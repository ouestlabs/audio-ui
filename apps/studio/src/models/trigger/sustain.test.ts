import { describe, expect, it } from "bun:test";
import { createParameter } from "@/models/parameter";
import { createTrigger } from "@/models/trigger";
import { bindSustain, type PlayedNote } from "@/models/trigger/sustain";

function sustained() {
  const trigger = createTrigger({
    id: "keys",
    kind: "notes",
    label: "Keys",
    max: 84,
    min: 36,
  });
  const hold = createParameter({
    default: false,
    id: "hold",
    kind: "toggle",
    label: "Hold",
  });
  const played: PlayedNote[] = [];
  const stop = bindSustain(trigger, hold, (note) => played.push(note));
  const notes = () =>
    played.map((note) => `${note.on ? "on" : "off"} ${note.target}`);
  return { hold, notes, stop, trigger };
}

describe("a sustain over a trigger", () => {
  it("starts a note as it is struck and ends it as it is let go", () => {
    const { notes, trigger } = sustained();
    trigger.press(60, 0.8);
    trigger.release(60);
    expect(notes()).toStrictEqual(["on 60", "off 60"]);
  });

  it("keeps a note let go while hold is on, and ends it as hold goes off", () => {
    const { hold, notes, trigger } = sustained();
    hold.set(true);
    trigger.press(60, 0.8);
    trigger.press(64, 0.8);
    trigger.release(60);
    trigger.release(64);
    expect(notes()).toStrictEqual(["on 60", "on 64"]);
    hold.set(false);
    expect(notes()).toStrictEqual(["on 60", "on 64", "off 60", "off 64"]);
  });

  it("ends a note kept before it is struck again", () => {
    const { hold, notes, trigger } = sustained();
    hold.set(true);
    trigger.press(60, 0.8);
    trigger.release(60);
    trigger.press(60, 0.5);
    expect(notes()).toStrictEqual(["on 60", "off 60", "on 60"]);
    hold.set(false);
    // Held again, it sounds until it is let go.
    expect(notes()).toStrictEqual(["on 60", "off 60", "on 60"]);
    trigger.release(60);
    expect(notes().at(-1)).toBe("off 60");
  });

  it("ends the notes kept when it stops", () => {
    const { hold, notes, stop, trigger } = sustained();
    hold.set(true);
    trigger.press(67, 0.8);
    trigger.release(67);
    stop();
    expect(notes()).toStrictEqual(["on 67", "off 67"]);
  });
});

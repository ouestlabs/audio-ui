import { describe, expect, it } from "bun:test";
import { createTrigger } from "@/models/trigger";
import { sayNotes } from "@/models/trigger/said";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function said() {
  const trigger = createTrigger({
    id: "keys",
    kind: "notes",
    label: "Keys",
    max: 84,
    min: 36,
  });
  const heard: string[] = [];
  const stop = sayNotes(trigger, { say: (text) => heard.push(text) });
  return { heard, stop, trigger };
}

const agent = { source: "agent" as const };

describe("the notes the agent plays, said", () => {
  it("says a chord the agent holds once, its notes in the order struck", async () => {
    const { heard, trigger } = said();
    trigger.press("C4", 0.8, agent);
    trigger.press("E4", 0.8, agent);
    trigger.press("G4", 0.8, agent);
    expect(heard).toStrictEqual([]);
    await wait(80);
    expect(heard).toStrictEqual(["Held C4, E4 and G4."]);
  });

  it("says what is let go, and what is played for a length once, as it is struck", async () => {
    const { heard, trigger } = said();
    trigger.press("C4", 0.8, agent);
    await wait(80);
    trigger.release("C4", agent);
    trigger.playNote("D4", 0.8, 0.02, agent);
    await wait(80);
    expect(heard).toStrictEqual(["Held C4.", "Let go of C4. Played D4."]);
  });

  it("says nothing of what a person, a MIDI device or a refused strike plays, and nothing once stopped", async () => {
    const { heard, stop, trigger } = said();
    trigger.press("C4", 0.8, { source: "keyboard" });
    trigger.press("D4", 0.8, { source: "midi" });
    trigger.guard((_, details) => details.cancel());
    trigger.press("E4", 0.8, agent);
    await wait(80);
    expect(heard).toStrictEqual([]);
    stop();
    trigger.release("C4", agent);
    await wait(80);
    expect(heard).toStrictEqual([]);
  });
});

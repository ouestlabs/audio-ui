import { describe, expect, test } from "bun:test";
import { createScriptDocument } from "@/registry/lib/editing/script-document";

const AGENT = { reason: "agent", source: "agent" } as const;

/** The steps of the sound edited, by their calls as written, `off` before those turned off. */
const stepsOf = (document: ReturnType<typeof createScriptDocument>) =>
  document
    .steps()
    .map(
      ({ on, place }) =>
        `${on ? "" : "off "}${document.text().slice(place.from, place.to)}`
    );

describe("createScriptDocument", () => {
  test("reads its text, and says where a text that does not read stops", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)",
    });
    const reading = document.read();
    expect(reading.ok && reading.script.sounds).toHaveLength(1);
    expect(stepsOf(document)).toEqual([".gain(-3)"]);
    const broken = createScriptDocument({ text: "audio('a.wav').gain(x)" });
    const read = broken.read();
    expect(read.ok).toBe(false);
    expect(!read.ok && read.at).toBe(20);
    expect(broken.add("fade(1)")).toMatchObject({ ok: false });
  });

  test("adds calls at the end of the chain edited, a line each, set in as its lines are", () => {
    const document = createScriptDocument({ text: "audio('a.wav')" });
    expect(document.add("gain(-3)")).toEqual({ ok: true, step: 0 });
    expect(document.text()).toBe("audio('a.wav')\n  .gain(-3)");
    expect(document.add(".copy({ at: 1, d: 2 }).paste(3)")).toEqual({
      ok: true,
      step: 1,
    });
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .copy({ at: 1, d: 2 })\n  .paste(3)"
    );
    expect(document.add("1 + 2")).toMatchObject({ ok: false });
    expect(document.add("")).toMatchObject({ ok: false });
  });

  test("adds before a closing save(), and a group under its name", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .trim()\n  .save('out.wav')",
    });
    expect(document.add("normalize(-1)")).toEqual({ ok: true, step: 1 });
    expect(document.text()).toBe(
      "audio('a.wav')\n  .trim()\n  .normalize(-1)\n  .save('out.wav')"
    );
    const grouped = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)",
    });
    grouped.addGroup("Master", ["eq(100, 2)", "limiter(-1)"]);
    expect(grouped.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  // Master\n    .eq(100, 2)\n    .limiter(-1)"
    );
    const reading = grouped.read();
    expect(reading.ok && reading.script.sounds[0]?.chain.groups).toEqual([
      expect.objectContaining({ name: "Master", steps: [1, 2] }),
    ]);
    // A new call goes after the group, at the chain's own lines.
    grouped.add("fade(0.5)");
    expect(grouped.text().endsWith("\n    .limiter(-1)\n  .fade(0.5)")).toBe(
      true
    );
  });

  test("sets an argument in place: an object's value by key, a key and the next argument added, one turned off in its comment", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3, { at: 1, d: 2 })\n  // .fade(0.5)",
    });
    document.setArgument(0, 0, -6);
    document.setArgument(0, [1, "d"], 2.5);
    document.setArgument(0, [1, "curve"], "cos");
    document.setArgument(0, 2, true);
    document.setArgument(1, 0, 1);
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-6, { at: 1, d: 2.5, curve: 'cos' }, true)\n  // .fade(1)"
    );
    expect(document.setArgument(0, 5, 1)).toMatchObject({ ok: false });
    expect(document.setArgument(0, [1, "x", "y"], 1)).toMatchObject({
      ok: false,
    });
    expect(document.setArgument(0, 0, Number.NaN)).toMatchObject({ ok: false });
    expect(document.setArgument(7, 0, 1)).toMatchObject({ ok: false });
  });

  test("takes a step away: its line, or itself within one; a group it was alone in goes with it", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  // Master\n    .eq(100, 2)\n  .fade(0.5)",
    });
    document.remove(1);
    expect(document.text()).toBe("audio('a.wav')\n  .gain(-3)\n  .fade(0.5)");
    const inline = createScriptDocument({
      text: "audio('a.wav').gain(-3).fade(0.5)",
    });
    inline.remove(0);
    expect(inline.text()).toBe("audio('a.wav').fade(0.5)");
  });

  test("turns a step off and back on: on a line of its own by //, within a line by /* */, as it was", () => {
    const text = "audio('a.wav')\n  .gain(-3)\n  .fade(0.5)";
    const document = createScriptDocument({ text });
    document.turnOff(0);
    expect(document.text()).toBe(
      "audio('a.wav')\n  // .gain(-3)\n  .fade(0.5)"
    );
    expect(stepsOf(document)).toEqual(["off .gain(-3)", ".fade(0.5)"]);
    document.turnOn(0);
    expect(document.text()).toBe(text);
    const inline = createScriptDocument({
      text: "audio('a.wav').gain(-3).fade(0.5)",
    });
    inline.turnOff(1);
    expect(inline.text()).toBe("audio('a.wav').gain(-3)/* .fade(0.5) */");
    inline.turnOn(1);
    expect(inline.text()).toBe("audio('a.wav').gain(-3).fade(0.5)");
  });

  test("moves a step among the steps of its chain: its line, or itself within one", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .fade(0.5)\n  .reverse()",
    });
    document.move(0, 2);
    expect(stepsOf(document)).toEqual([
      ".fade(0.5)",
      ".reverse()",
      ".gain(-3)",
    ]);
    document.move(2, 0);
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .fade(0.5)\n  .reverse()"
    );
    const inline = createScriptDocument({
      text: "audio('a.wav').gain(-3).fade(0.5)",
    });
    inline.move(1, 0);
    expect(inline.text()).toBe("audio('a.wav').fade(0.5).gain(-3)");
    expect(inline.move(0, 9)).toMatchObject({ ok: false });
  });

  test("hears the sound up to the step shown: the chain cut after it, a change of no step", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .reverse()\n  .fade(1)",
    });
    expect(document.shown()).toBeNull();
    expect(document.heard()).toBe(document.text());
    expect(document.unheard()).toBeNull();
    expect(document.show(0)).toEqual({ ok: true, shown: 0 });
    expect(document.shown()).toBe(0);
    expect(document.heard()).toBe("audio('a.wav')\n  .gain(-3)");
    expect(document.unheard()).toEqual({ from: 26, to: 50 });
    expect(document.history.canUndo()).toBe(false);
    // The sound it starts from alone, then its last step: all of it again.
    document.show(-1);
    expect(document.heard()).toBe("audio('a.wav')");
    expect(document.show(2)).toEqual({ ok: true, shown: null });
    expect(document.shown()).toBeNull();
    expect(document.show(9)).toMatchObject({ ok: false });
    document.show(1);
    expect(document.show(null)).toEqual({ ok: true, shown: null });
    expect(document.heard()).toBe(document.text());
  });

  test("adds after the step shown, which moves past what was added; undo gives the step shown back with the text", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .fade(1)\n  .save('a.mp3')",
    });
    document.show(0);
    expect(document.add("reverse()")).toEqual({ ok: true, step: 1 });
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .reverse()\n  .fade(1)\n  .save('a.mp3')"
    );
    expect(document.shown()).toBe(1);
    // What is cut stops before a closing save().
    expect(document.heard()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .reverse()\n  .save('a.mp3')"
    );
    document.history.undo();
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  .fade(1)\n  .save('a.mp3')"
    );
    expect(document.shown()).toBe(0);
    document.history.redo();
    expect(document.shown()).toBe(1);
    // Before the first step, within a line.
    const inline = createScriptDocument({ text: "audio('a.wav').gain(-3)" });
    inline.show(-1);
    inline.add("trim()");
    expect(inline.text()).toBe("audio('a.wav')\n  .trim().gain(-3)");
    expect(inline.shown()).toBe(0);
  });

  test("keeps the steps heard as steps are taken away and moved, each heard or not as it was", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .reverse()\n  .fade(1)\n  .trim()",
    });
    document.show(1);
    document.remove(0);
    expect(document.shown()).toBe(0);
    // A step moved before the steps heard is heard; one moved among them stays heard.
    document.move(2, 0);
    expect(stepsOf(document)).toEqual([".trim()", ".reverse()", ".fade(1)"]);
    expect(document.shown()).toBe(1);
    document.move(0, 1);
    expect(stepsOf(document)).toEqual([".reverse()", ".trim()", ".fade(1)"]);
    expect(document.shown()).toBe(1);
    // The step shown taken away: the one before it is.
    document.remove(1);
    expect(document.shown()).toBe(0);
  });

  test("groups steps under a name, names the group anew, and ungroups them", () => {
    const text = "audio('a.wav')\n  .gain(-3)\n  .eq(100, 2)\n  .limiter(-1)";
    const document = createScriptDocument({ text });
    document.group(1, 2, "Master");
    expect(document.text()).toBe(
      "audio('a.wav')\n  .gain(-3)\n  // Master\n    .eq(100, 2)\n    .limiter(-1)"
    );
    document.renameGroup(0, "Mastering");
    expect(document.text()).toContain("\n  // Mastering\n");
    document.ungroup(0);
    expect(document.text()).toBe(text);
    expect(document.group(0, 0, "a\nb")).toMatchObject({ ok: false });
  });

  test("writes into the sound edited: the last, or the one named", () => {
    const document = createScriptDocument({
      text: "const a = audio('a.wav')\nconst b = audio('b.wav')",
    });
    expect(document.edited()).toBe(1);
    document.add("gain(-3)");
    expect(document.edit("a")).toEqual({ edited: 0, ok: true });
    document.add("fade(1)");
    expect(document.text()).toBe(
      "const a = audio('a.wav')\n  .fade(1)\nconst b = audio('b.wav')\n  .gain(-3)"
    );
    expect(document.edit("c")).toMatchObject({ ok: false });
  });

  test("makes each change a step of undo, named by what it did, and gives back the selection around it", () => {
    let selected: unknown = null;
    const document = createScriptDocument({
      selection: {
        get: () => selected,
        set: (next) => {
          selected = next;
        },
      },
      text: "audio('a.wav')",
    });
    selected = [1, 2];
    document.add("gain(-3)");
    expect(document.get().name).toBe("Add gain");
    selected = [3, 4];
    document.history.undo();
    expect(document.text()).toBe("audio('a.wav')");
    expect(selected).toEqual([1, 2]);
    document.history.redo();
    expect(document.text()).toBe("audio('a.wav')\n  .gain(-3)");
    expect(selected).toEqual([3, 4]);
  });

  test("makes typing one step until it pauses, a gesture's changes one step at its end, and a gesture given up none", () => {
    const document = createScriptDocument({ text: "audio('a.wav')" });
    for (const text of [
      "audio('a.wav').g",
      "audio('a.wav').gain(",
      "audio('a.wav').gain(-3)",
    ]) {
      document.type(text, { source: "keyboard" });
    }
    document.endTyping();
    document.type("audio('a.wav').gain(-3).r", { source: "keyboard" });
    expect(document.get().name).toBe("Typing");
    document.history.undo();
    expect(document.text()).toBe("audio('a.wav').gain(-3)");
    document.history.undo();
    expect(document.text()).toBe("audio('a.wav')");
    expect(document.history.canUndo()).toBe(false);

    const dragged = createScriptDocument({ text: "audio('a.wav').gain(-3)" });
    expect(dragged.begin({ reason: "drag", source: "pointer" })).toBe(true);
    for (const db of [-4, -5, -6]) {
      dragged.setArgument(0, 0, db);
    }
    expect(dragged.history.canUndo()).toBe(false);
    dragged.end();
    expect(dragged.text()).toBe("audio('a.wav').gain(-6)");
    dragged.history.undo();
    expect(dragged.text()).toBe("audio('a.wav').gain(-3)");
    dragged.begin();
    dragged.setArgument(0, 0, -9);
    dragged.cancel();
    expect(dragged.text()).toBe("audio('a.wav').gain(-3)");
    expect(dragged.history.canRedo()).toBe(true);
  });

  test("leaves no step of a gesture back where it began, and tells its end", () => {
    const document = createScriptDocument({ text: "audio('a.wav').gain(-3)" });
    const told: string[] = [];
    document.subscribe((change) =>
      told.push(
        change.type === "change" && change.gesture ? "change held" : change.type
      )
    );
    document.begin({ reason: "set", source: "pointer" });
    document.setArgument(0, 0, -6);
    document.setArgument(0, 0, -3);
    document.end();
    expect(told).toEqual(["change held", "change held", "change"]);
    expect(document.history.canUndo()).toBe(false);
    // What follows is a step of its own.
    document.turnOff(0);
    document.turnOn(0);
    document.history.undo();
    expect(stepsOf(document)).toEqual(["off .gain(-3)"]);
    // Ended with nothing changed, a gesture says nothing.
    told.length = 0;
    document.begin();
    document.end();
    expect(told).toEqual([]);
  });

  test("tells the steps apart by an id each keeps, set, turned off and on, or moved; a new one for a step added or brought back", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  .fade(0.5)\n  .reverse()",
    });
    const ids = () => document.steps().map(({ id }) => id);
    const [gain = 0, fade = 0, reverse = 0] = ids();
    expect(new Set([gain, fade, reverse]).size).toBe(3);
    document.setArgument(0, 0, -6);
    expect(ids()).toEqual([gain, fade, reverse]);
    document.turnOff(1);
    expect(ids()).toEqual([gain, fade, reverse]);
    document.turnOn(1);
    expect(ids()).toEqual([gain, fade, reverse]);
    document.move(0, 2);
    expect(ids()).toEqual([fade, reverse, gain]);
    document.history.undo();
    expect(ids()).toEqual([gain, fade, reverse]);
    document.history.redo();
    expect(ids()).toEqual([fade, reverse, gain]);
    // Taken away and brought back before the others, it is another; they are the same.
    document.remove(0);
    expect(ids()).toEqual([reverse, gain]);
    document.history.undo();
    const [back = 0] = ids();
    expect(ids()).toEqual([back, reverse, gain]);
    expect([gain, fade, reverse]).not.toContain(back);
    // One like another added beside it has its own.
    document.add("gain(-6)");
    const added = ids().at(-1);
    expect(ids().slice(0, 3)).toEqual([back, reverse, gain]);
    expect([gain, fade, reverse, back]).not.toContain(added);
  });

  test("keeps the steps' ids through a text that does not read, and gives others to those of another sound", () => {
    const document = createScriptDocument({
      text: "const a = audio('a.wav').gain(-3)\nconst b = audio('b.wav').gain(-3).fade(1)",
    });
    const ids = () => document.steps().map(({ id }) => id);
    const [gain = 0, fade = 0] = ids();
    const { text } = document;
    const written = text();
    document.type(written.replace("fade(1)", "fade("));
    expect(ids()).toEqual([]);
    document.type(written.replace("fade(1)", "fade(2)"));
    expect(ids()).toEqual([gain, fade]);
    document.edit("a");
    expect(ids()).toHaveLength(1);
    expect([gain, fade]).not.toContain(ids()[0] ?? 0);
  });

  test("lets the agent read the steps and make each change by its action", () => {
    const document = createScriptDocument({
      text: "audio('a.wav')\n  .gain(-3)\n  // .fade(0.5)",
    });
    expect(document.agent.read()).toEqual({
      edited: 0,
      sounds: [
        {
          name: null,
          steps: [
            { call: ".gain(-3)", on: true },
            { call: ".fade(0.5)", on: false },
          ],
        },
      ],
      shown: null,
      text: "audio('a.wav')\n  .gain(-3)\n  // .fade(0.5)",
    });
    const call = (action: string, ...args: unknown[]) =>
      document.agent.call(action, args, AGENT);
    // The step the sound is heard up to: read, and set by an action.
    expect(call("show", 0)).toEqual({ ok: true, shown: 0 });
    expect(document.agent.read()).toMatchObject({ shown: 0 });
    expect(call("show", null)).toEqual({ ok: true, shown: null });
    expect(call("add", "reverse()").ok).toBe(true);
    expect(call("turnOn", 1).ok).toBe(true);
    expect(call("set", 0, 0, -6).ok).toBe(true);
    expect(call("move", 2, 0).ok).toBe(true);
    expect(stepsOf(document)).toEqual([
      ".reverse()",
      ".gain(-6)",
      ".fade(0.5)",
    ]);
    expect(call("remove", 9).ok).toBe(false);
    expect(call("fly").ok).toBe(false);
    expect(call("write", "audio(").ok).toBe(false);
    expect(call("write", "audio('b.wav')").ok).toBe(true);
    expect(document.text()).toBe("audio('b.wav')");
    expect(document.history.entries().at(-1)?.source).toBe("agent");
  });
});

test("tells its listeners when another sound is edited, a change of no step, for what reads the steps", () => {
  const script = createScriptDocument({
    text: "const a = audio('a.wav').gain(-3)\nconst b = audio('b.wav')",
  });
  const heard: string[] = [];
  script.subscribe(({ reason, type }) => heard.push(`${type} ${reason}`));
  expect(script.steps()).toHaveLength(0);
  script.edit("a");
  expect(script.steps()).toHaveLength(1);
  // The same sound again tells nothing.
  script.edit("a");
  expect(heard).toStrictEqual(["change edit"]);
  expect(script.history.canUndo()).toBe(false);
});

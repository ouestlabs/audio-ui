import { describe, expect, it } from "bun:test";
import audio from "audio";
import { createModelAgent } from "@/models/agent";
import {
  AUTO_EDIT,
  type CallEdit,
  createCues,
  createEditListModel,
  dragsValue,
  EDIT_KINDS,
  EDIT_RECIPES,
  type EditedSound,
  edited,
  formatValue,
  LISTED_EDITS,
  listedEdit,
  listedEditOf,
  parseValue,
  placeOf,
  pressedValues,
  readListedCall,
  recipeCalls,
  recipeEditOf,
  scriptCalls,
  silenceAt,
  stepOf,
  valueAt,
  valueBeside,
  valuesText,
  wordsOfEdit,
} from "@/registry/lib/editing/audio-editor";
import { readScript } from "@/registry/lib/engine/sound";

const whole: EditedSound = {
  caret: 1.5,
  channels: 2,
  duration: 8,
  selection: null,
};
const selected: EditedSound = { ...whole, selection: [1, 2.5] };
const edit = (name: string) => {
  const found = listedEdit(name);
  if (!found) {
    throw new Error(`No listed edit ${name}`);
  }
  return found;
};

describe("the list of edits", () => {
  it("offers each edit under one of its kinds, every kind something", () => {
    for (const kind of EDIT_KINDS) {
      expect(LISTED_EDITS.some((each) => each.kind === kind)).toBe(true);
    }
    const names = LISTED_EDITS.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("offers only what audio.js makes", () => {
    const sound = audio.from(1) as unknown as Record<string, unknown>;
    for (const { name } of LISTED_EDITS) {
      expect(typeof sound[name]).toBe("function");
    }
  });

  it("writes a press as audio.js's list does: what it cannot do without, else its first value", () => {
    expect(pressedValues(edit("trim"))).toEqual([-40]);
    expect(pressedValues(edit("highpass"))).toEqual([80]);
    expect(pressedValues(edit("resample"))).toEqual([48_000]);
    expect(pressedValues(edit("vocals"))).toEqual(["isolate"]);
    expect(pressedValues(edit("compressor"))).toEqual([]);
    expect(pressedValues(edit("denoise"))).toEqual([]);
  });

  it("says each value with its unit", () => {
    expect(formatValue(-40, { unit: "dB" })).toBe("−40dB");
    expect(formatValue(8000, { unit: "Hz" })).toBe("8kHz");
    expect(formatValue(80, { unit: "Hz" })).toBe("80Hz");
    expect(formatValue(1.25, { unit: "×" })).toBe("1.25×");
    expect(formatValue(16, { step: 1, unit: "bit" })).toBe("16bit");
    expect(formatValue(Number.NEGATIVE_INFINITY, { unit: "dB" })).toBe("−∞dB");
    expect(formatValue("mp3")).toBe("mp3");
    expect(valuesText(edit("fade"), [1, 1])).toBe("1s, 1s");
  });

  it("makes an edit on all of the sound, or over what is selected", () => {
    expect(listedEditOf(edit("trim"), [-40], whole)).toEqual({
      calls: ["trim(-40)"],
      label: "Trim silence −40dB",
      range: [0, 8],
      track: null,
      type: "calls",
    });
    expect(listedEditOf(edit("normalize"), [-1, "lufs"], selected)).toEqual({
      calls: ["normalize(-1, 'lufs', { at: 1, d: 1.5 })"],
      label: "Normalize −1dB, lufs",
      range: [1, 2.5],
      track: null,
      type: "calls",
    });
    expect(listedEditOf(edit("reverse"), [], whole).calls).toEqual([
      "reverse()",
    ]);
  });

  it("learns a noise where it is selected, and takes it out of all of the sound", () => {
    expect(listedEditOf(edit("denoise"), [], selected)).toMatchObject({
      calls: ["denoise({ noise: { at: 1, d: 1.5 } })"],
      range: [0, 8],
    });
  });

  it("puts silence in at the caret", () => {
    expect(silenceAt(1, whole)).toMatchObject({
      calls: ["insert(1, { at: 1.5 })"],
      label: "1s of silence inserted",
    });
  });

  it("writes its edits into the script, each a step named as the list names it, which keeps the cues where they are", () => {
    const cues = createCues();
    cues.cue(
      { on: true, range: [3, 3], time: 3, track: null, type: "cue" },
      "pointer"
    );
    const made = listedEditOf(edit("highpass"), [80], whole);
    cues.carry(made, 8, "pointer");
    expect(stepOf(made)).toBe(".highpass(80)");
    expect(edited("audio('a.wav')", [made], null)).toBe(
      "audio('a.wav').highpass(80)"
    );
    expect(cues.get().map(({ time }) => time)).toEqual([3]);
    expect(wordsOfEdit(made)).toBe("Highpass 80Hz");
  });

  it("offers the list's edits to the code first, kind by kind, then audio.js's other calls", () => {
    const calls = scriptCalls([
      { name: "highpass", params: ["freq", "order"] },
      { name: "vocoder", params: [] },
    ]);
    expect(calls[0]).toMatchObject({
      // What a press of it in the list writes.
      args: "-40",
      info: "Cut silence from both ends",
      name: "trim",
      params: "threshold",
      section: "Silence",
    });
    expect(calls.filter(({ name }) => name === "highpass")).toHaveLength(1);
    expect(calls.at(-1)).toStrictEqual({ name: "vocoder", params: "" });
    expect([...new Set(calls.flatMap(({ section }) => section ?? []))]).toEqual(
      [...EDIT_KINDS]
    );
  });

  it("reads a call an agent writes, and nothing else", () => {
    expect(readListedCall("trim(-40)")).toEqual({
      edit: edit("trim"),
      values: [-40],
    });
    expect(readListedCall("reverse")).toEqual({
      edit: edit("reverse"),
      values: [],
    });
    expect(readListedCall("normalize(-1, 'lufs')")?.values).toEqual([
      -1,
      "lufs",
    ]);
    expect(readListedCall("highpass")?.values).toEqual([80]);
    expect(readListedCall("play()")).toBeNull();
    expect(readListedCall("trim(-40).save('x')")).toBeNull();
    expect(readListedCall("trim(fetch)")).toBeNull();
    expect(readListedCall("gain({ value: 3 })")).toBeNull();
  });
});

describe("a value dragged along a row", () => {
  it("drags a number of a range, not a choice", () => {
    const [threshold] = edit("trim").settings;
    const [, mode] = edit("normalize").settings;
    expect(dragsValue(threshold, -40)).toBe(true);
    expect(dragsValue(mode, "peak")).toBe(false);
    expect(dragsValue(threshold, "loud")).toBe(false);
    expect(dragsValue(undefined, 1)).toBe(false);
  });

  it("goes along a linear range and back, to its step", () => {
    const [threshold] = edit("trim").settings;
    expect(threshold && placeOf(threshold, -40)).toBe(0.5);
    expect(threshold && valueAt(threshold, 0.5)).toBe(-40);
    expect(threshold && valueAt(threshold, 0.123_456)).toBe(-70.1);
    expect(threshold && valueAt(threshold, 2)).toBe(0);
    expect(threshold && valueAt(threshold, -1)).toBe(-80);
  });

  it("goes along a frequency by ratio, to three figures", () => {
    const [freq] = edit("highpass").settings;
    if (!freq) {
      throw new Error("No cutoff");
    }
    expect(placeOf(freq, 632.455_532)).toBeCloseTo(0.5, 5);
    expect(valueAt(freq, 0.5)).toBe(632);
    expect(valueAt(freq, placeOf(freq, 80))).toBe(80);
    expect(valueAt(freq, 1)).toBe(20_000);
  });

  it("goes to the next value either way, by ratio finer under a power of ten", () => {
    const [freq] = edit("highpass").settings;
    const [gain] = edit("gain").settings;
    if (!(freq && gain)) {
      throw new Error("No settings");
    }
    expect(valueBeside(freq, 80, 1)).toBe(80.1);
    expect(valueBeside(freq, 99.9, 1)).toBe(100);
    expect(valueBeside(freq, 100, 1)).toBe(101);
    expect(valueBeside(freq, 100, -1)).toBe(99.9);
    expect(valueBeside(gain, -2.4, 1)).toBe(-2.3);
    // One written between two values goes to the nearest that way.
    expect(valueBeside(gain, -2.45, 1)).toBe(-2.4);
    expect(valueBeside(gain, -2.45, -1)).toBe(-2.5);
    expect(valueBeside(gain, 12, 1)).toBe(12);
    expect(valueBeside(gain, Number.NEGATIVE_INFINITY, 1)).toBe(-35.9);
  });

  it("reaches both ends of every setting from its default, a value at a time", () => {
    const stalled: string[] = [];
    let settings = 0;
    for (const { name, settings: all } of LISTED_EDITS) {
      for (const setting of all) {
        const { default: from, max, min } = setting;
        if (
          typeof from !== "number" ||
          max === undefined ||
          min === undefined
        ) {
          continue;
        }
        settings += 1;
        for (const [by, end] of [
          [1, max],
          [-1, min],
        ] as const) {
          let value = from;
          let next = valueBeside(setting, value, by);
          while ((next - value) * by > 0) {
            value = next;
            next = valueBeside(setting, value, by);
          }
          if (value !== end) {
            stalled.push(`${name} ${setting.name}: ${value}, not ${end}`);
          }
        }
      }
    }
    expect(settings).toBeGreaterThan(50);
    expect(stalled).toEqual([]);
  });

  it("reads a value typed, in its range and on its step", () => {
    const [freq] = edit("highpass").settings;
    const [gain] = edit("gain").settings;
    if (!(freq && gain)) {
      throw new Error("No settings");
    }
    for (const [text, value] of [
      ["−4.5dB", -4.5],
      ["-4,5 db", -4.5],
      ["-4.46", -4.5],
      ["20", 12],
      ["-100", -36],
      ["", undefined],
      ["loud", undefined],
      ["3 Hz", undefined],
    ] as const) {
      expect([text, parseValue(gain, text)]).toEqual([text, value]);
    }
    for (const [text, value] of [
      ["440", 440],
      ["1.2k", 1200],
      ["1,2 kHz", 1200],
      ["1,200", 1200],
      ["8khz", 8000],
      ["5", 20],
    ] as const) {
      expect([text, parseValue(freq, text)]).toEqual([text, value]);
    }
  });

  it("reads back the text it writes for every setting's default and ends", () => {
    for (const { name, settings } of LISTED_EDITS) {
      for (const setting of settings) {
        const { choices, default: from, max, min } = setting;
        if (choices) {
          continue;
        }
        for (const value of [from, max, min]) {
          const text = formatValue(value as number, setting);
          const read = parseValue(setting, text) as number;
          expect([name, setting.name, formatValue(read, setting)]).toEqual([
            name,
            setting.name,
            text,
          ]);
        }
      }
    }
  });

  it("puts an infinite value at its end", () => {
    const [value] = edit("gain").settings;
    expect(value && placeOf(value, Number.NEGATIVE_INFINITY)).toBe(0);
    expect(value && placeOf(value, Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("makes the edit with the value dragged to", () => {
    const highpass = edit("highpass");
    const [freq] = highpass.settings;
    const values = freq ? [valueAt(freq, 0.5)] : [];
    expect(listedEditOf(highpass, values, whole)).toMatchObject({
      calls: ["highpass(632)"],
      label: "Highpass 632Hz",
    });
  });
});

describe("the recipes", () => {
  it("are each a chain audio.js's script reads", () => {
    for (const recipe of EDIT_RECIPES) {
      for (const channels of [1, 2]) {
        const calls = recipeCalls(recipe, channels);
        expect(calls.length).toBeGreaterThan(1);
        const script = readScript(
          `audio('a.wav')${calls.map((call) => `.${call}`).join("")}`
        );
        expect(script.sounds[0]?.chain.calls.length).toBe(calls.length);
      }
    }
    expect(readScript(`audio('a.wav').${AUTO_EDIT.call}`).sounds).toHaveLength(
      1
    );
  });

  it("keep a record's sides on two channels, and none on one", () => {
    const vinyl = EDIT_RECIPES.find(
      ({ name }) => name === "Restore a vinyl record"
    );
    if (!vinyl) {
      throw new Error("No vinyl recipe");
    }
    expect(recipeEditOf(vinyl, whole).calls).toContain(
      "midside({ mode: 'encode' })"
    );
    expect(recipeEditOf(vinyl, { ...whole, channels: 1 }).calls).not.toContain(
      "midside({ mode: 'encode' })"
    );
  });
});

describe("the list, as an agent drives it", () => {
  const make = (now: EditedSound | null = whole) => {
    const asked: { edit: CallEdit; source: string }[] = [];
    const model = createEditListModel({
      ask: (made, source) => {
        asked.push({ edit: made, source });
      },
      sound: () => now,
    });
    const agent = createModelAgent({ allow: () => true });
    agent.register(model);
    const act = (action: string, ...args: unknown[]) =>
      agent.act({ steps: [{ action, args, ref: "Edit list" }] });
    const entry = () =>
      agent.snapshot().find(({ label }) => label === "Edit list") as Record<
        string,
        unknown
      >;
    return { act, asked, entry };
  };

  it("reads every edit by kind, as its row says it, and the recipes", () => {
    const { entry } = make();
    const kinds = entry().kinds as {
      edits: { call: string; value: string }[];
      kind: string;
    }[];
    expect(kinds.map(({ kind }) => kind)).toEqual([...EDIT_KINDS]);
    expect(kinds[0]?.edits[0]).toMatchObject({
      call: "trim(-40)",
      value: "−40dB",
    });
    expect((entry().recipes as unknown[]).length).toBe(EDIT_RECIPES.length);
  });

  it("makes an edit and a recipe, as the agent's", async () => {
    const { act, asked } = make(selected);
    await act("edit", "highpass(120)");
    expect(asked.at(-1)).toMatchObject({
      edit: { calls: ["highpass(120, { at: 1, d: 1.5 })"] },
      source: "agent",
    });
    await act("recipe", "Loop");
    expect(asked.at(-1)?.edit.calls).toEqual(["trim()", "repeat(4)"]);
  });

  it("refuses what the list does not offer", async () => {
    const { act, asked } = make();
    expect((await act("edit", "play()")).error?.message).toContain(
      "written as a call"
    );
    expect((await act("edit", "denoise")).error?.message).toContain(
      "Select where the noise plays alone"
    );
    expect((await act("recipe", "Nothing")).error?.message).toContain(
      "No such recipe"
    );
    expect(asked).toHaveLength(0);
  });
});

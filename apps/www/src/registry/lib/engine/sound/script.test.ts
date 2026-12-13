import { describe, expect, test } from "bun:test";
import { isChain, readScript, ScriptError } from "./script";

describe("readScript", () => {
  test("reads a chain of calls with numbers, texts, lists and objects", () => {
    const { sounds } = readScript(
      "audio('chime.wav').gain(3, { at: 1, d: 1.5 }).fade(-0.1, { at: 2, curve: 'cos' }).warp([[1, 1], [2, 2.4]])"
    );
    expect(sounds).toHaveLength(1);
    const [only] = sounds;
    expect(only?.name).toBeNull();
    expect(only?.chain.source).toBe("chime.wav");
    expect(only?.chain.calls).toEqual([
      { args: [3, { at: 1, d: 1.5 }], name: "gain" },
      { args: [-0.1, { at: 2, curve: "cos" }], name: "fade" },
      {
        args: [
          [
            [1, 1],
            [2, 2.4],
          ],
        ],
        name: "warp",
      },
    ]);
  });

  test("reads a sound a call takes as a sound, and a text written as JSON", () => {
    const { sounds } = readScript(
      `audio('a.wav').insert(audio("blob:x/\\u0041").crop({ at: 0, d: 1 }), { at: 2, xfade: 0.01 })`
    );
    const [inserted] = sounds[0]?.chain.calls[0]?.args ?? [];
    expect(isChain(inserted)).toBe(true);
    expect(isChain(inserted) && inserted.source).toBe("blob:x/A");
    expect(isChain({ calls: [], source: "a.wav" })).toBe(false);
  });

  test("reads several sounds, a const each, as a mix", () => {
    const { sounds } = readScript(
      "const chime = audio('chime.wav').gain(-200)\nconst handpan = audio('handpan.wav')"
    );
    expect(sounds.map(({ name }) => name)).toEqual(["chime", "handpan"]);
    expect(sounds[0]?.chain.calls).toEqual([{ args: [-200], name: "gain" }]);
  });

  test("refuses what is not a chain of audio.js, saying where", () => {
    expect(() => readScript("fetch('x')")).toThrow("Expected audio(…) at 0");
    expect(() => readScript("audio('a.wav').gain(x)")).toThrow("Unknown x");
    expect(() => readScript("audio('a.wav")).toThrow("Unclosed text");
  });
});

describe("readScript's places", () => {
  /** What stands at `place` in `text`. */
  const at = (text: string, place?: { from: number; to: number }) =>
    place ? text.slice(place.from, place.to) : undefined;

  test("keeps where each sound, step and value stands, an object's values by key", () => {
    const text = "audio('a.wav')\n  .gain(-3, { at: 1, d: 2 })\n  .fade(0.5)";
    const [sound] = readScript(text).sounds;
    const [gain, fade] = sound?.chain.steps ?? [];
    expect(at(text, sound?.place)).toBe(text);
    expect(at(text, sound?.chain.sourcePlace)).toBe("'a.wav'");
    expect(at(text, gain?.place)).toBe(".gain(-3, { at: 1, d: 2 })");
    expect(at(text, gain?.places[0])).toBe("-3");
    expect(at(text, gain?.places[1])).toBe("{ at: 1, d: 2 }");
    expect(at(text, gain?.places[1]?.keys?.d)).toBe("2");
    expect(at(text, fade?.places[0])).toBe("0.5");
    expect(sound?.chain.steps.every(({ on }) => on)).toBe(true);
  });

  test("keeps a list's items, and the steps of a sound a call takes, where they stand in the script", () => {
    const text =
      "audio('a.wav').warp([[1, 1], [2, 2.4]]).mix(audio('b.wav').gain(-6), 0.5)";
    const [warp, mix] = readScript(text).sounds[0]?.chain.steps ?? [];
    expect(at(text, warp?.places[0]?.items?.[1]?.items?.[1])).toBe("2.4");
    const [bed] = mix?.call.args ?? [];
    expect(isChain(bed) && at(text, bed.place)).toBe("audio('b.wav').gain(-6)");
    expect(isChain(bed) && at(text, bed.steps[0]?.places[0])).toBe("-6");
  });

  test("reads a call commented out as a step turned off where it stands, which runs not", () => {
    const text =
      "audio('a.wav')\n  .gain(-3)\n  // .fade(0.5)\n  .reverse() /* .trim(-40) */";
    const { chain } = readScript(text).sounds[0] ?? {};
    expect(chain?.steps.map(({ call, on }) => [call.name, on])).toEqual([
      ["gain", true],
      ["fade", false],
      ["reverse", true],
      ["trim", false],
    ]);
    expect(chain?.calls.map(({ name }) => name)).toEqual(["gain", "reverse"]);
    const [, fade, , trim] = chain?.steps ?? [];
    expect(at(text, fade?.comment)).toBe("// .fade(0.5)");
    expect(at(text, fade?.place)).toBe(".fade(0.5)");
    expect(at(text, fade?.places[0])).toBe("0.5");
    expect(at(text, trim?.comment)).toBe("/* .trim(-40) */");
    expect(at(text, chain?.place)).toBe(text);
  });

  test("reads a comment alone on its line, over steps set in under it, as a group by its name", () => {
    const text =
      "audio('a.wav')\n  .gain(-3)\n  // Master\n    .eq(100, 2)\n    // .limiter(-1)\n  .fade(0.5)";
    const { chain } = readScript(text).sounds[0] ?? {};
    expect(chain?.groups).toHaveLength(1);
    expect(chain?.groups[0]?.name).toBe("Master");
    expect(chain?.groups[0]?.steps).toEqual([1, 2]);
    expect(at(text, chain?.groups[0]?.place)).toBe("// Master");
    expect(chain?.steps.map(({ group }) => group)).toEqual([
      undefined,
      0,
      0,
      undefined,
    ]);
  });

  test("reads a comment over a step not set in under it, or one within a line, as nothing", () => {
    for (const text of [
      "audio('a.wav')\n  // louder\n  .gain(3)",
      "audio('a.wav') /* a note */ .gain(1) // .gain(2) and more",
    ]) {
      const { chain } = readScript(text).sounds[0] ?? {};
      expect(chain?.groups).toEqual([]);
      expect(chain?.steps.map(({ call }) => call.name)).toEqual(["gain"]);
    }
  });

  test("keeps where each statement of several sounds stands, and its name", () => {
    const text = "const a = audio('a.wav').gain(1)\nlet b = audio('b.wav')";
    const [first, second] = readScript(text).sounds;
    expect(at(text, first?.place)).toBe("const a = audio('a.wav').gain(1)");
    expect(at(text, first?.namePlace)).toBe("a");
    expect(at(text, second?.place)).toBe("let b = audio('b.wav')");
    expect(at(text, second?.namePlace)).toBe("b");
    expect(at(text, second?.chain.place)).toBe("audio('b.wav')");
  });

  test("refuses a comment left open, saying where", () => {
    expect(() => readScript("audio('a.wav') /* .gain(1)")).toThrow(
      "Unclosed comment at 15"
    );
  });

  test("says where a script stops, as its error's place", () => {
    try {
      readScript("audio('a.wav').gain(x)");
      throw new Error("read");
    } catch (error) {
      expect(error).toBeInstanceOf(ScriptError);
      expect((error as ScriptError).at).toBe(20);
    }
  });
});

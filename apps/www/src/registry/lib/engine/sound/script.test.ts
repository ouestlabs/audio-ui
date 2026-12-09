import { describe, expect, test } from "bun:test";
import { isChain, readScript } from "./script";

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

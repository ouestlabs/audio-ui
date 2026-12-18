import { describe, expect, test } from "bun:test";
import { createToldVoices, type ToldVoice } from "./voices";

interface Named extends ToldVoice {
  name: string;
}

/** Voices that write down what is done to them. */
function voices(currentTime = 0) {
  const log: string[] = [];
  const told = createToldVoices<Named>(
    { currentTime },
    {
      cut: ({ name }) => log.push(`cut ${name}`),
      letGo: (voice, at) => {
        voice.end = at;
        log.push(`off ${voice.name}@${at}`);
      },
    }
  );
  return { log, told };
}

describe("createToldVoices", () => {
  test("a release lets go of what sounds, what was to end later included, and leaves what has ended", () => {
    const { log, told } = voices();
    told.add({ name: "held", start: 1 });
    told.add({ end: 4, name: "ends later", start: 1 });
    told.add({ end: 2, name: "ended", start: 1 });
    told.release(3);
    expect(log).toEqual(["off held@3", "off ends later@3"]);
  });

  test("a release takes back what begins from then on, let go so it ends", () => {
    const { log, told } = voices();
    told.add({ end: 3.2, name: "short", start: 3.1 });
    told.add({ name: "held", start: 3 });
    told.release(3);
    expect(log).toEqual(["cut short", "off held@3", "cut held"]);
    told.release(3);
    expect(log).toHaveLength(3);
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { drumMachine } from "@/lab/experiments/drum-machine";
import { DrumMachineBench } from "@/lab/experiments/drum-machine/drum-machine.bench";
import { fakeAudio } from "@/lab/experiments/fake-audio";
import { fakeMidiDevice } from "@/lab/experiments/fake-midi";
import type { BenchChange, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function bench(settings: Settings = {}, sources: string[] = []) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (settings.cancel) {
      details.cancel();
      return false;
    }
    return true;
  };
  const props = {
    confirm: settings.confirm ? drumMachine.confirm : undefined,
    onChange,
    settings,
  };
  return render(<DrumMachineBench {...props} />);
}

const run = async (
  steps: { action: string; args?: unknown[]; ref: string }[]
) => {
  let result:
    | Awaited<ReturnType<ReturnType<typeof getAgent>["act"]>>
    | undefined;
  await act(async () => {
    result = await getAgent().act({ steps });
  });
  return result;
};

/** What the agent reaches on the page, by name. */
const labels = () =>
  getAgent()
    .snapshot()
    .filter((each) => each.offPage !== true)
    .map((each) => each.label);

const entry = (label: string) =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === label);

/** The pads as they are drawn, each its name and the letter of the computer's key that strikes it. */
const padsShown = () =>
  [...document.querySelectorAll('[data-slot="pad-item"]')].map((each) => [
    each.textContent,
    each.getAttribute("aria-keyshortcuts"),
  ]);

/** The pads lit, by name. */
const lit = () =>
  [...document.querySelectorAll('[data-slot="pad-item"][data-selected]')].map(
    (each) => each.textContent
  );

/** The pad named `name`. */
const pad = (name: string) => {
  const found = [
    ...document.querySelectorAll<HTMLElement>('[data-slot="pad-item"]'),
  ].find((each) => each.textContent === name);
  if (!found) {
    throw new Error(`No pad ${name}.`);
  }
  return found;
};

const pointer = (type: string, clientY: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX: 50,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
  });

/** A computer's key pressed or let go, by its place. */
const computerKey = async (type: "keydown" | "keyup", code: string) => {
  await act(async () => {
    document.body.dispatchEvent(
      new KeyboardEvent(type, {
        bubbles: true,
        cancelable: true,
        code,
        key: code.replace("Key", "").toLowerCase(),
      })
    );
    await wait(20);
  });
};

/** The pads the kit cut short: its choke closing a pad's gain in 10 ms. */
const chokes = (audio: ReturnType<typeof fakeAudio>) =>
  audio
    .calls("setTargetAtTime")
    .filter(([value, , seconds]) => value === 0 && seconds === 0.01).length;

describe("Drum machine, as an agent sees it", () => {
  it("is the Pads and the Velocity, not their views", () => {
    bench();
    expect(labels()).toStrictEqual(["Pads", "Velocity"]);
    expect(entry("Pads")?.items?.slice(0, 3) as unknown[]).toStrictEqual([
      { label: "Kick", note: 36, value: "kit-kick" },
      { label: "Rim", note: 37, value: "kit-rim" },
      { label: "Snare", note: 38, value: "kit-snare" },
    ]);
  });

  it("strikes a pad by its name or its note, and refuses one it has not with the pads there are", async () => {
    const sources: string[] = [];
    bench({}, sources);
    expect(
      (await run([{ action: "press", args: [38], ref: "Pads" }]))?.ok
    ).toBe(true);
    const refused = await run([
      { action: "playNote", args: ["Cowbell"], ref: "Pads" },
    ]);
    expect(refused?.ok).toBe(false);
    expect(JSON.stringify(refused)).toContain(
      'Pads has the pads Kick, Rim, Snare, Clap, Closed Hat, Low Tom, Open Hat, Mid Tom, Crash, by name (\\"Kick\\") or MIDI note (36).'
    );
    expect(entry("Pads")?.held).toStrictEqual(["Snare"]);
    expect(sources).toStrictEqual(["agent"]);
  });

  it("sounds what it strikes with the pads gone", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      await run([{ action: "playNote", args: ["Snare", 1, 0.1], ref: "Pads" }]);
      expect(audio.started()).toBeGreaterThan(0);
    } finally {
      audio.remove();
    }
  });

  it("brings the app's refusal back, and nothing sounds", async () => {
    const audio = fakeAudio();
    try {
      bench({ cancel: true });
      const result = await run([
        { action: "press", args: ["Snare"], ref: "Pads" },
      ]);
      expect(result?.ok).toBe(false);
      expect(audio.started()).toBe(0);
    } finally {
      audio.remove();
    }
  });

  it("runs each of its examples as written, the pad it has not refused", async () => {
    // One after another, each on a bench of its own.
    const ran = await drumMachine.examples.reduce(
      async (done, example) => {
        const before = await done;
        if (!("steps" in example)) {
          return before;
        }
        bench(example.settings);
        const result = await run(example.steps);
        cleanup();
        return { ...before, [example.label]: result?.ok };
      },
      Promise.resolve({} as Record<string, boolean | undefined>)
    );
    expect(ran).toStrictEqual({
      "A pad it has not": false,
      "Close the hat": true,
      "Hit note 36": true,
      "Hit the snare": true,
      "Hit the snare, no view": true,
      "Velocity 60": true,
    });
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Drum machine in %s, played", (_, settings) => {
  const open = async (more: Settings = {}, sources: string[] = []) => {
    bench({ ...settings, ...more }, sources);
    await act(() => wait(400));
  };

  it("draws the kit's nine pads three to a row, each with the letter of the computer's key that strikes it", async () => {
    await open();
    expect(padsShown()).toStrictEqual([
      ["Kick", "Q"],
      ["Rim", "W"],
      ["Snare", "E"],
      ["Clap", "A"],
      ["Closed Hat", "S"],
      ["Low Tom", "D"],
      ["Open Hat", "Z"],
      ["Mid Tom", "X"],
      ["Crash", "C"],
    ]);
    expect(
      document
        .querySelector<HTMLElement>('[data-slot="pad"]')
        ?.style.getPropertyValue("--pad-columns")
    ).toBe("3");
  });

  it("sounds a pad a pointer strikes, harder toward its top edge, lit while it is held", async () => {
    const audio = fakeAudio();
    try {
      await open();
      const snare = pad("Snare");
      snare.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
      await act(async () => {
        snare.dispatchEvent(pointer("pointerdown", 10));
        await wait(20);
      });
      expect(lit()).toStrictEqual(["Snare"]);
      expect(snare.style.getPropertyValue("--pad-velocity")).toBe("0.925");
      expect(audio.started()).toBeGreaterThan(0);
      await act(async () => {
        document.dispatchEvent(pointer("pointerup", 10));
        await wait(20);
      });
      expect(lit()).toStrictEqual([]);
    } finally {
      audio.remove();
    }
  });

  it("strikes the pads from the computer's keys by their place, held while the key is", async () => {
    const sources: string[] = [];
    await open({}, sources);
    await computerKey("keydown", "KeyE");
    await computerKey("keydown", "KeyQ");
    expect(lit()).toStrictEqual(["Kick", "Snare"]);
    await computerKey("keyup", "KeyE");
    await computerKey("keyup", "KeyQ");
    expect(lit()).toStrictEqual([]);
    expect(sources).toStrictEqual(["keyboard", "keyboard"]);
  });

  it("strikes a pad from a MIDI device by its General MIDI note", async () => {
    const midi = fakeMidiDevice();
    try {
      const sources: string[] = [];
      await open({ "midi.all": true }, sources);
      await midi.send(0x90, 38, 100);
      expect(lit()).toStrictEqual(["Snare"]);
      await midi.send(0x80, 38, 0);
      await midi.send(0x90, 60, 100);
      expect(lit()).toStrictEqual([]);
      expect(sources).toStrictEqual(["midi"]);
    } finally {
      midi.remove();
    }
  });

  it("lights what the agent holds", async () => {
    await open();
    await run([
      { action: "press", args: ["Clap"], ref: "Pads" },
      { action: "press", args: [36], ref: "Pads" },
    ]);
    await act(() => wait(20));
    expect(lit()).toStrictEqual(["Kick", "Clap"]);
  });

  it("cuts the other hat short when a hat is struck, and no other pad", async () => {
    const audio = fakeAudio();
    try {
      await open();
      await computerKey("keydown", "KeyZ");
      expect(chokes(audio)).toBe(1);
      await computerKey("keydown", "KeyQ");
      expect(chokes(audio)).toBe(1);
      await computerKey("keydown", "KeyS");
      expect(chokes(audio)).toBe(2);
      expect(audio.started()).toBeGreaterThan(0);
    } finally {
      audio.remove();
    }
  });
});

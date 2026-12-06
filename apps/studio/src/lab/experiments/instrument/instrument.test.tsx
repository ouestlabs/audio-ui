import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { instrument } from "@/lab/experiments/instrument";
import { InstrumentBench } from "@/lab/experiments/instrument/instrument.bench";
import type { BenchChange, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const allow = () => true;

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
    confirm: settings.confirm ? instrument.confirm : undefined,
    onChange,
    settings,
  };
  return render(<InstrumentBench {...props} />);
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

const entry = (label: string) =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === label);

/** The keys the keyboard shows held, by name. */
const lit = () =>
  [...document.querySelectorAll('[data-slot="piano-key"][data-selected]')].map(
    (key) => key.getAttribute("aria-label")
  );

/** Each key a computer's key plays, by name, with that key's letter. */
const lettered = () =>
  [
    ...document.querySelectorAll('[data-slot="piano-key"][aria-keyshortcuts]'),
  ].map((key) => [
    key.getAttribute("aria-label"),
    key.getAttribute("aria-keyshortcuts"),
  ]);

/** A computer's key pressed or let go, by its place, over `on` (the page by default). */
const computerKey = async (
  type: "keydown" | "keyup",
  code: string,
  on: EventTarget = document.body
) => {
  await act(async () => {
    on.dispatchEvent(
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

/** The page's MIDI, one device whose messages the test sends. */
function fakeMidiDevice() {
  const device: {
    name: string;
    onmidimessage: ((event: { data: Uint8Array }) => void) | null;
  } = { name: "Keys", onmidimessage: null };
  const access = { inputs: new Map([["keys", device]]), onstatechange: null };
  Object.defineProperty(navigator, "requestMIDIAccess", {
    configurable: true,
    value: () => Promise.resolve(access),
  });
  return {
    remove: () => {
      Reflect.deleteProperty(navigator, "requestMIDIAccess");
    },
    send: async (...bytes: number[]) => {
      await act(async () => {
        device.onmidimessage?.({ data: new Uint8Array(bytes) });
        await wait(20);
      });
    },
  };
}

describe("Instrument, as an agent sees it", () => {
  it("is the Keys, the Octave, the Velocity and Hold, not their views", () => {
    bench();
    expect(
      getAgent()
        .snapshot()
        .filter((each) => each.offPage !== true)
        .map((each) => each.label)
    ).toStrictEqual(["Keys", "Octave", "Velocity", "Hold"]);
  });

  it("holds a chord the keys light up, and the app hears each note from the agent", async () => {
    const sources: string[] = [];
    bench({}, sources);
    const result = await run([
      { action: "press", args: ["C4"], ref: "Keys" },
      { action: "press", args: ["E4"], ref: "Keys" },
    ]);
    expect(result?.ok).toBe(true);
    expect(lit()).toStrictEqual(["C4", "E4"]);
    expect(sources).toStrictEqual(["agent", "agent"]);
  });

  it("brings the app's refusal back, and nothing lights up", async () => {
    bench({ cancel: true });
    const result = await run([{ action: "press", args: ["C4"], ref: "Keys" }]);
    expect(result?.ok).toBe(false);
    expect(lit()).toStrictEqual([]);
  });

  it("runs each of its examples as written, the note it has no key for refused", async () => {
    // One after another, each on a bench of its own.
    const ran = await instrument.examples.reduce(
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
      "A note it has no key for": false,
      "An octave down": true,
      "Hold a chord": true,
      "Hold on": true,
      "Play E4": true,
      "Play E4, no view": true,
      "Release the chord": true,
    });
  });

  it("plays, holds and moves the octave with the keyboard gone, and the keyboard shows it when it comes back", async () => {
    const view = bench({ offscreen: true });
    await run([
      { action: "set", args: [3], ref: "Octave" },
      { action: "set", args: [true], ref: "Hold" },
      { action: "press", args: ["G4"], ref: "Keys" },
    ]);
    expect(entry("Keys")).toBeDefined();
    view.rerender(
      <InstrumentBench onChange={allow} settings={{ offscreen: false }} />
    );
    await act(() => wait(20));
    expect(lit()).toStrictEqual(["G4"]);
    expect(lettered()[0]).toStrictEqual(["C3", "A"]);
    expect(
      screen.getByRole("button", { name: "Hold" }).getAttribute("aria-pressed")
    ).toBe("true");
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Instrument in %s, played", (_, settings) => {
  const open = async (more: Settings = {}, sources: string[] = []) => {
    bench({ ...settings, ...more }, sources);
    await act(() => wait(400));
  };
  const hold = () => screen.getByRole("button", { name: "Hold" });

  it("marks the keys the computer's keys play with their letter, from the octave's C", async () => {
    await open();
    expect(lettered()).toStrictEqual([
      ["C4", "A"],
      ["C#4", "W"],
      ["D4", "S"],
      ["D#4", "E"],
      ["E4", "D"],
      ["F4", "F"],
      ["F#4", "T"],
      ["G4", "G"],
      ["G#4", "Y"],
      ["A4", "H"],
      ["A#4", "U"],
      ["B4", "J"],
      ["C5", "K"],
    ]);
  });

  it("plays a key from the computer's key, lit while it is held, from the keyboard", async () => {
    const sources: string[] = [];
    await open({}, sources);
    await computerKey("keydown", "KeyA");
    await computerKey("keydown", "KeyD");
    expect(lit()).toStrictEqual(["C4", "E4"]);
    expect(sources).toStrictEqual(["keyboard", "keyboard"]);
    await computerKey("keyup", "KeyA");
    await computerKey("keyup", "KeyD");
    expect(lit()).toStrictEqual([]);
  });

  it("moves the octave with Z and X and the letters with it, the velocity with C and V", async () => {
    await open();
    await computerKey("keydown", "KeyZ");
    expect(entry("Octave")?.value).toBe(3);
    expect(lettered()[0]).toStrictEqual(["C3", "A"]);
    await computerKey("keydown", "KeyA");
    expect(lit()).toStrictEqual(["C3"]);
    await computerKey("keyup", "KeyA");
    await computerKey("keydown", "KeyX");
    await computerKey("keydown", "KeyX");
    expect(entry("Octave")?.value).toBe(5);
    expect(lettered().at(-1)).toStrictEqual(["C6", "K"]);
    await computerKey("keydown", "KeyV");
    expect(entry("Velocity")?.value).toBe(120);
    await computerKey("keydown", "KeyC");
    await computerKey("keydown", "KeyC");
    expect(entry("Velocity")?.value).toBe(80);
  });

  it("keeps the keys typed in a field: the octave typed plays nothing", async () => {
    await open();
    const control = document.querySelector(
      '[data-slot="number-input-control"]'
    );
    const field = (
      control?.localName === "input" ? control : control?.querySelector("input")
    ) as HTMLInputElement;
    field.focus();
    await computerKey("keydown", "KeyA", field);
    expect(lit()).toStrictEqual([]);
  });

  it("holds from its toggle and from an agent, each read and shown", async () => {
    await open();
    await act(async () => {
      fireEvent.click(hold());
      await wait(20);
    });
    expect(entry("Hold")?.value).toBe(true);
    expect(hold().getAttribute("aria-pressed")).toBe("true");
    await run([{ action: "set", args: [false], ref: "Hold" }]);
    await act(() => wait(20));
    expect(hold().getAttribute("aria-pressed")).toBe("false");
  });

  it("refuses a key the app's guard refuses, and nothing lights up", async () => {
    const sources: string[] = [];
    await open({ cancel: true }, sources);
    await computerKey("keydown", "KeyA");
    expect(lit()).toStrictEqual([]);
    expect(sources).toStrictEqual(["keyboard"]);
  });

  it("plays from a MIDI device, its sustain pedal on Hold", async () => {
    const device = fakeMidiDevice();
    try {
      const sources: string[] = [];
      await open({ midi: true }, sources);
      await device.send(0x90, 64, 100);
      expect(lit()).toStrictEqual(["E4"]);
      expect(sources).toStrictEqual(["midi"]);
      await device.send(0xb0, 64, 127);
      expect(entry("Hold")?.value).toBe(true);
      expect(hold().getAttribute("aria-pressed")).toBe("true");
      await device.send(0x80, 64, 0);
      expect(lit()).toStrictEqual([]);
    } finally {
      device.remove();
    }
  });
});

describe("the Instrument's code", () => {
  it("follows the settings", () => {
    expect(instrument.code({})).toContain("<Piano {...piano} />");
    expect(instrument.code({})).toContain("bindComputerKeys(panel.current");
    expect(instrument.code({})).toContain("bindSustain(keys, hold");
    expect(instrument.code({ web: true })).toContain(
      'bindTrigger(document.querySelector("audio-ui-piano"), keys);'
    );
    expect(instrument.code({ web: true })).toContain(
      'bindToggle(document.querySelector("ui-toggle"), hold);'
    );
    expect(instrument.code({ midi: true })).toContain(
      "bindMidiKeys(midi, { hold, trigger: keys });"
    );
    expect(instrument.code({ cancel: true })).toContain("details.cancel();");
    expect(instrument.code({ offscreen: true })).toContain("return null;");
  });
});

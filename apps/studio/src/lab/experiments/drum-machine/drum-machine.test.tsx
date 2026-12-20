import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { drumMachine } from "@/lab/experiments/drum-machine";
import { DrumMachineBench } from "@/lab/experiments/drum-machine/drum-machine.bench";
import { fakeAudio } from "@/lab/experiments/fake-audio";
import { fakeMidiDevice } from "@/lab/experiments/fake-midi";
import type { BenchChange, Settings } from "@/lab/types";
import {
  BEAT_PRESET,
  createKit,
  KIT_PRESET,
  PATTERN,
  stepsRecorded,
  swungStart,
} from "@/lib/drum-machine";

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

/** The pattern's steps of the pad named `name`, as the agent reads them: where each starts and how hard it plays. */
const patternOf = (name: string) =>
  (
    (entry("Pattern")?.items ?? []) as unknown as {
      lane?: string;
      start: string;
      velocity?: number;
    }[]
  )
    .filter((each) => each.lane === name)
    .map((each) => `${each.start}:${each.velocity}`);

/** The grid's rows, by name. */
const rowsShown = () =>
  [...document.querySelectorAll('[data-slot="sequencer-row"]')].map((each) =>
    each.getAttribute("aria-label")
  );

/** The steps of the row named `name`, in order. */
const cellsOf = (name: string) => [
  ...document.querySelectorAll<HTMLElement>(
    `[data-slot="sequencer-cell"][aria-label^="${name}, step "]`
  ),
];

/** The steps the grid shows on in the row named `name`, counted from 1. */
const stepsShown = (name: string) =>
  cellsOf(name).flatMap((cell, index) =>
    cell.closest("[aria-pressed]")?.getAttribute("aria-pressed") === "true"
      ? [index + 1]
      : []
  );

/** The rows whose velocities the grid draws, by name. */
const velocityRows = () =>
  [...document.querySelectorAll('[data-slot="sequencer-row"]')]
    .filter((each) => each.querySelector('[data-slot="sequencer-velocity"]'))
    .map((each) => each.getAttribute("aria-label"));

/** The pads edged as the one chosen, by name. */
const chosenShown = () =>
  [...document.querySelectorAll("[data-chosen]")].map(
    (each) => each.textContent
  );

/** A key pressed as a person presses it. */
const trusted = (key: string) => {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
  });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

/** A key pressed and let go on `element` as a person does. */
const pressOn = async (element: Element, key: string) => {
  await act(async () => {
    for (const type of ["keydown", "keyup"]) {
      const event = new KeyboardEvent(type, {
        bubbles: true,
        cancelable: true,
        key,
      });
      Object.defineProperty(event, "isTrusted", { value: true });
      element.dispatchEvent(event);
    }
    await wait(50);
  });
};

/** The knob of the pad's control named `name`. */
const knob = (name: string) => {
  const found = document.querySelector(
    `[data-slot="knob-input"][aria-label="${name}"]`
  );
  if (!found) {
    throw new Error(`No knob ${name}.`);
  }
  return found;
};

/** The pad's panel as the page draws it: its name, then each group's knobs by name. */
const panelShown = () => {
  const panel = document.querySelector(
    '[role="group"][aria-label$="Drum Synth"]'
  );
  return [
    panel?.getAttribute("aria-label"),
    ...[...(panel?.querySelectorAll('[role="group"]') ?? [])]
      .map((group) => [
        group.getAttribute("aria-label"),
        [...group.querySelectorAll('[data-slot="knob-input"]')].map((each) =>
          each.getAttribute("aria-label")
        ),
      ])
      .filter(([, knobs]) => knobs?.length),
  ];
};

/** The frequencies the snare's body fell to, one per hit: 180 Hz untuned, twice that an octave up. */
const snareBodies = (audio: ReturnType<typeof fakeAudio>) =>
  audio
    .calls("exponentialRampToValueAtTime")
    .map(([value]) => value)
    .filter((value) => value === 180 || value === 360);

/** What the page says to a screen reader now, from ui-sdk's live regions, which take a message 100 ms after it is given. */
const spoken = () =>
  [...document.querySelectorAll("[data-ui-sdk-announcer]")]
    .map((region) => region.textContent ?? "")
    .join(" ");

/** What a focusable element is. */
const TABBABLE = "a[href], button, input, select, textarea, [tabindex]";

/** What Tab goes through, in its order, by name: the elements in the tab order, shown and not disabled. */
const tabStops = () =>
  [...document.querySelectorAll<HTMLElement>(TABBABLE)]
    .filter(
      (element) =>
        element.tabIndex >= 0 &&
        !element.hasAttribute("disabled") &&
        element.getAttribute("aria-disabled") !== "true" &&
        element.getAttribute("type") !== "hidden" &&
        !element.closest("[hidden], [inert]")
    )
    .map(
      (element) =>
        element.getAttribute("aria-label") ?? element.textContent?.trim()
    );

/** A change the app lets through. */
const allow = () => true;

const undo = async () => {
  await act(async () => {
    screen.getByRole("button", { name: "Undo" }).click();
    await wait(20);
  });
};

describe("Drum machine, as an agent sees it", () => {
  it("is the Pads, the Velocity, the Pattern, the Chosen row, the Kit, the Beat, the Length, the Swing, the Transport, the Pattern recording, the pad chosen's level and sound and the history, not their views", () => {
    bench();
    expect(labels()).toStrictEqual([
      "Pads",
      "Velocity",
      "Pattern",
      "Chosen row",
      "Kit",
      "Beat",
      "Length",
      "Swing",
      "Transport",
      "Pattern recording",
      "Pad level",
      "Kick, Drum Synth",
      "Voice",
      "Tune",
      "Decay",
      "Tone",
      "Snap",
      "Volume",
      "Pan",
      "Undo",
      "Redo",
      "Revert the agent",
    ]);
    expect(entry("Pattern")).toStrictEqual(
      expect.objectContaining({
        count: 12,
        grid: "1/16",
        lanes: [
          "Kick",
          "Rim",
          "Snare",
          "Clap",
          "Closed Hat",
          "Low Tom",
          "Open Hat",
          "Mid Tom",
          "Crash",
        ],
      })
    );
    expect(patternOf("Kick")).toStrictEqual(["1.1.1:1", "1.3.1:1"]);
    expect(patternOf("Snare")).toStrictEqual(["1.2.1:0.8", "1.4.1:0.8"]);
    expect(entry("Pads")?.items?.slice(0, 3) as unknown[]).toStrictEqual([
      { label: "Kick", note: 36, value: "kit-kick" },
      { label: "Rim", note: 37, value: "kit-rim" },
      { label: "Snare", note: 38, value: "kit-snare" },
    ]);
    expect(entry("Transport")).toMatchObject({
      bpm: 120,
      loop: "1.1.1 to 2.1.1",
      playing: false,
      position: "1.1.1",
    });
    expect(entry("Kick, Drum Synth")).toMatchObject({
      groups: {
        Drum: { Tune: "0.0 st", Voice: "Kick" },
        Output: { Volume: "0.0 dB" },
        Sound: { Decay: "5.0", Snap: "5.0", Tone: "5.0" },
      },
    });
    expect(entry("Pan")).toMatchObject({ display: "C", value: 0 });
    expect(entry("Length")).toMatchObject({ display: "16 steps", value: 16 });
    expect(entry("Swing")).toMatchObject({ display: "0%", value: 0 });
    expect(entry("Pad level")).toMatchObject({
      levels: { left: "-∞ dB", right: "-∞ dB" },
    });
  });

  it("makes the pattern two bars and one again, the second bar's steps taken away in the same step of undo", async () => {
    bench();
    const refused = await run([
      { action: "add", args: [{ at: "2.1", lane: "Kick" }], ref: "Pattern" },
    ]);
    expect(refused?.ok).toBe(false);
    await run([
      { action: "set", args: [32], ref: "Length" },
      { action: "add", args: [{ at: "2.1", lane: "Kick" }], ref: "Pattern" },
    ]);
    expect(entry("Pattern")).toMatchObject({ length: "3.1.1" });
    expect(entry("Transport")).toMatchObject({ loop: "1.1.1 to 3.1.1" });
    expect(patternOf("Kick")).toStrictEqual([
      "1.1.1:1",
      "1.3.1:1",
      "2.1.1:0.8",
    ]);
    await run([{ action: "set", args: ["16 steps"], ref: "Length" }]);
    expect(entry("Pattern")).toMatchObject({ length: "2.1.1" });
    expect(entry("Transport")).toMatchObject({ loop: "1.1.1 to 2.1.1" });
    expect(patternOf("Kick")).toStrictEqual(["1.1.1:1", "1.3.1:1"]);
    await undo();
    expect(entry("Length")).toMatchObject({ value: 32 });
    expect(patternOf("Kick")).toStrictEqual([
      "1.1.1:1",
      "1.3.1:1",
      "2.1.1:0.8",
    ]);
    expect(entry("Transport")).toMatchObject({ loop: "1.1.1 to 3.1.1" });
  });

  it("loads a kit and a beat as it chooses them, each one step of undo with what it loads, the link told", async () => {
    const told: Settings[] = [];
    const props = {
      onChange: () => true,
      onSettingsChange: (changes: Settings) => {
        told.push(changes);
      },
      settings: {},
    };
    render(<DrumMachineBench {...props} />);
    await run([{ action: "set", args: ["Deep"], ref: "Kit" }]);
    expect(entry("Kick, Drum Synth")).toMatchObject({
      groups: {
        Drum: { Tune: "-4.0 st" },
        Sound: { Decay: "6.5", Tone: "3.5" },
      },
    });
    expect(told.at(-1)).toMatchObject({ "kit.deep": true });
    await run([{ action: "set", args: ["Two bars"], ref: "Beat" }]);
    expect(entry("Length")).toMatchObject({ value: 32 });
    expect(patternOf("Kick")).toStrictEqual([
      "1.1.1:1",
      "1.3.1:1",
      "2.1.1:1",
      "2.3.1:1",
    ]);
    expect(told.at(-1)).toMatchObject({ "beat.two-bars": true });
    await undo();
    expect(entry("Beat")).toMatchObject({ value: "backbeat" });
    expect(entry("Length")).toMatchObject({ value: 16 });
    expect(patternOf("Kick")).toStrictEqual(["1.1.1:1", "1.3.1:1"]);
    expect(told.at(-1)).toMatchObject({ "beat.two-bars": false });
    await undo();
    expect(entry("Kit")).toMatchObject({ value: "studio" });
    expect(entry("Kick, Drum Synth")).toMatchObject({
      groups: { Drum: { Tune: "0.0 st" } },
    });
  });

  it("opens on the link's kit and beat with nothing to undo, and lists them in its settings", () => {
    bench({ "beat.four-on-the-floor": true, "kit.tight": true });
    expect(entry("Kit")).toMatchObject({ value: "tight" });
    expect(patternOf("Kick")).toStrictEqual([
      "1.1.1:1",
      "1.2.1:1",
      "1.3.1:1",
      "1.4.1:1",
    ]);
    expect(entry("Kick, Drum Synth")).toMatchObject({
      groups: { Drum: { Tune: "+2.0 st" } },
    });
    expect(
      screen.getByRole("button", { name: "Undo" }).getAttribute("aria-disabled")
    ).toBe("true");
    const options = (key: string) =>
      drumMachine.controls.find((control) => control.key === key)?.options;
    expect(options("kit")).toStrictEqual([...KIT_PRESET.options]);
    expect(options("beat")).toStrictEqual([...BEAT_PRESET.options]);
  });

  it("brings the playhead into the pattern when it shortens under it", () => {
    const { length, transport } = createKit();
    length.set(32);
    transport.seek("2.2");
    length.set(16);
    expect(transport.beat()).toBe(1);
  });

  it("writes a pass recorded on the pads to the steps nearest its hits, at their velocities", () => {
    const { pads, pattern } = createKit();
    const hit = (pitch: number, start: number, velocity: number) => ({
      end: start + 0.1,
      pitch,
      start,
      velocity,
    });
    const edits = stepsRecorded({ pads, pattern })({
      at: 0,
      end: PATTERN.length,
      notes: [
        // The clap a hair early on the second sixteenth, then again later and softer: the last.
        hit(39, 0.2, 0.9),
        hit(39, 0.3, 0.4),
        // The kick a little late on three, where a kick is: its velocity.
        hit(36, 2.05, 0.6),
        // The rim just before the end: round to the start.
        hit(37, 3.95, 0.7),
        // A note no pad answers: none.
        hit(60, 1, 1),
      ],
    });
    expect(edits).toStrictEqual([
      {
        item: { lane: "kit-clap", length: 0.25, start: 0.25, velocity: 0.4 },
        type: "add",
      },
      { fields: { velocity: 0.6 }, id: "beat-kit-kick-8", type: "set" },
      {
        item: { lane: "kit-rim", length: 0.25, start: 0, velocity: 0.7 },
        type: "add",
      },
    ]);
  });

  it("records the pads it strikes while the pattern plays, a pass one step of undo", async () => {
    bench();
    await run([{ action: "record", ref: "Pattern recording" }]);
    await act(() => wait(50));
    await run([{ action: "playNote", args: ["Clap", 1, 0.05], ref: "Pads" }]);
    await act(() => wait(100));
    expect(entry("Pattern recording")).toMatchObject({ recording: true });
    await run([{ action: "stop", ref: "Pattern recording" }]);
    expect(patternOf("Clap")).toStrictEqual(["1.1.1:1"]);
    expect(entry("Transport")).toMatchObject({ playing: true });
    await run([{ action: "stop", ref: "Transport" }]);
    await undo();
    expect(patternOf("Clap")).toStrictEqual([]);
  });

  it("swings the off-beat sixteenths: late by up to a third of a step, the others where they are", () => {
    const at = (start: number, swing: number) =>
      swungStart({ id: "step", lane: "kit-kick", length: 0.25, start }, swing);
    expect(at(0.25, 0)).toBe(0.25);
    expect(at(0.25, 100)).toBeCloseTo(0.25 + 0.25 / 3);
    expect(at(0.75, 50)).toBeCloseTo(0.75 + 0.25 / 6);
    expect(at(0.5, 100)).toBe(0.5);
  });

  it("sets the sound of the pad it chooses in the same call, each change one step of undo", async () => {
    bench();
    const result = await run([
      { action: "set", args: ["Snare"], ref: "Chosen row" },
      { action: "set", args: [12], ref: "Tune" },
      { action: "set", args: [-0.5], ref: "Pan" },
    ]);
    expect(result?.ok).toBe(true);
    expect(labels()).toContain("Snare, Drum Synth");
    expect(labels()).not.toContain("Kick, Drum Synth");
    expect(entry("Snare, Drum Synth")).toMatchObject({
      groups: { Drum: { Tune: "+12.0 st", Voice: "Snare" } },
    });
    expect(entry("Pan")).toMatchObject({ display: "L50", value: -0.5 });
    await undo();
    expect(entry("Pan")).toMatchObject({ display: "C" });
    expect(entry("Tune")).toMatchObject({ display: "+12.0 st" });
    await run([{ action: "set", args: ["Kick"], ref: "Chosen row" }]);
    expect(entry("Kick, Drum Synth")).toMatchObject({
      groups: { Drum: { Tune: "0.0 st" } },
    });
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

  it("sounds what it strikes and edits the pattern with the views gone", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      await run([
        { action: "playNote", args: ["Snare", 1, 0.1], ref: "Pads" },
        { action: "add", args: [{ at: "1.1", lane: "Clap" }], ref: "Pattern" },
        { action: "set", args: ["Snare"], ref: "Chosen row" },
        { action: "set", args: [12], ref: "Tune" },
        { action: "playNote", args: ["Snare", 1, 0.1], ref: "Pads" },
      ]);
      expect(audio.started()).toBeGreaterThan(0);
      expect(patternOf("Clap")).toStrictEqual(["1.1.1:0.8"]);
      // The first hit untuned, the second an octave up.
      expect(snareBodies(audio)).toStrictEqual([180, 360]);
    } finally {
      audio.remove();
    }
  });

  it("plays the pattern with the views gone, and stops it", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      await run([
        { action: "tempo", args: [90], ref: "Transport" },
        { action: "play", ref: "Transport" },
      ]);
      await act(() => wait(50));
      expect(entry("Transport")).toMatchObject({ playing: true });
      expect(audio.started()).toBeGreaterThan(0);
      await run([{ action: "stop", ref: "Transport" }]);
      expect(entry("Transport")).toMatchObject({ playing: false });
    } finally {
      audio.remove();
    }
  });

  it("brings the app's refusal back: nothing sounds and the pattern stays", async () => {
    const audio = fakeAudio();
    try {
      bench({ cancel: true });
      const struck = await run([
        { action: "press", args: ["Snare"], ref: "Pads" },
      ]);
      const removed = await run([
        {
          action: "remove",
          args: [{ at: "1.1", lane: "Kick" }],
          ref: "Pattern",
        },
      ]);
      const tuned = await run([{ action: "set", args: [3], ref: "Tune" }]);
      expect(struck?.ok).toBe(false);
      expect(removed?.error?.message).toBe(
        "The change was refused: Pattern stays as it was."
      );
      expect(tuned?.ok).toBe(false);
      expect(entry("Kick, Drum Synth")).toMatchObject({
        groups: { Drum: { Tune: "0.0 st" } },
      });
      expect(audio.started()).toBe(0);
      expect(patternOf("Kick")).toStrictEqual(["1.1.1:1", "1.3.1:1"]);
    } finally {
      audio.remove();
    }
  });

  it("refuses a row it has not with the rows there are", async () => {
    bench();
    const result = await run([
      { action: "add", args: [{ at: "1.1", lane: "Cowbell" }], ref: "Pattern" },
    ]);
    expect(result?.ok).toBe(false);
    expect(JSON.stringify(result)).toContain("Closed Hat");
  });

  it("runs each of its examples as written, the pad and the row it has not refused", async () => {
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
      "A row it has not": false,
      "Add hats": true,
      "Choose the snare": true,
      "Close the hat": true,
      "Deep kit": true,
      "Four on the floor": true,
      "Hit note 36": true,
      "Hit the snare": true,
      "Hit the snare, no view": true,
      "Swing the hats": true,
      "Two bars": true,
      "Play at 90 BPM": true,
      "Play the beat": true,
      "Pan the hat left": true,
      Record: true,
      "Remove a kick": true,
      "Soften a snare": true,
      Stop: true,
      "Stop recording": false,
      "Tune the snare up": true,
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
      // The other pads' chains are built one an idle moment after the first strike.
      await act(() => wait(200));
      const before = chokes(audio);
      await computerKey("keydown", "KeyQ");
      expect(chokes(audio)).toBe(before);
      await computerKey("keydown", "KeyS");
      expect(chokes(audio)).toBe(before + 1);
      expect(audio.started()).toBeGreaterThan(0);
    } finally {
      audio.remove();
    }
  });

  it("draws the pattern beside the pads: a row of sixteen steps per pad, the beat on", async () => {
    await open();
    expect(rowsShown()).toStrictEqual([
      "Kick",
      "Rim",
      "Snare",
      "Clap",
      "Closed Hat",
      "Low Tom",
      "Open Hat",
      "Mid Tom",
      "Crash",
    ]);
    expect(cellsOf("Kick")).toHaveLength(16);
    expect(stepsShown("Kick")).toStrictEqual([1, 9]);
    expect(stepsShown("Snare")).toStrictEqual([5, 13]);
    expect(stepsShown("Closed Hat")).toStrictEqual([1, 3, 5, 7, 9, 11, 13, 15]);
  });

  it("turns a step on with a press and off with Space, each one step of undo", async () => {
    await open();
    const [first] = cellsOf("Clap");
    await act(async () => {
      first?.dispatchEvent(pointer("pointerdown", 10));
      document.dispatchEvent(pointer("pointerup", 10));
      await wait(20);
    });
    expect(stepsShown("Clap")).toStrictEqual([1]);
    await act(async () => {
      cellsOf("Kick")[0]?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: " " })
      );
      await wait(20);
    });
    expect(stepsShown("Kick")).toStrictEqual([9]);
    await undo();
    expect(stepsShown("Kick")).toStrictEqual([1, 9]);
    await undo();
    expect(stepsShown("Clap")).toStrictEqual([]);
  });

  it("paints a stroke across a row as one step of undo", async () => {
    await open();
    for (const [index, cell] of cellsOf("Clap").entries()) {
      const part = cell.closest<HTMLElement>("[data-step]");
      if (part) {
        part.getBoundingClientRect = () => new DOMRect(index * 20, 0, 20, 20);
      }
    }
    const [first] = cellsOf("Clap");
    await act(async () => {
      first?.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          buttons: 1,
          clientX: 10,
          clientY: 10,
          isPrimary: true,
          pointerId: 1,
          pointerType: "mouse",
        })
      );
      document.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          buttons: 1,
          clientX: 70,
          clientY: 10,
          pointerId: 1,
          pointerType: "mouse",
        })
      );
      await wait(50);
      document.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          clientX: 70,
          clientY: 10,
          pointerId: 1,
          pointerType: "mouse",
        })
      );
      await wait(20);
    });
    expect(stepsShown("Clap")).toStrictEqual([1, 2, 3, 4]);
    await undo();
    expect(stepsShown("Clap")).toStrictEqual([]);
  });

  it("shows what the agent adds, removes and softens, each one step of undo", async () => {
    await open();
    await run([
      { action: "add", args: [{ at: "1.1", lane: "Clap" }], ref: "Pattern" },
      { action: "remove", args: [{ at: "1.3", lane: "Kick" }], ref: "Pattern" },
      {
        action: "set",
        args: [{ at: "1.4", lane: "Snare" }, { velocity: 0.4 }],
        ref: "Pattern",
      },
    ]);
    await act(() => wait(20));
    expect(stepsShown("Clap")).toStrictEqual([1]);
    expect(stepsShown("Kick")).toStrictEqual([1]);
    expect(
      Number(
        cellsOf("Snare")[12]?.style.getPropertyValue("--sequencer-cell-level")
      )
    ).toBeCloseTo(0.61);
    await undo();
    expect(patternOf("Snare")).toStrictEqual(["1.2.1:0.8", "1.4.1:0.8"]);
    await undo();
    expect(stepsShown("Kick")).toStrictEqual([1, 9]);
  });

  it("draws the velocities under the chosen pad's row: the pad a person strikes on the pads, or the agent's choice", async () => {
    await open();
    expect(velocityRows()).toStrictEqual(["Kick"]);
    expect(chosenShown()).toStrictEqual(["Kick"]);
    const snare = pad("Snare");
    await act(async () => {
      snare.dispatchEvent(pointer("pointerdown", 10));
      document.dispatchEvent(pointer("pointerup", 10));
      await wait(20);
    });
    expect(velocityRows()).toStrictEqual(["Snare"]);
    expect(chosenShown()).toStrictEqual(["Snare"]);
    await computerKey("keydown", "KeyA");
    await computerKey("keyup", "KeyA");
    expect(velocityRows()).toStrictEqual(["Snare"]);
    await run([{ action: "set", args: ["Clap"], ref: "Chosen row" }]);
    await act(() => wait(20));
    expect(velocityRows()).toStrictEqual(["Clap"]);
    await run([{ action: "press", args: ["Kick"], ref: "Pads" }]);
    await act(() => wait(20));
    expect(chosenShown()).toStrictEqual(["Clap"]);
  });

  it("sets a step's velocity from its bar with the arrows, one step of undo", async () => {
    await open();
    await run([{ action: "set", args: ["Snare"], ref: "Chosen row" }]);
    await act(() => wait(20));
    const bar = document
      .querySelectorAll('[data-slot="sequencer-velocity"]')[4]
      ?.querySelector("input");
    await act(async () => {
      bar?.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" })
      );
      await wait(20);
    });
    expect(patternOf("Snare")).toStrictEqual(["1.2.1:0.75", "1.4.1:0.8"]);
    await undo();
    expect(patternOf("Snare")).toStrictEqual(["1.2.1:0.8", "1.4.1:0.8"]);
  });

  it("plays the pattern round its bar from the transport's bar, Space and the agent, a playhead on the step playing", async () => {
    const audio = fakeAudio();
    try {
      await open();
      const read = () =>
        entry("Transport") as unknown as { playing: boolean; position: string };
      const press = async (name: string) => {
        await act(async () => {
          fireEvent.click(screen.getByRole("button", { name }));
          await wait(80);
        });
      };
      const pressKey = async (key: string) => {
        await act(async () => {
          document.body.dispatchEvent(trusted(key));
          await wait(80);
        });
      };
      expect(read()).toMatchObject({ playing: false, position: "1.1.1" });
      expect(document.querySelectorAll("[data-current]")).toHaveLength(0);
      await press("Play");
      expect(read().playing).toBe(true);
      // The first step at once: the kick and the closed hat, once the page's output has settled.
      expect(audio.started()).toBeGreaterThan(0);
      expect(document.querySelectorAll("[data-current]").length).toBe(9);
      const cancels = audio.calls("cancelScheduledValues").length;
      await press("Pause");
      expect(read().playing).toBe(false);
      expect(document.querySelectorAll("[data-current]")).toHaveLength(0);
      // The chokes not heard yet taken back, on the gain of every pad built so far: the kick and the closed hat at least.
      const taken = audio.calls("cancelScheduledValues").slice(cancels);
      expect(taken.length).toBeGreaterThanOrEqual(2);
      expect(taken.every(([from]) => from === 0)).toBe(true);
      await pressKey(" ");
      expect(read().playing).toBe(true);
      await pressKey(" ");
      expect(read().playing).toBe(false);
      await run([{ action: "tempo", args: [90], ref: "Transport" }]);
      await act(() => wait(20));
      expect(
        (screen.getByRole("textbox", { name: "Tempo" }) as HTMLInputElement)
          .value
      ).toBe("90.00");
      await run([{ action: "play", ref: "Transport" }]);
      expect(read().playing).toBe(true);
      await run([{ action: "stop", ref: "Transport" }]);
      expect(read().playing).toBe(false);
    } finally {
      audio.remove();
    }
  });

  it("draws the panel of the pad chosen under the pads: its Drum Synth's knobs by group, then its pan and its volume, the pad's meter beside it", async () => {
    await open();
    expect(panelShown()).toStrictEqual([
      "Kick, Drum Synth",
      ["Drum", ["Voice", "Tune"]],
      ["Sound", ["Decay", "Tone", "Snap"]],
      ["Output", ["Pan", "Volume"]],
    ]);
    expect(
      document.querySelector('[data-slot="meter"][aria-label="Pad level"]')
    ).not.toBeNull();
    const snare = pad("Snare");
    await act(async () => {
      snare.dispatchEvent(pointer("pointerdown", 10));
      document.dispatchEvent(pointer("pointerup", 10));
      await wait(20);
    });
    expect(panelShown()[0]).toBe("Snare, Drum Synth");
    expect(knob("Voice").getAttribute("aria-valuetext")).toBe("Snare");
  });

  it("hears a knob turned on the pad's next hit, one step of undo, its pan at once", async () => {
    const audio = fakeAudio();
    try {
      await open();
      await run([{ action: "set", args: ["Snare"], ref: "Chosen row" }]);
      await act(() => wait(20));
      const hit = () =>
        run([{ action: "playNote", args: ["Snare", 1, 0.1], ref: "Pads" }]);
      await hit();
      await pressOn(knob("Tune"), "End");
      expect(knob("Tune").getAttribute("aria-valuetext")).toBe("+12.0 st");
      await hit();
      await undo();
      expect(knob("Tune").getAttribute("aria-valuetext")).toBe("0.0 st");
      await hit();
      expect(snareBodies(audio)).toStrictEqual([180, 360, 180]);
      // The pan moves what rings at once: all of it to the left.
      const set = audio.calls("value").length;
      await pressOn(knob("Pan"), "Home");
      expect(knob("Pan").getAttribute("aria-valuetext")).toBe("L100");
      expect(
        audio
          .calls("value")
          .slice(set)
          .map(([value]) => value)
      ).toContain(Math.SQRT2);
    } finally {
      audio.remove();
    }
  });

  it("meters the pad chosen, read by the agent", async () => {
    const audio = fakeAudio();
    try {
      await open();
      await run([{ action: "playNote", args: ["Kick", 1, 0.1], ref: "Pads" }]);
      audio.heard.fill(0.5);
      await act(() => wait(100));
      expect(entry("Pad level")).toMatchObject({
        levels: { left: "-6 dB", right: "-6 dB" },
      });
    } finally {
      audio.remove();
    }
  });

  it("makes the pattern two bars from its head, thirty-two steps a row, one step of undo, and swings from its field", async () => {
    await open();
    expect(cellsOf("Kick")).toHaveLength(16);
    const item = [
      ...document.querySelectorAll('[data-slot="segmented-control-item"]'),
    ].find((each) => each.textContent?.trim() === "32");
    if (!item) {
      throw new Error("No length of 32 steps.");
    }
    await act(async () => {
      fireEvent.click(item);
      await wait(50);
    });
    expect(entry("Length")).toMatchObject({ value: 32 });
    expect(cellsOf("Kick")).toHaveLength(32);
    expect(cellsOf("Kick")[16]?.getAttribute("aria-label")).toBe(
      "Kick, step 17"
    );
    await undo();
    expect(cellsOf("Kick")).toHaveLength(16);
    await run([{ action: "set", args: [60], ref: "Swing" }]);
    await act(() => wait(20));
    const field = [...document.querySelectorAll("input")].find(
      (input) => input.closest("[data-agent-hidden]") && input.value === "60"
    );
    expect(field).toBeDefined();
  });

  it("records the pads struck while it plays from its record button and F9, the hits marked as they come, a pass one step of undo", async () => {
    await open();
    const pressRecord = async () => {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Record" }));
        await wait(80);
      });
    };
    await pressRecord();
    expect(entry("Pattern recording")).toMatchObject({ recording: true });
    const clap = pad("Clap");
    await act(async () => {
      clap.dispatchEvent(pointer("pointerdown", 10));
      document.dispatchEvent(pointer("pointerup", 10));
      await wait(50);
    });
    // Marked on the step nearest it as it comes, written there once the recording stops.
    const marked = cellsOf("Clap").flatMap((cell, index) =>
      cell.hasAttribute("data-recorded") ? [index + 1] : []
    );
    expect(marked).toHaveLength(1);
    await pressRecord();
    expect(entry("Pattern recording")).toMatchObject({ recording: false });
    expect(stepsShown("Clap")).toStrictEqual(marked);
    expect(document.querySelectorAll("[data-recorded]")).toHaveLength(0);
    await undo();
    expect(stepsShown("Clap")).toStrictEqual([]);
    // F9 records and stops too.
    await act(async () => {
      document.body.dispatchEvent(trusted("F9"));
      await wait(80);
    });
    expect(entry("Pattern recording")).toMatchObject({ recording: true });
    await act(async () => {
      document.body.dispatchEvent(trusted("F9"));
      await wait(80);
    });
    expect(entry("Pattern recording")).toMatchObject({ recording: false });
    await run([{ action: "stop", ref: "Transport" }]);
  });

  it("draws the link's beat and two bars of it when the beat is two bars long", async () => {
    await open({ "beat.two-bars": true });
    expect(cellsOf("Kick")).toHaveLength(32);
    expect(stepsShown("Kick")).toStrictEqual([1, 9, 17, 25]);
    expect(stepsShown("Crash")).toStrictEqual([1]);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Drum machine in %s, reached", (_, settings) => {
  const open = async () => {
    bench({ ...settings });
    await act(() => wait(400));
  };

  it("goes through the bar, the pads, the pad's panel, the pattern's head, the grid and its velocities with Tab, one stop each", async () => {
    await open();
    // The position and the transport's menu are drawn and hidden by CSS: a browser passes them by.
    expect(tabStops()).toStrictEqual([
      "Back to the start",
      "Play",
      "Record",
      "Loop",
      "Position in time",
      "Tempo",
      "More",
      "Kick",
      "Voice",
      "Tune",
      "Decay",
      "Tone",
      "Snap",
      "Pan",
      "Volume",
      "Length",
      "16",
      "Swing",
      "Velocity",
      "Kick, step 1",
      "Kick, step 1 velocity",
    ]);
  });

  it("moves along the velocities with the arrows across, the row one stop on the grid's step, up changing one", async () => {
    await open();
    const bar = (step: number) =>
      document.querySelector<HTMLInputElement>(
        `input[aria-label="Kick, step ${step} velocity"]`
      );
    await act(async () => {
      bar(1)?.focus();
      await wait(20);
    });
    await pressOn(bar(1) as HTMLElement, "ArrowRight");
    expect(document.activeElement).toBe(bar(2) as Element);
    await pressOn(bar(2) as HTMLElement, "ArrowRight");
    expect(document.activeElement).toBe(bar(3) as Element);
    await pressOn(bar(3) as HTMLElement, "ArrowLeft");
    expect(document.activeElement).toBe(bar(2) as Element);
    // The row's stop and the grid's on the step it came to.
    expect(tabStops().filter((name) => name?.startsWith("Kick"))).toStrictEqual(
      ["Kick", "Kick, step 2", "Kick, step 2 velocity"]
    );
    await pressOn(bar(2) as HTMLElement, "ArrowLeft");
    await pressOn(bar(1) as HTMLElement, "ArrowDown");
    expect(patternOf("Kick")).toStrictEqual(["1.1.1:0.95", "1.3.1:1"]);
  });

  it("keeps the grid's time and the pads left to right, right to left, the length's names in their own direction", async () => {
    render(
      <div dir="rtl">
        <DrumMachineBench onChange={allow} settings={{ ...settings }} />
      </div>
    );
    await act(() => wait(400));
    expect(
      document
        .querySelector('[data-slot="sequencer"]')
        ?.closest("[dir]")
        ?.getAttribute("dir")
    ).toBe("ltr");
    expect(
      document
        .querySelector('[data-slot="pad"]')
        ?.closest("[dir]")
        ?.getAttribute("dir")
    ).toBe("ltr");
    expect(
      [
        ...document.querySelectorAll('[data-slot="segmented-control-item"]'),
      ].map((item) => item.closest("[dir]")?.getAttribute("dir"))
    ).toStrictEqual(["auto", "auto", "auto", "auto"]);
  });

  it("says what the agent strikes, the pads struck together at once, and not what a person strikes", async () => {
    await open();
    await run([
      { action: "playNote", args: ["Kick", 1, 0.05], ref: "Pads" },
      { action: "playNote", args: ["Closed Hat", 1, 0.05], ref: "Pads" },
    ]);
    await act(() => wait(200));
    expect(spoken()).toContain("Played Kick and Closed Hat.");
    const snare = pad("Snare");
    await act(async () => {
      snare.dispatchEvent(pointer("pointerdown", 10));
      document.dispatchEvent(pointer("pointerup", 10));
      await wait(200);
    });
    expect(spoken()).not.toContain("Snare");
  });
});

describe("the Drum machine's code", () => {
  it("plays the registry's kit from its libs", () => {
    const code = drumMachine.code({});
    expect(code).toContain("const kit = createKit();");
    expect(code).toContain("followRows(sound, kit);");
    expect(code).toContain(
      "playPattern(sound, { pattern, swing, transport });"
    );
    expect(code).toContain("recordedStepsOf({ pads, pattern })");
    expect(code).toContain("LENGTHS.map((steps) => (");
    expect(code).not.toContain("createMidiInput");
    expect(code).not.toContain("guard");
  });

  it("starts at the kit and the beat the settings choose, asking and refusing as they do", () => {
    expect(drumMachine.code({ "beat.breakbeat": true })).toContain(
      'createKit(undefined, { beat: "breakbeat" });'
    );
    expect(drumMachine.code({ confirm: true, "kit.deep": true })).toContain(
      'createKit("Strikes the pads", { kit: "deep" });'
    );
    expect(drumMachine.code({ cancel: true })).toContain("details.cancel();");
    expect(drumMachine.code({ "midi.Pads%2C 2": true })).toContain(
      'bindMidiKeys(midi, { device: "Pads, 2", trigger: pads });'
    );
  });

  it("binds the custom elements on the web, and keeps the sound and the agent with no view", () => {
    const web = drumMachine.code({ web: true });
    expect(web).toContain("bindSequence(grid, pattern);");
    expect(web).not.toContain("@ui-sdk/react");
    const offscreen = drumMachine.code({ offscreen: true });
    expect(offscreen).toContain("return null;");
    expect(offscreen).toContain("createKitSound(kit.rack()");
    expect(offscreen).not.toContain("bindPadKeys");
    expect(offscreen).not.toContain("LENGTHS");
  });
});

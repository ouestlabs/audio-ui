import { afterEach, describe, expect, it, spyOn } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  ORGAN_PRESETS,
  organDevice,
} from "@/components/audio-ui/devices/organ/device";
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { SAY_EVERY } from "@/components/audio-ui/meter/core";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { fakeAudio } from "@/lab/experiments/fake-audio";
import { fakeMidiDevice } from "@/lab/experiments/fake-midi";
import { instrument } from "@/lab/experiments/instrument";
import { InstrumentBench } from "@/lab/experiments/instrument/instrument.bench";
import {
  ALL_PRESET_NAMES,
  INSTRUMENT_IDS,
} from "@/lab/experiments/instrument/instrument.model";
import { choose } from "@/lab/lib/search";
import type { BenchChange, BenchProps, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const allow = () => true;

function bench(
  settings: Settings = {},
  sources: string[] = [],
  told: Pick<BenchProps, "onOptionsChange" | "onSettingsChange"> = {}
) {
  const onChange = (details: BenchChange) => {
    sources.push(details.source ?? "none");
    if (settings.cancel) {
      details.cancel();
      return false;
    }
    return true;
  };
  const props = {
    ...told,
    confirm: settings.confirm ? instrument.confirm : undefined,
    onChange,
    settings,
  };
  return render(<InstrumentBench {...props} />);
}

/** The bar's instrument, its name on the menu's trigger and its preset under it. */
const nameShown = () =>
  document.querySelector('[aria-label^="Instrument:"]')?.closest(".flex-col");

/** What the bar shows under the instrument's name: the preset's, a star after it once a control moved since it was loaded. */
const presetShown = () =>
  [...(nameShown()?.lastElementChild?.childNodes ?? [])]
    .filter(
      (node) => !(node instanceof Element && node.classList.contains("sr-only"))
    )
    .map((node) => node.textContent)
    .join("");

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

/** A key as a person presses it, held down with `repeat`: a script's is "programmatic" to ui-sdk. */
const trusted = (type: "keydown" | "keyup", key: string, repeat = false) => {
  const event = new KeyboardEvent(type, {
    bubbles: true,
    cancelable: true,
    key,
    repeat,
  });
  Object.defineProperty(event, "isTrusted", { value: true });
  return event;
};

/** A key pressed and let go on `element` as a person does, `repeats` more while it is held. */
const pressOn = async (element: Element, key: string, repeats = 0) => {
  await act(async () => {
    element.dispatchEvent(trusted("keydown", key));
    for (let count = 0; count < repeats; count += 1) {
      element.dispatchEvent(trusted("keydown", key, true));
    }
    element.dispatchEvent(trusted("keyup", key));
    await wait(50);
  });
};

/** The knob of the control named `name`. */
const knob = (name: string) => {
  const found = document.querySelector(
    `[data-slot="knob-input"][aria-label="${name}"]`
  );
  if (!found) {
    throw new Error(`No knob ${name}.`);
  }
  return found;
};

/** The panel's groups, each with the names of its controls, as the page draws them. */
const panelGroups = () =>
  [...document.querySelectorAll('[role="group"][aria-label]')]
    .map((group) => [
      group.getAttribute("aria-label"),
      [...group.querySelectorAll('[data-slot="knob-input"]')].map((control) =>
        control.getAttribute("aria-label")
      ),
    ])
    .filter(([, controls]) => controls?.length);

/** What `selector` finds in the panel's group named `group`. */
const inGroup = (group: string, selector: string) => {
  const found = document.querySelector<HTMLElement>(
    `[role="group"][aria-label="${group}"] ${selector}`
  );
  if (!found) {
    throw new Error(`No ${selector} in the ${group}.`);
  }
  return found;
};

/** A part of the filter's pad over its response, by its `data-slot`: its thumb, its control, the response's curve. */
const filterPart = (slot: string) => inGroup("Filter", `[data-slot="${slot}"]`);

/** A handle of the envelope, by its name: "Attack", "Decay and sustain point", "Release and sustain point". */
const envelopePoint = (name: string) =>
  inGroup("Envelope", `[data-slot="envelope-point"][aria-label="${name}"]`);

/** The envelope's points as they are drawn: a handle's name, what it reads and where it sits, in percent of the graph, to a tenth; the ends, which no one moves, hidden. */
const envelopeShown = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[role="group"][aria-label="Envelope"] [data-slot="envelope-point"]'
    ),
  ].map((point) =>
    point.hidden
      ? "hidden"
      : [
          point.getAttribute("aria-label"),
          point.getAttribute("aria-valuetext"),
          Math.round(Number.parseFloat(point.style.left) * 10) / 10,
          Math.round(Number.parseFloat(point.style.bottom) * 10) / 10,
        ]
  );

/** The envelope at the synth's defaults: a 6 ms attack, a 173 ms decay to 70%, a 65 ms release ending at the right edge. */
const DEFAULT_ENVELOPE: ReturnType<typeof envelopeShown> = [
  "hidden",
  ["Attack point", "Attack 6 ms", 2.6, 100],
  ["Decay and sustain point", "Decay 173 ms, sustain 70%", 19, 70],
  ["Release and sustain point", "Release 65 ms, sustain 70%", 87.6, 70],
  "hidden",
];

/** The envelope's four controls, as the agent reads them. */
const stages = () =>
  ["Attack", "Decay", "Sustain", "Release"].map((label) => entry(label)?.value);

/** The pad's thumb: its value as it reads, and where it sits, in percent of the pad. */
const padShown = () => {
  const thumb = filterPart("xypad-thumb");
  return [
    thumb.getAttribute("aria-valuetext"),
    thumb.style.left,
    thumb.style.top,
  ];
};

/** The response's curve, as it is drawn. */
const responseCurve = () =>
  filterPart("plot-curve").querySelector("path")?.getAttribute("d");

/** The values under the pad. */
const padValues = () =>
  [
    ...(filterPart("xypad")
      .closest('[role="group"]')
      ?.querySelectorAll(".tabular-nums > span") ?? []),
  ].map((value) => value.textContent);

/** A press, a move or a release of the mouse, at `clientX` and `clientY`. */
const pointer = (type: string, clientX: number, clientY: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" ? 0 : 1,
    clientX,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
  });

/** A drag of `element` with the mouse as a person makes it, pressed at `from` and let go at `to`, in pixels of the page. */
const drag = async (
  element: Element,
  from: [number, number],
  to: [number, number]
) => {
  const byPerson = (type: string, [x, y]: [number, number]) => {
    const event = pointer(type, x, y);
    Object.defineProperty(event, "isTrusted", { value: true });
    return event;
  };
  await act(async () => {
    element.dispatchEvent(byPerson("pointerdown", from));
    document.dispatchEvent(byPerson("pointermove", to));
    await wait(50);
    document.dispatchEvent(byPerson("pointerup", to));
    await wait(50);
  });
};

/** The envelope's graph measured as 200 by 100 pixels at the page's corner, so a pixel is half a percent across and one up. */
const measureEnvelope = () => {
  inGroup("Envelope", '[data-slot="envelope-graph"]').getBoundingClientRect =
    () => new DOMRect(0, 0, 200, 100);
};

/** The output's meter, channel by channel: its name, what it says, its peak's place in hundredths of its height, and whether it warns and its clip is lit. */
const metered = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[role="group"][aria-label="Output"] [role="meter"]'
    ),
  ].map((channel) => {
    const peak = channel.querySelector<HTMLElement>('[data-slot="meter-peak"]');
    return [
      channel.getAttribute("aria-label"),
      channel.getAttribute("aria-valuetext"),
      peak && !peak.hidden
        ? Math.round(Number.parseFloat(peak.style.bottom))
        : "no peak",
      [
        channel.hasAttribute("data-warning") ? "warning" : "",
        channel.hasAttribute("data-clipped") ? "clipped" : "",
      ].join(""),
    ];
  });

/** What the page says to a screen reader now, from ui-sdk's live regions, which take a message 100 ms after it is given. */
const spoken = () =>
  [...document.querySelectorAll("[data-ui-sdk-announcer]")]
    .map((region) => region.textContent ?? "")
    .filter((text) => text !== "")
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
        element.getAttribute("type") !== "hidden" &&
        !element.closest("[hidden], [inert], [data-agent-hidden] [hidden]")
    )
    .map(
      (element) =>
        element.getAttribute("aria-label") ?? element.textContent?.trim()
    );

/** What draws each control, by the slot of its input: a knob, a fader, else a toggle. */
const DRAWN_BY: Record<string, string> = {
  "fader-input": "fader",
  "knob-input": "knob",
};

/** The panel's sections, each with its controls by name and by what draws them. */
const sectionsShown = () =>
  [...document.querySelectorAll('[role="group"][aria-label]')]
    .map((group): [string | null, string[]] => [
      group.getAttribute("aria-label"),
      [
        ...group.querySelectorAll(
          '[data-slot="knob-input"], [data-slot="fader-input"], button[aria-pressed]'
        ),
      ].map(
        (control) =>
          `${control.getAttribute("aria-label")} ${DRAWN_BY[control.getAttribute("data-slot") ?? ""] ?? "toggle"}`
      ),
    ])
    .filter(([, controls]) => controls.length > 0);

/** The Output's knobs and its meter, in their order. */
const outputRow = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      '[role="group"][aria-label="Output"] [data-slot="knob"], [role="group"][aria-label="Output"] [data-slot="meter"]'
    ),
  ].map((part) => part.getAttribute("data-slot"));

describe("Instrument, as an agent sees it", () => {
  it("is the Instrument, the Keys, the Octave, the Velocity, Hold, its output's level, the Poly Synth, its presets and each of its controls, not their views", () => {
    bench();
    expect(labels()).toStrictEqual([
      "Instrument",
      "Keys",
      "Octave",
      "Velocity",
      "Hold",
      "Output level",
      "Poly Synth",
      "Presets",
      ...polySynthDevice.parameters.map((parameter) => parameter.label),
      "Undo",
      "Redo",
      "Revert the agent",
    ]);
  });

  it("sets a control in the unit it shows and reads the panel by group, the chorus with the controls in no group", async () => {
    bench();
    const result = await run([
      { action: "set", args: ["2 kHz"], ref: "Cutoff" },
      { action: "set", args: ["250 ms"], ref: "Attack" },
      { action: "set", args: ["II"], ref: "Chorus" },
    ]);
    expect(result?.ok).toBe(true);
    expect(entry("Poly Synth")).toMatchObject({
      actions: [],
      groups: {
        Envelope: { Attack: "248 ms" },
        Filter: { Cutoff: "2.0 kHz" },
        Output: { Volume: "-14.1 dB" },
      },
      others: { Chorus: "II" },
    });
  });

  it("loads a preset by its name, every control to its sound, the settings choosing it, and reads it edited once a control moves", async () => {
    const changes: Settings[] = [];
    bench({}, [], { onSettingsChange: (change) => changes.push(change) });
    expect(presetShown()).toBe("Init");
    const result = await run([
      { action: "load", args: ["fat bass"], ref: "Presets" },
    ]);
    expect(result?.ok).toBe(true);
    expect(changes).toStrictEqual([
      choose("preset", ALL_PRESET_NAMES, "Fat Bass"),
    ]);
    expect(entry("Presets")).toMatchObject({
      edited: false,
      value: "Fat Bass",
    });
    expect(entry("Sub")?.value).toBe(8);
    expect(presetShown()).toBe("Fat Bass");
    await run([{ action: "set", args: ["2 kHz"], ref: "Cutoff" }]);
    expect(entry("Presets")).toMatchObject({ edited: true, value: "Fat Bass" });
    expect(presetShown()).toBe("Fat Bass*");
    expect(nameShown()?.textContent).toBe("Poly SynthFat Bass*, edited");
  });

  it("refuses a preset it has not with the names there are, and one the app's guard refuses moves nothing", async () => {
    bench({ cancel: true });
    const missing = await run([
      { action: "load", args: ["Choir"], ref: "Presets" },
    ]);
    expect(JSON.stringify(missing)).toContain(
      'Poly Synth has no preset \\"Choir\\": it has Init, Brass, Strings'
    );
    const refused = await run([
      { action: "load", args: ["Brass"], ref: "Presets" },
    ]);
    expect(refused?.ok).toBe(false);
    expect(entry("Presets")).toMatchObject({ edited: false, value: "Init" });
    expect(entry("Saw")?.value).toBe(7);
  });

  it("refuses a value in a unit the control does not take, with what it takes", async () => {
    bench();
    const result = await run([
      { action: "set", args: ["3 ms"], ref: "Cutoff" },
    ]);
    expect(result?.ok).toBe(false);
    expect(JSON.stringify(result)).toContain(
      'Cutoff takes a number from 0 to 10, or text such as \\"1.2 kHz\\".'
    );
    expect(entry("Poly Synth")).toMatchObject({
      groups: { Filter: { Cutoff: "1.2 kHz" } },
    });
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
      "A cutoff in milliseconds": false,
      "A long release": true,
      "A note it has no key for": false,
      "A preset it has not": false,
      "A ringing filter": true,
      "A slow attack": true,
      "An instrument it has not": false,
      "An octave down": true,
      "Chorus II": true,
      "Hold a chord": true,
      "Hold on": true,
      "Load Brass": true,
      "Open the filter to 2 kHz": true,
      "Open the filter, no view": true,
      "Play E4": true,
      "Play E4, no view": true,
      "Play the organ": true,
      "Pull the 4' drawbar": true,
      "Release the chord": true,
      "Set the output level": false,
      "Turn the volume down": true,
    });
  });

  it("plays, holds, moves the octave and sets a control with the views gone, and the views show it when they come back", async () => {
    const view = bench({ offscreen: true });
    await run([
      { action: "set", args: [3], ref: "Octave" },
      { action: "set", args: [true], ref: "Hold" },
      { action: "press", args: ["G4"], ref: "Keys" },
      { action: "set", args: ["2 kHz"], ref: "Cutoff" },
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
    expect(padShown()[0]).toBe("2.0 kHz, 2.8 dB");
  });

  it("reads the output's level in dB with the views gone, silent before a note, and refuses to set it", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      expect(entry("Output level")).toMatchObject({
        actions: [],
        clipped: [],
        component: "signal",
        kind: "levels",
        levels: { left: "-∞ dB", right: "-∞ dB" },
        unit: "dBFS",
      });
      await run([{ action: "press", args: ["C4"], ref: "Keys" }]);
      audio.heard.splice(0, 2, 0.5, 0.25);
      await act(() => wait(80));
      expect(entry("Output level")).toMatchObject({
        levels: { left: "-6 dB", right: "-12 dB" },
        peaks: { left: "-6 dB", right: "-12 dB" },
      });
      const result = await run([
        { action: "set", args: [-6], ref: "Output level" },
      ]);
      expect(result?.ok).toBe(false);
    } finally {
      audio.remove();
    }
  });

  it("switches the instrument by its name, the next step reaching its controls, the keys, the octave and the notes held staying", async () => {
    bench();
    await run([
      { action: "set", args: [3], ref: "Octave" },
      { action: "press", args: ["C4"], ref: "Keys" },
    ]);
    const result = await run([
      { action: "set", args: ["Organ"], ref: "Instrument" },
      { action: "set", args: [6], ref: "Drawbar 4'" },
    ]);
    expect(result?.ok).toBe(true);
    expect(labels()).toStrictEqual([
      "Instrument",
      "Keys",
      "Octave",
      "Velocity",
      "Hold",
      "Output level",
      "Organ",
      "Presets",
      ...organDevice.parameters.map((parameter) => parameter.label),
      "Undo",
      "Redo",
      "Revert the agent",
    ]);
    expect(entry("Drawbar 4'")?.value).toBe(6);
    expect(entry("Organ")).toMatchObject({
      groups: { Tone: { "Key click": "3.0" } },
      others: { "Drawbar 4'": "6", Rotary: "Slow" },
    });
    expect(entry("Octave")?.value).toBe(3);
    expect(lit()).toStrictEqual(["C4"]);
  });

  it("refuses an instrument it has not with the five there are, and keeps the one playing", async () => {
    bench();
    const result = await run([
      { action: "set", args: ["Harp"], ref: "Instrument" },
    ]);
    expect(result?.ok).toBe(false);
    expect(JSON.stringify(result)).toContain(
      "Poly Synth, Electric Piano, Organ, String Machine, Tape Keys"
    );
    expect(entry("Poly Synth")).toBeDefined();
  });

  it("keeps each instrument's sound and its undo: back on the poly synth, its cutoff where it was, an undo taking it back, the organ's drawbar where it was", async () => {
    bench();
    await run([
      { action: "set", args: ["2 kHz"], ref: "Cutoff" },
      { action: "set", args: ["Organ"], ref: "Instrument" },
      { action: "set", args: [6], ref: "Drawbar 4'" },
      { action: "set", args: ["Poly Synth"], ref: "Instrument" },
    ]);
    expect(entry("Poly Synth")).toMatchObject({
      groups: { Filter: { Cutoff: "2.0 kHz" } },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(50);
    });
    expect(entry("Cutoff")?.value).toBe(6);
    await run([{ action: "set", args: ["Organ"], ref: "Instrument" }]);
    expect(entry("Drawbar 4'")?.value).toBe(6);
  });

  it("writes the instrument chosen to the settings with its preset, lists its presets there, and plays the one the settings choose", async () => {
    const changes: Settings[] = [];
    const listed: string[][] = [];
    const told = {
      onOptionsChange: (
        key: string,
        options: readonly { label: string; value: string }[]
      ) => {
        if (key === "preset") {
          listed.push(options.map((option) => option.value));
        }
      },
      onSettingsChange: (change: Settings) => changes.push(change),
    };
    const view = bench({}, [], told);
    await act(() => wait(20));
    expect(listed.at(-1)).toContain("Brass");
    await run([{ action: "set", args: ["Organ"], ref: "Instrument" }]);
    expect(changes.at(-1)).toStrictEqual({
      ...choose("instrument", INSTRUMENT_IDS, "organ"),
      ...choose("preset", ALL_PRESET_NAMES, "Init"),
    });
    await act(() => wait(20));
    expect(listed.at(-1)).toStrictEqual(ORGAN_PRESETS.map((each) => each.name));
    await run([{ action: "load", args: ["Jazz"], ref: "Presets" }]);
    expect(changes.at(-1)).toStrictEqual(
      choose("preset", ALL_PRESET_NAMES, "Jazz")
    );
    view.rerender(
      <InstrumentBench
        onChange={allow}
        {...told}
        settings={{ "instrument.string-machine": true }}
      />
    );
    await act(() => wait(20));
    expect(entry("String Machine")).toBeDefined();
    expect(entry("Organ")).toBeUndefined();
  });

  it("says a chord the agent holds once, not key by key, and nothing of what a person plays", async () => {
    bench();
    await run([
      { action: "press", args: ["C4"], ref: "Keys" },
      { action: "press", args: ["E4"], ref: "Keys" },
      { action: "press", args: ["G4"], ref: "Keys" },
    ]);
    await act(() => wait(200));
    expect(spoken()).toBe("Held C4, E4 and G4.");
    await computerKey("keydown", "KeyD");
    await act(() => wait(200));
    expect(spoken()).toBe("Held C4, E4 and G4.");
  });

  it("holds sixteen notes at once, a voice each, the seventeenth taking the oldest's", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      const press = (notes: string[]) =>
        run(
          notes.map((note) => ({ action: "press", args: [note], ref: "Keys" }))
        );
      await run([{ action: "set", args: [true], ref: "Hold" }]);
      await press([
        "C3",
        "D3",
        "E3",
        "F3",
        "G3",
        "A3",
        "B3",
        "C4",
        "D4",
        "E4",
        "F4",
        "G4",
        "A4",
        "B4",
        "C5",
        "D5",
      ]);
      expect(audio.stopped()).toBe(0);
      await press(["E5"]);
      expect(audio.stopped()).toBeGreaterThan(0);
    } finally {
      audio.remove();
    }
  });

  it("plays the notes sounding on the instrument chosen at once", async () => {
    const audio = fakeAudio();
    try {
      bench({ offscreen: true });
      const switched = async (name: string) => {
        const before = audio.started();
        await run([{ action: "set", args: [name], ref: "Instrument" }]);
        return audio.started() - before;
      };
      await run([{ action: "press", args: ["C4"], ref: "Keys" }]);
      const held = await switched("Organ");
      await run([{ action: "release", args: ["C4"], ref: "Keys" }]);
      await switched("Poly Synth");
      const silent = await switched("Organ");
      expect(held).toBeGreaterThan(silent);
    } finally {
      audio.remove();
    }
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Instrument in %s, set", (_, settings) => {
  const open = async (more: Settings = {}, sources: string[] = []) => {
    bench({ ...settings, ...more }, sources);
    await act(() => wait(400));
  };
  const undo = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(50);
    });
  };

  it("draws the synth's controls in its sections, the cutoff and the resonance on the filter's pad over its response, a knob each for the others, the chorus's and the volume's, the output's meter after them", async () => {
    await open();
    expect(panelGroups()).toStrictEqual([
      ["Oscillators", ["Saw", "Pulse", "Pulse width", "Sub", "Noise"]],
      ["Filter", ["Envelope amount", "Key follow"]],
      ["Envelope", ["Attack", "Decay", "Sustain", "Release"]],
      ["Vibrato", ["Vibrato rate", "Vibrato depth"]],
      ["Output", ["Chorus", "Volume"]],
    ]);
    expect(outputRow()).toStrictEqual(["knob", "knob", "meter"]);
    expect(metered()).toStrictEqual([
      ["Output level, left", "-∞ dB", "no peak", ""],
      ["Output level, right", "-∞ dB", "no peak", ""],
    ]);
    expect(filterPart("xypad-thumb").getAttribute("aria-label")).toBe(
      "Cutoff and Resonance"
    );
    expect(padShown()).toStrictEqual(["1.2 kHz, 2.8 dB", "60%", "80%"]);
    expect(padValues()).toStrictEqual(["Cutoff 1.2 kHz", "Resonance 2.8 dB"]);
    expect(responseCurve()).toStartWith("M 0 0.66");
    expect(filterPart("plot").getAttribute("aria-hidden")).toBe("true");
  });

  it("moves the cutoff and the resonance with a drag on the filter's pad, one gesture of both and one step of undo, the curve and the values with them", async () => {
    await open();
    filterPart("xypad-control").getBoundingClientRect = () =>
      new DOMRect(0, 0, 200, 100);
    const before = responseCurve();
    await act(async () => {
      filterPart("xypad-control").dispatchEvent(
        pointer("pointerdown", 100, 50)
      );
      document.dispatchEvent(pointer("pointermove", 160, 20));
      await wait(50);
      document.dispatchEvent(pointer("pointerup", 160, 20));
      await wait(50);
    });
    expect([entry("Cutoff")?.value, entry("Resonance")?.value]).toStrictEqual([
      8, 8,
    ]);
    expect(padShown()).toStrictEqual(["3.8 kHz, 11.2 dB", "80%", "20%"]);
    expect(padValues()).toStrictEqual(["Cutoff 3.8 kHz", "Resonance 11.2 dB"]);
    expect(responseCurve()).not.toBe(before);
    await undo();
    expect([entry("Cutoff")?.value, entry("Resonance")?.value]).toStrictEqual([
      6, 2,
    ]);
    expect(responseCurve()).toBe(before);
  });

  it("steps the cutoff and the resonance by one of their steps with the arrows on the pad, a step of undo each", async () => {
    await open();
    await pressOn(filterPart("xypad-thumb"), "ArrowRight");
    await pressOn(filterPart("xypad-thumb"), "ArrowUp");
    expect([entry("Cutoff")?.value, entry("Resonance")?.value]).toStrictEqual([
      6.1, 2.1,
    ]);
    expect(padShown()[0]).toBe("1.3 kHz, 2.9 dB");
    await undo();
    expect([entry("Cutoff")?.value, entry("Resonance")?.value]).toStrictEqual([
      6.1, 2,
    ]);
  });

  it("moves the pad's thumb and the curve as the agent sets the cutoff and the resonance in their units", async () => {
    await open();
    const before = responseCurve();
    await run([
      { action: "set", args: ["4 kHz"], ref: "Cutoff" },
      { action: "set", args: ["7 dB"], ref: "Resonance" },
    ]);
    await act(() => wait(20));
    expect(padShown()).toStrictEqual(["4.1 kHz, 7.0 dB", "81%", "50%"]);
    expect(padValues()).toStrictEqual(["Cutoff 4.1 kHz", "Resonance 7.0 dB"]);
    expect(responseCurve()).not.toBe(before);
  });

  it("draws each channel's level and peak from what the synth plays, a level 6 dB under full scale warning and a sample at full scale lighting its clip, the peak held once it falls silent, as the agent reads them", async () => {
    const audio = fakeAudio();
    try {
      await open();
      await run([{ action: "press", args: ["C4"], ref: "Keys" }]);
      audio.heard.splice(0, 2, 0.6, 0.25);
      // A channel says its level at most every `SAY_EVERY`.
      await act(() => wait(SAY_EVERY + 50));
      expect(metered()).toStrictEqual([
        ["Output level, left", "-4.4 dB", 89, "warning"],
        ["Output level, right", "-12 dB", 69, ""],
      ]);
      audio.heard.splice(0, 2, 1.2, 0.25);
      await act(() => wait(SAY_EVERY + 50));
      expect(metered()[0]).toStrictEqual([
        "Output level, left",
        "1.6 dB",
        100,
        "clipped",
      ]);
      expect(entry("Output level")).toMatchObject({
        clipped: ["left"],
        peaks: { left: "1.6 dB", right: "-12 dB" },
      });
      audio.heard.splice(0, 2, 0, 0);
      await act(() => wait(150));
      // The left falls under 0 dB, 1.8 dB in 150 ms, still over the warning.
      expect(metered().map(([, , peak, state]) => [peak, state])).toStrictEqual(
        [
          [100, "warningclipped"],
          [69, ""],
        ]
      );
      expect(entry("Output level")).toMatchObject({
        clipped: ["left"],
        peaks: { left: "1.6 dB", right: "-12 dB" },
      });
    } finally {
      audio.remove();
    }
  });

  it("draws the envelope, a handle for each point a person moves, named and read by its stages, one tab stop, Home, End and the pages going from one to another", async () => {
    await open();
    expect(envelopeShown()).toStrictEqual(DEFAULT_ENVELOPE);
    expect(
      inGroup("Envelope", '[aria-label="Attack, decay, sustain and release"]')
    ).toBeDefined();
    expect(envelopePoint("Attack point").tabIndex).toBe(0);
    await pressOn(envelopePoint("Attack point"), "End");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Release and sustain point"
    );
    await pressOn(envelopePoint("Release and sustain point"), "PageDown");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Decay and sustain point"
    );
    await pressOn(envelopePoint("Decay and sustain point"), "Home");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Attack point"
    );
  });

  it("sets the decay and the sustain with a drag of their point, one gesture of both and one step of undo, the knobs and the release's point with them", async () => {
    await open();
    measureEnvelope();
    await drag(envelopePoint("Decay and sustain point"), [38, 30], [40, 60]);
    expect(stages()).toStrictEqual([1, 5.4, 4, 3]);
    expect(knob("Decay").getAttribute("aria-valuetext")).toBe(
      polySynthDevice.format("decay", 5.4)
    );
    expect(knob("Sustain").getAttribute("aria-valuetext")).toBe("40%");
    expect(envelopeShown()).toStrictEqual([
      "hidden",
      ["Attack point", "Attack 6 ms", 2.6, 100],
      ["Decay and sustain point", "Decay 218 ms, sustain 40%", 19.9, 40],
      ["Release and sustain point", "Release 65 ms, sustain 40%", 87.6, 40],
      "hidden",
    ]);
    await undo();
    expect(stages()).toStrictEqual([1, 5, 7, 3]);
    expect(envelopeShown()).toStrictEqual(DEFAULT_ENVELOPE);
  });

  it("sets the attack alone with a drag of its peak, the decay's point moving along, the peak staying at the top", async () => {
    await open();
    measureEnvelope();
    await drag(envelopePoint("Attack point"), [5, 0], [20, 50]);
    expect(stages()).toStrictEqual([3.9, 5, 7, 3]);
    expect(envelopeShown()).toStrictEqual([
      "hidden",
      ["Attack point", "Attack 36 ms", 10.1, 100],
      ["Decay and sustain point", "Decay 173 ms, sustain 70%", 26.5, 70],
      ["Release and sustain point", "Release 65 ms, sustain 70%", 87.6, 70],
      "hidden",
    ]);
  });

  it("steps a point with the arrows, a step of undo each: the release's start to the right, a shorter release, then up, the sustain", async () => {
    await open();
    await pressOn(envelopePoint("Release and sustain point"), "ArrowRight");
    await pressOn(envelopePoint("Release and sustain point"), "ArrowUp");
    expect(stages()).toStrictEqual([1, 5, 7.1, 2.6]);
    expect(
      envelopePoint("Release and sustain point").getAttribute("aria-valuetext")
    ).toBe("Release 50 ms, sustain 71%");
    await undo();
    expect(stages()).toStrictEqual([1, 5, 7, 2.6]);
  });

  it("moves its points as a knob turns and as the agent sets a stage in its unit", async () => {
    await open();
    await pressOn(knob("Sustain"), "ArrowUp");
    await run([{ action: "set", args: ["3 s"], ref: "Release" }]);
    await act(() => wait(20));
    expect(envelopeShown()).toStrictEqual([
      "hidden",
      ["Attack point", "Attack 6 ms", 2.6, 100],
      ["Decay and sustain point", "Decay 173 ms, sustain 71%", 19, 71],
      ["Release and sustain point", "Release 3.04 s, sustain 71%", 72, 71],
      "hidden",
    ]);
  });

  it("keeps the envelope's points where they are when the app's guard refuses a drag", async () => {
    const sources: string[] = [];
    await open({ cancel: true }, sources);
    measureEnvelope();
    await drag(envelopePoint("Decay and sustain point"), [38, 30], [40, 60]);
    expect(stages()).toStrictEqual([1, 5, 7, 3]);
    expect(envelopeShown()).toStrictEqual(DEFAULT_ENVELOPE);
    expect(sources[0]).toBe("mouse");
  });

  it("shows on its knob a control the agent sets in its unit", async () => {
    await open();
    await run([{ action: "set", args: ["250 ms"], ref: "Attack" }]);
    await act(() => wait(20));
    expect(knob("Attack").getAttribute("aria-valuetext")).toBe("248 ms");
  });

  it("takes a key held on a knob as one step of undo, its repeats taken back at once", async () => {
    await open();
    await pressOn(knob("Saw"), "ArrowUp", 2);
    expect(entry("Saw")?.value).toBeGreaterThan(7);
    await undo();
    expect(entry("Saw")?.value).toBe(7);
    expect(knob("Saw").getAttribute("aria-valuetext")).toBe("7.0");
  });

  it("turns the chorus a detent per option, a tick at each, from its knob and from an agent", async () => {
    await open();
    expect(
      knob("Chorus")
        .closest('[data-slot="knob"]')
        ?.querySelectorAll('[data-slot="knob-mark-tick"]').length
    ).toBe(3);
    expect(knob("Chorus").getAttribute("aria-valuetext")).toBe("I");
    await pressOn(knob("Chorus"), "ArrowUp");
    expect(entry("Chorus")?.value).toBe("II");
    expect(knob("Chorus").getAttribute("aria-valuetext")).toBe("II");
    await run([{ action: "set", args: ["Off"], ref: "Chorus" }]);
    await act(() => wait(20));
    expect(knob("Chorus").getAttribute("aria-valuetext")).toBe("Off");
  });

  it("starts at the settings' preset and loads the one chosen there, each knob to its sound, the bar starring it once a knob moves, each one step of undo the settings follow", async () => {
    const changes: Settings[] = [];
    const tell = (change: Settings) => changes.push(change);
    const view = bench({ ...settings, "preset.Brass": true }, [], {
      onSettingsChange: tell,
    });
    await act(() => wait(400));
    expect(presetShown()).toBe("Brass");
    expect(knob("Saw").getAttribute("aria-valuetext")).toBe(
      polySynthDevice.format("saw", 9)
    );
    view.rerender(
      <InstrumentBench
        onChange={allow}
        onSettingsChange={tell}
        settings={{ ...settings, "preset.Strings": true }}
      />
    );
    await act(() => wait(50));
    expect(presetShown()).toBe("Strings");
    expect(knob("Attack").getAttribute("aria-valuetext")).toBe(
      polySynthDevice.format("attack", 6)
    );
    await pressOn(knob("Saw"), "ArrowUp");
    expect(presetShown()).toBe("Strings*");
    await undo();
    expect(presetShown()).toBe("Strings");
    await undo();
    expect(presetShown()).toBe("Brass");
    expect(knob("Attack").getAttribute("aria-valuetext")).toBe(
      polySynthDevice.format("attack", 2)
    );
    expect(changes.at(-1)).toStrictEqual(
      choose("preset", ALL_PRESET_NAMES, "Brass")
    );
  });

  it("keeps a knob where it is when the app's guard refuses its change", async () => {
    const sources: string[] = [];
    await open({ cancel: true }, sources);
    await pressOn(knob("Saw"), "ArrowUp");
    expect(entry("Saw")?.value).toBe(7);
    expect(knob("Saw").getAttribute("aria-valuetext")).toBe("7.0");
    expect(sources).toStrictEqual(["keyboard"]);
  });

  it("keeps the filter's pad, its curve and its values where they are when the app's guard refuses a key or a drag", async () => {
    await open({ cancel: true });
    const before = responseCurve();
    const shown = padShown();
    const values = padValues();
    await pressOn(filterPart("xypad-thumb"), "ArrowRight");
    filterPart("xypad-control").getBoundingClientRect = () =>
      new DOMRect(0, 0, 200, 100);
    await act(async () => {
      filterPart("xypad-control").dispatchEvent(
        pointer("pointerdown", 100, 50)
      );
      document.dispatchEvent(pointer("pointermove", 160, 20));
      await wait(50);
      document.dispatchEvent(pointer("pointerup", 160, 20));
      await wait(50);
    });
    expect([entry("Cutoff")?.value, entry("Resonance")?.value]).toStrictEqual([
      6, 2,
    ]);
    expect(padShown()).toStrictEqual(shown);
    expect(padValues()).toStrictEqual(values);
    expect(responseCurve()).toBe(before);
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
      await open({ "midi.all": true }, sources);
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

  it("plays from the MIDI device chosen alone, the devices the page reaches listed in the settings' choice, the one chosen while it is not connected too", async () => {
    const devices = fakeMidiDevice("Keys", "Pads, 2");
    const listed: { label: string; value: string }[][] = [];
    const onOptionsChange = (
      key: string,
      options: readonly { label: string; value: string }[]
    ) => {
      if (key === "midi") {
        listed.push([...options]);
      }
    };
    try {
      const view = bench({ ...settings, "midi.Drums": true }, [], {
        onOptionsChange,
      });
      await act(() => wait(400));
      expect(listed.at(-1)).toStrictEqual([
        { label: "Keys", value: "Keys" },
        { label: "Pads, 2", value: "Pads%2C 2" },
        { label: "Drums (not connected)", value: "Drums" },
      ]);
      await devices.sendFrom("Keys", 0x90, 64, 100);
      expect(lit()).toStrictEqual([]);
      view.rerender(
        <InstrumentBench
          onChange={allow}
          onOptionsChange={onOptionsChange}
          settings={{ ...settings, "midi.Pads%2C 2": true }}
        />
      );
      await act(() => wait(50));
      await devices.sendFrom("Keys", 0x90, 64, 100);
      expect(lit()).toStrictEqual([]);
      await devices.sendFrom("Pads, 2", 0x90, 67, 100);
      expect(lit()).toStrictEqual(["G4"]);
    } finally {
      devices.remove();
    }
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Instrument in %s, chosen", (_, settings) => {
  const open = async (more: Settings = {}) => {
    bench({ ...settings, ...more });
    await act(() => wait(400));
  };
  const trigger = () =>
    document.querySelector<HTMLElement>('[aria-label^="Instrument:"]');
  /** The instrument chosen from the bar's menu, as a person clicks it. */
  const pick = async (name: string) => {
    await act(async () => {
      trigger()?.click();
      await wait(50);
    });
    await act(async () => {
      screen.getByRole("menuitemradio", { name }).click();
      await wait(50);
    });
  };

  it("names the instrument playing on the bar's menu, the five in it, the one playing checked", async () => {
    await open();
    expect(trigger()?.getAttribute("aria-label")).toBe(
      "Instrument: Poly Synth"
    );
    await act(async () => {
      trigger()?.click();
      await wait(50);
    });
    expect(
      screen
        .getAllByRole("menuitemradio")
        .map((item) => [item.textContent, item.getAttribute("aria-checked")])
    ).toStrictEqual([
      ["Poly Synth", "true"],
      ["Electric Piano", "false"],
      ["Organ", "false"],
      ["String Machine", "false"],
      ["Tape Keys", "false"],
    ]);
  });

  it("draws the organ chosen there from its description: its drawbars on faders before its groups, its percussion on a toggle, its rotary at the head of the output", async () => {
    await open();
    await pick("Organ");
    expect(trigger()?.getAttribute("aria-label")).toBe("Instrument: Organ");
    expect(presetShown()).toBe("Init");
    expect(sectionsShown()).toStrictEqual([
      [
        "Drawbars",
        organDevice.parameters
          .filter((parameter) => parameter.id.startsWith("drawbar"))
          .map((parameter) => `${parameter.label} fader`),
      ],
      [
        "Percussion",
        [
          "Percussion toggle",
          "Percussion harmonic knob",
          "Percussion decay knob",
        ],
      ],
      ["Tone", ["Key click knob", "Drive knob"]],
      ["Output", ["Rotary knob", "Volume knob"]],
    ]);
    expect(outputRow()).toStrictEqual(["knob", "knob", "meter"]);
  });

  it("moves a drawbar from its fader and turns the percussion on from its toggle, each one step of undo", async () => {
    await open({ "instrument.organ": true });
    const fader = document.querySelector<HTMLElement>(
      '[data-slot="fader-input"][aria-label="Drawbar 4\'"]'
    );
    await pressOn(fader as HTMLElement, "ArrowUp");
    expect(entry("Drawbar 4'")?.value).toBe(1);
    const percussion = screen.getByRole("button", { name: "Percussion" });
    await act(async () => {
      fireEvent.click(percussion);
      await wait(20);
    });
    expect(entry("Percussion")?.value).toBe(true);
    expect(percussion.getAttribute("aria-pressed")).toBe("true");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(50);
    });
    expect(entry("Percussion")?.value).toBe(false);
    expect(entry("Drawbar 4'")?.value).toBe(1);
  });

  it("puts the tape keys' track at the head of its tape, and the electric piano's and the string machine's controls in their groups", async () => {
    await open({ "instrument.tape-keys": true });
    expect(sectionsShown()).toStrictEqual([
      [
        "Tape",
        ["Track knob", "Speed knob", "Wow and flutter knob", "Tone knob"],
      ],
      ["Output", ["Volume knob"]],
    ]);
    await run([{ action: "set", args: ["Electric Piano"], ref: "Instrument" }]);
    await act(() => wait(20));
    expect(sectionsShown().map(([group]) => group)).toStrictEqual([
      "Tone",
      "Pickup",
      "Tremolo",
      "Output",
    ]);
    await run([{ action: "set", args: ["String Machine"], ref: "Instrument" }]);
    await act(() => wait(20));
    expect(sectionsShown().map(([group]) => group)).toStrictEqual([
      "Registers",
      "Tone",
      "Bow",
      "Output",
    ]);
  });

  it("keeps the keys, the octave and the notes held as one is chosen, the computer's keys playing the next", async () => {
    await open();
    await computerKey("keydown", "KeyZ");
    await run([
      { action: "set", args: [true], ref: "Hold" },
      { action: "press", args: ["E4"], ref: "Keys" },
    ]);
    await pick("String Machine");
    expect(lit()).toStrictEqual(["E4"]);
    expect(lettered()[0]).toStrictEqual(["C3", "A"]);
    await computerKey("keydown", "KeyA");
    expect(lit()).toStrictEqual(["C3", "E4"]);
  });

  it("undoes on the instrument playing: nothing on the organ, then the poly synth's knob once it is back", async () => {
    await open();
    await pressOn(knob("Saw"), "ArrowUp");
    await pick("Organ");
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(
      undo.hasAttribute("disabled") ||
        undo.getAttribute("aria-disabled") === "true"
    ).toBe(true);
    await pick("Poly Synth");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(50);
    });
    expect(entry("Saw")?.value).toBe(7);
  });
});

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Instrument in %s, reached", (_, settings) => {
  const open = async (more: Settings = {}) => {
    bench({ ...settings, ...more });
    await act(() => wait(400));
  };

  it("goes through the bar, the panel group by group and the keyboard with Tab, one stop a control", async () => {
    await open();
    expect(tabStops()).toStrictEqual([
      "Instrument: Poly Synth",
      "Octave",
      "Velocity",
      "Hold",
      "Undo",
      "Redo",
      "Saw",
      "Pulse",
      "Pulse width",
      "Sub",
      "Noise",
      "Cutoff and Resonance",
      "Envelope amount",
      "Key follow",
      "Attack point",
      "Attack",
      "Decay",
      "Sustain",
      "Release",
      "Vibrato rate",
      "Vibrato depth",
      "Chorus",
      "Volume",
      "C4",
    ]);
  });

  it("types a knob's value from Enter on it, the knob getting the focus back", async () => {
    await open();
    const saw = knob("Saw") as HTMLElement;
    saw.focus();
    await act(async () => {
      saw.dispatchEvent(trusted("keydown", "Enter"));
      await wait(20);
    });
    // On the web the part holds the input.
    const part = document.querySelector('[data-slot="knob-value-input"]');
    const field =
      part?.localName === "input" ? part : part?.querySelector("input");
    expect(document.activeElement).toBe(field as Element);
    await act(async () => {
      fireEvent.change(field as HTMLInputElement, { target: { value: "9" } });
      fireEvent.keyDown(field as HTMLInputElement, { key: "Enter" });
      await wait(20);
    });
    expect(entry("Saw")?.value).toBe(9);
    expect(document.activeElement).toBe(knob("Saw"));
  });

  it("keeps the bar to one row, its last controls in a ⋯ popover where the row has no room, played from there", async () => {
    // The page has no layout here: the row 400 px wide, the name 100 px, each control 150 px.
    const measured = spyOn(Element.prototype, "getBoundingClientRect");
    measured.mockImplementation(function (this: Element) {
      let width = 0;
      if (this.querySelector(":scope > [data-fold-head]")) {
        width = 400;
      } else if (this.hasAttribute("data-fold-head")) {
        width = 100;
      } else if (this.hasAttribute("data-fold-item")) {
        width = 150;
      }
      return DOMRect.fromRect({ height: 0, width, x: 0, y: 0 });
    });
    try {
      await open();
      const row = document.querySelector("[data-fold-head]")
        ?.parentElement as HTMLElement;
      const inRow = () =>
        [...row.children].map(
          (child) =>
            child.getAttribute("aria-label") ??
            child.querySelector("[aria-label]")?.getAttribute("aria-label")
        );
      // The name, the octave and the ⋯ button fit in 400 px, the velocity after them would not.
      expect(inRow()).toStrictEqual([
        "Instrument: Poly Synth",
        "Octave",
        "More controls",
      ]);
      expect(screen.queryByRole("button", { name: "Hold" })).toBeNull();
      await act(async () => {
        screen.getByRole("button", { name: "More controls" }).click();
        await wait(50);
      });
      const folded = screen.getByRole("dialog", { name: "More controls" });
      expect(folded.querySelector('[aria-label="Velocity"]')).not.toBeNull();
      await act(async () => {
        (folded.querySelector("button[aria-pressed]") as HTMLElement).click();
        await wait(20);
      });
      expect(entry("Hold")?.value).toBe(true);
      // The agent reaches every control, folded or not.
      expect(labels()).toContain("Velocity");
    } finally {
      measured.mockRestore();
    }
  });

  it("keeps the keyboard's low notes on the left right to left, and its values read in their own direction", async () => {
    render(
      <div dir="rtl">
        <InstrumentBench onChange={allow} settings={{ ...settings }} />
      </div>
    );
    await act(() => wait(400));
    const leftOf = (name: string) =>
      Number.parseFloat(
        document.querySelector<HTMLElement>(
          `[data-slot="piano-key"][aria-label="${name}"]`
        )?.style.left ?? "NaN"
      );
    expect(leftOf("C3")).toBeLessThan(leftOf("C4"));
    expect(leftOf("C4")).toBeLessThan(leftOf("C5"));
    expect(
      document.querySelector('[data-slot="knob-value"]')?.getAttribute("dir")
    ).toBe("auto");
  });
});

/** A mouse at a point, its button held but on a release, Alt or Shift held as it says. */
const mouse = (
  type: string,
  {
    altKey = false,
    clientX = 5,
    clientY = 0,
    shiftKey = false,
  }: {
    altKey?: boolean;
    clientX?: number;
    clientY?: number;
    shiftKey?: boolean;
  }
) =>
  new PointerEvent(type, {
    altKey,
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
    cancelable: true,
    clientX,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
    shiftKey,
  });

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)(
  "Instrument in %s, its controls as a person uses them",
  (_, settings) => {
    const open = async (more: Settings = {}) => {
      bench({ ...settings, ...more });
      await act(() => wait(400));
    };
    const undo = async () => {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Undo" }));
        await wait(50);
      });
    };
    /** The part `slot` of the control whose input is named `name`: a knob's or a fader's. */
    const partOf = (name: string, slot: string) => {
      const input = document.querySelector(
        `[aria-label="${name}"][data-slot$="-input"]`
      );
      const kind = input?.getAttribute("data-slot")?.replace("-input", "");
      const found = input
        ?.closest(`[data-slot="${kind}"]`)
        ?.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
      if (!found) {
        throw new Error(`No ${slot} of ${name}.`);
      }
      return found;
    };
    const control = (name: string) =>
      document.querySelector<HTMLElement>(
        `[aria-label="${name}"][data-slot$="-input"]`
      ) as HTMLElement;
    const wheel = async (element: HTMLElement) => {
      await act(async () => {
        for (const deltaY of [-1, -1, -1, -1]) {
          element.dispatchEvent(
            new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY })
          );
        }
        await wait(50);
      });
    };
    /** Opens a knob's readout with a double click and returns its field: the input itself, or the one inside the web part. */
    const readoutOf = async (name: string) => {
      await act(async () => {
        fireEvent.doubleClick(partOf(name, "knob-value"));
        await wait(50);
      });
      const part = document.querySelector<HTMLElement>(
        '[data-slot="knob-value-input"]'
      );
      const field =
        part?.localName === "input" ? part : part?.querySelector("input");
      if (!(field instanceof HTMLInputElement)) {
        throw new Error(`No readout field of ${name}.`);
      }
      return field;
    };
    const type = async (
      field: HTMLInputElement,
      text: string,
      end: "Enter" | "Escape"
    ) => {
      await act(async () => {
        field.value = text;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(trusted("keydown", end));
        await wait(50);
      });
    };

    /** The field of the bar named `name`: its input, inside ui-sdk's element on the web. */
    const fieldOf = (name: string) => {
      const named = document.querySelector<HTMLElement>(
        `[data-slot="number-input-control"][aria-label="${name}"], [data-slot="number-input-control"] [aria-label="${name}"]`
      );
      const field =
        named?.localName === "input" ? named : named?.querySelector("input");
      if (!(field instanceof HTMLInputElement)) {
        throw new Error(`No field ${name}.`);
      }
      return field;
    };
    const typeInField = async (
      field: HTMLInputElement,
      text: string,
      end: "Enter" | "Escape" = "Enter"
    ) => {
      await act(async () => {
        field.focus();
        fireEvent.input(field, { target: { value: text } });
        field.dispatchEvent(trusted("keydown", end));
        await wait(50);
      });
    };
    /** The fader of `name` measured 100 px tall, then dragged from `from` to `to` on it, let go or not. */
    const dragFader = async (
      name: string,
      from: number,
      to: number,
      { letGo = true, shiftKey = false, onTrack = false } = {}
    ) => {
      partOf(name, "fader-control").getBoundingClientRect = () =>
        new DOMRect(0, 0, 20, 100);
      const pressed = partOf(name, onTrack ? "fader-control" : "fader-thumb");
      await act(async () => {
        pressed.dispatchEvent(mouse("pointerdown", { clientY: from }));
        document.dispatchEvent(mouse("pointermove", { clientY: to, shiftKey }));
        await wait(50);
        if (letGo) {
          document.dispatchEvent(mouse("pointerup", { clientY: to }));
          await wait(50);
        }
      });
    };
    const undone = () =>
      screen
        .getByRole("button", { name: "Undo" })
        .getAttribute("aria-disabled") === "true";

    it("takes a key held on a knob as one step of undo, its repeats moving it", async () => {
      await open();
      const attack = control("Attack");
      await act(async () => {
        attack.dispatchEvent(trusted("keydown", "ArrowUp"));
        attack.dispatchEvent(trusted("keydown", "ArrowUp", true));
        attack.dispatchEvent(trusted("keydown", "ArrowUp", true));
        attack.dispatchEvent(trusted("keyup", "ArrowUp"));
        await wait(50);
      });
      expect(entry("Attack")?.value).toBeGreaterThan(1);
      expect(entry("Attack")).not.toHaveProperty("gesture");
      await undo();
      expect(entry("Attack")?.value).toBe(1);
    });

    it("takes a run of the wheel on a knob as one step of undo, once it rests, the agent reading it while it goes", async () => {
      await open();
      await wheel(partOf("Attack", "knob-control"));
      expect(entry("Attack")).toMatchObject({ gesture: "wheel" });
      expect(entry("Attack")?.value).toBeGreaterThan(1);
      await act(() => wait(350));
      expect(entry("Attack")).not.toHaveProperty("gesture");
      await undo();
      expect(entry("Attack")?.value).toBe(1);
    });

    const knobResets: [string, () => void][] = [
      [
        "a double tap",
        () => {
          for (const tap of [1, 2]) {
            partOf("Attack", "knob-control").dispatchEvent(
              mouse("pointerdown", { clientX: tap })
            );
            document.dispatchEvent(mouse("pointerup", {}));
          }
        },
      ],
      [
        "Alt and a press",
        () =>
          partOf("Attack", "knob-control").dispatchEvent(
            mouse("pointerdown", { altKey: true })
          ),
      ],
      [
        "Delete",
        () => control("Attack").dispatchEvent(trusted("keydown", "Delete")),
      ],
    ];

    it.each(knobResets)(
      "returns a knob to its default on %s, one step of undo",
      async (_name, gesture) => {
        await open();
        await run([{ action: "set", args: [5], ref: "Attack" }]);
        await act(async () => {
          gesture();
          await wait(50);
        });
        expect(entry("Attack")?.value).toBe(1);
        await undo();
        expect(entry("Attack")?.value).toBe(5);
      }
    );

    it("takes a value typed in a knob's readout as one step of undo, and keeps it open on text that is no value until Escape", async () => {
      await open();
      await type(await readoutOf("Attack"), "7", "Enter");
      expect(entry("Attack")?.value).toBe(7);
      expect(
        document.querySelector('[data-slot="knob-value-input"]')
      ).toBeNull();
      await undo();
      expect(entry("Attack")?.value).toBe(1);
      const field = await readoutOf("Attack");
      await type(field, "open", "Enter");
      expect(field.isConnected).toBe(true);
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(entry("Attack")?.value).toBe(1);
      await type(field, "open", "Escape");
      expect(field.isConnected).toBe(false);
      expect(entry("Attack")?.value).toBe(1);
    });

    it("takes a run of the wheel on a fader as one step of undo, once it rests", async () => {
      await open({ "instrument.organ": true });
      await wheel(partOf("Drawbar 4'", "fader-control"));
      expect(entry("Drawbar 4'")).toMatchObject({ gesture: "wheel" });
      expect(entry("Drawbar 4'")?.value).toBeGreaterThan(0);
      await act(() => wait(350));
      expect(entry("Drawbar 4'")).not.toHaveProperty("gesture");
      await undo();
      expect(entry("Drawbar 4'")?.value).toBe(0);
    });

    it("gives a fader's drag up on Escape, nothing to undo, the agent reading the drag while it goes, and commits one let go as one step of undo", async () => {
      await open({ "instrument.organ": true });
      await dragFader("Drawbar 4'", 100, 60, { letGo: false });
      expect(entry("Drawbar 4'")).toMatchObject({ gesture: "drag" });
      expect(entry("Drawbar 4'")?.value).toBeGreaterThan(0);
      await act(async () => {
        document.dispatchEvent(trusted("keydown", "Escape"));
        await wait(50);
      });
      expect(entry("Drawbar 4'")).toMatchObject({ value: 0 });
      expect(entry("Drawbar 4'")).not.toHaveProperty("gesture");
      expect(undone()).toBe(true);
      await dragFader("Drawbar 4'", 100, 60);
      expect(entry("Drawbar 4'")?.value).toBeGreaterThan(0);
      await undo();
      expect(entry("Drawbar 4'")?.value).toBe(0);
    });

    it("moves a fader a quarter as far with Shift held through a drag", async () => {
      await open({ "instrument.organ": true });
      // Pressed on its track at the middle, then 40 px up with Shift: a tenth of the travel, where 40 px is four.
      await dragFader("Drawbar 4'", 50, 10, { onTrack: true, shiftKey: true });
      // 0.6 of the travel: 5 of 8, where the same drag without Shift reaches 7.
      expect(entry("Drawbar 4'")?.value).toBe(5);
      await undo();
      expect(entry("Drawbar 4'")?.value).toBe(0);
    });

    const faderResets: [string, () => void][] = [
      [
        "a double click",
        () =>
          partOf("Drawbar 4'", "fader-control").dispatchEvent(
            new MouseEvent("dblclick", { bubbles: true })
          ),
      ],
      [
        "Alt and a press",
        () =>
          partOf("Drawbar 4'", "fader-control").dispatchEvent(
            mouse("pointerdown", { altKey: true })
          ),
      ],
      [
        "Backspace",
        () =>
          control("Drawbar 4'").dispatchEvent(trusted("keydown", "Backspace")),
      ],
    ];

    it.each(faderResets)(
      "returns a fader to its default on %s, one step of undo",
      async (_name, gesture) => {
        await open({ "instrument.organ": true });
        await run([{ action: "set", args: [6], ref: "Drawbar 4'" }]);
        await act(async () => {
          gesture();
          await wait(50);
        });
        expect(entry("Drawbar 4'")?.value).toBe(0);
        await undo();
        expect(entry("Drawbar 4'")?.value).toBe(6);
      }
    );

    it("takes a value typed in a field of the bar, keeps text that is no value said refused until Escape, and returns to its default on a double click on its name", async () => {
      await open();
      const velocity = fieldOf("Velocity");
      await typeInField(velocity, "90");
      expect(entry("Velocity")?.value).toBe(90);
      await typeInField(velocity, "open");
      expect(velocity.value).toBe("open");
      expect(velocity.getAttribute("aria-invalid")).toBe("true");
      expect(entry("Velocity")?.value).toBe(90);
      await act(async () => {
        velocity.dispatchEvent(trusted("keydown", "Escape"));
        await wait(50);
      });
      expect(velocity.value).toBe("90");
      const name = velocity
        .closest('[data-slot="number-input"]')
        ?.querySelector<HTMLElement>('[data-slot="number-input-scrub-area"]');
      await act(async () => {
        name?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        await wait(50);
      });
      expect(entry("Velocity")?.value).toBe(100);
    });
  }
);

describe("the Instrument's code", () => {
  it("follows the settings", () => {
    expect(instrument.code({})).toContain("<Piano {...piano} />");
    expect(instrument.code({})).toContain("bindComputerKeys(panel.current");
    expect(instrument.code({})).toContain("bindSustain(keys, hold");
    expect(instrument.code({})).toContain("sayNotes(keys);");
    expect(instrument.code({})).toContain(
      "synth.subscribe((state) => engine.update(state));"
    );
    expect(instrument.code({})).toContain("history.track(control);");
    expect(instrument.code({})).toContain(
      "const { knob } = useChoice(control);"
    );
    expect(instrument.code({})).toContain(
      "// The controls in no group, before the groups: Chorus."
    );
    expect(instrument.code({})).toContain("<Knob {...knob} editableValue />");
    expect(instrument.code({})).toContain(
      "const { values, ...pad } = useXY(cutoff, resonance, history);"
    );
    expect(instrument.code({})).toContain(
      '<XYPad {...pad} valueDisplay="hidden" />'
    );
    expect(instrument.code({})).toContain(
      "const envelope = createDeviceEnvelope({"
    );
    expect(instrument.code({})).toContain(
      "<Envelope {...useEnvelope(envelope, history)} />"
    );
    expect(instrument.code({ web: true })).toContain(
      'bindEnvelope(document.querySelector("audio-ui-envelope"), envelope, history);'
    );
    expect(instrument.code({ web: true })).toContain(
      'bindTrigger(document.querySelector("audio-ui-piano"), keys);'
    );
    expect(instrument.code({})).toContain(
      'const levels = createLevels({ id: "output", label: "Output level" });'
    );
    expect(instrument.code({})).toContain("levels.listen(engine.output);");
    expect(instrument.code({})).toContain(
      "<Meter aria-label={levels.label} max={0} min={-60} source={levels.source} warnThreshold={-6} />"
    );
    expect(instrument.code({})).toContain(
      '{group.parameters.includes(synth.parameter("volume")) ? <OutputMeter /> : null}'
    );
    expect(instrument.code({ web: true })).toContain(
      'document.querySelector("audio-ui-meter").source = levels.source;'
    );
    expect(instrument.code({ web: true })).not.toContain("audio-ui-fader");
    expect(instrument.code({ offscreen: true })).toContain(
      "levels.listen(engine.output);"
    );
    expect(instrument.code({ web: true })).toContain(
      'bindToggle(document.querySelector("#hold"), hold);'
    );
    expect(instrument.code({ web: true })).toContain(
      'bindParameter(knob, synth.parameter(knob.dataset.choice), "travel");'
    );
    expect(instrument.code({ web: true })).toContain(
      "bindParameter(knob, synth.parameter(knob.dataset.control));"
    );
    expect(instrument.code({ web: true })).toContain(
      'bindXY(document.querySelector("audio-ui-xypad"), cutoff, resonance, history);'
    );
    expect(instrument.code({ "midi.all": true })).toContain(
      "bindMidiKeys(midi, { hold, trigger: keys });"
    );
    expect(instrument.code({ "midi.Pads%2C 2": true })).toContain(
      'bindMidiKeys(midi, { device: "Pads, 2", hold, trigger: keys });'
    );
    expect(instrument.code({ cancel: true })).toContain("details.cancel();");
    expect(instrument.code({})).toContain(
      "const presets = createDevicePresets(synth, POLY_SYNTH_PRESETS, { history });"
    );
    expect(instrument.code({ "preset.Organ": true })).toContain(
      'createDeviceControls(polySynthDevice, { state: polySynthPreset("Organ") });'
    );
    expect(instrument.code({ "preset.Organ": true })).toContain(
      'createDevicePresets(synth, POLY_SYNTH_PRESETS, { history, value: "Organ" });'
    );
    const organ = { "instrument.organ": true };
    expect(instrument.code(organ)).toContain(
      "const synth = createDeviceControls(organDevice);"
    );
    expect(instrument.code(organ)).toContain(
      "createDevicePresets(synth, ORGAN_PRESETS, { history });"
    );
    expect(instrument.code(organ)).toContain(
      "const drawbars = ORGAN_DRAWBARS.map(({ id }) => synth.parameter(id));"
    );
    expect(instrument.code(organ)).toContain(
      "<FaderControl control={each} key={each.id} />"
    );
    expect(instrument.code(organ)).toContain(
      "return <ToggleControl control={control} />;"
    );
    expect(instrument.code(organ)).not.toContain("useXY");
    expect(instrument.code(organ)).not.toContain("createDeviceEnvelope");
    expect(instrument.code({ ...organ, "preset.Jazz": true })).toContain(
      'createDeviceControls(organDevice, { state: organPreset("Jazz") });'
    );
    expect(instrument.code({ ...organ, web: true })).toContain(
      'bindParameter(fader, synth.parameter(fader.dataset.drawbar), "travel");'
    );
    expect(instrument.code({ ...organ, web: true })).toContain(
      "bindToggle(button, synth.parameter(button.dataset.toggle));"
    );
    expect(instrument.code({ "instrument.tape-keys": true })).not.toContain(
      "createDevicePresets"
    );
    expect(instrument.code({ "instrument.tape-keys": true })).toContain(
      "// The controls in no group, before the groups: Track."
    );
    expect(instrument.code({ offscreen: true })).toContain("return null;");
    expect(instrument.code({ offscreen: true })).not.toContain("useParameter");
    expect(instrument.code({ offscreen: true })).not.toContain(
      "biquadResponse"
    );
    expect(instrument.code({ offscreen: true })).not.toContain(
      "createDeviceEnvelope"
    );
  });
});

import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { parameter } from "@/lab/experiments/parameter";
import { ParameterBench } from "@/lab/experiments/parameter/parameter.bench";
import type { BenchChange, Settings } from "@/lab/types";

setAllow((step) => step.confirm === undefined);

afterEach(cleanup);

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
    confirm: settings.confirm ? parameter.confirm : undefined,
    onChange,
    settings,
  };
  const view = render(<ParameterBench {...props} />);
  return {
    ...view,
    again: (next: Settings) =>
      view.rerender(<ParameterBench {...props} settings={next} />),
  };
}

const toTwoKilohertz = {
  steps: [{ action: "set", args: ["2 kHz"], ref: "Cutoff" }],
};

const input = (slot: string) => {
  const found = document.querySelector<HTMLInputElement>(
    `[data-slot="${slot}"]`
  );
  if (!found) {
    throw new Error(`No ${slot}.`);
  }
  return found;
};

/** What each view shows: the knob's value, the fader's text, the field's number, its input inside ui-sdk's element on the web. */
const shown = () => {
  const field = input("number-input-control");
  return [
    Number(input("knob-input").value),
    input("fader-input").getAttribute("aria-valuetext"),
    (field.localName === "input" ? field : field.querySelector("input"))?.value,
  ];
};

const cutoffs = () =>
  getAgent()
    .snapshot()
    .filter((entry) => entry.offPage !== true && entry.label === "Cutoff");

describe("Parameter, as an agent sees it", () => {
  it("is one Cutoff, the parameter, not its three views", () => {
    bench();
    expect(cutoffs()).toStrictEqual([
      expect.objectContaining({
        actions: ["set", "reset", "nudge"],
        component: "parameter",
        display: "1 kHz",
        value: 1000,
      }),
    ]);
  });

  it("sets Cutoff to 2 kHz, and the knob, the fader and the field follow", async () => {
    const sources: string[] = [];
    bench({}, sources);
    let result:
      | Awaited<ReturnType<ReturnType<typeof getAgent>["act"]>>
      | undefined;
    await act(async () => {
      result = await getAgent().act(toTwoKilohertz);
    });
    expect(result?.ok).toBe(true);
    expect(shown()).toStrictEqual([2000, "2 kHz", "2000"]);
    expect(sources).toStrictEqual(["agent"]);
    expect(screen.getByDisplayValue("Cutoff 2 kHz, by agent")).toBeTruthy();
  });

  it("brings the app's refusal back, and every view keeps the value", async () => {
    bench({ cancel: true });
    let message: string | undefined;
    await act(async () => {
      message = (await getAgent().act(toTwoKilohertz)).error?.message;
    });
    expect(message).toBe("The change was refused: Cutoff stays at 1 kHz.");
    expect(shown()).toStrictEqual([1000, "1 kHz", "1000"]);
  });

  it("sets it with every view gone, and the views show it when they come back", async () => {
    const view = bench({ offscreen: true });
    expect(document.querySelector("[data-slot=knob]")).toBeNull();
    await act(async () => {
      await getAgent().act(toTwoKilohertz);
    });
    view.again({});
    expect(shown()).toStrictEqual([2000, "2 kHz", "2000"]);
  });

  it("waits for a person on a marked parameter", async () => {
    bench({ confirm: true });
    const result = await getAgent().act(toTwoKilohertz);
    expect(result.error?.message).toBe(
      'The person said no to "Sets the cutoff".'
    );
  });

  it("every act() example names the parameter or a button of the bench", () => {
    for (const example of parameter.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(["Cutoff", "Undo"]).toContain(step.ref);
        }
      }
    }
  });
});

describe("Parameter, its history", () => {
  it("a person takes back what the agent set, and every view follows", async () => {
    bench();
    await act(async () => {
      await getAgent().act(toTwoKilohertz);
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Revert the agent" }));
    });
    expect(shown()).toStrictEqual([1000, "1 kHz", "1000"]);
  });

  it("the agent presses Undo in the same turn as its set", async () => {
    bench();
    let ok: boolean | undefined;
    await act(async () => {
      ({ ok } = await getAgent().act({
        steps: [
          ...toTwoKilohertz.steps,
          { action: "set", args: ["5 kHz"], ref: "Cutoff" },
          { action: "press", ref: "Undo" },
        ],
      }));
    });
    expect(ok).toBe(true);
    expect(shown()).toStrictEqual([2000, "2 kHz", "2000"]);
  });
});

describe("Parameter, as custom elements on the bench", () => {
  it("the agent sets Cutoff to 2 kHz, and the elements follow", async () => {
    bench({ web: true });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const knob = document.querySelector("audio-ui-knob");
    expect(knob).not.toBeNull();
    await act(async () => {
      await getAgent().act(toTwoKilohertz);
    });
    expect(knob?.querySelector("input")?.value).toBe("2000");
    expect(document.querySelector("audio-ui-fader-value")?.textContent).toBe(
      "2 kHz"
    );
  });
});

describe("Parameter, as a person uses it", () => {
  it("a key on the knob moves every view, as the keyboard", () => {
    const sources: string[] = [];
    bench({}, sources);
    const knob = input("knob-input");
    // A person's key is trusted: a script's event is "programmatic" to ui-sdk.
    const key = createEvent.keyDown(knob, { key: "ArrowUp" });
    Object.defineProperty(key, "isTrusted", { value: true });
    act(() => {
      fireEvent(knob, key);
    });
    const [knobValue, faderText, fieldText] = shown();
    expect(knobValue).toBeGreaterThan(1000);
    expect(fieldText).toBe(String(knobValue));
    expect(faderText).toBe(
      document.querySelector('[data-slot="knob-value"]')?.textContent ?? null
    );
    expect(sources[0]).toBe("keyboard");
  });
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

/** A mouse at `clientY`, its button held but on a release. */
const pointer = (type: string, clientY: number) =>
  new PointerEvent(type, {
    bubbles: true,
    button: 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
    clientX: 5,
    clientY,
    isPrimary: true,
    pointerId: 1,
    pointerType: "mouse",
  });

describe.each([
  ["React", {}],
  ["Vue", { vue: true }],
  ["web", { web: true }],
] as const)("Parameter in %s, one gesture one change", (_, settings) => {
  const open = async () => {
    bench(settings);
    await act(() => wait(400));
  };
  const part = (slot: string) => {
    const found = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) {
      throw new Error(`No ${slot}.`);
    }
    return found;
  };
  const undo = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await wait(50);
    });
  };
  /** Takes the fader's cap, its track 100 px tall, and drags it 30 px up. */
  const holdFader = async () => {
    part("fader-control").getBoundingClientRect = () =>
      new DOMRect(0, 0, 20, 100);
    await act(async () => {
      part("fader-thumb").dispatchEvent(pointer("pointerdown", 50));
      document.dispatchEvent(pointer("pointermove", 20));
      await wait(50);
    });
  };

  it("takes a key held on the knob as one step of undo: its repeats move every view, Undo takes them back at once", async () => {
    await open();
    const knob = part("knob-input");
    await act(async () => {
      knob.dispatchEvent(trusted("keydown", "ArrowUp"));
      knob.dispatchEvent(trusted("keydown", "ArrowUp", true));
      knob.dispatchEvent(trusted("keydown", "ArrowUp", true));
      knob.dispatchEvent(trusted("keyup", "ArrowUp"));
      await wait(50);
    });
    expect(cutoffs()[0]?.value).toBeGreaterThan(1000);
    expect(cutoffs()[0]).not.toHaveProperty("gesture");
    await undo();
    expect(cutoffs()[0]?.value).toBe(1000);
    expect(shown()[0]).toBe(1000);
  });

  it("takes a run of the wheel on the fader as one step of undo, once it rests", async () => {
    await open();
    const fader = part("fader-control");
    await act(async () => {
      for (const deltaY of [-1, -1, -1, -1]) {
        fader.dispatchEvent(
          new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY })
        );
      }
      await wait(50);
    });
    expect(cutoffs()[0]?.value).toBeGreaterThan(1000);
    expect(cutoffs()[0]).toMatchObject({ gesture: "wheel" });
    await act(() => wait(350));
    expect(cutoffs()[0]).not.toHaveProperty("gesture");
    await undo();
    expect(cutoffs()[0]?.value).toBe(1000);
  });

  it("gives a drag of the fader up on Escape: every view back on 1 kHz, nothing to undo, and the agent reads the drag while it goes", async () => {
    await open();
    await holdFader();
    expect(cutoffs()[0]).toMatchObject({ gesture: "drag" });
    expect(cutoffs()[0]?.value).toBeGreaterThan(4000);
    await act(async () => {
      document.dispatchEvent(trusted("keydown", "Escape"));
      await wait(50);
    });
    expect(cutoffs()[0]).toMatchObject({ value: 1000 });
    expect(cutoffs()[0]).not.toHaveProperty("gesture");
    expect(shown()).toStrictEqual([1000, "1 kHz", "1000"]);
    expect(
      screen.getByRole("button", { name: "Undo" }).hasAttribute("disabled") ||
        screen
          .getByRole("button", { name: "Undo" })
          .getAttribute("aria-disabled") === "true"
    ).toBe(true);
  });

  it("commits a drag of the fader let go as one step of undo", async () => {
    await open();
    await holdFader();
    await act(async () => {
      document.dispatchEvent(pointer("pointerup", 20));
      await wait(50);
    });
    expect(cutoffs()[0]?.value).toBeGreaterThan(4000);
    await undo();
    expect(shown()).toStrictEqual([1000, "1 kHz", "1000"]);
  });
});

describe("the Parameter's code", () => {
  it("follows the settings", () => {
    expect(parameter.code({})).toContain("<Knob {...control} />");
    expect(parameter.code({ offscreen: true })).toContain("return null;");
    expect(parameter.code({ web: true })).toContain(
      'bindParameter(document.querySelector("audio-ui-fader"), cutoff, "travel");'
    );
    expect(parameter.code({ confirm: true })).toContain(
      '{ confirm: "Sets the cutoff" }'
    );
  });
});

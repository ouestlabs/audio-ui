import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { signal } from "@/lab/experiments/signal";
import { SignalBench } from "@/lab/experiments/signal/signal.bench";
import type { Settings } from "@/lab/types";

setAllow(() => true);

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const bench = (settings: Settings = {}) => {
  const props = { onChange: () => true, settings };
  return render(<SignalBench {...props} />);
};

const master = () =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === "Master");

describe("Signal, as an agent reads it", () => {
  it("is one Master reading in dB, not its meter", () => {
    bench();
    expect(
      getAgent()
        .snapshot()
        .filter((each) => each.offPage !== true)
        .map((each) => each.label)
    ).toStrictEqual(["Master"]);
    expect(master()).toStrictEqual(
      expect.objectContaining({
        actions: [],
        levels: { left: "-9 dB", right: "-14 dB" },
      })
    );
  });

  it("reads the levels as they move", async () => {
    bench({ live: true });
    const before = JSON.stringify(master()?.levels);
    await act(() => wait(300));
    expect(JSON.stringify(master()?.levels)).not.toBe(before);
  });

  it("refuses a step, as a reading", async () => {
    bench();
    const result = await getAgent().act({
      steps: [{ action: "set", args: [-6], ref: "Master" }],
    });
    expect(result.error?.message).toBe(
      "Master (master) is a reading: it takes no action. Read it in the snapshot."
    );
  });

  it("is read with the meter gone", () => {
    bench({ offscreen: true });
    expect(document.querySelector('[data-slot="meter"]')).toBeNull();
    expect(master()?.unit).toBe("dBFS");
  });
});

describe("Signal, as audio-ui-meter on the bench", () => {
  it("draws from the signal's source", async () => {
    bench({ web: true });
    await act(() => wait(20));
    const meter = document.querySelector("audio-ui-meter") as
      | (HTMLElement & { source?: unknown })
      | null;
    expect(meter?.source).toBeDefined();
  });
});

describe("the Signal's code", () => {
  it("follows the settings", () => {
    expect(signal.code({})).toContain("source={master.source}");
    expect(signal.code({})).toContain("createValueAxis");
    expect(signal.code({ web: true })).toContain(
      "meter.source = master.source;"
    );
  });
});

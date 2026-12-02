import { afterEach, describe, expect, it } from "bun:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import { transport } from "@/lab/experiments/transport";
import { TransportBench } from "@/lab/experiments/transport/transport.bench";
import type { BenchChange, Settings } from "@/lab/types";
import { useTransport } from "@/models/react";
import { createTransport } from "@/models/transport";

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
    confirm: settings.confirm ? transport.confirm : undefined,
    onChange,
    settings,
  };
  return render(<TransportBench {...props} />);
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

const entry = () =>
  getAgent()
    .snapshot()
    .find((each) => each.offPage !== true && each.label === "Transport");

describe("Transport, as an agent sees it", () => {
  it("is one Transport in bars, not its buttons and field", () => {
    bench();
    const labels = getAgent()
      .snapshot()
      .filter((each) => each.offPage !== true)
      .map((each) => each.label);
    expect(labels).toStrictEqual(["Transport", "Last change"]);
    expect(entry()).toStrictEqual(
      expect.objectContaining({ bpm: 120, playing: false, position: "1.1.1" })
    );
  });

  it("seeks, sets the tempo and plays, and the bar follows", async () => {
    bench();
    const result = await run([
      { action: "seek", args: ["5.1"], ref: "Transport" },
      { action: "tempo", args: ["128 BPM"], ref: "Transport" },
      { action: "play", ref: "Transport" },
    ]);
    expect(result?.ok).toBe(true);
    expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
    expect(
      (
        document.querySelector(
          '[data-slot="number-input-control"]'
        ) as HTMLInputElement
      ).value
    ).toBe("128.00");
    expect(
      screen.getByLabelText("Position").textContent?.startsWith("5.1")
    ).toBe(true);
    expect(screen.getByDisplayValue("play, by agent")).toBeTruthy();
  });

  it("seeks and loops, and the song's playhead and loop region follow", async () => {
    bench();
    const region = () =>
      document.querySelector<HTMLElement>('[data-slot="waveform-region"]');
    const position = () =>
      document
        .querySelector('[data-slot="waveform-input"]')
        ?.getAttribute("aria-valuetext");
    expect(position()).toBe("1.1.1");
    await run([
      { action: "seek", args: ["5.1"], ref: "Transport" },
      { action: "loop", args: ["3.1", "7.1"], ref: "Transport" },
    ]);
    expect(position()).toBe("5.1.1");
    expect(region()?.style.left).toBe("25%");
    expect(region()?.style.width).toBe("50%");
    expect(region()?.getAttribute("data-loop")).toBe("on");
  });

  it("seeks with a key on the song's position", () => {
    const view = bench();
    const input = view.container.querySelector<HTMLInputElement>(
      '[data-slot="waveform-input"]'
    );
    input?.focus();
    const key = new KeyboardEvent("keydown", {
      bubbles: true,
      key: "ArrowRight",
    });
    Object.defineProperty(key, "isTrusted", { value: true });
    act(() => {
      input?.dispatchEvent(key);
    });
    expect(
      screen.getByLabelText("Position").textContent?.startsWith("1.2")
    ).toBe(true);
  });

  it("brings the app's refusal of a tempo back", async () => {
    bench({ cancel: true });
    const result = await run([
      { action: "tempo", args: [90], ref: "Transport" },
    ]);
    expect(result?.error?.message).toBe(
      "The change was refused: Tempo stays at 120.00 BPM."
    );
  });

  it("plays with the bar gone", async () => {
    bench({ offscreen: true });
    const result = await run([{ action: "play", ref: "Transport" }]);
    expect(result?.ok).toBe(true);
    expect(entry()?.playing).toBe(true);
  });

  it("every act() example names the transport", () => {
    for (const example of transport.examples) {
      if ("steps" in example) {
        for (const step of example.steps) {
          expect(step.ref).toBe("Transport");
        }
      }
    }
  });
});

describe("Transport, as a person uses it", () => {
  it("the play button plays, as the mouse, and the loop toggle loops", () => {
    bench();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Play" }));
    });
    expect(entry()?.playing).toBe(true);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Loop" }));
    });
    expect(entry()?.loop).toBe("1.1.1 to 5.1.1");
  });
});

describe("useTransport", () => {
  it("passes on who pressed the play button", () => {
    const made = createTransport();
    const sources: string[] = [];
    made.subscribe(
      (change) => change.type === "commit" && sources.push(change.source)
    );
    const { result } = renderHook(() => useTransport(made));
    act(() => {
      result.current.togglePlay(null, { source: "mouse" });
      result.current.togglePlay(null, { source: "keyboard" });
    });
    expect(sources).toStrictEqual(["mouse", "keyboard"]);
  });
});

describe("Transport, as plain elements on the bench", () => {
  it("the agent plays, and the web bar follows", async () => {
    bench({ web: true });
    await act(() => wait(20));
    await run([
      { action: "seek", args: ["3.1"], ref: "Transport" },
      { action: "play", ref: "Transport" },
    ]);
    await act(() => wait(0));
    const buttons = [...document.querySelectorAll("button")].map(
      (button) => button.textContent
    );
    expect(buttons).toContain("Stop");
    expect(document.querySelector("output")?.value.startsWith("3.1")).toBe(
      true
    );
  });
});

describe("the Transport's code", () => {
  it("follows the settings", () => {
    expect(transport.code({})).toContain("useTransport(transport)");
    expect(transport.code({ web: true })).toContain("watchPosition(transport");
    expect(transport.code({ cancel: true })).toContain("details.cancel();");
  });
});

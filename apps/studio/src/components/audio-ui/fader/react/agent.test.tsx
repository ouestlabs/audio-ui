import { afterEach, describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Fader } from ".";

const agent = createAgent();

let refuse = false;
const changes: { source?: string; value: number }[] = [];
const record = (
  value: number,
  details: { cancel: () => void; source?: string }
) => {
  changes.push({ source: details.source, value });
  if (refuse) {
    details.cancel();
  }
};

afterEach(() => {
  cleanup();
  refuse = false;
  changes.length = 0;
});

const cutoff = () =>
  agent
    .snapshot()
    .find((entry) => entry.offPage !== true && entry.label === "Cutoff");

const input = () =>
  document.querySelector<HTMLInputElement>('[data-slot="fader-input"]');

const setTo = (value: number) =>
  agent.act({ steps: [{ action: "setValue", args: [value], ref: "Cutoff" }] });

describe("the fader, as an agent sees it", () => {
  it("is one control with a name, its range and a setValue action", () => {
    render(<Fader aria-label="Cutoff" defaultValue={20} max={100} min={0} />);
    expect(cutoff()).toMatchObject({
      actions: ["setValue"],
      component: "fader",
      max: 100,
      min: 0,
      value: 20,
    });
  });

  it("sets the value, and the app sees it as the agent's", async () => {
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    let result: Awaited<ReturnType<typeof setTo>> | undefined;
    await act(async () => {
      result = await setTo(64);
    });
    expect(result?.ok, result?.error?.message).toBe(true);
    expect(input()?.value).toBe("64");
    expect(changes).toStrictEqual([{ source: "agent", value: 64 }]);
  });

  it("refuses a value outside the range, and says what the range is", async () => {
    render(<Fader aria-label="Cutoff" defaultValue={20} max={100} min={0} />);
    let result: Awaited<ReturnType<typeof setTo>> | undefined;
    await act(async () => {
      result = await setTo(500);
    });
    expect(result?.ok).toBe(false);
    expect(result?.error?.message).toContain("from 0 to 100");
    expect(input()?.value).toBe("20");
  });

  it("brings the app's refusal back, and keeps the value", async () => {
    refuse = true;
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    let result: Awaited<ReturnType<typeof setTo>> | undefined;
    await act(async () => {
      result = await setTo(64);
    });
    expect(result?.ok).toBe(false);
    expect(input()?.value).toBe("20");
  });

  it("is not set while disabled", async () => {
    render(
      <Fader
        aria-label="Cutoff"
        defaultValue={20}
        disabled
        max={100}
        min={0}
        onValueChange={record}
      />
    );
    await act(async () => {
      await setTo(64);
    });
    expect(input()?.value).toBe("20");
    expect(changes).toStrictEqual([]);
  });
});

// Probe, to delete once the Parameter model lands: how an agent of ui-sdk
// 0.1.0-beta.23 reaches a model that no view renders.
import { describe, expect, it } from "bun:test";
import { act, cleanup, render } from "@testing-library/react";
import {
  type ChangeDetails,
  createChange,
  definePrimitive,
} from "@ui-sdk/core";
import { createAgent } from "@ui-sdk/react/agent";
import { createHistory } from "@ui-sdk/react/history";
import { createParts } from "@ui-sdk/react/primitive";
import { useCallback, useSyncExternalStore } from "react";

type Source = string;

/** The model: plain TypeScript, no framework, no DOM. */
function createParameter(name: string, initial: number) {
  let value = initial;
  const listeners = new Set<() => void>();
  const log: { value: number; source: Source }[] = [];
  return {
    get: () => value,
    log,
    name,
    set(next: number, source: Source = "programmatic") {
      if (next === value) {
        return false;
      }
      value = next;
      log.push({ source, value });
      for (const listener of listeners) {
        listener();
      }
      return true;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
type Parameter = ReturnType<typeof createParameter>;

type ViewOptions = {
  value?: number;
  onValueChange?: (value: number, details: ChangeDetails) => void;
};

/** A view: a ui-sdk primitive whose value the model owns. */
const parameterView = definePrimitive({
  agent: { actions: ["setValue"] },
  api: (context) => {
    const change = createChange(context);
    return {
      setValue: (value: number, event?: Event) =>
        change("value", value, { event, reason: "imperative" }),
    };
  },
  controlled: ["value"],
  name: "parameter-view",
  options: { onValueChange: "callback", value: "number" },
  slots: (slot) => ({
    root: slot({ attrs: () => ({ role: "group" }) }),
  }),
  state: (options: ViewOptions) => ({ value: options.value ?? 0 }),
  sync: (options: ViewOptions) =>
    options.value === undefined ? {} : { value: options.value },
});
const { Root } = createParts(parameterView, { root: "div" });

function View({ model, look }: { model: Parameter; look?: string }) {
  const value = useSyncExternalStore(model.subscribe, model.get, model.get);
  const onValueChange = useCallback(
    (next: number, details: ChangeDetails) => {
      model.set(next, details.source);
    },
    [model]
  );
  return (
    <Root
      aria-label={model.name}
      data-look={look}
      onValueChange={onValueChange}
      value={value}
    />
  );
}

const agent = createAgent();
const live = () => agent.snapshot().filter((entry) => entry.offPage !== true);

describe("an agent reaches a model through a mounted view", () => {
  it("sets the model, as the agent, and the view follows", async () => {
    const cutoff = createParameter("Cutoff", 1000);
    render(<View model={cutoff} />);
    const result = await agent.act({
      steps: [{ action: "setValue", args: [2000], ref: "Cutoff" }],
    });
    expect(result.ok).toBe(true);
    expect(cutoff.get()).toBe(2000);
    expect(cutoff.log.at(-1)?.source).toBe("agent");
    expect(live().find((entry) => entry.label === "Cutoff")?.value).toBe(2000);
    cleanup();
  });

  it("a change the model makes on its own reaches subscribe, as programmatic", () => {
    const cutoff = createParameter("Cutoff", 1000);
    render(<View model={cutoff} />);
    const seen: { source?: string; value: unknown }[] = [];
    const stop = agent.subscribe((change) =>
      seen.push({ source: change.source, value: change.value })
    );
    act(() => {
      cutoff.set(500, "engine");
    });
    stop();
    // The view only mirrors: the kernel sees a synced option, not a change.
    expect(seen).toStrictEqual([]);
    cleanup();
  });
});

describe("an agent loses the model when no view renders it", () => {
  it("an unmounted view that never changed is forgotten", async () => {
    const resonance = createParameter("Resonance", 0.2);
    const view = render(<View model={resonance} />);
    view.unmount();
    await Promise.resolve();
    expect(agent.snapshot().some((each) => each.label === "Resonance")).toBe(
      false
    );
    const result = await agent.act({
      steps: [{ action: "setValue", args: [0.5], ref: "Resonance" }],
    });
    expect(result.ok).toBe(false);
    expect(resonance.get()).toBe(0.2);
  });

  it("one that changed stays off page, with no action and a stale value", async () => {
    const gain = createParameter("Gain", 0);
    const view = render(<View model={gain} />);
    await agent.act({
      steps: [{ action: "setValue", args: [-6], ref: "Gain" }],
    });
    view.unmount();
    await Promise.resolve();
    gain.set(-12, "engine");
    const entry = agent.snapshot().find((each) => each.label === "Gain");
    expect(entry).toStrictEqual(
      expect.objectContaining({ actions: [], offPage: true, value: -6 })
    );
    const result = await agent.act({
      steps: [{ action: "setValue", args: [0], ref: "Gain" }],
    });
    expect(result.ok).toBe(false);
    expect(gain.get()).toBe(-12);
  });

  it("a model never rendered is not there at all", () => {
    createParameter("Drive", 0);
    expect(agent.snapshot().some((entry) => entry.label === "Drive")).toBe(
      false
    );
  });
});

describe("one model, several views", () => {
  it("is several components to the agent, and a label alone is ambiguous", async () => {
    const cutoff = createParameter("Cutoff", 1000);
    render(
      <>
        <View look="knob" model={cutoff} />
        <View look="fader" model={cutoff} />
        <View look="field" model={cutoff} />
      </>
    );
    expect(live().filter((entry) => entry.label === "Cutoff")).toHaveLength(3);
    const result = await agent.act({
      steps: [{ action: "setValue", args: [3000], ref: "Cutoff" }],
    });
    expect(result.ok).toBe(false);
    expect(result.error?.message).toContain("Cutoff");
    cleanup();
  });
});

describe("our own tool reaches the model off screen", () => {
  it("acts on the model by name, and still reports the agent as source", () => {
    const models = new Map<string, Parameter>();
    const register = (model: Parameter) => models.set(model.name, model);
    const tools = {
      act: (name: string, value: number) => {
        const model = models.get(name);
        if (!model) {
          return { error: `No parameter "${name}".`, ok: false };
        }
        return { ok: model.set(value, "agent") };
      },
      snapshot: () =>
        [...models.values()].map((model) => ({
          name: model.name,
          value: model.get(),
        })),
    };
    const drive = createParameter("Drive", 0);
    register(drive);
    expect(tools.snapshot()).toStrictEqual([{ name: "Drive", value: 0 }]);
    expect(tools.act("Drive", 0.7)).toStrictEqual({ ok: true });
    expect(drive.log).toStrictEqual([{ source: "agent", value: 0.7 }]);
  });

  it("the ui-sdk history does not see what our tool changes", async () => {
    const cutoff = createParameter("Cutoff", 1000);
    render(<View model={cutoff} />);
    const history = createHistory(agent);
    act(() => {
      cutoff.set(4000, "agent");
    });
    expect(history.entries()).toStrictEqual([]);
    await agent.act({
      steps: [{ action: "setValue", args: [5000], ref: "Cutoff" }],
    });
    expect(history.entries().map((entry) => entry.value)).toStrictEqual([5000]);
    await history.undoSource("agent");
    // Undo puts back what the view last saw from another source: the tool's 4000 counts as the starting value.
    expect(cutoff.get()).toBe(4000);
    history.destroy();
    cleanup();
  });
});

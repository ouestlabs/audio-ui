import { describe, expect, it } from "bun:test";
import { cleanup, render } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { Input } from "@ui-sdk/react/input";
import { createModelAgent, registerModelTools } from "@/models/agent";
import { createParameter } from "@/models/parameter";

const CUTOFF = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log" as const,
  unit: "Hz",
};

const toTwoKilohertz = {
  steps: [{ action: "set", args: ["2 kHz"], ref: "Cutoff" }],
};

describe("an agent reaches a model no view renders", () => {
  it("sees it with its value, display, range and actions", () => {
    const agent = createModelAgent();
    agent.register(createParameter(CUTOFF));
    expect(agent.snapshot()).toStrictEqual([
      {
        actions: ["set", "reset", "nudge"],
        component: "parameter",
        default: 1000,
        display: "1 kHz",
        kind: "number",
        label: "Cutoff",
        max: 20_000,
        min: 20,
        ref: "cutoff",
        scale: "log",
        step: undefined,
        unit: "Hz",
        value: 1000,
      },
    ]);
  });

  it("sets Cutoff to 2 kHz, as the agent", async () => {
    const agent = createModelAgent();
    const cutoff = createParameter(CUTOFF);
    agent.register(cutoff);
    const sources: string[] = [];
    agent.subscribe((change) => sources.push(change.source));
    const result = await agent.act(toTwoKilohertz);
    expect(result.ok).toBe(true);
    expect(result.values).toStrictEqual({ "cutoff Cutoff": 2000 });
    expect(cutoff.get()).toBe(2000);
    expect(sources).toStrictEqual(["agent"]);
  });

  it("tells the agent what a parameter takes when it asks wrong", async () => {
    const agent = createModelAgent();
    agent.register(createParameter(CUTOFF));
    const typed = await agent.act({
      steps: [{ action: "set", args: ["open"], ref: "cutoff" }],
    });
    expect(typed.error?.message).toContain("takes a number in Hz from 20");
    const unknown = await agent.act({
      steps: [{ action: "setValue", args: [1], ref: "Cutoff" }],
    });
    expect(unknown.error?.message).toBe(
      "Cutoff (cutoff) takes no setValue. It takes: set, reset, nudge."
    );
  });

  it("brings the app's refusal back to the agent", async () => {
    const agent = createModelAgent();
    const cutoff = createParameter(CUTOFF);
    cutoff.guard((_, details) => details.cancel());
    agent.register(cutoff);
    const result = await agent.act(toTwoKilohertz);
    expect(result.error?.message).toBe(
      "The change was refused: Cutoff stays at 1 kHz."
    );
  });

  it("waits for a person on a parameter that asks for one", async () => {
    const cutoff = createParameter(CUTOFF, { confirm: "Sets the cutoff" });
    const alone = createModelAgent();
    alone.register(cutoff);
    expect((await alone.act(toTwoKilohertz)).error?.message).toBe(
      'Needs a person: "Sets the cutoff". Ask them to change "Cutoff" themselves.'
    );
    const asked: unknown[] = [];
    const refusing = createModelAgent({
      allow: (step) => {
        asked.push(step.confirm);
        return false;
      },
    });
    refusing.register(cutoff);
    expect((await refusing.act(toTwoKilohertz)).error?.message).toBe(
      'The person said no to "Sets the cutoff".'
    );
    expect(asked).toStrictEqual(["Sets the cutoff"]);
    expect(cutoff.get()).toBe(1000);
  });

  it("checks a value with expect, by number or display, and changes nothing", async () => {
    const agent = createModelAgent({ allow: () => false });
    agent.register(createParameter(CUTOFF));
    const held = await agent.act({
      steps: [
        { action: "expect", args: [1000], ref: "Cutoff" },
        { action: "expect", args: ["1 kHz"], ref: "Cutoff" },
      ],
    });
    expect(held.ok).toBe(true);
    const wrong = await agent.act({
      steps: [{ action: "expect", args: [2000], ref: "Cutoff" }],
    });
    expect(wrong.error?.message).toBe("Cutoff (cutoff) is 1 kHz, not 2000.");
  });

  it("forgets a model once it is unregistered", async () => {
    const agent = createModelAgent();
    const unregister = agent.register(createParameter(CUTOFF));
    unregister();
    expect(agent.snapshot()).toStrictEqual([]);
    expect((await agent.act(toTwoKilohertz)).ok).toBe(false);
  });
});

describe("one agent for the models and the page", () => {
  it("runs a turn over both, in order", async () => {
    const agent = createModelAgent({ page: createAgent() });
    const cutoff = createParameter(CUTOFF);
    agent.register(cutoff);
    render(<Input aria-label="Preset name" defaultValue="Init" />);
    const labels = agent.snapshot().map((entry) => entry.label);
    expect(labels).toContain("Cutoff");
    expect(labels).toContain("Preset name");
    const result = await agent.act({
      steps: [
        { action: "set", args: ["2 kHz"], ref: "Cutoff" },
        { action: "setValue", args: ["Bright"], ref: "Preset name" },
      ],
    });
    expect(result.ok).toBe(true);
    expect(cutoff.get()).toBe(2000);
    expect(result.values).toStrictEqual(
      expect.objectContaining({ "cutoff Cutoff": 2000 })
    );
    cleanup();
  });

  it("finds a model by a query, as a component", async () => {
    const agent = createModelAgent({ page: createAgent() });
    agent.register(createParameter(CUTOFF));
    const found = await agent.query({ text: "cut" });
    expect("error" in found ? [] : found.map((entry) => entry.ref)).toContain(
      "cutoff"
    );
  });
});

describe("a browser's agent", () => {
  it("acts on a model and reads it through the published tools", async () => {
    const tools = new Map<string, (input: object) => Promise<unknown>>();
    Object.defineProperty(document, "modelContext", {
      configurable: true,
      value: {
        registerTool: (tool: {
          execute: (input: object) => Promise<unknown>;
          name: string;
        }) => tools.set(tool.name, tool.execute),
      },
    });
    const agent = createModelAgent({ page: createAgent() });
    agent.register(createParameter(CUTOFF));
    const unregister = registerModelTools(agent);
    try {
      expect([...tools.keys()].toSorted()).toStrictEqual([
        "act",
        "query",
        "snapshot",
      ]);
      expect(await tools.get("act")?.(toTwoKilohertz)).toMatchObject({
        ok: true,
      });
      expect(await tools.get("snapshot")?.({})).toContainEqual(
        expect.objectContaining({ label: "Cutoff", value: 2000 })
      );
    } finally {
      unregister();
      Reflect.deleteProperty(document, "modelContext");
    }
  });
});

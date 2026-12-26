import { afterEach, describe, expect, it } from "bun:test";
import { createParameter } from "../parameter";
import { createModelAgent, registerModelTools } from ".";

interface Tool {
  execute: (
    input: object,
    options?: { signal?: AbortSignal }
  ) => Promise<unknown>;
  name: string;
}

/** A browser with WebMCP, as Chrome registers a tool: a moment later, refused when it was taken back or its name is taken. */
function browser() {
  const tools = new Map<string, Tool>();
  const modelContext = {
    registerTool: async (tool: Tool, { signal }: { signal: AbortSignal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      if (tools.has(tool.name)) {
        throw new DOMException("Duplicate tool name", "InvalidStateError");
      }
      tools.set(tool.name, tool);
      signal.addEventListener("abort", () => tools.delete(tool.name));
    },
  };
  Object.defineProperty(document, "modelContext", {
    configurable: true,
    value: modelContext,
  });
  return tools;
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

afterEach(() => {
  Reflect.deleteProperty(document, "modelContext");
});

describe("a model agent's tools, for the browser's agent", () => {
  const cutoff = () =>
    createParameter({
      default: 0,
      id: "cutoff",
      label: "Cutoff",
      max: 1,
      min: 0,
    });

  it("publishes snapshot, act and query until it is stopped", async () => {
    const tools = browser();
    const agent = createModelAgent();
    const model = cutoff();
    agent.register(model);
    const stop = registerModelTools(agent);
    await settled();
    expect([...tools.keys()].sort()).toEqual(["act", "query", "snapshot"]);
    await tools.get("act")?.execute({
      steps: [{ action: "set", args: [0.5], ref: "Cutoff" }],
    });
    expect(model.agent.read()).toMatchObject({ value: 0.5 });
    stop();
    expect(tools.size).toBe(0);
  });

  it("says what act takes when it is given something else", async () => {
    const agent = createModelAgent();
    const model = cutoff();
    agent.register(model);
    const step = { action: "set", args: [0.5], ref: "Cutoff" };
    for (const [input, at] of [
      [undefined, 0],
      [{}, 0],
      [{ steps: "Cutoff" }, 0],
      [{ steps: [step, { action: "set" }] }, 1],
      [{ steps: [step, null] }, 1],
      [{ steps: [step, { ...step, args: 1 }] }, 1],
    ] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one call at a time
      expect(await agent.act(input as never)).toMatchObject({
        error: { message: expect.stringContaining('"ref"'), step: at },
        ok: false,
      });
    }
    expect(model.agent.read()).toMatchObject({ value: 0 });
  });

  it("takes setValue for a model with one value, and says what else it takes", async () => {
    const agent = createModelAgent();
    const model = cutoff();
    agent.register(model);
    expect(
      await agent.act({
        steps: [{ action: "setValue", args: [0.5], ref: "Cutoff" }],
      })
    ).toMatchObject({ ok: true });
    expect(model.agent.read()).toMatchObject({ value: 0.5 });
    const act = agent.tools.find((tool) => tool.name === "act");
    expect(act?.description).toContain("nudge");
  });

  it("taken back before the browser had them, the tools leave no error behind", async () => {
    const tools = browser();
    const errors: unknown[] = [];
    const keep = (error: unknown) => errors.push(error);
    process.on("unhandledRejection", keep);
    const agent = createModelAgent();
    registerModelTools(agent)();
    const stop = registerModelTools(agent);
    await settled();
    process.off("unhandledRejection", keep);
    expect(errors).toEqual([]);
    expect(tools.size).toBe(3);
    stop();
  });

  it("does nothing in a browser without WebMCP", () => {
    expect(registerModelTools(createModelAgent())).not.toThrow();
  });
});

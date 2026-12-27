import {
  type AgentAction,
  type AgentComponent,
  type AgentStep,
  agentTools,
  createAgent,
  type ObservedChange,
} from "@ui-sdk/core/agent";
import type { Model, ModelChange } from "../model";

type PageAgent = ReturnType<typeof createAgent>;
type ActResult = Awaited<ReturnType<PageAgent["act"]>>;
type QueryResult = Awaited<ReturnType<PageAgent["query"]>>;
type Allow = (
  step: AgentAction,
  context: { signal: AbortSignal }
) => boolean | Promise<boolean>;

const ACCENTS = /\p{Diacritic}/gu;
const FIVE_MINUTES = 300_000;
const fold = (text: string) =>
  text.normalize("NFD").replace(ACCENTS, "").trim().toLowerCase();

/** Whether `allow` said yes before `timeout`, or before `signal` aborted. */
async function asked(
  allow: Allow,
  step: AgentAction,
  timeout: number,
  signal?: AbortSignal
) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, timeout);
  try {
    return await Promise.race([
      Promise.resolve(allow(step, { signal: controller.signal })),
      new Promise<boolean>((resolve) =>
        controller.signal.addEventListener("abort", () => resolve(false), {
          once: true,
        })
      ),
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

/** A model's own name for an action: what a field of the page calls `setValue`, a model with one value calls `set`. */
const actionOf = ({ agent: { actions, read } }: Model, action: string) =>
  action === "setValue" &&
  actions.includes("set") &&
  !actions.includes("setValue") &&
  "value" in read()
    ? "set"
    : action;

const STEP = '{ "ref": "…", "action": "…", "args": […] }';

/** What is wrong with the input of `act`, which an agent writes by hand, and the step it is in; undefined when it can run. */
function malformed(input: unknown) {
  const steps = (input as { steps?: unknown } | null | undefined)?.steps;
  if (!Array.isArray(steps)) {
    return { message: `act takes { "steps": [${STEP}] }.`, step: 0 };
  }
  const step = steps.findIndex(
    (each) =>
      typeof each?.ref !== "string" ||
      typeof each.action !== "string" ||
      !(each.args === undefined || Array.isArray(each.args))
  );
  return step === -1
    ? undefined
    : { message: `A step is ${STEP}. No step ran.`, step };
}

/** ui-sdk's tools, `act` saying what a model takes besides what a component does. */
const modelTools = agentTools.map((tool) =>
  tool.name === "act"
    ? {
        ...tool,
        description: `${tool.description} A model, such as a parameter, a sequence or a transport, takes the actions snapshot lists for it: a parameter takes set, with a value or text in its unit such as "-20 dB", nudge, with a number of steps, and reset.`,
      }
    : tool
);

/**
 * One agent for a whole audio interface: the models (parameters, transport,
 * sequences), reached whether a view shows them or not, and the ui-sdk
 * components of the page, through `page`. It speaks ui-sdk's grammar, the
 * same `snapshot`, `act`, `query` and `subscribe`, its tools and its `allow`,
 * so an agent learns one set of tools, and a model's `confirm` waits for a
 * person as `data-agent-confirm` does.
 */
export function createModelAgent(
  options: { allow?: Allow; page?: PageAgent; timeout?: number } = {}
) {
  const { allow, page, timeout = FIVE_MINUTES } = options;
  const models = new Map<string, Model>();
  const listeners = new Set<(change: ObservedChange) => void>();
  const stops = new Map<string, () => void>();

  const entryOf = (model: Model): AgentComponent => ({
    component: model.agent.component,
    label: model.label,
    ref: model.id,
    ...model.agent.read(),
    ...(model.confirm ? { confirm: model.confirm } : {}),
    actions: [...model.agent.actions],
  });

  const find = (ref: string) => {
    const byId = models.get(ref);
    if (byId) {
      return byId;
    }
    const wanted = fold(ref);
    return [...models.values()].find((model) => fold(model.label) === wanted);
  };

  const tell = (model: Model, change: ModelChange) => {
    if (change.type !== "commit") {
      return;
    }
    const observed: ObservedChange = {
      component: model.agent.component,
      id: model.id,
      key: "value",
      label: model.label,
      previous: change.previous,
      reason: change.reason,
      ref: model.id,
      source: change.source as ObservedChange["source"],
      value: change.value,
    };
    for (const listener of listeners) {
      listener(observed);
    }
  };

  /** Checks a model and changes nothing, as ui-sdk's `expect` does: its value or its display must be what is asked. */
  const expect = (
    model: Model,
    args: unknown[]
  ):
    | { error: string }
    | { committed: boolean; result: Record<string, unknown> } => {
    const reading = model.agent.read();
    if (!("value" in reading)) {
      return {
        error: `${model.label} (${model.id}) has no single value to expect: read it in the snapshot.`,
      };
    }
    const [wanted] = args;
    const shown =
      typeof reading.display === "string" ? reading.display : undefined;
    const holds =
      Object.is(reading.value, wanted) ||
      (typeof wanted === "string" &&
        (fold(wanted) === fold(String(reading.value)) ||
          (shown !== undefined && fold(wanted) === fold(shown))));
    if (!holds) {
      return {
        error: `${model.label} (${model.id}) is ${shown ?? JSON.stringify(reading.value)}, not ${JSON.stringify(wanted)}.`,
      };
    }
    return { committed: false, result: { ok: true, value: reading.value } };
  };

  /** Runs one step on a model, or says why it can't. */
  const run = async (
    model: Model,
    step: AgentStep,
    signal?: AbortSignal
  ): Promise<
    { error: string } | { committed: boolean; result: Record<string, unknown> }
  > => {
    const { actions, component } = model.agent;
    const name = actionOf(model, step.action);
    if (actions.length === 0) {
      return {
        error: `${model.label} (${model.id}) is a reading: it takes no action. Read it in the snapshot.`,
      };
    }
    if (!actions.includes(name)) {
      return {
        error: `${model.label} (${model.id}) takes no ${step.action}. It takes: ${actions.join(", ")}.`,
      };
    }
    const args = step.args ?? [];
    const action: AgentAction = {
      action: name,
      args,
      component,
      label: model.label,
      ref: model.id,
      ...(model.confirm ? { confirm: model.confirm } : {}),
    };
    if (model.confirm && !allow) {
      return {
        error: `Needs a person: "${model.confirm}". Ask them to change "${model.label}" themselves.`,
      };
    }
    if (allow && !(await asked(allow, action, timeout, signal))) {
      return {
        error: model.confirm
          ? `The person said no to "${model.confirm}".`
          : `${name} on ${model.label} is not allowed.`,
      };
    }
    let committed = false;
    const stop = model.subscribe((change) => {
      committed ||= change.type === "commit";
    });
    const result = model.agent.call(name, args, {
      reason: name,
      source: "agent",
    });
    stop();
    return result.ok ? { committed, result } : { error: result.error };
  };

  /**
   * The step on the one component its ref can mean, when several labels hold
   * its words: the one with that very label, else the one of that kind, so
   * `knob` is the knob on screen and not the rows that document its parts.
   */
  const aimed = async (
    bridge: PageAgent,
    step: AgentStep
  ): Promise<AgentStep> => {
    const listed = async (input: Parameters<PageAgent["query"]>[0]) => {
      const found = await bridge.query(input);
      return "error" in found ? [] : found;
    };
    const wanted = fold(step.ref);
    const named = await listed({ text: step.ref });
    if (named.length < 2) {
      return step;
    }
    const able = (one: AgentComponent) =>
      step.action === "expect" || one.actions.includes(step.action);
    const exact = named.filter(
      (one) => fold(one.label ?? "") === wanted && able(one)
    );
    const meant =
      exact.length > 0
        ? exact
        : (await listed({ kind: wanted })).filter(
            (one) => one.component === wanted && able(one)
          );
    const [only] = meant;
    return only && meant.length === 1 ? { ...step, ref: only.ref } : step;
  };

  /** Runs a step that names no model on the page's bridge, into `done`; false when it failed. */
  const onPage = async (
    done: ActResult,
    each: AgentStep,
    index: number,
    fail: (message: string) => false,
    signal?: AbortSignal
  ): Promise<boolean> => {
    if (!page) {
      const known = [...models.values()].map((one) => one.label);
      return fail(
        `No model "${each.ref}". Its models: ${known.join(", ") || "none"}.`
      );
    }
    const result = await page.act(
      { steps: [await aimed(page, each)] },
      { signal }
    );
    done.appeared.push(...result.appeared);
    Object.assign(done.values, result.values);
    done.open = result.open ?? done.open;
    for (const one of result.steps) {
      done.steps.push({ ...one, step: index });
    }
    return result.ok || fail(result.error?.message ?? "The step failed.");
  };

  /** Runs one step, on a model or on the page, into `done`; false when it failed. */
  const runStep = async (
    done: ActResult,
    each: AgentStep,
    index: number,
    signal?: AbortSignal
  ): Promise<boolean> => {
    const fail = (message: string): false => {
      done.ok = false;
      done.error = { message, step: index };
      return false;
    };
    const model = find(each.ref);
    if (!model) {
      return onPage(done, each, index, fail, signal);
    }
    const ran =
      each.action === "expect"
        ? expect(model, each.args ?? [])
        : await run(model, each, signal);
    const reading = model.agent.read();
    // A model with no single value, like a sequence, is reported as the agent reads it.
    const value = "value" in reading ? reading.value : reading;
    done.values[`${model.id} ${model.label}`] = value;
    if ("error" in ran) {
      return fail(ran.error);
    }
    done.steps.push({
      changes: ran.committed
        ? [
            {
              component: model.agent.component,
              key: "value",
              label: model.label,
              value,
            },
          ]
        : [],
      ref: model.id,
      result: ran.result,
      step: index,
    });
    return true;
  };

  /** Runs the steps in order, each after the one before, and stops at the first that fails. */
  const act = async (
    input: { steps: AgentStep[] },
    { signal }: { signal?: AbortSignal } = {}
  ): Promise<ActResult> => {
    const done: ActResult = {
      appeared: [],
      ok: true,
      steps: [],
      values: {},
    };
    const error = malformed(input);
    if (error) {
      return { ...done, error, ok: false };
    }
    const from = async (index: number): Promise<void> => {
      const each = input.steps[index];
      if (each && (await runStep(done, each, index, signal))) {
        await from(index + 1);
      }
    };
    await from(0);
    return done;
  };

  const query = async (input: Parameters<PageAgent["query"]>[0]) => {
    const text = input.text ? fold(input.text) : undefined;
    const within = input.within ? find(input.within) : undefined;
    const own = [...models.values()]
      .filter(
        (model) =>
          (!input.kind || input.kind === model.agent.component) &&
          (!text ||
            fold(model.label).includes(text) ||
            fold(model.id).includes(text)) &&
          (!input.within || model === within)
      )
      .map(entryOf);
    if (within || !page) {
      return own.length > 0 || !input.within
        ? own
        : { error: `No model "${input.within}".` };
    }
    const found: QueryResult = await page.query(input);
    if ("error" in found) {
      return own.length > 0 ? own : found;
    }
    return [...own, ...found];
  };

  return {
    act,
    query,
    /** Lets the agent reach `model`, under its id or its label, until the returned function runs. */
    register: (model: Model) => {
      stops.get(model.id)?.();
      models.set(model.id, model);
      stops.set(
        model.id,
        model.subscribe((change) => tell(model, change))
      );
      return () => {
        if (models.get(model.id) === model) {
          stops.get(model.id)?.();
          stops.delete(model.id);
          models.delete(model.id);
        }
      };
    },
    snapshot: (): AgentComponent[] => [
      ...[...models.values()].map(entryOf),
      ...(page?.snapshot() ?? []),
    ],
    subscribe: (listener: (change: ObservedChange) => void) => {
      listeners.add(listener);
      const stop = page?.subscribe(listener);
      return () => {
        listeners.delete(listener);
        stop?.();
      };
    },
    tools: modelTools,
  };
}

export type ModelAgent = ReturnType<typeof createModelAgent>;

let shared: ModelAgent | undefined;

/**
 * The page's one model agent, made on first use over the page's ui-sdk
 * components: each view registers its models here, so an agent reaches every
 * tool of the page through the same `snapshot`, `act` and `query`. The first
 * call's `allow` decides each step; without one, a step on a model that asks
 * for a person (`confirm`) fails and leaves the change to them.
 */
export function pageAgent(options: { allow?: Allow } = {}) {
  shared ??= createModelAgent({
    allow: options.allow,
    page: createAgent({ allow: options.allow }),
  });
  return shared;
}

/** The three tools of a browser's agent (WebMCP), as much of it as is used here. */
interface ModelContext {
  registerTool: (
    tool: Record<string, unknown>,
    options: { signal: AbortSignal }
  ) => Promise<unknown>;
}

/**
 * Publishes `snapshot`, `act` and `query` to the browser's agent (WebMCP),
 * until the returned function runs. ui-sdk's `registerTools` only publishes a
 * bridge it made itself, so a model agent publishes its own: each step still
 * asks the agent's `allow`. Nothing happens in a browser without WebMCP.
 */
export function registerModelTools(agent: ModelAgent) {
  const context =
    "modelContext" in document
      ? (document.modelContext as ModelContext)
      : undefined;
  const controller = new AbortController();
  for (const tool of context ? modelTools : []) {
    context
      ?.registerTool(
        {
          ...tool,
          annotations: {
            consequentialHint: tool.name === "act",
            readOnlyHint: tool.name === "snapshot",
            untrustedContentHint: true,
          },
          execute: async (
            input: Parameters<ModelAgent["act"]>[0] &
              Parameters<ModelAgent["query"]>[0],
            options?: { signal?: AbortSignal }
          ) => {
            try {
              if (tool.name === "snapshot") {
                return agent.snapshot();
              }
              return tool.name === "act"
                ? await agent.act(input, options)
                : await agent.query(input);
            } catch (error) {
              return { error: String(error) };
            }
          },
        },
        { signal: controller.signal }
      )
      .catch((error) => {
        // Taken back before the browser had it, as React's strict mode does.
        if (!controller.signal.aborted) {
          throw error;
        }
      });
  }
  return () => controller.abort();
}

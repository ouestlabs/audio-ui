import { type AgentAction, createAgent } from "@ui-sdk/react/agent";
import { createModelAgent, type ModelAgent } from "@/lib/models/agent";

type Allow = (
  step: AgentAction,
  signal: AbortSignal
) => boolean | Promise<boolean>;

let allow: Allow = () => false;
let agent: ModelAgent | undefined;

/**
 * The page's one agent, made on first use: the models a bench registers and
 * the ui-sdk components on the page, behind the same tools. Each step it runs
 * asks the lab's `allow`, which refuses everything until a bench sets one.
 */
export function getAgent() {
  const ask = (
    step: AgentAction,
    { signal }: { signal: AbortSignal }
  ): boolean | Promise<boolean> => allow(step, signal);
  agent ??= createModelAgent({
    allow: ask,
    page: createAgent({ allow: ask }),
  });
  return agent;
}

/** What decides whether a step runs: the policy the person chose. */
export function setAllow(next: Allow) {
  allow = next;
}

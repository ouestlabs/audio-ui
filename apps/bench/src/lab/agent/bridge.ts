import { type AgentAction, createAgent } from "@ui-sdk/react/agent";

type Allow = (
  step: AgentAction,
  signal: AbortSignal
) => boolean | Promise<boolean>;

let allow: Allow = () => false;
let agent: ReturnType<typeof createAgent> | undefined;

/** The page's one agent, made on first use. Each step it runs asks the lab's `allow`, which refuses everything until a bench sets one. */
export function getAgent() {
  agent ??= createAgent({
    allow: (step, { signal }): boolean | Promise<boolean> =>
      allow(step, signal),
  });
  return agent;
}

/** What decides whether a step runs: the policy the person chose. */
export function setAllow(next: Allow) {
  allow = next;
}

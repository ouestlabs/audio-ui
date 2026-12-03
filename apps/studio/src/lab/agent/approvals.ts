import type { AgentAction } from "@ui-sdk/react/agent";

/** How a question ended: answered yes or no, replaced or stopped by the agent, or left by the person. */
export type Verdict = "abandoned" | "allowed" | "expired" | "refused";

/** A step the agent waits on, until a person answers. */
export interface Question {
  id: number;
  step: AgentAction;
}

/**
 * The questions the lab asks a person before an agent's step runs: one at a
 * time, each settled once. A new question settles the one before it, and an
 * answer to a question that is gone does nothing.
 */
export function createApprovals() {
  const listeners = new Set<() => void>();
  let nextId = 0;
  let open: {
    question: Question;
    settle: (verdict: Verdict) => void;
  } | null = null;

  const set = (next: typeof open) => {
    open = next;
    for (const listener of listeners) {
      listener();
    }
  };

  const settle = (verdict: Verdict) => {
    const current = open;
    set(null);
    current?.settle(verdict);
  };

  return {
    abandon: () => {
      settle("abandoned");
    },
    answer: (id: number, yes: boolean) => {
      if (open?.question.id === id) {
        settle(yes ? "allowed" : "refused");
      }
    },
    ask: async (step: AgentAction, signal: AbortSignal): Promise<Verdict> => {
      settle("expired");
      const { promise, resolve } = Promise.withResolvers<Verdict>();
      const id = nextId;
      nextId += 1;
      signal.addEventListener(
        "abort",
        () => {
          if (open?.question.id === id) {
            settle("expired");
          }
        },
        { once: true }
      );
      set({ question: { id, step }, settle: resolve });
      return await promise;
    },
    get: () => open?.question ?? null,
    refuse: () => {
      settle("refused");
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

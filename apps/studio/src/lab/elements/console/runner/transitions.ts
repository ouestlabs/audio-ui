import type { Run } from "@/lab/elements/console/shared/runs";
import type { Mode } from "@/lab/lib/search";

/** What the right of the console shows: the last result, or the past runs. */
export type Output = "history" | "result";

type Phase =
  | { status: "idle" }
  | { status: "running" }
  | { mode: Mode; problem: string; status: "rejected" };

/** The console's own state: a draft per method, whether a run is going or was refused, and what it shows. */
export interface RunnerState {
  drafts: Record<Mode, string>;
  output: Output;
  phase: Phase;
  shown: Run | null;
}

export type RunnerEvent =
  | { mode: Mode; source: string; type: "edited" }
  | { run: Run; type: "opened" }
  | { output: Output; type: "switched" }
  | { type: "started" }
  | { mode: Mode; problem: string; type: "rejected" }
  | { run: Run; type: "finished" };

const idle: Phase = { status: "idle" };

export const isOutput = (value: unknown): value is Output =>
  value === "result" || value === "history";

export function initialState(drafts: Record<Mode, string>): RunnerState {
  return { drafts, output: "result", phase: idle, shown: null };
}

/** A draft changes, and a problem with it goes once its own method's draft changes. */
function edit(state: RunnerState, mode: Mode, source: string): RunnerState {
  return {
    ...state,
    drafts: { ...state.drafts, [mode]: source },
    phase:
      state.phase.status === "rejected" && state.phase.mode === mode
        ? idle
        : state.phase,
  };
}

/** The console's machine: idle, running or rejected, one event at a time. */
export function transition(
  state: RunnerState,
  event: RunnerEvent
): RunnerState {
  switch (event.type) {
    case "edited": {
      return edit(state, event.mode, event.source);
    }
    case "opened": {
      const { mode, source } = event.run;
      return {
        ...edit(state, mode, source),
        output: "result",
        shown: event.run,
      };
    }
    case "switched": {
      return { ...state, output: event.output };
    }
    case "started": {
      return { ...state, output: "result", phase: { status: "running" } };
    }
    case "rejected": {
      const { mode, problem } = event;
      return { ...state, phase: { mode, problem, status: "rejected" } };
    }
    case "finished": {
      return { ...state, phase: idle, shown: event.run };
    }
    default: {
      return state;
    }
  }
}

/** What is wrong with a method's draft, or `""`. */
export function problemOf(state: RunnerState, mode: Mode) {
  return state.phase.status === "rejected" && state.phase.mode === mode
    ? state.phase.problem
    : "";
}

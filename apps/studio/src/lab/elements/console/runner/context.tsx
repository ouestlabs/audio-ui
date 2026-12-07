import { announce } from "@ui-sdk/core";
import { createContext, type ReactNode, use, useReducer } from "react";
import { useLab } from "@/lab/context";
import {
  initialState,
  type Output,
  problemOf,
  transition,
} from "@/lab/elements/console/runner/transitions";
import { firstSource } from "@/lab/elements/console/shared/examples";
import {
  type Request,
  readRequest,
} from "@/lab/elements/console/shared/request";
import { type Run, useRuns } from "@/lab/elements/console/shared/runs";
import type { Mode } from "@/lab/lib/search";

interface RunnerState {
  mode: Mode;
  output: Output;
  problem: string;
  running: boolean;
  runs: Run[];
  shown: Run | null;
  source: string;
}

interface RunnerActions {
  clear: () => void;
  edit: (mode: Mode, source: string) => void;
  open: (run: Run) => void;
  replay: (run: Run) => Promise<void>;
  run: (mode: Mode, source: string) => Promise<void>;
  setMode: (mode: Mode) => void;
  setOutput: (output: Output) => void;
  setSource: (source: string) => void;
}

interface RunnerValue {
  actions: RunnerActions;
  state: RunnerState;
}

const RunnerContext = createContext<RunnerValue | null>(null);

/** The console's state and actions, for its parts. */
export function useRunner() {
  const value = use(RunnerContext);
  if (value === null) {
    throw new Error("Runner parts need a RunnerProvider.");
  }
  return value;
}

/** A short id for a run, unique enough within one person's history. */
const runId = (at: number) => `${at}-${Math.random().toString(36).slice(2, 7)}`;

function useRunnerState(): RunnerValue {
  const { actions, meta, state: lab } = useLab();
  const { examples, id } = meta.experiment;
  const { mode } = lab;
  const history = useRuns(id);
  const [state, dispatch] = useReducer(
    transition,
    {
      act: firstSource(examples, "act"),
      query: firstSource(examples, "query"),
    },
    initialState
  );
  const running = state.phase.status === "running";

  const setMode = (next: Mode) => {
    actions.setView({ mode: next });
  };

  const edit = (next: Mode, source: string) => {
    setMode(next);
    dispatch({ mode: next, source, type: "edited" });
  };

  const send = async (request: Request) => {
    if (request.kind === "act") {
      const result = await actions.act(request.steps);
      return {
        count: `${result.steps?.length ?? 0}/${request.steps.length} steps`,
        error: result.error?.message,
        ok: result.ok,
        result,
      };
    }
    const result = await actions.query(request.query);
    const failed = "error" in result;
    return {
      count: failed ? "no match" : `${result.length} found`,
      error: failed ? result.error : undefined,
      ok: !failed,
      result,
    };
  };

  const reject = (kind: Mode, problem: string) => {
    dispatch({ mode: kind, problem, type: "rejected" });
  };

  const run = async (kind: Mode, source: string) => {
    if (running) {
      return;
    }
    let input: unknown;
    try {
      input = JSON.parse(source);
    } catch (error) {
      reject(kind, error instanceof Error ? error.message : "Not valid JSON.");
      return;
    }
    const checked = readRequest(kind, input);
    if ("problem" in checked) {
      reject(kind, checked.problem);
      return;
    }
    dispatch({ type: "started" });
    const at = Date.now();
    const start = performance.now();
    let done: Run;
    try {
      const outcome = await send(checked.request);
      done = {
        at,
        duration: Math.round(performance.now() - start),
        id: runId(at),
        mode: kind,
        source,
        ...outcome,
      };
    } catch (error) {
      reject(
        kind,
        error instanceof Error
          ? error.message
          : "The bridge refused this input."
      );
      return;
    }
    dispatch({ run: done, type: "finished" });
    history.add(done);
    announce(
      [done.ok ? "ok" : "failed", done.count, done.error]
        .filter((part) => part !== undefined && part !== "")
        .join(", ")
    );
  };

  return {
    actions: {
      clear: history.clear,
      edit,
      open: (past) => {
        setMode(past.mode);
        dispatch({ run: past, type: "opened" });
      },
      replay: async (past) => {
        if (running) {
          return;
        }
        edit(past.mode, past.source);
        await run(past.mode, past.source);
      },
      run,
      setMode,
      setOutput: (output) => {
        dispatch({ output, type: "switched" });
      },
      setSource: (source) => {
        dispatch({ mode, source, type: "edited" });
      },
    },
    state: {
      mode,
      output: state.output,
      problem: problemOf(state, mode),
      running,
      runs: history.runs,
      shown: state.shown,
      source: state.drafts[mode],
    },
  };
}

/** The console of one experiment: a draft per method, the run going on, and the past runs. */
export function RunnerProvider({ children }: { children: ReactNode }) {
  const value = useRunnerState();
  return <RunnerContext value={value}>{children}</RunnerContext>;
}

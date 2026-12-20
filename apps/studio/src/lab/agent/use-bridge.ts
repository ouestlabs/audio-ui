import type { AgentComponent, AgentStep } from "@ui-sdk/react/agent";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createApprovals, type Verdict } from "@/lab/agent/approvals";
import { getAgent, setAllow } from "@/lab/agent/bridge";
import type { Policy } from "@/lab/lib/search";
import type { Query } from "@/lab/types";
import { registerModelTools } from "@/lib/models/agent";

/** One change to a component, as the journal shows it. */
interface Change {
  component: string;
  key: string;
  previous: string;
  reason: string;
  value: string;
}

/** A line of the journal: a change, or what the lab or the app did. */
export interface Entry {
  change?: Change;
  id: number;
  source: string;
  text?: string;
  time: string;
}

const OUTCOMES: Record<Verdict, string> = {
  abandoned: "Left without an answer to",
  allowed: "Allowed",
  expired: "Stopped waiting for an answer to",
  refused: "Refused",
};

/** The journal keeps the latest entries, newest first. */
const JOURNAL_LIMIT = 100;

const show = (value: unknown) =>
  value === undefined ? "undefined" : JSON.stringify(value);

const unchanged = () => undefined;
const subscribeNothing = () => unchanged;
const hasModelContext = () => "modelContext" in document;
const unknownOnServer = () => null;
const nothingPending = () => null;

const noComponents: AgentComponent[] = [];
let components = noComponents;
const snapshotListeners = new Set<() => void>();

/** Reads the snapshot again, as the agent would. */
function refresh() {
  components = getAgent()
    .snapshot()
    .filter((entry) => entry.offPage !== true);
  for (const listener of snapshotListeners) {
    listener();
  }
}

/** The read to come: one for every reader of the snapshot. */
let timer: ReturnType<typeof setTimeout> | undefined;
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(refresh, 50);
};

/** Reads the snapshot again shortly after the bench changes, once for a burst of changes, however many read it. */
function subscribeSnapshot(onChange: () => void) {
  snapshotListeners.add(onChange);
  const bench = document.querySelector('main[aria-label="Bench"]');
  const observer = new MutationObserver(schedule);
  if (bench !== null) {
    observer.observe(bench, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
  }
  schedule();
  return () => {
    snapshotListeners.delete(onChange);
    observer.disconnect();
    if (snapshotListeners.size === 0) {
      clearTimeout(timer);
    }
  };
}

/**
 * The lab's side of the agent: what it sees (`snapshot`), the journal of
 * every change, the question waiting for a person, and `act` and `query` for
 * the console. `policy` decides each step: run it, ask first, or refuse it.
 * It hands the same tools to a browser agent when there is one (WebMCP).
 */
export function useBridge(policy: Policy) {
  // The lab's own views follow the snapshot and the journal in a transition, which React renders in slices: never a frame of the bench held up while it is played.
  const [snapshot, setSnapshot] = useState(noComponents);
  useEffect(
    () =>
      subscribeSnapshot(() => {
        startTransition(() => setSnapshot(components));
      }),
    []
  );
  const [journal, setJournal] = useState<Entry[]>([]);
  const approvals = useMemo(() => createApprovals(), []);
  const pending = useSyncExternalStore(
    approvals.subscribe,
    approvals.get,
    nothingPending
  );
  const webmcp = useSyncExternalStore(
    subscribeNothing,
    hasModelContext,
    unknownOnServer
  );
  const nextId = useRef(0);

  const add = useCallback(
    (source: string, content: Pick<Entry, "change" | "text">) => {
      const time = new Date().toLocaleTimeString();
      const id = nextId.current;
      nextId.current += 1;
      const entry = { id, source, time, ...content };
      startTransition(() => {
        setJournal((entries) => [entry, ...entries].slice(0, JOURNAL_LIMIT));
      });
    },
    []
  );
  const log = useCallback(
    (source: string, text: string) => {
      add(source, { text });
    },
    [add]
  );

  useEffect(() => {
    setAllow(async (step, signal) => {
      const name = `${step.action} on ${step.label ?? step.ref}`;
      if (policy === "refuse") {
        log("lab", `Refused ${name}`);
        return false;
      }
      if (
        policy === "allow" &&
        (step.confirm === undefined || step.confirm === "")
      ) {
        return true;
      }
      const verdict = await approvals.ask(step, signal);
      log("lab", `${OUTCOMES[verdict]} ${name}`);
      if (verdict === "abandoned") {
        throw new Error(
          `The person left this component before answering, so ${name} didn't run.`
        );
      }
      return verdict === "allowed";
    });
    if (policy === "refuse") {
      approvals.refuse();
    }
    return () => {
      setAllow(() => false);
    };
  }, [policy, log, approvals]);

  useEffect(
    () => () => {
      approvals.abandon();
    },
    [approvals]
  );

  useEffect(() => {
    const agent = getAgent();
    // The bridge's own `allow` already asks the person: the browser's agent must not ask twice.
    const unregister = registerModelTools(agent);
    const unsubscribe = agent.subscribe((change) => {
      add(change.source, {
        change: {
          component: change.label ?? change.component,
          key: change.key,
          previous: show(change.previous),
          reason: change.reason,
          value: show(change.value),
        },
      });
      schedule();
    });
    return () => {
      unsubscribe();
      unregister();
    };
  }, [add]);

  const act = useCallback(
    async (steps: AgentStep[]) => {
      const result = await getAgent().act({ steps });
      if (result.error) {
        log("agent", `Failed: ${result.error.message}`);
      }
      refresh();
      return result;
    },
    [log]
  );

  const query = useCallback(
    async (input: Query) => {
      const result = await getAgent().query(input);
      if ("error" in result) {
        log("agent", `Query failed: ${result.error}`);
      }
      return result;
    },
    [log]
  );

  const clearJournal = useCallback(() => {
    setJournal([]);
  }, []);

  return {
    act,
    answer: approvals.answer,
    clearJournal,
    journal,
    log,
    pending,
    query,
    refresh,
    snapshot,
    webmcp,
  };
}

export type Bridge = ReturnType<typeof useBridge>;

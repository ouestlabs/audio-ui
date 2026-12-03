import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import type { Mode } from "@/lab/lib/search";

/** A call the console made, with what the bridge gave back. */
export interface Run {
  at: number;
  count: string;
  duration: number;
  error?: string;
  id: string;
  mode: Mode;
  ok: boolean;
  result: unknown;
  source: string;
}

/** The runs kept per experiment, newest first. */
const LIMIT = 30;

const runsSchema: z.ZodType<Run[]> = z.array(
  z.object({
    at: z.number(),
    count: z.string(),
    duration: z.number(),
    error: z.string().optional(),
    id: z.string(),
    mode: z.enum(["act", "query"]),
    ok: z.boolean(),
    result: z.unknown(),
    source: z.string(),
  })
);

const listeners = new Set<() => void>();
// Where the runs go when storage is full or blocked: they last until the page closes.
const memory = new Map<string, string>();

function readSaved(key: string) {
  try {
    return memory.get(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    removeEventListener("storage", onChange);
  };
}

function parseRuns(saved: string | null): Run[] {
  if (saved === null) {
    return [];
  }
  try {
    const parsed = runsSchema.safeParse(JSON.parse(saved));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** The past runs of an experiment, kept in the browser: too long for a link, and the person's own. */
export function useRuns(experiment: string) {
  const key = `lab-runs:${experiment}`;
  const saved = useSyncExternalStore(
    subscribe,
    () => readSaved(key),
    () => null
  );
  const runs = useMemo(() => parseRuns(saved), [saved]);

  const save = (next: Run[]) => {
    const value = JSON.stringify(next);
    if (store(key, value)) {
      memory.delete(key);
    } else {
      memory.set(key, value);
    }
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    add: (run: Run) => {
      save([run, ...parseRuns(readSaved(key))].slice(0, LIMIT));
    },
    clear: () => {
      save([]);
    },
    runs,
  };
}

import type { ChangeSource } from "@ui-sdk/core";

/** Who made a change: ui-sdk's sources (`"mouse"`, `"keyboard"`, `"agent"`...), or a host's own, like `"automation"`. */
export type Source = ChangeSource | (string & {});

/**
 * What a model tells its listeners. A `change` comes with every new value,
 * during a gesture too; a `commit` once the value settles, at the end of a
 * gesture or with a change made at once: the one to save, record or undo. A
 * parameter's gesture given up, or back where it began, ends with a `change`
 * whose `gesture` is false, and no commit.
 */
export type ModelChange =
  | {
      gesture: boolean;
      previous: unknown;
      reason: string;
      source: Source;
      type: "change";
      value: unknown;
    }
  | {
      previous: unknown;
      reason: string;
      source: Source;
      type: "commit";
      value: unknown;
    };

/** What a call did, as an agent reads it: `ok`, or `ok: false` and why. */
export type ModelCallResult =
  | ({ ok: true } & Record<string, unknown>)
  | ({ error: string; ok: false } & Record<string, unknown>);

/** What an agent sees of a model and may call, the way a primitive's `agent` key says it for ui-sdk. */
export interface AgentFace {
  readonly actions: readonly string[];
  call: (
    action: string,
    args: unknown[],
    origin: { reason: string; source: Source }
  ) => ModelCallResult;
  /** Its kind, as a snapshot's `component`: `"parameter"`, `"transport"`... */
  readonly component: string;
  read: () => Record<string, unknown>;
}

/** A model an agent can reach: an id that stays, a label, its face. */
export interface Model {
  readonly agent: AgentFace;
  readonly confirm?: string;
  readonly id: string;
  readonly label: string;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

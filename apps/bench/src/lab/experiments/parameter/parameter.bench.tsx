import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Fader } from "@/components/audio-ui/fader";
import { Knob } from "@/components/audio-ui/knob";
import { ParameterField } from "@/components/audio-ui/parameter-field";
import { Button } from "@/components/ui/button";
import { getAgent } from "@/lab/agent/bridge";
import { CUTOFF } from "@/lab/experiments/parameter/parameter.model";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";
import { createModelHistory, type ModelHistory } from "@/models/history";
import type { Source } from "@/models/model";
import { createParameter, type Parameter } from "@/models/parameter";
import { useParameter } from "@/models/react";

/** The three views of one cutoff: a knob, a fader and a field. */
function Views({ cutoff }: { cutoff: Parameter }) {
  const { control, field, travel } = useParameter(cutoff);
  return (
    <div className="flex items-end gap-10">
      <Knob {...control} size="lg" valueLabel="always" />
      <div className="h-44">
        <Fader {...travel} />
      </div>
      <div className="w-36" data-agent-hidden>
        <ParameterField {...field} />
      </div>
    </div>
  );
}

/** The same three views as custom elements, made in the browser only. */
function WebViews({ cutoff }: { cutoff: Parameter }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/parameter/parameter.web").then(
      ({ mountParameterElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountParameterElements(into.current, cutoff));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [cutoff]);
  return <div ref={into} />;
}

/** Undo, redo, and taking back what the agent did: buttons a person and the agent can both press. */
function HistoryButtons({ history }: { history: ModelHistory }) {
  const canUndo = useSyncExternalStore(
    history.subscribe,
    history.canUndo,
    history.canUndo
  );
  const canRedo = useSyncExternalStore(
    history.subscribe,
    history.canRedo,
    history.canRedo
  );
  const fromAgent = useSyncExternalStore(
    history.subscribe,
    () =>
      history
        .entries()
        .some((entry) => entry.source === "agent" && !entry.reverted),
    () => false
  );
  const undo = useCallback(
    (_: unknown, { source }: { source: Source }) => history.undo(source),
    [history]
  );
  const redo = useCallback(
    (_: unknown, { source }: { source: Source }) => history.redo(source),
    [history]
  );
  const revert = useCallback(
    (_: unknown, { source }: { source: Source }) =>
      history.undoSource("agent", source),
    [history]
  );
  return (
    <div className="flex gap-2">
      <Button disabled={!canUndo} onClick={undo} size="sm" variant="outline">
        Undo
      </Button>
      <Button disabled={!canRedo} onClick={redo} size="sm" variant="outline">
        Redo
      </Button>
      <Button
        disabled={!fromAgent}
        onClick={revert}
        size="sm"
        variant="outline"
      >
        Revert the agent
      </Button>
    </div>
  );
}

/**
 * One parameter, the cutoff, shown three ways, and the last change the app
 * committed. The agent reaches the parameter, not its views, so it can set it
 * with the views gone too.
 */
export function ParameterBench({ confirm, onChange, settings }: BenchProps) {
  const last = useRef<unknown>(undefined);
  const cutoff = useMemo(
    () => createParameter(CUTOFF, { confirm, value: last.current }),
    [confirm]
  );
  const [told, setTold] = useState("Nothing yet");
  const history = useMemo(() => {
    const made = createModelHistory();
    made.track(cutoff);
    return made;
  }, [cutoff]);

  useEffect(() => getAgent().register(cutoff), [cutoff]);
  useEffect(
    () =>
      cutoff.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    [cutoff, onChange]
  );
  useEffect(
    () =>
      cutoff.subscribe((change) => {
        last.current = change.value;
        if (change.type === "commit") {
          setTold(`Cutoff ${cutoff.display()}, by ${change.source}`);
        }
      }),
    [cutoff]
  );

  return (
    <div className="flex flex-col items-center gap-10">
      {settings.offscreen ? (
        <p className="text-muted-foreground text-sm">
          No view: the cutoff is still there for the agent.
        </p>
      ) : null}
      {!settings.offscreen && settings.web ? (
        <WebViews cutoff={cutoff} />
      ) : null}
      {settings.offscreen || settings.web ? null : <Views cutoff={cutoff} />}
      <HistoryButtons history={history} />
      <Result label="Last change" value={told} />
    </div>
  );
}

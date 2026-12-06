import { Suspense, useCallback, useEffect, useMemo, useRef } from "react";
import { useLab } from "@/lab/context";
import { Approval } from "@/lab/elements/bench/approval";
import { observeBounds } from "@/lab/elements/bench/observe-bounds";
import type { BenchChange } from "@/lab/types";

/**
 * The component under test, in the middle of the page, with the settings of
 * the link: right to left, a width, and the guards an agent meets
 * (`data-agent-confirm`, `data-agent-secret`, a change callback that refuses
 * the agent). The agent sees only this part of the page.
 */
export function BenchView() {
  const { actions, meta, state } = useLab();
  const { settings, width } = state;
  const { Bench } = meta.experiment;
  const { log, setOptions, setSettings } = actions;
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = main.current;
    return element === null ? undefined : observeBounds(element);
  }, []);

  const onChange = useCallback(
    (details: BenchChange) => {
      if (!settings.cancel || details.source !== "agent") {
        return true;
      }
      details.cancel();
      log("app", "Cancelled the agent's change in its change callback");
      return false;
    },
    [log, settings.cancel]
  );

  const confirm = settings.confirm ? meta.experiment.confirm : undefined;
  // The same element while its props are, so the lab reading the agent's snapshot or writing its journal, which renders this view, does not render the whole bench again.
  const bench = useMemo(
    () => (
      <Suspense>
        <Bench
          confirm={confirm}
          onChange={onChange}
          onOptionsChange={setOptions}
          onSettingsChange={setSettings}
          settings={settings}
        />
      </Suspense>
    ),
    [Bench, confirm, onChange, setOptions, setSettings, settings]
  );
  const guarded = {
    "data-agent-secret": settings.secret ? "" : undefined,
    dir: settings.rtl ? ("rtl" as const) : ("ltr" as const),
  };

  if (meta.experiment.fill) {
    return (
      <main aria-label="Bench" className="relative h-full" ref={main}>
        <div className="h-full" {...guarded}>
          {bench}
        </div>
        <Approval />
      </main>
    );
  }

  return (
    <main aria-label="Bench" className="relative h-full" ref={main}>
      <div className="h-full overflow-auto">
        <div className="flex min-h-full min-w-fit p-6">
          <div className="m-auto">
            <div
              className="outline-offset-4 data-sized:outline-1 data-sized:outline-border data-sized:outline-dashed"
              data-sized={width === null ? undefined : ""}
              style={width === null ? undefined : { width }}
              {...guarded}
            >
              {bench}
            </div>
          </div>
        </div>
      </div>
      <Approval />
    </main>
  );
}

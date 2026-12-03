import { useEffect, useMemo, useRef, useState } from "react";
import { XYPad } from "@/components/audio-ui/xypad/react";
import { getAgent } from "@/lab/agent/bridge";
import { Result } from "@/lab/experiments/result";
import { Response } from "@/lab/experiments/xy/response";
import { CUTOFF, RESONANCE } from "@/lab/experiments/xy/xy.model";
import type { BenchProps } from "@/lab/types";
import { createModelHistory } from "@/models/history";
import { createParameter, type Parameter } from "@/models/parameter";
import { useXY } from "@/models/react";

/** The pad, with the two values it moves. */
function Views({
  cutoff,
  resonance,
}: {
  cutoff: Parameter;
  resonance: Parameter;
}) {
  const { values: _, ...pad } = useXY(cutoff, resonance);
  return (
    <div className="flex items-start gap-8">
      <div className="w-56">
        <XYPad {...pad} />
      </div>
      <Response cutoff={cutoff} resonance={resonance} />
    </div>
  );
}

/** The pad in Vue, made in the browser only. */
function VueViews({
  cutoff,
  resonance,
}: {
  cutoff: Parameter;
  resonance: Parameter;
}) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    Promise.all([
      import("@/lab/experiments/xy/xy.vue"),
      import("@/lab/experiments/xy/response.vue"),
    ]).then(([{ mountXYVue }, { mountResponseVue }]) => {
      if (!(gone || !into.current)) {
        // Each app takes a box of its own: mounting empties the one it is given.
        const [padBox, responseBox] = [
          document.createElement("div"),
          document.createElement("div"),
        ];
        into.current.append(padBox, responseBox);
        const pad = mountXYVue(padBox, cutoff, resonance);
        const response = mountResponseVue(responseBox, cutoff, resonance);
        remove = () => {
          pad.remove();
          response.remove();
          padBox.remove();
          responseBox.remove();
        };
      }
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [cutoff, resonance]);
  return (
    <div className="flex items-start gap-8 [&>:first-child]:w-56" ref={into} />
  );
}

/** The pad as `audio-ui-xypad`, made in the browser only. */
function WebViews({
  cutoff,
  resonance,
}: {
  cutoff: Parameter;
  resonance: Parameter;
}) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    Promise.all([
      import("@/lab/experiments/xy/xy.web"),
      import("@/lab/experiments/xy/response.web"),
    ]).then(([{ mountXYElements }, { mountResponseElements }]) => {
      if (!(gone || !into.current)) {
        const pad = mountXYElements(into.current, cutoff, resonance);
        const response = mountResponseElements(into.current, cutoff, resonance);
        remove = () => {
          pad.remove();
          response.remove();
        };
      }
    });
    return () => {
      gone = true;
      remove?.();
    };
  }, [cutoff, resonance]);
  return (
    <div className="flex items-start gap-8 [&>:first-child]:w-56" ref={into} />
  );
}

/**
 * Two parameters on one pad: the cutoff across, the resonance up, each on
 * its own scale. The agent sets each by its unit, the pad follows, and a drag
 * is one gesture of both.
 */
export function XYBench({ confirm, onChange, settings }: BenchProps) {
  const cutoff = useMemo(() => createParameter(CUTOFF, { confirm }), [confirm]);
  const resonance = useMemo(
    () => createParameter(RESONANCE, { confirm }),
    [confirm]
  );
  const [told, setTold] = useState("Nothing yet");

  useEffect(() => {
    const agent = getAgent();
    const history = createModelHistory();
    history.track(cutoff);
    history.track(resonance);
    const stops = [agent.register(cutoff), agent.register(resonance)];
    for (const parameter of [cutoff, resonance]) {
      stops.push(
        parameter.guard((_, details) => {
          onChange({ cancel: details.cancel, source: details.source });
        }),
        parameter.subscribe((change) => {
          if (change.type === "commit") {
            setTold(
              `${cutoff.display()} · ${resonance.display()}, by ${change.source}`
            );
          }
        })
      );
    }
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [cutoff, onChange, resonance]);

  let views = <Views cutoff={cutoff} resonance={resonance} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the cutoff and the resonance are still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <VueViews cutoff={cutoff} resonance={resonance} />;
  } else if (settings.web) {
    views = <WebViews cutoff={cutoff} resonance={resonance} />;
  }
  return (
    <div className="flex flex-col items-center gap-8">
      {views}
      <Result label="Last change" value={told} />
    </div>
  );
}

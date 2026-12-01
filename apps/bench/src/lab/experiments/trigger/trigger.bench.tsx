import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pad, PadItem } from "@/components/audio-ui/pad/react";
import { Piano } from "@/components/audio-ui/piano/react";
import { getAgent } from "@/lab/agent/bridge";
import { Mounted } from "@/lab/experiments/mounted";
import { Result } from "@/lab/experiments/result";
import { DRUMS, KEYS } from "@/lab/experiments/trigger/trigger.model";
import type { BenchProps } from "@/lab/types";
import { useTrigger } from "@/models/react";
import { createTrigger, type Trigger } from "@/models/trigger";

/** The keys and the pads as React views. */
function Views({ drums, keys }: { drums: Trigger; keys: Trigger }) {
  const { piano } = useTrigger(keys);
  const { pads } = useTrigger(drums);
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="h-32 w-96">
        <Piano {...piano} />
      </div>
      <div className="w-72">
        <Pad {...pads} columns={4}>
          {DRUMS.pads.map((pad) => (
            <PadItem key={pad.id} value={pad.id}>
              {pad.label}
            </PadItem>
          ))}
        </Pad>
      </div>
    </div>
  );
}

/** The same views as custom elements, made in the browser only. */
function WebViews({ drums, keys }: { drums: Trigger; keys: Trigger }) {
  const into = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/trigger/trigger.web").then(
      ({ mountTriggerElements }) => {
        if (!(gone || !into.current)) {
          ({ remove } = mountTriggerElements(into.current, keys, drums));
        }
      }
    );
    return () => {
      gone = true;
      remove?.();
    };
  }, [drums, keys]);
  return <div ref={into} />;
}

/**
 * Two triggers, keys and drum pads, and the last note an engine would have
 * heard. The agent plays the triggers, not their views, so it plays with the
 * views gone too.
 */
export function TriggerBench({ confirm, onChange, settings }: BenchProps) {
  const keys = useMemo(() => createTrigger(KEYS, { confirm }), [confirm]);
  const drums = useMemo(() => createTrigger(DRUMS, { confirm }), [confirm]);
  const [heard, setHeard] = useState("Nothing yet");

  useEffect(() => {
    const agent = getAgent();
    const stops = [agent.register(keys), agent.register(drums)];
    for (const trigger of [keys, drums]) {
      stops.push(
        trigger.guard((_, details) => {
          onChange({ cancel: details.cancel, source: details.source });
        }),
        trigger.onNote((event) => {
          if (event.type === "on") {
            setHeard(
              `${trigger.nameOf(event.target)} at ${Math.round(event.velocity * 100)} %, by ${event.source}`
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
  }, [drums, keys, onChange]);

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountTriggerVue } = await import(
        "@/lab/experiments/trigger/trigger.vue"
      );
      return mountTriggerVue(into, keys, drums);
    },
    [drums, keys]
  );

  let views = <Views drums={drums} keys={keys} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the keys and the pads are still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <Mounted mount={mountVue} />;
  } else if (settings.web) {
    views = <WebViews drums={drums} keys={keys} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Last note" value={heard} />
    </div>
  );
}

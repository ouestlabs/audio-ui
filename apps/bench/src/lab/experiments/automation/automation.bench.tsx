import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Envelope } from "@/components/audio-ui/envelope/react";
import { getAgent } from "@/lab/agent/bridge";
import {
  AUTOMATION,
  SWEEP,
} from "@/lab/experiments/automation/automation.model";
import { Result } from "@/lab/experiments/result";
import type { BenchProps } from "@/lab/types";
import { createValueAxis, gridBackground } from "@/models/plane";
import { useSequence } from "@/models/react";
import { createSequence, type Sequence } from "@/models/sequence";

/** The cutoff's range and scale, as its graduations read it. */
const CUTOFF_AXIS = {
  max: AUTOMATION.range?.max ?? 20_000,
  min: AUTOMATION.range?.min ?? 20,
  scale: "log" as const,
  unit: "Hz",
};

/** Where an envelope's plot starts inside its frame: its padding and its border. */
const PLOT_INSET = "(0.875rem + 1px)";
const PLOT_INSET_PX = 15;

/** The cutoff's graduations beside the plot, which the view draws as it likes: `plot` gets the grid that lines up with them. */
function Layout({
  plot,
}: {
  plot: (grid: ReturnType<typeof gridBackground>) => ReactNode;
}) {
  const values = useMemo(() => createValueAxis(CUTOFF_AXIS), []);
  const column = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const element = column.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setHeight(element.clientHeight - PLOT_INSET_PX * 2)
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return (
    <div className="flex gap-2" data-agent-hidden>
      <div
        aria-hidden="true"
        className="relative w-12 text-right text-[10px] text-muted-foreground tabular-nums"
        ref={column}
      >
        {values.ticks(height).map((tick) => (
          <span
            className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
            key={tick.value}
            style={{
              top: `calc(${PLOT_INSET} + ${1 - tick.position} * (100% - 2 * ${PLOT_INSET}))`,
            }}
          >
            {tick.label}
          </span>
        ))}
      </div>
      <div className="w-80">
        {plot(gridBackground(values.lines(), AUTOMATION.length / 4))}
      </div>
    </div>
  );
}

/** The automation in an envelope, its graduations beside it. */
function Views({ sequence }: { sequence: Sequence }) {
  const { envelope } = useSequence(sequence);
  const plot = useCallback(
    (grid: ReturnType<typeof gridBackground>) => (
      <Envelope {...envelope} grid={grid} />
    ),
    [envelope]
  );
  return <Layout plot={plot} />;
}

/** The automation as `audio-ui-envelope`, made in the browser only, in the same layout as the React one. */
function WebPlot({
  grid,
  sequence,
}: {
  grid: ReturnType<typeof gridBackground>;
  sequence: Sequence;
}) {
  const into = useRef<HTMLDivElement>(null);
  const envelope = useRef<HTMLElement | null>(null);
  const latest = useRef(grid);
  latest.current = grid;
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/automation/automation.web").then(
      ({ mountAutomationElements }) => {
        if (!(gone || !into.current)) {
          const mounted = mountAutomationElements(
            into.current,
            sequence,
            latest.current
          );
          envelope.current = mounted.elements.envelope;
          ({ remove } = mounted);
        }
      }
    );
    return () => {
      gone = true;
      envelope.current = null;
      remove?.();
    };
  }, [sequence]);
  useEffect(() => {
    if (envelope.current) {
      Object.assign(envelope.current.style, grid);
    }
  }, [grid]);
  return <div ref={into} />;
}

/** The automation as a Vue envelope, in the same layout as the React one. */
function VuePlot({
  grid,
  sequence,
}: {
  grid: ReturnType<typeof gridBackground>;
  sequence: Sequence;
}) {
  const into = useRef<HTMLDivElement>(null);
  const mounted = useRef<{
    setGrid: (grid: Record<string, string>) => void;
  } | null>(null);
  const latest = useRef(grid);
  latest.current = grid;
  useEffect(() => {
    let remove: (() => void) | undefined;
    let gone = false;
    import("@/lab/experiments/automation/automation.vue").then(
      ({ mountAutomationVue }) => {
        if (!(gone || !into.current)) {
          const made = mountAutomationVue(
            into.current,
            sequence,
            latest.current as Record<string, string>
          );
          mounted.current = made;
          ({ remove } = made);
        }
      }
    );
    return () => {
      gone = true;
      mounted.current = null;
      remove?.();
    };
  }, [sequence]);
  useEffect(() => {
    mounted.current?.setGrid(grid as Record<string, string>);
  }, [grid]);
  return <div ref={into} />;
}

function VueViews({ sequence }: { sequence: Sequence }) {
  const plot = useCallback(
    (grid: ReturnType<typeof gridBackground>) => (
      <VuePlot grid={grid} sequence={sequence} />
    ),
    [sequence]
  );
  return <Layout plot={plot} />;
}

function WebViews({ sequence }: { sequence: Sequence }) {
  const plot = useCallback(
    (grid: ReturnType<typeof gridBackground>) => (
      <WebPlot grid={grid} sequence={sequence} />
    ),
    [sequence]
  );
  return <Layout plot={plot} />;
}

/**
 * Automation points of a cutoff in an envelope, and how many there are. The
 * agent adds and moves points in bars and Hz, the same Sequence a piano roll
 * edits as notes, with the envelope gone too.
 */
export function AutomationBench({ confirm, onChange, settings }: BenchProps) {
  const sequence = useMemo(
    () => createSequence(AUTOMATION, { confirm, items: SWEEP }),
    [confirm]
  );
  const [told, setTold] = useState(String(SWEEP.length));

  useEffect(() => {
    const stops = [
      getAgent().register(sequence),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
      sequence.subscribe((change) => {
        if (change.type === "commit") {
          setTold(`${sequence.get().length}, by ${change.source}`);
        }
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [onChange, sequence]);

  let views = <Views sequence={sequence} />;
  if (settings.offscreen) {
    views = (
      <p className="text-muted-foreground text-sm">
        No view: the automation is still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <VueViews sequence={sequence} />;
  } else if (settings.web) {
    views = <WebViews sequence={sequence} />;
  }
  return (
    <div className="flex flex-col items-center gap-10">
      {views}
      <Result label="Points" value={told} />
    </div>
  );
}

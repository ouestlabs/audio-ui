import { useEffect, useState } from "react";
import type { Transport } from "@/lib/models/transport";
import { webAudio } from "@/lib/web-audio";

/** The page's audio context as the engine line shows it. */
export interface EngineStatus {
  /** How many times the sound went short since the context started, where the browser counts them (`playbackStats`). */
  dropouts?: number;
  /** From the frame rendered to the sound leaving the speakers, in seconds. */
  latency: number;
  /** The share of each render quantum's time spent rendering, 0 to 1, where the browser measures it (`renderCapacity`). */
  load?: number;
  sampleRate: number;
  /** The context's state, as the browser names it: `running`, `suspended`, `closed`, or `interrupted` on some. */
  state: AudioContextState | "interrupted" | "unavailable";
}

const UNAVAILABLE: EngineStatus = {
  latency: 0,
  sampleRate: 0,
  state: "unavailable",
};

/** What some browsers measure of a context's rendering, not yet in the DOM's types. */
interface Measured {
  playbackStats?: { underrunEvents: number };
  renderCapacity?: EventTarget & {
    start: (options: { updateInterval: number }) => void;
    stop: () => void;
  };
}

/** The same status when a reading changed nothing it shows, so it renders nothing. */
const changed = (status: EngineStatus, next: EngineStatus) =>
  JSON.stringify(status) === JSON.stringify(next) ? status : next;

/** The page's audio context, followed as it wakes, sleeps or is interrupted, with its render load and its dropouts where the browser measures them. */
export function useEngineStatus(): EngineStatus {
  const [status, setStatus] = useState(UNAVAILABLE);
  useEffect(() => {
    const context = webAudio.getContext();
    if (!context) {
      return;
    }
    const { playbackStats, renderCapacity } = context as Measured;
    let load: number | undefined;
    const read = () =>
      setStatus((before) =>
        changed(before, {
          latency: context.baseLatency + (context.outputLatency || 0),
          sampleRate: context.sampleRate,
          state: context.state as EngineStatus["state"],
          ...(load === undefined ? {} : { load }),
          ...(playbackStats ? { dropouts: playbackStats.underrunEvents } : {}),
        })
      );
    const measured = (event: Event) => {
      load = (event as Event & { averageLoad: number }).averageLoad;
      read();
    };
    read();
    context.addEventListener("statechange", read);
    renderCapacity?.addEventListener("update", measured);
    renderCapacity?.start({ updateInterval: 1 });
    // The dropouts are counted, never announced: read once a second.
    const every = playbackStats ? setInterval(read, 1000) : undefined;
    return () => {
      context.removeEventListener("statechange", read);
      renderCapacity?.removeEventListener("update", measured);
      renderCapacity?.stop();
      clearInterval(every);
    };
  }, []);
  return status;
}

/** How long the audio sleeps before playback stops, in milliseconds: a change of output puts it to sleep an instant. */
const ASLEEP = 1000;

/** Stops playback, or a count-in, when the system takes the audio away (ENG-003): it does not restart by itself once the audio is back. */
export function useStopWhenCut(transport: Pick<Transport, "state" | "stop">) {
  useEffect(() => {
    const context = webAudio.getContext();
    if (!context) {
      return;
    }
    let asleep: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      const { counting, playing } = transport.state();
      if (counting || playing) {
        transport.stop({ reason: "interrupted", source: "programmatic" });
      }
    };
    const follow = () => {
      clearTimeout(asleep);
      const state = context.state as EngineStatus["state"];
      if (state === "suspended") {
        asleep = setTimeout(stop, ASLEEP);
      } else if (state !== "running") {
        stop();
      }
    };
    context.addEventListener("statechange", follow);
    return () => {
      clearTimeout(asleep);
      context.removeEventListener("statechange", follow);
    };
  }, [transport]);
}

/** "1 dropout", "3 dropouts". */
const dropoutsSaid = (count: number) =>
  `${count} ${count === 1 ? "dropout" : "dropouts"}`;

const STATES: Record<EngineStatus["state"], string> = {
  closed: "Closed",
  interrupted: "Interrupted",
  running: "Running",
  suspended: "Asleep: press a key or click to wake it",
  unavailable: "No audio in this browser",
};

/** The engine line (ENG-001): its sample rate, how late its sound is, its render load and dropouts where the browser measures them, and whether it runs. */
export function EngineLine({
  saved,
  status,
}: {
  /** What the project's storage says: saved, saving, or why it cannot. */
  saved: string;
  status: EngineStatus;
}) {
  const running = status.state === "running";
  return (
    <section
      aria-label="Engine"
      className="flex h-7 shrink-0 items-center gap-4 border-t px-3 text-muted-foreground text-xs tabular-nums"
    >
      <span className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={
            running
              ? "size-2 rounded-full bg-success"
              : "size-2 rounded-full bg-muted-foreground/50"
          }
        />
        {STATES[status.state]}
      </span>
      {status.sampleRate > 0 ? (
        <>
          <span>{(status.sampleRate / 1000).toFixed(1)} kHz</span>
          <span>{(status.latency * 1000).toFixed(1)} ms out</span>
          {status.load === undefined ? null : (
            <span>{Math.round(status.load * 100)} % load</span>
          )}
          {status.dropouts === undefined ? null : (
            <span
              className={status.dropouts > 0 ? "text-warning" : undefined}
              title="Times the sound went short since the engine started"
            >
              {dropoutsSaid(status.dropouts)}
            </span>
          )}
        </>
      ) : null}
      <span className="ms-auto">{saved}</span>
    </section>
  );
}

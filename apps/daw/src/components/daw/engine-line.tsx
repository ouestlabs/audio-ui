import { useEffect, useState } from "react";
import { webAudio } from "@/lib/web-audio";

/** The page's audio context as the engine line shows it. */
export interface EngineStatus {
  /** From the frame rendered to the sound leaving the speakers, in seconds. */
  latency: number;
  sampleRate: number;
  /** The context's state, as the browser names it: `running`, `suspended`, `closed`, or `interrupted` on some. */
  state: AudioContextState | "interrupted" | "unavailable";
}

const UNAVAILABLE: EngineStatus = {
  latency: 0,
  sampleRate: 0,
  state: "unavailable",
};

/** The page's audio context, followed as it wakes, sleeps or is interrupted. */
export function useEngineStatus(): EngineStatus {
  const [status, setStatus] = useState(UNAVAILABLE);
  useEffect(() => {
    const context = webAudio.getContext();
    if (!context) {
      return;
    }
    const read = () =>
      setStatus({
        latency: context.baseLatency + (context.outputLatency || 0),
        sampleRate: context.sampleRate,
        state: context.state as EngineStatus["state"],
      });
    read();
    context.addEventListener("statechange", read);
    return () => context.removeEventListener("statechange", read);
  }, []);
  return status;
}

const STATES: Record<EngineStatus["state"], string> = {
  closed: "Closed",
  interrupted: "Interrupted",
  running: "Running",
  suspended: "Asleep: press a key or click to wake it",
  unavailable: "No audio in this browser",
};

/** The engine line (ENG-001): its sample rate, how late its sound is, and whether it runs. */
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
        </>
      ) : null}
      <span className="ms-auto">{saved}</span>
    </section>
  );
}

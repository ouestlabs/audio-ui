import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The plot's code, as an app would write it for these settings. */
export function plotCode(settings: Settings) {
  const wrapper = [
    'className="h-56 w-96"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Moves the band"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
  <Plot
    aria-label="Equalizer"${settings.disabled ? "\n    disabled" : ""}
    maxX={20_000}
    maxY={18}
    minX={20}
    minY={-18}
    scaleX="log"
  >
    <PlotGrid x={{ count: 4 }} y={{ ticks: [-12, 0, 12] }} />
    <PlotGraph>
      <PlotCurve fn={response} />
    </PlotGraph>
    <PlotHandle
      aria-label="Band 1"
      onValueChange={setBand}
      value={band}
    />
  </Plot>
</div>`;

  return `import { useState } from "react";
import {
  Plot,
  PlotCurve,
  PlotGraph,
  PlotGrid,
  PlotHandle,
} from "@/components/audio-ui/plot";

export function Equalizer({ response }: { response: (hz: number) => number }) {
  const [band, setBand] = useState({ x: 1000, y: 3 });

  return (
${indent(body, "    ")}
  );
}
`;
}

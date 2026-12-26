import type { ReactElement } from "react";

export const OG_SIZE = { height: 630, width: 1200 };

/** The docs images' greys. */
const tokens = Object.freeze({
  accent: "#686868",
  background: "#0a0a0a",
  borderMid: "#282828",
  foreground: "#e8e8e8",
});

/** The home image's inks: greys on black, and one accent kept for what is active. */
const home = Object.freeze({
  accent: "#ff4b3e",
  background: "#0a0a0a",
  body: "#2b2b2b",
  border: "#4a4a4a",
  foreground: "#ffffff",
  ink: "#a6a6a6",
  line: "#b4b4b4",
  soft: "#5e5e5e",
  well: "#0f0f0f",
});

/** The stacked cards, back to front: the last one holds the interface. */
const CARDS = [
  { border: "#1f1f1f", fill: "#101010", inset: 148, top: 265 },
  { border: "#303030", fill: "#161616", inset: 130, top: 276 },
  { border: "#474747", fill: "#1e1e1e", inset: 112, top: 287 },
];

/** The interface's box, inside the front card. */
const PANEL = { height: 256, left: 155, top: 331, width: 890 };

/** The knob's travel each side of its top, in degrees. */
const KNOB_SWEEP = 135;
const KNOB_RADIUS = 33;
const FADER = { bottom: 253, top: 98 };

const STRIPS = [
  { angle: -50, level: 0.42, x: 36 },
  { angle: 65, level: 0.78, x: 145 },
  { angle: 10, level: 0.55, x: 254 },
  { angle: -85, level: 0.3, x: 363 },
];
const ACTIVE_STRIP = 1;

const WAVE = [
  0.2, 0.42, 0.7, 0.5, 0.86, 1, 0.62, 0.78, 0.44, 0, 0.52, 0.82, 0.66, 0.94,
  0.58, 0.36, 0.6, 0.4, 0.24, 0.46, 0.3, 0.16,
];
/** The bars already played: the next one, at 0, leaves its place to the playhead. */
const PLAYED = 9;

/** The sequencer's steps, a row a voice, and the column being played. */
const STEPS = ["x..x..x.", "..x...xx"].flatMap((voice, row) =>
  [...voice].map((step, column) => ({ column, lit: step === "x", row }))
);
const ACTIVE_STEP = 3;

/** A point of a circle, its angle in degrees from the top. */
function polar(cx: number, cy: number, radius: number, angle: number) {
  const rad = (angle * Math.PI) / 180;
  return `${(cx + radius * Math.sin(rad)).toFixed(2)} ${(cy - radius * Math.cos(rad)).toFixed(2)}`;
}

function arc(cx: number, cy: number, angle: number) {
  const large = angle + KNOB_SWEEP > 180 ? 1 : 0;
  return `M ${polar(cx, cy, KNOB_RADIUS, -KNOB_SWEEP)} A ${KNOB_RADIUS} ${KNOB_RADIUS} 0 ${large} 1 ${polar(cx, cy, KNOB_RADIUS, angle)}`;
}

/** Satori draws only plain SVG elements inside an svg, so its parts are functions called, not components. */
function strip({ angle, level, x }: (typeof STRIPS)[number], active: boolean) {
  const cy = 38;
  const ink = active ? home.accent : home.ink;
  const thumb = FADER.bottom - level * (FADER.bottom - FADER.top);
  return (
    <g key={x}>
      <path
        d={arc(x, cy, KNOB_SWEEP)}
        fill="none"
        stroke={home.border}
        strokeLinecap="round"
        strokeWidth="5"
      />
      <path
        d={arc(x, cy, angle)}
        fill="none"
        stroke={ink}
        strokeLinecap="round"
        strokeWidth="5"
      />
      <circle
        cx={x}
        cy={cy}
        fill={home.body}
        r="23"
        stroke={home.border}
        strokeWidth="2"
      />
      <path
        d={`M ${polar(x, cy, 9, angle)} L ${polar(x, cy, 17, angle)}`}
        stroke={ink}
        strokeLinecap="round"
        strokeWidth="4"
      />
      <rect
        fill={home.well}
        height={FADER.bottom - FADER.top}
        rx="5"
        stroke={home.border}
        strokeWidth="2"
        width="10"
        x={x - 5}
        y={FADER.top}
      />
      <rect
        fill={active ? home.accent : home.soft}
        height={FADER.bottom - thumb}
        rx="5"
        width="10"
        x={x - 5}
        y={thumb}
      />
      <rect
        fill={active ? home.accent : home.body}
        height="24"
        rx="8"
        stroke={active ? home.accent : home.border}
        strokeWidth="2"
        width="52"
        x={x - 26}
        y={thumb - 12}
      />
      <rect
        fill={active ? home.background : home.ink}
        height="4"
        rx="2"
        width="24"
        x={x - 12}
        y={thumb - 2}
      />
    </g>
  );
}

/** A clip's waveform, played up to its playhead. */
function clip() {
  const left = 490;
  const middle = 58;
  const pitch = 18.2;
  const playhead = left + PLAYED * pitch + 5;
  return (
    <g>
      {WAVE.map((level, i) => (
        <rect
          fill={i < PLAYED ? home.accent : home.soft}
          height={level * 96}
          key={String(i)}
          rx="5"
          width="10"
          x={left + i * pitch}
          y={middle - level * 48}
        />
      ))}
      <rect
        fill={home.foreground}
        height="116"
        rx="2"
        width="4"
        x={playhead - 2}
        y="0"
      />
    </g>
  );
}

function steps() {
  return (
    <g>
      {STEPS.map(({ column, lit, row }) => {
        const active = lit && column === ACTIVE_STEP;
        const fill = lit ? home.soft : home.well;
        return (
          <rect
            fill={active ? home.accent : fill}
            height="48"
            key={`${row}-${column}`}
            rx="11"
            stroke={active ? home.accent : home.border}
            strokeWidth="2"
            width="40"
            x={490 + column * 50.3}
            y={146 + row * 60}
          />
        );
      })}
    </g>
  );
}

export function generateHomeOG(): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: home.background,
        display: "flex",
        flexDirection: "column",
        fontFamily: "Geist Mono, monospace",
        height: "100%",
        overflow: "hidden",
        paddingTop: "46px",
        position: "relative",
        width: "100%",
      }}
    >
      <span
        style={{
          color: home.foreground,
          fontSize: "104px",
          fontWeight: 600,
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        Audio UI
      </span>
      <span
        style={{
          color: home.line,
          fontSize: "36px",
          letterSpacing: "0.01em",
          lineHeight: 1,
          marginTop: "28px",
        }}
      >
        Audio controls for the web
      </span>

      {CARDS.map(({ border, fill, inset, top }) => (
        <div
          key={inset}
          style={{
            backgroundColor: fill,
            border: `2px solid ${border}`,
            borderBottomWidth: 0,
            borderTopLeftRadius: "22px",
            borderTopRightRadius: "22px",
            bottom: 0,
            left: inset,
            position: "absolute",
            right: inset,
            top,
          }}
        />
      ))}

      <svg
        aria-hidden="true"
        height={PANEL.height}
        style={{ left: PANEL.left, position: "absolute", top: PANEL.top }}
        viewBox={`0 0 ${PANEL.width} ${PANEL.height}`}
        width={PANEL.width}
      >
        {STRIPS.map((channel, i) => strip(channel, i === ACTIVE_STRIP))}
        <rect
          fill={home.border}
          height={PANEL.height}
          width="2"
          x="443"
          y="0"
        />
        {clip()}
        {steps()}
      </svg>
    </div>
  );
}

function DocsWaveform() {
  const W = 1040;
  const H = 260;
  const bars = 90;
  const barW = 7;
  const gap = (W - bars * barW) / (bars - 1);

  const heights = Array.from({ length: bars }, (_, i) => {
    const t = i / bars;
    const wave =
      Math.sin(t * Math.PI * 3.5) * 0.38 +
      Math.sin(t * Math.PI * 8.1) * 0.22 +
      Math.sin(t * Math.PI * 14.7) * 0.12 +
      0.55;
    return Math.max(0.08, Math.min(1, wave));
  });

  return (
    <svg
      aria-hidden="true"
      height={H}
      style={{ display: "block", width: "100%" }}
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
    >
      {heights.map((h, i) => (
        <rect
          fill={tokens.borderMid}
          height={Math.round(h * H)}
          key={String(i)}
          rx="3"
          width={barW}
          x={i * (barW + gap)}
          y={0}
        />
      ))}
    </svg>
  );
}

export function generateDocsOG({
  title,
  description,
}: {
  title: string;
  description?: string;
}): ReactElement {
  return (
    <div
      style={{
        backgroundColor: tokens.background,
        display: "flex",
        flexDirection: "column",
        fontFamily: "Geist Mono, monospace",
        height: "100%",
        overflow: "hidden",
        padding: "72px 80px",
        position: "relative",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          height: "260px",
          left: 0,
          overflow: "hidden",
          position: "absolute",
          right: 0,
          top: 0,
        }}
      >
        <DocsWaveform />
      </div>

      <span
        style={{
          color: tokens.foreground,
          fontSize: "88px",
          fontWeight: 600,
          letterSpacing: "-0.01em",
          lineHeight: 1,
          marginTop: "auto",
          maxWidth: "720px",
        }}
      >
        {title}
      </span>

      {description ? (
        <span
          style={{
            color: tokens.accent,
            fontSize: "26px",
            lineHeight: 1.4,
            marginTop: "20px",
            maxWidth: "680px",
          }}
        >
          {description}
        </span>
      ) : null}
    </div>
  );
}

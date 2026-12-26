import type { ReactElement, ReactNode } from "react";

export const OG_SIZE = { height: 630, width: 1200 };

/** The images' inks: greys on black, and one accent kept for what is active. */
const inks = Object.freeze({
  accent: "#ffffff",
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
  const ink = active ? inks.accent : inks.ink;
  const thumb = FADER.bottom - level * (FADER.bottom - FADER.top);
  return (
    <g key={x}>
      <path
        d={arc(x, cy, KNOB_SWEEP)}
        fill="none"
        stroke={inks.border}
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
        fill={inks.body}
        r="23"
        stroke={inks.border}
        strokeWidth="2"
      />
      <path
        d={`M ${polar(x, cy, 9, angle)} L ${polar(x, cy, 17, angle)}`}
        stroke={ink}
        strokeLinecap="round"
        strokeWidth="4"
      />
      <rect
        fill={inks.well}
        height={FADER.bottom - FADER.top}
        rx="5"
        stroke={inks.border}
        strokeWidth="2"
        width="10"
        x={x - 5}
        y={FADER.top}
      />
      <rect
        fill={active ? inks.accent : inks.soft}
        height={FADER.bottom - thumb}
        rx="5"
        width="10"
        x={x - 5}
        y={thumb}
      />
      <rect
        fill={active ? inks.accent : inks.body}
        height="24"
        rx="8"
        stroke={active ? inks.accent : inks.border}
        strokeWidth="2"
        width="52"
        x={x - 26}
        y={thumb - 12}
      />
      <rect
        fill={active ? inks.background : inks.ink}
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
          fill={i < PLAYED ? inks.accent : inks.soft}
          height={level * 96}
          key={String(i)}
          rx="5"
          width="10"
          x={left + i * pitch}
          y={middle - level * 48}
        />
      ))}
      <rect
        fill={inks.foreground}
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
        const fill = lit ? inks.soft : inks.well;
        return (
          <rect
            fill={active ? inks.accent : fill}
            height="48"
            key={`${row}-${column}`}
            rx="11"
            stroke={active ? inks.accent : inks.border}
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

/** Geist Mono's advance in em, with the title's tracking. */
const TITLE_ADVANCE = 0.58;
const TITLE = { height: 104, width: 976 };

/** The name in large type, a line or two under it, and the interface on its stacked cards. */
function Poster({ children, title }: { children: ReactNode; title: string }) {
  const fontSize = Math.min(
    TITLE.height,
    Math.floor(TITLE.width / (title.length * TITLE_ADVANCE))
  );
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: inks.background,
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
      <div
        style={{
          alignItems: "center",
          color: inks.foreground,
          display: "flex",
          fontSize: `${fontSize}px`,
          fontWeight: 600,
          height: `${TITLE.height}px`,
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        {title}
      </div>
      {children}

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
          fill={inks.border}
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

export function generateHomeOG(): ReactElement {
  return (
    <Poster title="Audio UI">
      <span
        style={{
          color: inks.line,
          fontSize: "36px",
          letterSpacing: "0.01em",
          lineHeight: 1,
          marginTop: "28px",
        }}
      >
        Audio controls for the web
      </span>
    </Poster>
  );
}

/** What two lines hold, with room for the words that wrap. */
const SUMMARY_LENGTH = 108;
/** The end of a clause: what follows it can go. */
const CLAUSE_END = /[,.:;](?= )/g;

/** The clauses of a description that fit under the title. */
function summary(description: string) {
  if (description.length <= SUMMARY_LENGTH) {
    return description;
  }
  const ends = [...description.matchAll(CLAUSE_END)]
    .map(({ index }) => index)
    .filter((index) => index <= SUMMARY_LENGTH);
  return description.slice(0, ends.at(-1));
}

export function generateDocsOG({
  title,
  description,
}: {
  title: string;
  description?: string;
}): ReactElement {
  return (
    <Poster title={title}>
      {description ? (
        <span
          style={{
            color: inks.line,
            display: "block",
            fontSize: "26px",
            lineClamp: 2,
            lineHeight: 1.35,
            marginTop: "16px",
            maxWidth: `${TITLE.width}px`,
            textAlign: "center",
          }}
        >
          {summary(description)}
        </span>
      ) : null}
    </Poster>
  );
}

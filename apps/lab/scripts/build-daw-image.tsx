/**
 * Writes the DAW's Open Graph image, `apps/daw/public/og.png`: a drawing of an
 * arrangement on the card of the lab's images. The file is committed, so run
 * this after a change to the drawing or to the card.
 *
 * bun run images:daw
 */
import { Card, PANEL, Panel, png, tokens } from "./og-card";

const HEAD_WIDTH = 176;
const LANE_LEFT = 196;
const BAR = (PANEL.width - LANE_LEFT) / 12;
const RULER = 34;
const ROW = 72;
const BARS = Array.from({ length: 13 }, (_, index) => index);
const PLAYHEAD = LANE_LEFT + 5.5 * BAR;

/** The clips of a track, in bars: a melody draws its notes, a sound its wave. */
const TRACKS = [
  {
    clips: [
      { from: 0, kind: "wave", length: 4 },
      { from: 4, kind: "wave", length: 8 },
    ],
    level: 0.7,
    name: 70,
  },
  { clips: [{ from: 3, kind: "notes", length: 5 }], level: 0.85, name: 50 },
  {
    clips: [
      { from: 0, kind: "notes", length: 3 },
      { from: 8, kind: "notes", length: 4 },
    ],
    level: 0.45,
    name: 84,
  },
  { clips: [{ from: 2, kind: "wave", length: 7 }], level: 0.6, name: 58 },
];
const ACTIVE_TRACK = 1;

const WAVE = [0.35, 0.8, 1, 0.55, 0.7, 0.4, 0.9, 0.6, 0.25, 0.5];
const NOTES = [2, 1, 3, 0, 2, 3, 1, 0];

type Track = (typeof TRACKS)[number];
type Clip = Track["clips"][number];

/** Satori draws only plain SVG elements inside an svg, so the parts are functions called, not components. */
function ruler() {
  return (
    <g>
      {BARS.map((bar) => (
        <rect
          fill={bar % 4 === 0 ? tokens.ink : tokens.border}
          height={bar % 4 === 0 ? 18 : 10}
          key={bar}
          rx="1.5"
          width="3"
          x={Math.min(LANE_LEFT + bar * BAR, PANEL.width - 3)}
          y={bar % 4 === 0 ? 0 : 8}
        />
      ))}
    </g>
  );
}

function head({ level, name }: Track, top: number, active: boolean) {
  const ink = active ? tokens.accent : tokens.ink;
  return (
    <g>
      <rect
        fill={tokens.body}
        height="56"
        rx="11"
        stroke={tokens.border}
        strokeWidth="2"
        width={HEAD_WIDTH - 2}
        x="1"
        y={top}
      />
      <rect fill={ink} height="8" rx="4" width={name} x="18" y={top + 15} />
      <circle cx="152" cy={top + 19} fill={ink} r="6" />
      <rect
        fill={tokens.well}
        height="6"
        rx="3"
        width="140"
        x="18"
        y={top + 36}
      />
      <rect
        fill={active ? tokens.accent : tokens.soft}
        height="6"
        rx="3"
        width={140 * level}
        x="18"
        y={top + 36}
      />
    </g>
  );
}

function clip({ from, kind, length }: Clip, top: number, active: boolean) {
  const left = LANE_LEFT + from * BAR + 2;
  const width = length * BAR - 4;
  const ink = active ? tokens.background : tokens.ink;
  const pitch = kind === "wave" ? 11 : BAR / 2;
  const marks = Array.from(
    { length: Math.floor((width - 20) / pitch) },
    (_, index) => index
  );
  return (
    <g key={from}>
      <rect
        fill={active ? tokens.accent : tokens.body}
        height="56"
        rx="11"
        stroke={active ? tokens.accent : tokens.soft}
        strokeWidth="2"
        width={width}
        x={left}
        y={top}
      />
      {marks.map((index) => {
        const x = left + 13 + index * pitch;
        if (kind === "wave") {
          const height = 36 * (WAVE[(index * 3 + from) % WAVE.length] ?? 0);
          return (
            <rect
              fill={ink}
              height={height}
              key={index}
              rx="2.5"
              width="5"
              x={x}
              y={top + 28 - height / 2}
            />
          );
        }
        return (
          <rect
            fill={ink}
            height="6"
            key={index}
            rx="3"
            width={pitch - 7}
            x={x}
            y={top + 10 + 10 * (NOTES[(index + from) % NOTES.length] ?? 0)}
          />
        );
      })}
    </g>
  );
}

/** The line crosses every clip, dark over the white one. */
function playhead() {
  return (
    <g>
      <path
        d={`M ${PLAYHEAD - 11} 0 h 22 v 10 l -11 12 l -11 -12 z`}
        fill={tokens.accent}
        stroke={tokens.accent}
        strokeLinejoin="round"
        strokeWidth="3"
      />
      <rect
        fill={tokens.accent}
        height={PANEL.height}
        width="4"
        x={PLAYHEAD - 2}
        y="8"
      />
      <rect
        fill={tokens.background}
        height="56"
        width="4"
        x={PLAYHEAD - 2}
        y={RULER + ACTIVE_TRACK * ROW}
      />
    </g>
  );
}

await Bun.write(
  `${import.meta.dir}/../../daw/public/og.png`,
  await png(
    <Card
      line="A music workstation in the browser"
      product="DAW"
      title="Audio UI"
    >
      <Panel>
        {ruler()}
        {TRACKS.map((track, row) => {
          const top = RULER + row * ROW;
          const active = row === ACTIVE_TRACK;
          return (
            <g key={track.name}>
              {head(track, top, active)}
              {track.clips.map((item) => clip(item, top, active))}
            </g>
          );
        })}
        {playhead()}
      </Panel>
    </Card>
  )
);
console.log("Wrote apps/daw/public/og.png");

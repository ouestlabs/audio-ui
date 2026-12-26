/**
 * Writes the lab's Open Graph images to public/og/, at build: a drawing for the
 * home, and for each device its `preview.png` with its name from `meta.json`.
 * They are files, not routes: the site serves them as static assets, and
 * Workers render nothing per request.
 *
 * bun run images:build
 */
import { Card, FRONT_WIDTH, PANEL, Panel, png, SIZE, tokens } from "./og-card";

const root = `${import.meta.dir}/..`;
const DEVICES = `${root}/src/components/devices`;

interface Device {
  description: string;
  preview: string | null;
  slug: string;
  title: string;
}

function Capture({ preview, width }: { preview: string; width: number }) {
  return (
    <img
      alt=""
      height={(width * SIZE.height) / SIZE.width}
      src={preview}
      width={width}
    />
  );
}

/** A point of a circle, its angle in degrees from the top. */
function polar(cx: number, cy: number, radius: number, angle: number) {
  const rad = (angle * Math.PI) / 180;
  return `${(cx + radius * Math.sin(rad)).toFixed(2)} ${(cy - radius * Math.cos(rad)).toFixed(2)}`;
}

/** The three screens above the keyboard. */
const SCREEN = { height: 124, width: 278 };
const SCREENS = { envelope: 612, meter: 306, tape: 0 };

/** Satori draws only plain SVG elements inside an svg, so the parts are functions called, not components. */
function screen(x: number) {
  return (
    <rect
      fill={tokens.well}
      height={SCREEN.height}
      rx="14"
      stroke={tokens.border}
      strokeWidth="2"
      width={SCREEN.width - 2}
      x={x + 1}
      y="1"
    />
  );
}

const REELS = [74, 204];
const SPOKES = [0, 120, 240];

/** A tape machine: two reels, and the tape between them. */
function tape() {
  return (
    <g>
      {screen(SCREENS.tape)}
      <path
        d={`M ${REELS[0]} 104 H ${REELS[1]}`}
        stroke={tokens.soft}
        strokeWidth="4"
      />
      {REELS.map((x) => (
        <g key={x}>
          <circle
            cx={x}
            cy="62"
            fill={tokens.body}
            r="42"
            stroke={tokens.soft}
            strokeWidth="4"
          />
          {SPOKES.map((angle) => (
            <path
              d={`M ${polar(x, 62, 12, angle + 20)} L ${polar(x, 62, 28, angle + 20)}`}
              key={angle}
              stroke={tokens.ink}
              strokeLinecap="round"
              strokeWidth="8"
            />
          ))}
          <circle cx={x} cy="62" fill={tokens.ink} r="9" />
        </g>
      ))}
    </g>
  );
}

const TICKS = [-48, -32, -16, 0, 16, 32, 48];
const NEEDLE = 22;

/** A needle meter. */
function meter() {
  const x = SCREENS.meter + SCREEN.width / 2;
  const y = 132;
  return (
    <g>
      {screen(SCREENS.meter)}
      <path
        d={`M ${polar(x, y, 92, -48)} A 92 92 0 0 1 ${polar(x, y, 92, 48)}`}
        fill="none"
        stroke={tokens.soft}
        strokeWidth="4"
      />
      {TICKS.map((angle) => (
        <path
          d={`M ${polar(x, y, 92, angle)} L ${polar(x, y, 106, angle)}`}
          key={angle}
          stroke={tokens.ink}
          strokeLinecap="round"
          strokeWidth="4"
        />
      ))}
      <path
        d={`M ${polar(x, y, 24, NEEDLE)} L ${polar(x, y, 98, NEEDLE)}`}
        stroke={tokens.accent}
        strokeLinecap="round"
        strokeWidth="5"
      />
    </g>
  );
}

/** The envelope's points inside its screen: attack, decay, sustain, release. */
const ENVELOPE = [
  { x: 28, y: 98 },
  { x: 82, y: 28 },
  { x: 128, y: 62 },
  { x: 196, y: 62 },
  { x: 250, y: 98 },
];

function envelope() {
  const points = ENVELOPE.map(({ x, y }) => ({ x: SCREENS.envelope + x, y }));
  return (
    <g>
      {screen(SCREENS.envelope)}
      <path
        d={`M ${points.map(({ x, y }) => `${x} ${y}`).join(" L ")}`}
        fill="none"
        stroke={tokens.ink}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="5"
      />
      {points.map(({ x, y }) => (
        <circle
          cx={x}
          cy={y}
          fill={tokens.well}
          key={x}
          r="8"
          stroke={tokens.ink}
          strokeWidth="4"
        />
      ))}
    </g>
  );
}

const KEYS = Array.from({ length: 14 }, (_, index) => index);
const KEY_WIDTH = PANEL.width / KEYS.length;
const KEY_TOP = 154;
/** The white keys of an octave with a black key on their right. */
const SHARPS = new Set([0, 1, 3, 4, 5]);
const PRESSED = 4;

/** Two octaves of a keyboard that leaves by the bottom, one key held. */
function keyboard() {
  return (
    <g>
      {KEYS.map((key) => (
        <rect
          fill={key === PRESSED ? tokens.accent : tokens.body}
          height="200"
          key={key}
          rx="9"
          stroke={key === PRESSED ? tokens.accent : tokens.border}
          strokeWidth="2"
          width={KEY_WIDTH - 6}
          x={key * KEY_WIDTH + 3}
          y={KEY_TOP}
        />
      ))}
      {KEYS.filter((key) => SHARPS.has(key % 7)).map((key) => (
        <rect
          fill={tokens.well}
          height="86"
          key={key}
          rx="8"
          stroke={tokens.border}
          strokeWidth="2"
          width="38"
          x={(key + 1) * KEY_WIDTH - 19}
          y={KEY_TOP - 1}
        />
      ))}
    </g>
  );
}

/** The home's card: an instrument drawn in lines, of no device in particular. */
function HomeCard() {
  return (
    <Card line="Audio interfaces you can play" product="Lab" title="Audio UI">
      <Panel>
        {tape()}
        {meter()}
        {envelope()}
        {keyboard()}
      </Panel>
    </Card>
  );
}

async function readDevices(): Promise<Device[]> {
  const files = await Array.fromAsync(
    new Bun.Glob("*/meta.json").scan({ cwd: DEVICES })
  );
  return Promise.all(
    files.sort().map(async (file) => {
      const slug = file.split("/")[0] ?? "";
      const meta = await Bun.file(`${DEVICES}/${file}`).json();
      const preview = Bun.file(`${DEVICES}/${slug}/preview.png`);
      return {
        description: meta.description,
        preview: (await preview.exists())
          ? `data:image/png;base64,${Buffer.from(await preview.arrayBuffer()).toString("base64")}`
          : null,
        slug,
        title: meta.title,
      };
    })
  );
}

const devices = await readDevices();

/** What the device is: its description up to the colon that lists its parts. */
const kind = (device: Device) => device.description.split(":")[0] ?? "";

await Promise.all([
  Bun.write(`${root}/public/og/default.png`, await png(<HomeCard />)),
  ...devices.map(async (device) =>
    Bun.write(
      `${root}/public/og/${device.slug}.png`,
      await png(
        <Card line={kind(device)} title={device.title}>
          {device.preview ? (
            <Capture preview={device.preview} width={FRONT_WIDTH} />
          ) : null}
        </Card>
      )
    )
  ),
]);
console.log(
  `Wrote the home image and ${devices.length} device images to public/og/`
);

/**
 * Writes the lab's Open Graph images to public/og/, at build: one card for the
 * home and one per device, from its `meta.json` and, when the folder has one,
 * its `preview.png`, shown in a frame. They are files, not routes: the site
 * serves them as static assets, and Workers render nothing per request.
 *
 * bun run images:build
 */
import { MARK_LOBES, MARK_STROKE, MARK_VIEWBOX } from "@audio-ui/brand";
import { Resvg } from "@resvg/resvg-js";
import type { ReactElement } from "react";
import satori from "satori";

const root = `${import.meta.dir}/..`;
const DEVICES = `${root}/src/components/devices`;
const FONTS = `${root}/node_modules/@fontsource`;
const SIZE = { height: 630, width: 1200 };

/** The docs' dark palette, as their own cards draw it. */
const tokens = {
  background: "#0a0a0a",
  border: "#333333",
  chip: "#1a1a1a",
  foreground: "#e8e8e8",
  frame: "#111111",
  muted: "#8a8a8a",
};

interface Device {
  category: string;
  description: string;
  preview: string | null;
  slug: string;
  title: string;
  uses: string[];
}

const font = (path: string) => Bun.file(`${FONTS}/${path}`).arrayBuffer();
const fonts = [
  Object.freeze({
    data: await font(
      "instrument-serif/files/instrument-serif-latin-400-normal.woff"
    ),
    name: "Instrument Serif",
    style: "normal",
    weight: 400,
  }),
  Object.freeze({
    data: await font("geist/files/geist-latin-400-normal.woff"),
    name: "Geist",
    style: "normal",
    weight: 400,
  }),
  Object.freeze({
    data: await font("geist/files/geist-latin-600-normal.woff"),
    name: "Geist",
    style: "normal",
    weight: 600,
  }),
  Object.freeze({
    data: await font(
      "bricolage-grotesque/files/bricolage-grotesque-latin-400-normal.woff"
    ),
    name: "Bricolage Grotesque",
    style: "normal",
    weight: 400,
  }),
  Object.freeze({
    data: await font(
      "bricolage-grotesque/files/bricolage-grotesque-latin-600-normal.woff"
    ),
    name: "Bricolage Grotesque",
    style: "normal",
    weight: 600,
  }),
];

function Mark() {
  return (
    <div style={{ alignItems: "center", display: "flex" }}>
      <svg
        aria-hidden="true"
        fill={tokens.foreground}
        height="32"
        stroke={tokens.foreground}
        strokeWidth={MARK_STROKE}
        style={{ marginRight: "12px" }}
        viewBox={MARK_VIEWBOX}
        width="31"
        xmlns="http://www.w3.org/2000/svg"
      >
        {MARK_LOBES.map((d) => (
          <path d={d} key={d} />
        ))}
      </svg>
      <div
        style={{
          color: tokens.foreground,
          display: "flex",
          fontFamily: "Geist",
          fontSize: "34px",
          fontWeight: 600,
          letterSpacing: "-0.05em",
        }}
      >
        <span>audio</span>
        <span style={{ fontWeight: 400, letterSpacing: "-0.02em" }}>/ui</span>
      </div>
      <div
        style={{
          border: `1px solid ${tokens.border}`,
          borderRadius: "8px",
          color: tokens.muted,
          display: "flex",
          fontFamily: "Bricolage Grotesque",
          fontSize: "20px",
          marginLeft: "18px",
          padding: "2px 10px",
        }}
      >
        lab
      </div>
    </div>
  );
}

function Chip({ children }: { children: string }) {
  return (
    <div
      style={{
        background: tokens.chip,
        border: `1px solid ${tokens.border}`,
        borderRadius: "8px",
        color: tokens.muted,
        display: "flex",
        fontFamily: "Bricolage Grotesque",
        fontSize: "20px",
        padding: "4px 12px",
      }}
    >
      {children}
    </div>
  );
}

/** What the device looks like, in a frame: the docs' rounded border around a capture. */
function Frame({ preview }: { preview: string }) {
  return (
    <div
      style={{
        background: tokens.frame,
        border: `1px solid ${tokens.border}`,
        borderRadius: "24px",
        display: "flex",
        padding: "8px",
      }}
    >
      <img
        alt=""
        height={320}
        src={preview}
        style={{ borderRadius: "16px", objectFit: "cover" }}
        width={608}
      />
    </div>
  );
}

function Card({
  chips,
  description,
  preview,
  title,
}: {
  chips: string[];
  description: string;
  preview: string | null;
  title: string;
}) {
  return (
    <div
      style={{
        background: tokens.background,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
        padding: "56px",
        width: "100%",
      }}
    >
      <Mark />
      <div style={{ alignItems: "center", display: "flex", gap: "40px" }}>
        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <div
            style={{
              color: tokens.foreground,
              display: "flex",
              fontFamily: "Instrument Serif",
              fontSize: "88px",
              lineHeight: 1,
            }}
          >
            {title}
          </div>
          <div
            style={{
              color: tokens.muted,
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontSize: "28px",
              lineHeight: 1.3,
            }}
          >
            {description}
          </div>
        </div>
        {preview ? <Frame preview={preview} /> : null}
      </div>
      <div style={{ display: "flex", gap: "10px", minHeight: "36px" }}>
        {chips.map((chip) => (
          <Chip key={chip}>{chip}</Chip>
        ))}
      </div>
    </div>
  );
}

/** Where the captures of the home card sit, the first at the top and each next one lower and further left. */
const CASCADE = [
  { left: 692, top: 44 },
  { left: 640, top: 196 },
  { left: 588, top: 348 },
];
/** The devices the home card shows, in the order they stack: three that look as different as they can. */
const SHOWN = ["orion-1", "deneb-1", "vega-8"];

/** One capture of a device in the home card, a frame on the stage: the cards of the devices draw theirs in `Frame`. */
function Capture({
  preview,
  style,
}: {
  preview: string;
  style: { left: number; top: number };
}) {
  return (
    <div
      style={{
        background: tokens.frame,
        border: `1px solid ${tokens.border}`,
        borderRadius: "20px",
        boxShadow: "0 24px 48px rgba(0, 0, 0, 0.6)",
        display: "flex",
        padding: "6px",
        position: "absolute",
        ...style,
      }}
    >
      <img
        alt=""
        height={231}
        src={preview}
        style={{ borderRadius: "14px", objectFit: "cover" }}
        width={440}
      />
    </div>
  );
}

/** The home's card: the title and the devices, two captures cascading on the right. */
function HomeCard({
  chips,
  previews,
}: {
  chips: string[];
  previews: string[];
}) {
  return (
    <div
      style={{
        background: tokens.background,
        display: "flex",
        height: "100%",
        padding: "56px",
        position: "relative",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          justifyContent: "space-between",
          width: "500px",
        }}
      >
        <Mark />
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div
            style={{
              color: tokens.foreground,
              display: "flex",
              fontFamily: "Instrument Serif",
              fontSize: "84px",
              lineHeight: 1,
            }}
          >
            Audio interfaces you can play
          </div>
          <div
            style={{
              color: "#a3a3a3",
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontSize: "26px",
              lineHeight: 1.35,
              maxWidth: "440px",
            }}
          >
            Synths, drum machines and devices that run on the real components.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "10px",
            maxWidth: "500px",
          }}
        >
          {chips.map((chip) => (
            <Chip key={chip}>{chip}</Chip>
          ))}
        </div>
      </div>
      {previews.map((preview, index) => (
        <Capture
          key={preview.slice(-32)}
          preview={preview}
          style={CASCADE[index] ?? CASCADE[0] ?? { left: 0, top: 0 }}
        />
      ))}
    </div>
  );
}

async function png(element: ReactElement) {
  const svg = await satori(element, { ...SIZE, fonts });
  return new Resvg(svg, { fitTo: { mode: "width", value: SIZE.width } })
    .render()
    .asPng();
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
        category: meta.category ?? "Other",
        description: meta.description,
        preview: (await preview.exists())
          ? `data:image/png;base64,${Buffer.from(await preview.arrayBuffer()).toString("base64")}`
          : null,
        slug,
        title: meta.title,
        uses: meta.uses ?? [],
      };
    })
  );
}

const devices = await readDevices();

/** The captures of the devices the home card shows; if one is missing, the first ones that have a capture fill in. */
function shown(all: Device[]) {
  const chosen = SHOWN.flatMap(
    (slug) => all.find((device) => device.slug === slug)?.preview ?? []
  );
  const rest = all.flatMap((device) => device.preview ?? []);
  return [
    ...chosen,
    ...rest.filter((preview) => !chosen.includes(preview)),
  ].slice(0, CASCADE.length);
}

await Promise.all([
  Bun.write(
    `${root}/public/og/default.png`,
    await png(
      <HomeCard
        chips={[
          `${devices.length} devices`,
          ...new Set(devices.map((device) => device.category)),
        ]}
        previews={shown(devices)}
      />
    )
  ),
  ...devices.map(async (device) =>
    Bun.write(
      `${root}/public/og/${device.slug}.png`,
      await png(
        <Card
          chips={[device.category, ...device.uses]}
          description={device.description}
          preview={device.preview}
          title={device.title}
        />
      )
    )
  ),
]);
console.log(
  `Wrote the home image and ${devices.length} device images to public/og/`
);

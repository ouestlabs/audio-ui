/**
 * Writes the lab's Open Graph images to public/og/, at build: one card for the
 * home and one per device, from its `meta.json` and its `preview.png`. They
 * share the look of the site's image (`apps/www/src/lib/seo/og.tsx`): the name,
 * one line, and what it shows on three stacked cards. They are files, not
 * routes: the site serves them as static assets, and Workers render nothing per
 * request.
 *
 * bun run images:build
 */
import { Resvg } from "@resvg/resvg-js";
import type { ReactElement, ReactNode } from "react";
import satori from "satori";

const root = `${import.meta.dir}/..`;
const DEVICES = `${root}/src/components/devices`;
const SIZE = { height: 630, width: 1200 };

const tokens = {
  background: "#0a0a0a",
  foreground: "#ffffff",
  line: "#b4b4b4",
};

/** The stacked cards, back to front: the last one holds what the image shows. */
const CARDS = [
  { border: "#1f1f1f", fill: "#101010", inset: 148, top: 265 },
  { border: "#303030", fill: "#161616", inset: 130, top: 276 },
  { border: "#474747", fill: "#1e1e1e", inset: 112, top: 287 },
];
/** The front card inside its border. */
const FRONT_WIDTH = 972;

interface Device {
  description: string;
  preview: string | null;
  slug: string;
  title: string;
}

const fonts = [
  Object.freeze({
    data: await Bun.file(
      `${root}/node_modules/@fontsource/geist-mono/files/geist-mono-latin-600-normal.woff`
    ).arrayBuffer(),
    name: "Geist Mono",
    style: "normal",
    weight: 600,
  }),
];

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

function Card({
  children,
  line,
  title,
}: {
  children: ReactNode;
  line: string;
  title: string;
}) {
  return (
    <div
      style={{
        alignItems: "center",
        background: tokens.background,
        display: "flex",
        flexDirection: "column",
        fontFamily: "Geist Mono",
        height: "100%",
        overflow: "hidden",
        paddingTop: "46px",
        position: "relative",
        width: "100%",
      }}
    >
      <span
        style={{
          color: tokens.foreground,
          fontSize: "104px",
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        {title}
      </span>
      <span
        style={{
          color: tokens.line,
          fontSize: "36px",
          letterSpacing: "0.01em",
          lineHeight: 1,
          marginTop: "28px",
        }}
      >
        {line}
      </span>
      {CARDS.map(({ border, fill, inset, top }, index) => (
        <div
          key={inset}
          style={{
            background: fill,
            border: `2px solid ${border}`,
            borderBottomWidth: 0,
            borderTopLeftRadius: "22px",
            borderTopRightRadius: "22px",
            bottom: 0,
            display: "flex",
            left: inset,
            overflow: "hidden",
            position: "absolute",
            right: inset,
            top,
          }}
        >
          {index === CARDS.length - 1 ? children : null}
        </div>
      ))}
    </div>
  );
}

/** The devices the home card shows, row by row: as different as they can be. */
const SHOWN = [
  "deneb-1",
  "vega-8",
  "lyra-8",
  "pulsar-x",
  "sera-27",
  "vesta-16",
];
const COLUMNS = 3;

/** The home's card: the devices side by side, the last row leaving by the bottom. */
function HomeCard({ previews }: { previews: string[] }) {
  return (
    <Card line="Audio interfaces you can play" title="Audio UI Lab">
      <div
        style={{
          background: tokens.background,
          display: "flex",
          flexWrap: "wrap",
          paddingTop: "14px",
          width: FRONT_WIDTH,
        }}
      >
        {previews.map((preview) => (
          <Capture
            key={preview.slice(-32)}
            preview={preview}
            width={FRONT_WIDTH / COLUMNS}
          />
        ))}
      </div>
    </Card>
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
  Bun.write(
    `${root}/public/og/default.png`,
    await png(
      <HomeCard
        previews={SHOWN.flatMap(
          (slug) =>
            devices.find((device) => device.slug === slug)?.preview ?? []
        )}
      />
    )
  ),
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

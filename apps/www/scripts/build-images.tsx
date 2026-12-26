/**
 * Writes the site's images to public/: the icons, the Open Graph image of the
 * home and the README's picture of it (committed), and one Open Graph image per
 * docs page (generated at build, under public/og/docs). The skills' icons
 * (committed) go to their own folders. They are files, not routes: the site serves
 * them as static assets, and Workers render nothing per request.
 *
 * bun run images:build
 */
import { MARK_LOBES, MARK_STROKE, MARK_VIEWBOX } from "@audio-ui/brand";
import { Resvg } from "@resvg/resvg-js";
import type { ReactElement } from "react";
import satori from "satori";
import { generateDocsOG, generateHomeOG, OG_SIZE } from "../src/lib/seo/og";
import { slugsOf } from "./site-paths.mts";

const root = `${import.meta.dir}/..`;
const DOCS = `${root}/src/content/docs`;

const fontData = await Bun.file(
  `${root}/src/lib/fonts/GeistMono-SemiBold.ttf`
).arrayBuffer();

async function png(
  element: ReactElement,
  size: { height: number; width: number },
  withFont = false,
  scale = 1
) {
  const svg = await satori(element, {
    ...size,
    fonts: withFont
      ? [
          {
            data: fontData,
            name: "Geist Mono",
            style: "normal",
            weight: 600,
          },
        ]
      : [],
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: size.width * scale } })
    .render()
    .asPng();
}

/** The mark in the studio's light ink on its dark ground, as the favicon, the web app icon, the iOS icon and the skills' icons draw it. */
function icon(glyph: number, radius = 0) {
  return (
    <div
      style={{
        alignItems: "center",
        background: "#141414",
        borderRadius: `${radius}px`,
        display: "flex",
        height: "100%",
        justifyContent: "center",
        width: "100%",
      }}
    >
      <svg
        aria-hidden="true"
        fill="#F2F4F8"
        height={glyph}
        stroke="#F2F4F8"
        strokeWidth={MARK_STROKE}
        viewBox={MARK_VIEWBOX}
        width={glyph}
        xmlns="http://www.w3.org/2000/svg"
      >
        {MARK_LOBES.map((d) => (
          <path d={d} key={d} />
        ))}
      </svg>
    </div>
  );
}

async function write(path: string, bytes: Uint8Array) {
  await Bun.write(`${root}/public/${path}`, bytes);
}

await write("icon.png", await png(icon(20, 5), { height: 32, width: 32 }));
// Maskable: full-bleed background, the mark inside the 80% safe zone.
await write("icon-512.png", await png(icon(280), { height: 512, width: 512 }));
await write(
  "apple-icon.png",
  await png(icon(110), { height: 180, width: 180 })
);
await write("og/home.png", await png(generateHomeOG(), OG_SIZE, true));
// The README's picture: the home image at twice its size.
await write("illustration.png", await png(generateHomeOG(), OG_SIZE, true, 2));

const skillIcon = await png(icon(320, 80), { height: 512, width: 512 });
const skillIconSmall = await png(icon(40, 10), { height: 64, width: 64 });
await Promise.all(
  ["audio-ui", "design", "web-audio"].flatMap((skill) => [
    write(`../../../skills/${skill}/assets/audio-ui.png`, skillIcon),
    write(`../../../skills/${skill}/assets/audio-ui-small.png`, skillIconSmall),
  ])
);

const FRONTMATTER = /^---\n([\s\S]*?)\n---/;
let count = 0;
for await (const file of new Bun.Glob("**/*.mdx").scan({ cwd: DOCS })) {
  const text = await Bun.file(`${DOCS}/${file}`).text();
  const frontmatter = Bun.YAML.parse(text.match(FRONTMATTER)?.[1] ?? "") as {
    description?: string;
    title?: string;
  };
  const slugs = slugsOf(file);
  await write(
    `og/docs/${slugs.length > 0 ? slugs.join("/") : "index"}.png`,
    await png(
      generateDocsOG({
        description: frontmatter.description,
        title: frontmatter.title ?? "",
      }),
      OG_SIZE,
      true
    )
  );
  count += 1;
}
console.log(
  `Wrote the icons, the home image and ${count} docs images to public/`
);

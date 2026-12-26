/**
 * The card of the share images of the lab and of the DAW, in the look of the
 * site's own (`apps/www/src/lib/seo/og.tsx`): the name, one line, and what the
 * image shows on the front one of three stacked cards.
 */
import { Resvg } from "@resvg/resvg-js";
import type { ReactElement, ReactNode } from "react";
import satori from "satori";

export const SIZE = { height: 630, width: 1200 };

export const tokens = {
  accent: "#ffffff",
  background: "#0a0a0a",
  body: "#2b2b2b",
  border: "#4a4a4a",
  foreground: "#ffffff",
  ink: "#a6a6a6",
  line: "#b4b4b4",
  soft: "#5e5e5e",
  well: "#0f0f0f",
};

/** The stacked cards, back to front: the last one holds what the image shows. */
const CARDS = [
  { border: "#1f1f1f", fill: "#101010", inset: 148, top: 265 },
  { border: "#303030", fill: "#161616", inset: 130, top: 276 },
  { border: "#474747", fill: "#1e1e1e", inset: 112, top: 287 },
];
/** The front card inside its border. */
export const FRONT_WIDTH = 972;
/** The drawing's box, inside the front card. */
export const PANEL = { height: 299, left: 41, top: 42, width: 890 };

const fonts = [
  Object.freeze({
    data: await Bun.file(
      `${import.meta.dir}/../node_modules/@fontsource/geist-mono/files/geist-mono-latin-600-normal.woff`
    ).arrayBuffer(),
    name: "Geist Mono",
    style: "normal",
    weight: 600,
  }),
];

export function Card({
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

/** A drawing of the interface, inside the front card and out by the bottom of the image. */
export function Panel({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      height={PANEL.height}
      style={{ left: PANEL.left, position: "absolute", top: PANEL.top }}
      viewBox={`0 0 ${PANEL.width} ${PANEL.height}`}
      width={PANEL.width}
    >
      {children}
    </svg>
  );
}

export async function png(element: ReactElement) {
  const svg = await satori(element, { ...SIZE, fonts });
  return new Resvg(svg, { fitTo: { mode: "width", value: SIZE.width } })
    .render()
    .asPng();
}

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

const FRONT = { border: "#474747", fill: "#1e1e1e" };

/** The stacked cards, back to front: the last one holds what the image shows. */
const CARDS = [
  { border: "#1f1f1f", fill: "#101010", inset: 148, top: 265 },
  { border: "#303030", fill: "#161616", inset: 130, top: 276 },
  { ...FRONT, inset: 112, top: 287 },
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

/** `product` names one of Audio UI's products beside the brand, in a tag as the header of its site has it. */
export function Card({
  children,
  line,
  product,
  title,
}: {
  children: ReactNode;
  line: string;
  product?: string;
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
      <div
        style={{
          alignItems: "center",
          color: tokens.foreground,
          display: "flex",
          fontSize: "104px",
          gap: "44px",
          height: "104px",
          letterSpacing: "-0.02em",
          lineHeight: 1,
        }}
      >
        {title}
        {product ? (
          <div
            style={{
              background: FRONT.fill,
              border: `3px solid ${FRONT.border}`,
              borderRadius: "22px",
              display: "flex",
              fontSize: "84px",
              padding: "8px 24px 12px",
            }}
          >
            {product}
          </div>
        ) : null}
      </div>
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

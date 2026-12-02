import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { mark } from "../core";

/** Which element each part is. */
const parts = createParts(mark, {
  canvas: "canvas",
  root: "span",
  still: "svg",
});

/**
 * How each part of the mark is drawn, by its `data-slot`. It takes the colour
 * and the size of the text around it: `.92em` wide, in the ratio of the mark.
 */
export const markParts = Object.freeze({
  mark: "relative inline-flex aspect-[96/101] w-[.92em] flex-none select-none",
  "mark-still": "block size-full overflow-visible data-[hidden]:hidden",
});

/** The two lobes of the still mark. */
const LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
];

export type MarkProps = Omit<ComponentProps<typeof parts.Root>, "children">;

/**
 * audio.js's mark, drawn live: it copies the pointer's sideways moves while it
 * is hovered and turns under a drag. Give it a `look` of its own, from `looks`.
 */
export function Mark({ className, ...props }: MarkProps) {
  return (
    <parts.Root
      className={cn(markParts.mark, className)}
      data-slot="mark"
      {...props}
    >
      <parts.Still
        className={markParts["mark-still"]}
        data-slot="mark-still"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={4.5}
        viewBox="0 0 96 101"
      >
        {LOBES.map((d) => (
          <path d={d} key={d} />
        ))}
      </parts.Still>
      <parts.Canvas data-slot="mark-canvas" />
    </parts.Root>
  );
}

import type { ClipColor } from "@/models/sequence";

/** Each clip colour, light enough to read on a dark screen and dark enough on a light one. */
export const CLIP_HUES: Record<ClipColor, string> = {
  blue: "oklch(0.66 0.16 255)",
  green: "oklch(0.66 0.16 150)",
  orange: "oklch(0.7 0.16 55)",
  purple: "oklch(0.66 0.16 305)",
  red: "oklch(0.64 0.2 25)",
  yellow: "oklch(0.76 0.15 90)",
};

/** What a clip wears once deactivated: the screen's greys, its name struck through. */
export const CLIP_LOOK_CLASS =
  "data-[muted]:[--primary:var(--muted-foreground)] data-[muted]:[&_[data-slot=timeline-clip-header]]:line-through";

/** How a clip shows its colour, that it is deactivated, and that it plays backwards: the same in every view. */
export function clipLook(clip: {
  color?: ClipColor;
  muted: boolean;
  name: string;
  reversed: boolean;
}) {
  const style: Record<`--${string}`, string> = {};
  if (clip.color && !clip.muted) {
    style["--primary"] = CLIP_HUES[clip.color];
  }
  return {
    "data-muted": clip.muted ? "" : undefined,
    style,
    title: clip.reversed ? `${clip.name} (reversed)` : clip.name,
  };
}

import { type ClipColor, hueOf, type Item, type OwnColor } from "../sequence";
import type { Sources } from "../sources";

/** What a clip wears once deactivated: the screen's greys, its name struck through. */
export const CLIP_LOOK_CLASS =
  "data-[muted]:[--primary:var(--muted-foreground)] data-[muted]:[&_[data-slot=timeline-clip-header]]:line-through";

/** How a clip shows its colour, that it is deactivated, that it plays backwards and how far it transposes: the same in every view. */
export function clipLook(clip: {
  color?: ClipColor | OwnColor;
  muted: boolean;
  name: string;
  reversed: boolean;
  transpose?: number;
}) {
  const style: Record<`--${string}`, string> = {};
  if (clip.color && !clip.muted) {
    style["--primary"] = hueOf(clip.color);
  }
  return {
    "data-muted": clip.muted ? "" : undefined,
    style,
    title: [
      clip.name,
      clip.reversed ? "(reversed)" : "",
      clip.transpose
        ? `(${clip.transpose > 0 ? "+" : ""}${clip.transpose} st)`
        : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/**
 * How far each clip's edges reach in what it plays, by its id, for the clips
 * a sequence holds now, the same in every view: its source's length while it
 * plays it once (`Sources.reachOf`). A clip that loops reaches anywhere and is
 * left out. Given to each clip as its `sourceLength`, with its `reversed`.
 */
export function reachesOf(
  items: readonly Item[],
  sources: Pick<Sources, "reachOf">
): ReadonlyMap<string, number> {
  const reaches = new Map<string, number>();
  for (const item of items) {
    const reach = sources.reachOf(item);
    if (reach !== undefined) {
      reaches.set(item.id, reach);
    }
  }
  return reaches;
}

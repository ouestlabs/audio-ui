import { selects } from "@ui-sdk/core";
import type { TimelineApi, TimelineState } from "./core";

/** What a timeline holds many of, each with a controller of its own. */
type Held = "clip" | "mark" | "region" | "track";

/** The name the changes of one of them are counted under, in the state's `parts`. */
export const changesOf = (held: Held, name: string) => `${held} ${name}`;

/** What a part of one of them hears: the changes of its own, whatever else the timeline holds. */
export const readsIts = <Kind extends Held>(held: Kind) =>
  selects<TimelineState, TimelineApi, Record<Kind, string>>({
    parts: ({ props }) => [changesOf(held, props[held])],
  });

/** What a part of none of them hears: a clip dragged says nothing to a ruler. */
export const readsNone = selects<TimelineState, TimelineApi, object>({
  parts: [],
});

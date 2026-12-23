import {
  drawShortcuts,
  gridShortcuts,
  lockShortcuts,
} from "../menus/grid-menu";
import { noteShortcuts } from "../menus/note-menu";
import type { KeysFor } from "../transport/keys";
import { transportShortcuts } from "../transport/keys";
import { stretchShortcuts } from "./automation-gestures";
import { automationShortcuts } from "./automation-lane";
import { clipShortcuts, timeShortcuts } from "./clip-gestures";
import { clipViewShortcuts } from "./clip-panel";
import { locatorShortcuts } from "./locators";
import { selectionShortcuts } from "./selection-gestures";
import { compShortcuts, takeShortcuts } from "./take-gestures";
import { trackShortcuts } from "./track-gestures";
import { viewShortcuts } from "./view-keys";

/**
 * The keys of every command of an arrangement, by what they act on: the ones
 * it has when it is given no others. Each binding takes the groups it
 * answers, and leaves the rest, so one map of this shape rebinds them all:
 * `{ ...arrangementShortcuts, view: { back: "X", selection: "W" } }`.
 */
export const arrangementShortcuts = {
  automation: automationShortcuts,
  clips: clipShortcuts,
  clipView: clipViewShortcuts,
  comp: compShortcuts,
  draw: drawShortcuts,
  grid: gridShortcuts,
  locators: locatorShortcuts,
  lock: lockShortcuts,
  notes: noteShortcuts,
  selection: selectionShortcuts,
  stretch: stretchShortcuts,
  takes: takeShortcuts,
  time: timeShortcuts,
  tracks: trackShortcuts,
  transport: transportShortcuts,
  view: viewShortcuts,
} as const;

/** The keys of an arrangement's commands, an app's own: alternatives apart by a space, none when empty. */
export type ArrangementShortcuts = {
  readonly [Group in keyof typeof arrangementShortcuts]: KeysFor<
    (typeof arrangementShortcuts)[Group]
  >;
};

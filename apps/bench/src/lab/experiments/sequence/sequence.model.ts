import type { Item, SequenceSpec } from "@/models/sequence";

/** One bar of sixteenths, a row per drum. */
export const PATTERN: SequenceSpec = {
  id: "pattern",
  kind: "steps",
  label: "Pattern",
  lanes: [
    { id: "kick", label: "Kick" },
    { id: "snare", label: "Snare" },
    { id: "hat", label: "Hat" },
  ],
  length: 4,
  step: 0.25,
};

/** A beat to start from: kick on one and three, snare on two and four. */
export const BEAT: Item[] = [
  { id: "k1", lane: "kick", length: 0.25, start: 0, velocity: 0.8 },
  { id: "k2", lane: "kick", length: 0.25, start: 2, velocity: 0.8 },
  { id: "s1", lane: "snare", length: 0.25, start: 1, velocity: 0.8 },
  { id: "s2", lane: "snare", length: 0.25, start: 3, velocity: 0.8 },
];

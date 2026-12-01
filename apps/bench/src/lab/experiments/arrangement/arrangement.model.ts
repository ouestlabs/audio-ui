import type { Item, SequenceSpec } from "@/models/sequence";

/** Eight bars of 4/4 on three tracks, on a grid of beats. */
export const ARRANGEMENT: SequenceSpec = {
  id: "arrangement",
  kind: "clips",
  label: "Arrangement",
  lanes: [
    { id: "drums", label: "Drums" },
    { id: "bass", label: "Bass" },
    { id: "keys", label: "Keys" },
  ],
  length: 32,
  step: 0.25,
};

/** A song's start: drums all along, the bass from bar 3, chords from bar 5. */
export const CLIPS: Item[] = [
  { id: "beat", lane: "drums", length: 32, name: "Beat", start: 0 },
  {
    fadeIn: 1,
    id: "groove",
    lane: "bass",
    length: 24,
    name: "Groove",
    start: 8,
  },
  { id: "chords", lane: "keys", length: 16, name: "Chords", start: 16 },
];

/** The width of the track headers, in px: what the lanes start after. */
export const HEADER_WIDTH = 160;

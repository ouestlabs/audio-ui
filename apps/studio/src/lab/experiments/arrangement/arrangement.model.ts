import type { ParameterDescriptor } from "@/lib/engine/device";
import type { Item, SequenceSpec } from "@/lib/models/sequence";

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

/** The keys' take lanes: three passes at its chords, which its own lane plays the second of. */
export const TAKES = [
  { id: "keys-take-1", name: "Take 1" },
  { id: "keys-take-2", name: "Take 2" },
  { id: "keys-take-3", name: "Take 3" },
];

/** A song's start: drums all along, the bass from bar 3, chords from bar 5, from the second of three takes, the third begun a bar late. */
export const CLIPS: Item[] = [
  {
    id: "beat",
    lane: "drums",
    length: 32,
    name: "Beat",
    source: "beat",
    start: 0,
  },
  {
    fadeIn: 1,
    id: "groove",
    lane: "bass",
    length: 24,
    name: "Groove",
    source: "groove",
    start: 8,
  },
  {
    id: "chords",
    lane: "keys",
    length: 16,
    name: "Chords",
    source: "chords-2",
    start: 16,
  },
  ...[16, 16, 12].map((length, index) => ({
    id: `chords-${index + 1}`,
    lane: `keys-take-${index + 1}`,
    length,
    name: `Chords ${index + 1}`,
    source: `chords-${index + 1}`,
    start: 32 - length,
  })),
];

/** What every track's automation can be of: its volume and its pan. */
export const PARAMETERS: readonly ParameterDescriptor[] = [
  {
    default: 0,
    id: "volume",
    label: "Volume",
    max: 6,
    min: -70,
    step: 0.1,
    unit: "dB",
  },
  {
    anchor: 0,
    default: 0,
    format: (value) => {
      if (value === 0) {
        return "C";
      }
      return value < 0 ? `${-value}L` : `${value}R`;
    },
    id: "pan",
    label: "Pan",
    max: 50,
    min: -50,
    step: 1,
  },
];

/** The whole mix's volume, into the output: at its bottom, silence. */
export const MAIN_VOLUME: ParameterDescriptor = {
  default: 0,
  id: "main-volume",
  label: "Main volume",
  max: 6,
  min: -70,
  step: 0.1,
  unit: "dB",
};

/** The keys' cutoff, on a log scale, and a switch of the drums': a track's own parameters, beside every track's. */
export const CUTOFF: ParameterDescriptor = {
  default: 20_000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};
export const ROOM: ParameterDescriptor = {
  default: false,
  id: "room",
  kind: "toggle",
  label: "Room",
};

/** The automation's points: a lane per parameter of each track, which the tracks name. */
export const AUTOMATION: SequenceSpec = {
  id: "automation",
  kind: "points",
  label: "Automation",
  length: 32,
  step: 0.25,
};

/** The keys' cutoff opening through the chorus, the bass coming up as it enters, the drums' room on for the chorus. */
export const POINTS: Item[] = [
  { id: "cutoff-1", lane: "keys/cutoff", length: 0, start: 16, value: 400 },
  {
    curve: 0.4,
    id: "cutoff-2",
    lane: "keys/cutoff",
    length: 0,
    start: 28,
    value: 12_000,
  },
  { id: "cutoff-3", lane: "keys/cutoff", length: 0, start: 32, value: 12_000 },
  { id: "volume-1", lane: "bass/volume", length: 0, start: 8, value: -24 },
  { id: "volume-2", lane: "bass/volume", length: 0, start: 12, value: 0 },
  { id: "room-1", lane: "drums/room", length: 0, start: 0, value: 0 },
  { id: "room-2", lane: "drums/room", length: 0, start: 16, value: 1 },
  { id: "room-3", lane: "drums/room", length: 0, start: 24, value: 0 },
];

/** The width of the track headers in an arrangement `width` px wide, what the lanes start after: less in a narrow one. `FRAME_CLASS` is the same in CSS. */
export const headerWidth = (width: number) =>
  Math.min(220, Math.max(128, width * 0.3));

/** What an arrangement is in: a container, the width of its track headers set from its own. */
export const FRAME_CLASS =
  "@container [--timeline-header-width:clamp(128px,30cqw,220px)]";

/** As wide as the track headers. */
export const HEADER_CLASS = "w-(--timeline-header-width)";

/** The track headers' column where there is no track: under the last one, and beside the time. */
export const COLUMN_CLASS =
  "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background";

/** The sections of the song, named on the markers row: where each begins, in beats. */
export const MARKERS = [
  { at: 0, name: "Intro" },
  { at: 8, name: "Verse" },
  { at: 16, name: "Chorus" },
] as const;

/** The offsets of a recording the bench offers, in milliseconds: 0 first, its default. */
export const RECORD_OFFSETS = [
  0, -50, -40, -30, -20, -15, -10, -5, 5, 10, 15, 20, 30, 40, 50,
] as const;

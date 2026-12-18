/**
 * The projects of the version before the models (PRJ-011): a document
 * counted in seconds at one tempo, each track's mix and sends as gains, and
 * its automation as shares of the song. Read here into the data of an
 * arrangement session: beats for seconds, the mix as each track's values,
 * the notes as sources. What the models have no place for is named, so the
 * reader is told what was left out.
 */
import type { ArrangementData } from "@/lib/arrangement-session";
import { deviceAt, NEW_INSTRUMENT } from "@/lib/daw/project";
import type { Scale } from "@/lib/engine/pitch";
import type { TrackDevice } from "@/lib/models/chain/rack";
import { GAIN_RANGE, TRANSPOSE_RANGE } from "@/lib/models/clips";
import { CLIP_COLORS, type Item } from "@/lib/models/sequence";
import type { ClipSource } from "@/lib/models/sources";
import { sendId, type Track } from "@/lib/models/tracks";

interface OlderNote {
  id: string;
  length: number;
  pitch: number;
  start: number;
  velocity: number;
}

interface OlderClip {
  disabled?: boolean;
  gain?: number;
  id: string;
  loop?: readonly [number, number];
  name: string;
  notes?: readonly OlderNote[];
  recording?: string;
  reversed?: boolean;
  /** A MIDI clip's scale, kept while it is off. */
  scale?: Scale & { on: boolean };
  sourceFrom?: number;
  sourceLength: number;
  /** A MIDI clip's swing, from 0 to 1, on eighths or sixteenths. */
  swing?: { amount: number; division: 8 | 16 };
  track: string;
  transpose?: number;
  value: {
    fadeIn: number;
    fadeOut: number;
    length: number;
    offset: number;
    start: number;
  };
  warp?: readonly unknown[];
}

interface OlderPoint {
  curve?: number;
  x: number;
  y: number;
}

interface OlderTrack {
  automation?: Readonly<Record<string, readonly OlderPoint[]>>;
  color?: number | string;
  devices?: readonly TrackDevice[];
  group?: string;
  id: string;
  kind?: "audio" | "group" | "midi";
  mix?: { gain: number; muted: boolean; pan: number; soloed: boolean };
  name: string;
  pre?: boolean;
  sends?: Readonly<Record<string, number>>;
}

/** What an older version saved: only what is read here. */
export interface OlderDocument {
  clips: readonly OlderClip[];
  duration: number;
  locators?: readonly { at: number; name: string }[];
  loop?: { on: boolean; range: readonly [number, number] };
  main?: OlderTrack;
  returns?: readonly OlderTrack[];
  signatures?: readonly { at: number; beatsPerBar: number; beatUnit: number }[];
  tempo: { beatUnit: number; beatsPerBar: number; bpm: number };
  tracks: readonly OlderTrack[];
}

/** A sound an older project played, decoded. */
export interface OlderSound {
  channels: Float32Array[];
  name: string;
  rate: number;
}

/** The volume a fader at its bottom stands for, in dB: silence. */
const SILENT_DB = -70;

const decibels = (gain: number) =>
  gain > 0 ? Math.max(SILENT_DB, 20 * Math.log10(gain)) : SILENT_DB;

/** A volume envelope's value, 0 to 1, in dB: 0 is silence, then -60 dB up to +6 dB. */
const envelopeDecibels = (y: number) => (y <= 0 ? SILENT_DB : -60 + 66 * y);

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** The colour an older track wore: one of the palette's, by its place, or its own. */
function colorOf(color: OlderTrack["color"]): Track["color"] {
  if (typeof color === "string") {
    return color.toLowerCase() as Track["color"];
  }
  return typeof color === "number"
    ? CLIP_COLORS[color % CLIP_COLORS.length]
    : undefined;
}

/** What a track's mix and sends set, as its values: its volume and sends in dB, its pan. */
function valuesOf(track: OlderTrack): Record<string, number> | undefined {
  const values: Record<string, number> = {};
  if (track.mix) {
    values.volume = round(decibels(track.mix.gain));
    values.pan = round(track.mix.pan * 50);
  }
  for (const [to, gain] of Object.entries(track.sends ?? {})) {
    values[sendId(to)] = round(decibels(gain));
  }
  return Object.keys(values).length > 0 ? values : undefined;
}

/** The parameters of a track's automation the models move. */
const AUTOMATED = new Set(["pan", "volume"]);

/** A track as the models hold it; what it had that they have no place for goes in `lost`. */
function trackOf(
  track: OlderTrack,
  kind: Track["kind"],
  lost: Set<string>
): Track {
  const parameters = Object.keys(track.automation ?? {});
  const automated = parameters.filter((parameter) => AUTOMATED.has(parameter));
  if (parameters.length > automated.length) {
    lost.add("the automation of devices");
  }
  if (track.pre) {
    lost.add("sends taken before a track's volume");
  }
  const values = valuesOf(track);
  // A MIDI track with no instrument played through the keys' then: it gets a new MIDI track's (MIX-024).
  const devices =
    kind === "midi" && !track.devices?.some((each) => each.instrument)
      ? [
          deviceAt(`${track.id}-instrument`, NEW_INSTRUMENT),
          ...(track.devices ?? []),
        ]
      : track.devices;
  return {
    ...(automated.length > 0 ? { automation: automated } : {}),
    color: colorOf(track.color),
    ...(devices?.length ? { devices } : {}),
    ...(track.group ? { group: track.group } : {}),
    id: track.id,
    kind,
    ...(track.mix?.muted ? { muted: true } : {}),
    name: track.name,
    ...(track.mix?.soloed ? { soloed: true } : {}),
    ...(values ? { values } : {}),
  };
}

/** What of a clip the models have no place for. */
function lostOf(clip: OlderClip): string[] {
  return [
    clip.warp?.length ? "warp markers" : "",
    clip.transpose && clip.notes === undefined
      ? "an audio clip's transposition"
      : "",
  ].filter(Boolean);
}

/** A clip's own gain, a ratio there, in dB here as far as a clip's goes: none for notes or at unity. */
function gainOf(clip: OlderClip): Pick<Item, "gain"> {
  if (clip.notes !== undefined || clip.gain === undefined || clip.gain === 1) {
    return {};
  }
  const db = Math.min(
    GAIN_RANGE[1],
    Math.max(GAIN_RANGE[0], round(decibels(clip.gain)))
  );
  return db === 0 ? {} : { gain: db };
}

/** A clip of notes' scale while it is on, and its swing, in percent and steps of a beat. */
function grooveOf(
  clip: OlderClip
): Pick<Item, "scale" | "swing" | "swingStep"> {
  if (clip.notes === undefined) {
    return {};
  }
  const { scale, swing } = clip;
  const amount = swing
    ? Math.round(Math.min(1, Math.max(0, swing.amount)) * 100)
    : 0;
  return {
    ...(scale?.on ? { scale: { name: scale.name, root: scale.root } } : {}),
    ...(amount > 0 ? { swing: amount } : {}),
    ...(amount > 0 && swing?.division === 8 ? { swingStep: 0.5 } : {}),
  };
}

/** A clip of notes' transposition, in whole semitones as far as a clip's goes: an audio clip's is left out. */
function transposeOf(clip: OlderClip): Pick<Item, "transpose"> {
  if (clip.notes === undefined || !clip.transpose) {
    return {};
  }
  const semitones = Math.min(
    TRANSPOSE_RANGE[1],
    Math.max(TRANSPOSE_RANGE[0], Math.round(clip.transpose))
  );
  return semitones === 0 ? {} : { transpose: semitones };
}

/** A clip as the models place it, playing `source`. */
function itemOf(
  clip: OlderClip,
  source: string,
  beats: (seconds: number) => number
): Item {
  const offset = (clip.sourceFrom ?? 0) + clip.value.offset;
  // A MIDI clip loops its whole source of itself.
  const whole =
    clip.notes !== undefined &&
    clip.loop?.[0] === 0 &&
    clip.loop[1] === clip.sourceLength;
  return {
    ...(clip.disabled ? { muted: true } : {}),
    ...(clip.value.fadeIn > 0 ? { fadeIn: beats(clip.value.fadeIn) } : {}),
    ...(clip.value.fadeOut > 0 ? { fadeOut: beats(clip.value.fadeOut) } : {}),
    ...gainOf(clip),
    ...grooveOf(clip),
    id: clip.id,
    lane: clip.track,
    length: beats(clip.value.length),
    ...(clip.loop && !whole
      ? { loop: [beats(clip.loop[0]), beats(clip.loop[1])] as const }
      : {}),
    name: clip.name,
    ...(offset > 0 ? { offset: beats(offset) } : {}),
    ...(clip.reversed ? { reversed: true } : {}),
    source,
    start: beats(clip.value.start),
    ...transposeOf(clip),
  };
}

/**
 * What a clip plays: its notes, a source of their own, or its recording,
 * counted at the song's tempo so a second of it is as many beats as a second
 * of the song. None when its recording is gone.
 */
function sourceOf(
  clip: OlderClip,
  sounds: ReadonlyMap<string, OlderSound>,
  bpm: number,
  beats: (seconds: number) => number
): ClipSource | undefined {
  if (clip.notes) {
    return {
      id: clip.id,
      kind: "midi",
      length: beats(clip.sourceLength),
      name: clip.name,
      notes: clip.notes.map((note) => ({
        id: note.id,
        lane: String(note.pitch),
        length: beats(note.length),
        start: beats(note.start),
        velocity: note.velocity,
      })),
    };
  }
  const sound = clip.recording ? sounds.get(clip.recording) : undefined;
  if (!(sound && clip.recording)) {
    return undefined;
  }
  return {
    channels: sound.channels,
    id: clip.recording,
    kind: "audio",
    name: sound.name,
    rate: sound.rate,
    tempo: bpm,
  };
}

/**
 * An older project as the data of an arrangement session, with the main
 * output's volume and what was left out. `sounds` are its recordings,
 * decoded, by the ids its clips name them by.
 */
export function fromOlderDocument(
  doc: OlderDocument,
  sounds: ReadonlyMap<string, OlderSound>
): { data: ArrangementData; lost: string[]; mainVolume: number } {
  const { bpm } = doc.tempo;
  const beats = (seconds: number) => round((seconds * bpm) / 60);
  const length = beats(doc.duration);
  const lost = new Set<string>();
  const returns = doc.returns ?? [];

  const tracks: Track[] = [
    ...doc.tracks.map((track) => trackOf(track, track.kind ?? "audio", lost)),
    ...returns.map((track) => trackOf(track, "return", lost)),
  ];

  const points: Item[] = [...doc.tracks, ...returns].flatMap((track) =>
    (["volume", "pan"] as const).flatMap((parameter) =>
      (track.automation?.[parameter] ?? []).map((point, index) => ({
        ...(point.curve ? { curve: point.curve } : {}),
        id: `${track.id}-${parameter}-${index + 1}`,
        lane: `${track.id}/${parameter}`,
        length: 0,
        start: round(point.x * length),
        value: round(
          parameter === "volume"
            ? envelopeDecibels(point.y)
            : (point.y * 2 - 1) * 50
        ),
      }))
    )
  );

  const sources = new Map<string, ClipSource>();
  const clips: Item[] = doc.clips.flatMap((clip) => {
    for (const each of lostOf(clip)) {
      lost.add(each);
    }
    const source = sourceOf(clip, sounds, bpm, beats);
    if (!source) {
      lost.add("clips whose recording is gone");
      return [];
    }
    sources.set(source.id, source);
    return [itemOf(clip, source.id, beats)];
  });

  if (doc.main?.devices?.length) {
    lost.add("the main track's devices");
  }

  return {
    data: {
      bpm,
      clips,
      length,
      ...(doc.loop
        ? {
            loop: {
              end: beats(doc.loop.range[1]),
              on: doc.loop.on,
              start: beats(doc.loop.range[0]),
            },
          }
        : {}),
      markers: (doc.locators ?? []).map(({ at, name }) => ({
        at: beats(at),
        name,
      })),
      points,
      signatures: [
        {
          at: 0,
          beatsPerBar: doc.tempo.beatsPerBar,
          beatUnit: doc.tempo.beatUnit,
        },
        ...(doc.signatures ?? []).map((change) => ({
          ...change,
          at: beats(change.at),
        })),
      ],
      sources: [...sources.values()],
      tracks,
    },
    lost: [...lost],
    mainVolume: doc.main?.mix ? round(decibels(doc.main.mix.gain)) : 0,
  };
}

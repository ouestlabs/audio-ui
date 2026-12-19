import type { ArrangementSession } from "@/lib/arrangement-session";
import type { Score } from "@/lib/daw/scores";
import { partInstrument, scoreSource } from "@/lib/daw/scores";
import { drumKit } from "@/lib/drum-kit";
import { analyzeBeat, autoWarp } from "@/lib/engine/analysis";
import type { DeviceChains } from "@/lib/models/chain";
import { DRUM_RACK_DEVICE, SAMPLE_DECAY } from "@/lib/models/chain/rack";
import { lengthenTo } from "@/lib/models/meter";
import type { ChangeOrigin } from "@/lib/models/parameter";
import type { Item } from "@/lib/models/sequence";
import {
  type AudioSource,
  lengthOf,
  type SourceKind,
  tempoOfWarp,
} from "@/lib/models/sources";

const BY_POINTER: ChangeOrigin = { source: "pointer" };

const shortId = (prefix: string) =>
  `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** `wanted`, or `wanted 2`, `wanted 3`… the first no track has: a track's name is its own. */
function freeName({ tracks }: ArrangementSession, wanted: string) {
  const taken = new Set(tracks.get().map((track) => track.name.toLowerCase()));
  let name = wanted;
  for (let n = 2; taken.has(name.toLowerCase()); n += 1) {
    name = `${wanted} ${n}`;
  }
  return name;
}

/** A new track of `kind`, named after `name` (numbered when another has it), after the tracks selected; its id. */
export function addTrack(
  session: ArrangementSession,
  name: string,
  kind: SourceKind,
  origin: ChangeOrigin = BY_POINTER
): string | undefined {
  const added = session.tracks.add(
    freeName(session, name),
    undefined,
    origin,
    kind
  );
  return added.ok
    ? session.tracks.get()[Number(added.place) - 1]?.id
    : undefined;
}

/** A clip from `at` on `track`: the arrangement grows to hold it. */
function layClip(
  session: ArrangementSession,
  clip: Pick<Item, "length" | "name" | "offset" | "source" | "warp">,
  track: string,
  at: number,
  origin: ChangeOrigin
) {
  // The song first grows to hold it: a clip past its end is refused.
  lengthenTo(session.meter, at + clip.length, origin);
  session.sequence.edit(
    [{ item: { ...clip, lane: track, start: at }, type: "add" }],
    origin
  );
}

/** A sound decoded: its channels, and the name of the file it came from. */
export interface Decoded {
  channels: Float32Array[];
  name: string;
}

/** A sound to lay: its samples decoded, or kept in a file once they were (CLP-025). */
export type Laid = Pick<AudioSource, "channels" | "kept"> & { name: string };

/**
 * How a sound plays in the song: in time, in Beats from its first beat, when
 * `warp` asks it and its tempo can be told (CLP-019); else as recorded, its
 * beats the song's. Its tempo, where its clip starts in it, and its warp.
 */
export function soundTiming(
  sound: Decoded,
  rate: number,
  song: { beatsPerBar: number; bpm: number },
  warp: boolean
): Pick<AudioSource, "tempi" | "tempo"> & {
  offset: number;
  warp?: "beats";
} {
  const seconds = (sound.channels[0]?.length ?? 0) / rate;
  const read = warp ? analyzeBeat(sound.channels, rate) : undefined;
  const found =
    read &&
    autoWarp({
      beatsPerBar: song.beatsPerBar,
      duration: seconds,
      estimate: read.estimate,
      tempo: song.bpm,
      transients: read.transients,
    });
  return found
    ? { ...tempoOfWarp(found.warp, song.bpm), warp: "beats" }
    : { offset: 0, tempo: song.bpm };
}

/** A sound of the project played by the pad of `note` on a drum rack (DEV-013), one step of undo with it. */
export function laySoundOnPad(
  session: ArrangementSession,
  chains: DeviceChains,
  sound: Decoded,
  pad: { note: number; rack: string; track: string },
  rate: number
) {
  const source: AudioSource = {
    channels: sound.channels,
    id: shortId("sound"),
    kind: "audio",
    name: sound.name,
    rate,
    tempo: session.transport.state().bpm,
  };
  session.history.batch(() => {
    session.sources.add(source, BY_POINTER);
    chains.pad(
      pad.track,
      pad.rack,
      pad.note,
      { decay: SAMPLE_DECAY, kind: "sample", recording: source.id, tune: 0 },
      sound.name,
      BY_POINTER
    );
  });
}

/** A sound of the project, and its clip from `at` on `track`; what the clip lasts, in beats. */
export function laySound(
  session: ArrangementSession,
  { name, ...samples }: Laid,
  track: string,
  at: number,
  rate: number,
  timing: ReturnType<typeof soundTiming>,
  origin: ChangeOrigin = BY_POINTER
): number {
  const { offset, warp, ...counted } = timing;
  const source: AudioSource = {
    ...samples,
    id: shortId("sound"),
    kind: "audio",
    name,
    rate,
    ...counted,
  };
  const length = lengthOf(source) - offset;
  session.sources.add(source, origin);
  layClip(
    session,
    {
      length,
      name,
      source: source.id,
      ...(offset > 0 ? { offset } : {}),
      ...(warp ? { warp } : {}),
    },
    track,
    at,
    origin
  );
  return length;
}

/** Where scores go: on a MIDI track, from a beat; with no track, each part on a MIDI track of its own. */
export interface ScorePlace {
  at: number;
  track?: string;
}

/** The parts' notes as a source of the project, and its clip from `at` on `track`; what the clip lasts, in beats. */
function layNotes(
  session: ArrangementSession,
  name: string,
  parts: Score["parts"],
  track: string,
  at: number,
  origin: ChangeOrigin
): number {
  const source = scoreSource(
    shortId("notes"),
    name,
    parts,
    session.meter.barLengthAt(at)
  );
  session.sources.add(source, origin);
  layClip(
    session,
    { length: source.length, name, source: source.id },
    track,
    at,
    origin
  );
  return source.length;
}

/** Puts the instrument a part asks for on a track of its own: for drums, a drum rack of a whole kit on the notes they are written on, its ids the track's. */
function playPart(
  session: ArrangementSession,
  chains: DeviceChains,
  part: Score["parts"][number],
  track: string,
  origin: ChangeOrigin
) {
  const device = partInstrument(part);
  if (device !== DRUM_RACK_DEVICE) {
    chains.add(track, device, undefined, origin);
    return;
  }
  session.tracks.setDevices(
    track,
    [
      {
        device,
        id: `${track}-drum-rack`,
        instrument: true,
        rack: drumKit(track),
        state: {},
      },
    ],
    origin
  );
}

/**
 * Lays scores out, one step of undo (MID-008): on a MIDI track, a clip of
 * every part's notes for each score, one after the other from `at`; with no
 * track, a MIDI track for each part, named after it (after its file, when
 * it is the only one), with the instrument it asks for and its notes as a
 * clip from `at`.
 */
export function layScores(
  session: ArrangementSession,
  chains: DeviceChains,
  scores: readonly Score[],
  { at, track }: ScorePlace,
  origin: ChangeOrigin = BY_POINTER
) {
  session.history.batch(() => {
    let next = at;
    for (const score of scores) {
      if (track) {
        next += layNotes(session, score.name, score.parts, track, next, origin);
        continue;
      }
      for (const part of score.parts) {
        const name = score.parts.length === 1 ? score.name : part.name;
        const made = addTrack(session, name, "midi", origin);
        if (made) {
          playPart(session, chains, part, made, origin);
          layNotes(session, name, [part], made, at, origin);
        }
      }
    }
  });
}

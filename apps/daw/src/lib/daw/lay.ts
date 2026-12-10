import type { ArrangementSession } from "@/lib/arrangement-session";
import type { Score } from "@/lib/daw/scores";
import { partInstrument, scoreSource } from "@/lib/daw/scores";
import { drumKit } from "@/lib/drum-kit";
import type { DeviceChains } from "@/lib/models/chain";
import { DRUM_RACK_DEVICE } from "@/lib/models/chain/rack";
import { lengthenTo } from "@/lib/models/meter";
import type { ChangeOrigin } from "@/lib/models/parameter";
import type { AudioSource, SourceKind } from "@/lib/models/sources";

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
  clip: { length: number; name: string; source: string },
  track: string,
  at: number,
  origin: ChangeOrigin
) {
  session.sequence.edit(
    [{ item: { ...clip, lane: track, start: at }, type: "add" }],
    origin
  );
  lengthenTo(session.meter, at + clip.length, origin);
}

/** A sound decoded: its channels, and the name of the file it came from. */
export interface Decoded {
  channels: Float32Array[];
  name: string;
}

/** A sound of the project, and its clip from `at` on `track`; what the clip lasts, in beats. */
export function laySound(
  session: ArrangementSession,
  sound: Decoded,
  track: string,
  at: number,
  rate: number,
  origin: ChangeOrigin = BY_POINTER
): number {
  const { bpm } = session.transport.state();
  const source: AudioSource = {
    channels: sound.channels,
    id: shortId("sound"),
    kind: "audio",
    name: sound.name,
    rate,
    // Counted at the song's tempo: a second of it is as many beats as a second of the song.
    tempo: bpm,
  };
  const length = ((sound.channels[0]?.length ?? 0) / rate) * (bpm / 60);
  session.sources.add(source, origin);
  layClip(
    session,
    { length, name: sound.name, source: source.id },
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

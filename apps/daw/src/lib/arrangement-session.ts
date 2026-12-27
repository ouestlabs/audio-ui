import type { ParameterDescriptor } from "@/lib/engine/device";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import { pageAgent } from "@/lib/models/agent";
import {
  insertNoteClipAt,
  insertNoteClips,
} from "@/lib/models/arrangement/clip-steps";
import { arrangementPictureOf } from "@/lib/models/arrangement/picture";
import { createAutomation } from "@/lib/models/automation";
import { createTimeAxis } from "@/lib/models/axis";
import type { DescribeParameters } from "@/lib/models/chain/parameters";
import { createClipView } from "@/lib/models/clip-view";
import { createClipboard } from "@/lib/models/clipboard";
import { createClips, EDGE_FADE, withEdgeFades } from "@/lib/models/clips";
import { createGrid } from "@/lib/models/grid";
import { createModelHistory } from "@/lib/models/history";
import { createMarkers, type Marker } from "@/lib/models/markers";
import { createMeter, lengthenTo, type MeterValue } from "@/lib/models/meter";
import type { ChangeOrigin } from "@/lib/models/parameter";
import { timeMapOf } from "@/lib/models/player/playback";
import { createRecording, type Recording } from "@/lib/models/recording";
import { createSelection } from "@/lib/models/selection";
import { createSequence, type Item } from "@/lib/models/sequence";
import {
  type AudioSource,
  type ClipSource,
  createSources,
  holdKinds,
  type KeptSound,
  keepIn,
} from "@/lib/models/sources";
import { createTakes } from "@/lib/models/takes";
import { createTimeCommands } from "@/lib/models/time-commands";
import { createTracks, lanesFor, type Track } from "@/lib/models/tracks";
import { createTransport, type Loop, loopOf } from "@/lib/models/transport";
import { createView } from "@/lib/models/view";
import { createFollow } from "@/lib/models/view/follow";
import {
  createClipEditor,
  createSoundEngine,
  type SoundKeeper,
  type SoundNames,
} from "@/lib/clip-editor";

/** An arrangement as data: what a session is made from, and what it gives back. Sounds keep their samples: a file of them is the app's to write. */
export interface ArrangementData {
  /** The tempo before the first tempo change, in beats a minute. @default 120 */
  bpm?: number;
  /** Clips of sound and of notes: a clip's `lane` is its track's id, or one of its takes'. */
  clips?: readonly Item[];
  /** Beats it lasts: a time command or a take past its end changes it. */
  length: number;
  /** The loop's edges in beats, and whether it plays. */
  loop?: Loop;
  /** Named places, in beats. */
  markers?: readonly Pick<Marker, "at" | "name">[];
  /** The automation's points: a lane a parameter of a track, `"<track>/<parameter>"`. */
  points?: readonly Item[];
  /** The first is the arrangement's own, at 0. */
  signatures?: MeterValue["signatures"];
  /** What clips play, by id: a sound's samples, or notes. */
  sources?: readonly ClipSource[];
  /** The tempo from each place on. */
  tempi?: MeterValue["tempi"];
  /** In their order: a track's lane is its id. */
  tracks: readonly Track[];
}

type RecordingOptions = Parameters<typeof createRecording>[0];

/**
 * An arrangement's models, made together from its data: the clips and their
 * sources, the tracks with their takes and automation, the markers, the
 * meter, the transport and its loop, the selection, the view and its axis,
 * the clip view with what edits its sound, and the recording, every edit of
 * them one step of one history. What a view draws and an agent reaches,
 * before any is shown.
 */
export function createArrangementSession(options: {
  /** The audio context the clip view's edits are heard on: `() => webAudio.getContext()` for the page's own. */
  context: () => AudioContext | null;
  data: ArrangementData;
  /** What each device on a track is, so its automation can be of its parameters: `describeDevice` for the library. */
  describe?: DescribeParameters;
  /** The devices a new track starts with, by its id and kind: a MIDI track's instrument. @default none */
  devicesOf?: Parameters<typeof createTracks>[0]["devicesOf"];
  /** Whether the view follows the playhead at first (TRN-014). @default false */
  follow?: boolean;
  /** The width of the track headers in a timeline `width` px wide, what the lanes start after. */
  header?: (width: number) => number;
  /** What a recording takes in. */
  input: RecordingOptions["input"];
  /** Where the app keeps the sounds the clip view's edits open by name, so they outlive the page (CLP-025). */
  keeper?: SoundKeeper;
  /** The sounds the clip view's edits open by name, as a project opened brings them. @default none */
  names?: SoundNames;
  /** The notes a recording takes in. */
  notes: RecordingOptions["notes"];
  /** The parameters every track's automation can be of: a track's own come after. */
  parameters?: readonly ParameterDescriptor[];
  /** Reads the samples of a sound kept in a file, not in memory (`AudioSource.kept`). */
  load?: Parameters<typeof createSources>[0]["load"];
  /** How a note played or edited in the clip view is heard: through its track, as a key played live. */
  play?: Parameters<typeof createClipView>[0]["play"];
  /** Whether a MIDI track with no instrument has no output: no volume, pan or sends, their values kept (MIX-024). @default false */
  silent?: boolean;
  /** The grid clips and points start on, in beats. @default 0.25 */
  step?: number;
}) {
  const { data } = options;
  const step = options.step ?? 0.25;
  const meter = createMeter({
    length: data.length,
    signatures: data.signatures,
    tempi: data.tempi,
  });
  const sequence = createSequence(
    {
      id: "arrangement",
      kind: "clips",
      label: "Arrangement",
      lanes: lanesFor(data.tracks),
      length: data.length,
      step,
    },
    {
      items: data.clips ?? [],
      // A clip of sound laid down is faded at its edges, so it starts and stops without a click.
      laid: (item) =>
        sources.kindOf(item as Item) === "audio"
          ? withEdgeFades(item, edgeFade)
          : item,
      places: meter,
    }
  );
  /** The fade of an edge a clip of sound is laid down or cut with, in beats: 4 ms at the tempo there (CLP-006). */
  const edgeFade = (at: number) => {
    const bpm = transport.tempo.get() as number;
    return meter.beatAtSeconds(meter.secondsAt(at, bpm) + EDGE_FADE, bpm) - at;
  };
  const transport = createTransport({
    meter,
    returns: true,
    tempo: { ...DEFAULT_TEMPO, bpm: data.bpm ?? DEFAULT_TEMPO.bpm },
    // Its player takes a tempo dragged once it is let go: so do its position and its takes.
    tempoOnCommit: true,
  });
  if (data.loop) {
    transport.moveLoop(data.loop.start, data.loop.end);
    if (data.loop.on) {
      transport.loop(data.loop.start, data.loop.end);
    }
  }
  const points = createSequence(
    {
      id: "automation",
      kind: "points",
      label: "Automation",
      length: data.length,
      step,
    },
    { items: data.points ?? [], places: meter }
  );
  const edges = loopOf(transport);
  const clipboard = createClipboard({
    // A copy of automation is of its lanes.
    trackName: (lane) =>
      points.lanes({ hidden: true }).some((each) => each.id === lane)
        ? points.laneName(lane)
        : sequence.laneName(lane),
  });
  const history = createModelHistory();
  const selected = createSelection({
    batch: history.batch,
    clipboard,
    places: meter,
    points,
    sequence,
    transport,
  });
  let picture: NonNullable<Parameters<typeof createView>[0]["picture"]> = () =>
    undefined;
  const view = createView({
    duration: data.length,
    picture: (shown) => picture(shown),
    places: meter,
    selection: selected.span,
  });
  const axis = createTimeAxis({
    duration: data.length,
    header: options.header,
  });
  const division = createGrid(axis);
  const markers = createMarkers({
    initial: data.markers,
    length: data.length,
    places: meter,
    transport,
  });
  const sources = createSources({
    batch: history.batch,
    initial: data.sources,
    load: options.load,
    places: meter,
    sequence,
  });
  // A clip of notes saved in parts, as one joined was kept before, is one of its own notes: they show, and take edits.
  for (const clip of sequence.get()) {
    const { source } = clip.parts
      ? sources.join(
          // What the clip itself transposes or keeps silent stays the clip's.
          [{ ...clip, muted: false, start: 0, transpose: 0 }],
          clip
        )
      : {};
    if (source) {
      const fields = { loop: undefined, offset: undefined, parts: undefined };
      sequence.edit([
        { fields: { ...fields, source }, id: clip.id, type: "set" },
      ]);
    }
  }
  const tracks = createTracks({
    automation: points,
    batch: history.batch,
    describe: options.describe,
    devicesOf: options.devicesOf,
    initial: data.tracks,
    parameters: options.parameters,
    selection: selected,
    sequence,
    silent: options.silent,
  });
  // The tracks before the clips and the points: an undo puts a track back before them.
  history.track(tracks);
  history.track(sequence);
  history.track(sources);
  history.track(points);
  history.track(markers);
  history.track(meter);
  history.track(edges);
  // The song's tempo, typed, dragged or set by an agent: one step each.
  history.track(transport.tempo);
  const clipView = createClipView({
    batch: history.batch,
    // A split of the notes cuts where the transport is.
    beat: transport.beat,
    play: (into, event) => options.play?.(into, event),
    sequence,
    sources,
  });
  // The sounds the edits' scripts open by name, which the engine reads.
  const names: SoundNames = { ...options.names };
  const editor = createClipEditor({
    batch: history.batch,
    clipView,
    keeper: options.keeper,
    names,
    sequence,
    sources,
  });
  // A MIDI clip loops its whole source unless it says otherwise: the sources say where a clip loops.
  const clips = createClips({
    batch: history.batch,
    clipboard,
    joinNotes: (parts, clip, origin) =>
      sources.join(parts, clip, origin).source,
    loopOf: sources.loopOf,
    places: meter,
    edgeFade,
    selection: selected,
    sequence,
    soundOf: (clip) => sources.kindOf(clip) !== "midi",
  });
  picture = (shown) =>
    arrangementPictureOf({
      heard: tracks.heard,
      items: sequence.get(),
      nameOf: meter.nameOf,
      sources,
      time: timeMapOf(transport.state().bpm, meter.get().tempi),
      tracks: tracks.get(),
      window: shown,
    });
  // A control moved writes while the transport records with the automation arm on.
  let recording: Recording | undefined;
  const automation = createAutomation({
    batch: history.batch,
    // A clip moved takes its points, one step of the history with the move: the history hears the clips first.
    clips: sequence,
    clipboard,
    join: history.join,
    // Written past the end, the arrangement lasts until there.
    lengthen: (end, origin) => lengthenTo(meter, end, origin),
    places: meter,
    selection: selected,
    sequence: points,
    tracks,
    transport,
    writes: () => {
      const { automationArm, playing } = transport.state();
      return automationArm && playing && (recording?.get().recording ?? false);
    },
  });
  const time = createTimeCommands({
    batch: history.batch,
    clipboard,
    markers,
    meter,
    points,
    selection: selected,
    sequence,
    transport,
  });
  const takes = createTakes({
    places: meter,
    selection: selected,
    sequence,
    tracks,
  });
  recording = createRecording({
    batch: history.batch,
    input: options.input,
    // A take past the end makes the arrangement last until it ends.
    lengthen: (end, origin) => lengthenTo(meter, end, origin),
    meter,
    notes: options.notes,
    sequence,
    sources,
    takes,
    tracks,
    transport,
  });
  const made = recording;
  // The view turns with the playhead while it plays, until a scroll or an edit by hand.
  const follow = createFollow({
    edited: [sequence, points],
    on: options.follow,
    transport,
    view,
  });

  return {
    automation,
    axis,
    clips,
    clipboard,
    clipView,
    /** The arrangement as data again, as it stands now. */
    data: (): ArrangementData => {
      const { length, signatures, tempi } = meter.get();
      const { bpm, loop } = transport.state();
      return {
        bpm,
        clips: sequence.get(),
        length,
        loop,
        markers: markers.get().map(({ at, name }) => ({ at, name })),
        points: points.get(),
        signatures,
        sources: sources.get(),
        tempi,
        tracks: tracks.get(),
      };
    },
    division,
    /** The fade of an edge that starts at `at`, in beats: 4 ms at the tempo there, where a clip of sound is laid down with, and where Delete on its fade's handle puts it back (CLP-006). */
    edgeFade,
    edges,
    editor,
    follow,
    history,
    /** A clip of notes of its own, empty, over the time selected on each track of notes, one step: a pattern on a sequencer track. */
    insertNotes: (origin: ChangeOrigin) =>
      insertNoteClips(
        { batch: history.batch, selection: selected, sources, tracks },
        origin
      ),
    /** An empty clip of notes over the bar at a place on a track of notes, one step: a pattern on a sequencer track. */
    insertNotesAt: (
      place: { at: number; track: string },
      origin: ChangeOrigin
    ) =>
      insertNoteClipAt(
        {
          batch: history.batch,
          meter,
          selection: selected,
          sequence,
          sources,
          tracks,
        },
        place,
        origin
      ),
    /**
     * Has the sounds that hold `channels` kept in a file in their place,
     * `kept` what is known of them, now and in every step of undo: once their
     * file is written, their samples are let go. A change of no step: what
     * an undo or a redo brings back is the same sound, read from its file.
     */
    keep: (channels: readonly Float32Array[], kept: KeptSound) =>
      history.rewrite(sources.id, (list) =>
        keepIn(list as readonly ClipSource[], channels, kept)
      ),
    markers,
    meter,
    /**
     * What a session does while it is shown: the axis spreads the meter's
     * length, the points follow their clips, the clip view's edits are heard,
     * and the page's agent reaches every model. What it gives back stops it
     * all, and the transport with it.
     */
    mount: () => {
      const agent = pageAgent();
      editor.connect(
        createSoundEngine({ context: options.context, sources: names })
      );
      const stops = [
        meter.subscribe(() => axis.setDuration(meter.length())),
        automation.follow(),
        agent.register(sequence),
        agent.register(transport),
        agent.register(markers),
        agent.register(meter),
        agent.register(selected),
        agent.register(clips),
        agent.register(clipboard),
        agent.register(time),
        agent.register(division),
        agent.register(view),
        agent.register(follow),
        agent.register(tracks),
        agent.register(takes),
        agent.register(automation),
        agent.register(sources),
        agent.register(clipView),
        agent.register(clipView.notes),
        agent.register(clipView.notesView),
        agent.register(clipView.tools),
        agent.register(clipView.notesGrid),
        agent.register(clipView.commands),
        agent.register(made),
        // A sound stays on an audio track, notes on a MIDI one.
        holdKinds(sequence, { clip: sources.kindOf, lane: tracks.kindOf }),
      ];
      return () => {
        transport.stop();
        // Its engine goes; what it follows is the session's own and goes with it.
        editor.connect(null);
        for (const stop of stops) {
          stop();
        }
      };
    },
    points,
    recording: made,
    selected,
    sequence,
    /** Every sound the arrangement plays or an undo or a redo can bring back, once each. */
    soundsHeld: (): AudioSource[] => [
      ...new Set(
        history
          .values(sources.id)
          .flatMap((list) => list as readonly ClipSource[])
          .filter((each): each is AudioSource => each.kind === "audio")
      ),
    ],
    sources,
    takes,
    time,
    tracks,
    transport,
    view,
  };
}

export type ArrangementSession = ReturnType<typeof createArrangementSession>;
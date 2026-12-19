/**
 * DAWproject, the open exchange format of DAWs, over the models (PRJ-008): a
 * project goes out as a `.dawproject` file, a zip of `project.xml`,
 * `metadata.xml` and its sounds in `audio/`, and comes in from one. Times go
 * out in beats, as the models count them, and come in in beats or seconds.
 * The format's equalizer, compressor, gate and limiter are ours with their
 * settings; any other device is left out, and a report says what was.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { compressorDevice } from "@/components/audio-ui/devices/compressor/device";
import {
  EQUALIZER_BANDS,
  equalizerDevice,
} from "@/components/audio-ui/devices/equalizer/device";
import { gateDevice } from "@/components/audio-ui/devices/gate/device";
import { limiterDevice } from "@/components/audio-ui/devices/limiter/device";
import type { ArrangementData } from "@/lib/arrangement-session";
import { deviceAt, NEW_INSTRUMENT } from "@/lib/daw/project";
import { sampleFileName } from "@/lib/daw/project-file";
import { describeDevice } from "@/lib/device-library";
import type { ParameterValue } from "@/lib/engine/device";
import { decodeAudioChannels, encodeAudio } from "@/lib/engine/files";
import { ofDevice } from "@/lib/models/chain/parameters";
import type { TrackDevice } from "@/lib/models/chain/rack";
import {
  CLIP_COLORS,
  type ClipColor,
  type Item,
  type OwnColor,
} from "@/lib/models/sequence";
import {
  type AudioSource,
  type ClipSource,
  lengthOf,
  type MidiSource,
  secondsOf,
} from "@/lib/models/sources";
import {
  laned,
  MAIN_TRACK,
  playedLane,
  returnOfSend,
  SEND_OFF,
  sendId,
  type Track,
} from "@/lib/models/tracks";

/** A sound as the archive holds it: its file in `audio/`, its length in seconds, its channels and rate. */
export interface DawprojectSound {
  channels: number;
  file: string;
  length: number;
  rate: number;
}

type Attributes = Record<string, string | number | boolean | undefined>;

/** The lowest a fader goes, in dB: there, silence. */
const SILENCE = -70;
const LOUDEST = 6;
/** How far a pan goes each way, as a track's value holds it. */
const PAN_RANGE = 50;
/** A note struck as softly as MIDI can: a velocity of 0 is a note off. */
const SOFTEST = 1 / 127;
const NEAR = 1e-6;
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

/** The colour each hue goes out as, and comes back from. */
const HUES: Record<ClipColor, string> = {
  blue: "#3e63dd",
  green: "#30a46c",
  orange: "#f76b15",
  purple: "#8e4ec6",
  red: "#e5484d",
  yellow: "#ffc53d",
};
const HEX_COLOR = /^#[0-9a-f]{6}$/;
const EXTENSION = /\.[^.]+$/;

const gainOf = (db: number) => (db <= SILENCE ? 0 : 10 ** (db / 20));
const decibelsOf = (gain: number) =>
  gain <= 0
    ? SILENCE
    : Math.min(LOUDEST, Math.max(SILENCE, 20 * Math.log10(gain)));
const round = (value: number) => Math.round(value * 1000) / 1000;

/** Items by a key of each, in the order they come. */
function grouped<T>(
  items: readonly T[],
  keyOf: (item: T) => string
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** An element, its attributes in the order given, and its children, indented. */
function element(
  name: string,
  attributes: Attributes = {},
  children: readonly string[] = []
): string {
  const written = Object.entries(attributes)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}="${escape(String(value))}"`)
    .join("");
  if (children.length === 0) {
    return `<${name}${written}/>`;
  }
  const inner = children.join("\n").replaceAll("\n", "\n  ");
  return `<${name}${written}>\n  ${inner}\n</${name}>`;
}

const real = (
  name: string,
  id: string,
  value: number,
  unit: string,
  range: { max?: number; min?: number } = {}
) => element(name, { id, max: range.max, min: range.min, unit, value });

const bool = (name: string, id: string, value: boolean) =>
  element(name, { id, value });

/** A colour as the format writes it: a hue as its hex, a colour of the user's own as it is. */
const writtenColor = (color: Track["color"]) =>
  color === undefined ? undefined : (HUES[color as ClipColor] ?? color);

/** A colour read back: a hue's hex as the hue, another hex as the user's own, anything else as none. */
function readColor(written: string | null): ClipColor | OwnColor | undefined {
  const hex = written?.trim().toLowerCase() ?? "";
  const hue = CLIP_COLORS.find((each) => HUES[each] === hex);
  if (hue) {
    return hue;
  }
  return HEX_COLOR.test(hex) ? (hex as OwnColor) : undefined;
}

const TYPE_TO_DAWPROJECT: Record<string, string> = {
  highcut: "lowPass",
  highshelf: "highShelf",
  lowcut: "highPass",
  lowshelf: "lowShelf",
  notch: "notch",
  peak: "bell",
};

const num = (value: ParameterValue | undefined) => Number(value ?? 0);

/** A device of the four the format describes, or null for one it does not. */
function writeDevice(device: TrackDevice): string | null {
  const { state } = device;
  const id = `device-${device.id}`;
  const at = (name: string) => `${id}-${name}`;
  const common = {
    deviceID: device.device,
    deviceRole: "audioFX",
    id,
    loaded: true,
  };
  const enabled = bool(
    "Enabled",
    at("on"),
    device.on !== false && state.enabled !== false
  );
  switch (device.device) {
    case equalizerDevice.id:
      return element("Equalizer", { ...common, deviceName: "Equalizer" }, [
        enabled,
        ...EQUALIZER_BANDS.map((band, order) =>
          element(
            "Band",
            {
              order,
              type: TYPE_TO_DAWPROJECT[String(state[band.type])] ?? "bell",
            },
            [
              real("Freq", at(`${band.id}-freq`), num(state[band.hz]), "hertz"),
              real(
                "Gain",
                at(`${band.id}-gain`),
                num(state[band.db]),
                "decibel"
              ),
              real("Q", at(`${band.id}-q`), num(state[band.q]), "linear"),
            ]
          )
        ),
        real("OutputGain", at("output"), num(state.outputDb), "decibel"),
      ]);
    case compressorDevice.id:
      return element("Compressor", { ...common, deviceName: "Compressor" }, [
        enabled,
        real("Attack", at("attack"), num(state.attackMs) / 1000, "seconds"),
        bool("AutoMakeup", at("auto"), false),
        real("OutputGain", at("output"), num(state.makeupDb), "decibel"),
        real("Ratio", at("ratio"), num(state.ratio), "linear"),
        real("Release", at("release"), num(state.releaseMs) / 1000, "seconds"),
        real("Threshold", at("threshold"), num(state.thresholdDb), "decibel"),
      ]);
    case gateDevice.id:
      return element("NoiseGate", { ...common, deviceName: "Gate" }, [
        enabled,
        real("Attack", at("attack"), num(state.attackMs) / 1000, "seconds"),
        real("Range", at("range"), num(state.floorDb), "decibel"),
        real("Release", at("release"), num(state.releaseMs) / 1000, "seconds"),
        real("Threshold", at("threshold"), num(state.thresholdDb), "decibel"),
      ]);
    case limiterDevice.id:
      return element("Limiter", { ...common, deviceName: "Limiter" }, [
        enabled,
        real("InputGain", at("input"), num(state.gainDb), "decibel"),
        real("Release", at("release"), num(state.releaseMs) / 1000, "seconds"),
        real("Threshold", at("threshold"), num(state.ceilingDb), "decibel"),
      ]);
    default:
      return null;
  }
}

type Role = "effect" | "master" | "regular" | "submix";

/** What a track holds, as the format names it. */
const CONTENT_OF_KIND: Record<string, string> = {
  audio: "audio",
  group: "tracks",
  midi: "notes",
  // A sequencer track's patterns are written as the notes they play.
  sequencer: "notes",
};

const channelId = (track: string) => `channel-${track}`;
const sendVolumeId = (track: string, to: string) =>
  `send-${track}-${to}-volume`;

/** A track and its channel: its devices, volume, pan, mute, solo and sends; a group, its tracks within it. */
function writeTrack(
  track: Track,
  role: Role,
  returns: readonly Pick<Track, "id" | "preFader">[],
  report: string[],
  inner: readonly string[] = []
): string {
  const values: Partial<Record<string, number>> = track.values ?? {};
  const devices = (track.devices ?? []).flatMap((device) => {
    const written = writeDevice(device);
    if (!written) {
      report.push(
        `${track.name}: ${describeDevice(device.device)?.name ?? device.device} left out`
      );
    }
    return written ? [written] : [];
  });
  const sends = returns.filter(
    (to) => (values[sendId(to.id)] ?? SEND_OFF) > SEND_OFF
  );
  let destination: string | undefined;
  if (role !== "master") {
    destination = channelId(track.group ?? "main");
  }
  const channel = element(
    "Channel",
    {
      audioChannels: 2,
      destination,
      id: channelId(track.id),
      role,
      solo: track.soloed ?? false,
    },
    [
      ...(devices.length > 0 ? [element("Devices", {}, devices)] : []),
      bool("Mute", `mute-${track.id}`, track.muted ?? false),
      real(
        "Pan",
        `pan-${track.id}`,
        ((values.pan ?? 0) / PAN_RANGE + 1) / 2,
        "normalized",
        { max: 1, min: 0 }
      ),
      ...(sends.length > 0
        ? [
            element(
              "Sends",
              {},
              sends.map((to) =>
                element(
                  "Send",
                  {
                    destination: channelId(to.id),
                    id: `send-${track.id}-${to.id}`,
                    type: to.preFader ? "pre" : "post",
                  },
                  [
                    real(
                      "Volume",
                      sendVolumeId(track.id, to.id),
                      gainOf(values[sendId(to.id)] ?? SEND_OFF),
                      "linear",
                      { max: 2, min: 0 }
                    ),
                  ]
                )
              )
            ),
          ]
        : []),
      real(
        "Volume",
        `volume-${track.id}`,
        gainOf(values.volume ?? 0),
        "linear",
        { max: 2, min: 0 }
      ),
    ]
  );
  return element(
    "Track",
    {
      color: writtenColor(track.color),
      contentType:
        role === "regular" || role === "submix"
          ? CONTENT_OF_KIND[track.kind ?? "audio"]
          : "audio notes",
      id: `track-${track.id}`,
      loaded: true,
      name: track.name,
    },
    [channel, ...inner]
  );
}

/** What every clip writes, whatever it plays: where it lies, its fades, its loop and whether it plays. */
function clipAttributes(
  item: Item,
  loop: readonly [number, number] | null | undefined
): Attributes {
  return {
    color: writtenColor(item.color),
    contentTimeUnit: "beats",
    duration: item.length,
    enable: item.muted ? false : undefined,
    fadeInTime: item.fadeIn,
    fadeOutTime: item.fadeOut,
    fadeTimeUnit: item.fadeIn || item.fadeOut ? "beats" : undefined,
    loopEnd: loop?.[1],
    loopStart: loop?.[0],
    name: item.name,
    playStart: item.offset ?? 0,
    time: item.start,
  };
}

/** An audio clip: its sound in a warp map from its beats to the sound's seconds, a marker at each end and where its tempo changes. */
function writeAudioClip(
  item: Item,
  source: AudioSource,
  sound: DawprojectSound
): string {
  const beats = lengthOf(source);
  const places = [
    0,
    ...(source.tempi ?? [])
      .map((change) => change.at)
      .filter((at) => at > 0 && at < beats),
    beats,
  ];
  return element("Clip", clipAttributes(item, item.loop), [
    element(
      "Warps",
      {
        contentTimeUnit: "seconds",
        id: `warps-${item.id}`,
        timeUnit: "beats",
      },
      [
        element(
          "Audio",
          {
            channels: sound.channels,
            duration: sound.length,
            id: `audio-${item.id}`,
            sampleRate: sound.rate,
          },
          [element("File", { path: `audio/${sound.file}` })]
        ),
        ...places.map((beat) =>
          element("Warp", {
            contentTime: secondsOf(source, beat),
            time: beat,
          })
        ),
      ]
    ),
  ]);
}

/** A MIDI clip: its notes in beats; it loops its whole source unless it says otherwise. */
function writeMidiClip(item: Item, source: MidiSource): string {
  const loop =
    item.loop === null ? undefined : (item.loop ?? [0, source.length]);
  return element("Clip", clipAttributes(item, loop), [
    element(
      "Notes",
      { id: `notes-${item.id}`, timeUnit: "beats" },
      source.notes
        .filter((note) => !note.muted)
        .map((note) =>
          element("Note", {
            channel: 0,
            duration: note.length,
            key: Number(note.lane),
            rel: note.velocity ?? 1,
            time: note.start,
            vel: note.velocity ?? 1,
          })
        )
    ),
  ]);
}

/** A track's clips the format can hold, what its played lane holds; what it cannot, said. */
function writeClips(
  track: Track,
  data: ArrangementData,
  sounds: ReadonlyMap<string, DawprojectSound>,
  report: string[]
): string[] {
  if (track.takes?.length) {
    report.push(`${track.name}: its takes left out, what it plays kept`);
  }
  const lane = playedLane(track);
  const sources = new Map(
    (data.sources ?? []).map((source) => [source.id, source])
  );
  return (data.clips ?? [])
    .filter((item) => item.lane === lane)
    .flatMap((item) => {
      const name = item.name ?? track.name;
      const source = sources.get(item.source ?? "");
      if (item.parts || !source) {
        report.push(`${name}: a clip of parts joined, left out`);
        return [];
      }
      if (item.reversed) {
        report.push(`${name}: played backwards, written forwards`);
      }
      if (source.kind === "midi") {
        return [writeMidiClip(item, source)];
      }
      const sound = sounds.get(source.id);
      if (!sound) {
        report.push(`${name}: its sound is missing, left out`);
        return [];
      }
      return [writeAudioClip(item, source, sound)];
    });
}

/** A parameter's points as the format targets them: volume and sends in gain, pan from 0 to 1. */
function targetOf(track: string, parameter: string) {
  const to = returnOfSend(parameter);
  if (to) {
    return { id: sendVolumeId(track, to), unit: "linear", value: gainOf };
  }
  if (parameter === "volume") {
    return { id: `volume-${track}`, unit: "linear", value: gainOf };
  }
  if (parameter === "pan") {
    return {
      id: `pan-${track}`,
      unit: "normalized",
      value: (pan: number) => (pan / PAN_RANGE + 1) / 2,
    };
  }
  return null;
}

/** A track's automation of its volume, pan and sends; that of any other parameter, said. */
function writeAutomation(
  track: Track,
  points: readonly Item[],
  report: string[]
): string[] {
  const byParameter = grouped(
    points.filter((point) => point.lane.startsWith(`${track.id}/`)),
    (point) => point.lane.slice(track.id.length + 1)
  );
  return [...byParameter].flatMap(([parameter, list]) => {
    const target = targetOf(track.id, parameter);
    if (!target) {
      const said = `${track.name}: the automation of ${ofDevice(parameter) ? "its devices" : parameter} left out`;
      // Once for every line of its devices.
      if (!report.includes(said)) {
        report.push(said);
      }
      return [];
    }
    return [
      element(
        "Points",
        { id: `points-${track.id}-${parameter}`, unit: target.unit },
        [
          element("Target", { parameter: target.id }),
          ...list
            .toSorted((a, b) => a.start - b.start)
            .map((point) =>
              element("RealPoint", {
                interpolation: "linear",
                time: point.start,
                value: target.value(point.value ?? 0),
              })
            ),
        ]
      ),
    ];
  });
}

/** The tempo and its changes, in beats: a change that ramps to the next is a linear point. */
function writeTempo(data: ArrangementData): string[] {
  const changes = (data.tempi ?? []).filter((change) => change.at > 0);
  if (changes.length === 0) {
    return [];
  }
  return [
    element(
      "TempoAutomation",
      { id: "tempi", timeUnit: "beats", unit: "bpm" },
      [
        element("Target", { parameter: "tempo" }),
        element("RealPoint", {
          interpolation: "hold",
          time: 0,
          value: data.bpm ?? 120,
        }),
        ...changes.map((change) =>
          element("RealPoint", {
            interpolation: change.ramp ? "linear" : "hold",
            time: change.at,
            value: change.bpm,
          })
        ),
      ]
    ),
  ];
}

/** The time signatures after the first, in beats, and the markers. */
function writeMeter(data: ArrangementData): {
  markers: string[];
  signatures: string[];
} {
  const changes = (data.signatures ?? []).filter((change) => change.at > 0);
  const markers = data.markers ?? [];
  return {
    markers:
      markers.length > 0
        ? [
            element(
              "Markers",
              { id: "markers", timeUnit: "beats" },
              markers.map((marker) =>
                element("Marker", { name: marker.name, time: marker.at })
              )
            ),
          ]
        : [],
    signatures:
      changes.length > 0
        ? [
            element(
              "TimeSignatureAutomation",
              { id: "signatures", timeUnit: "beats" },
              [
                element("Target", { parameter: "signature" }),
                ...changes.map((change) =>
                  element("TimeSignaturePoint", {
                    denominator: change.beatUnit,
                    numerator: change.beatsPerBar,
                    time: change.at,
                  })
                ),
              ]
            ),
          ]
        : [],
  };
}

/**
 * The project's `project.xml` and `metadata.xml`, and what they leave out:
 * the tracks in their groups, the returns and the main output, each with its
 * channel; the clips and the automation of every track, the tempo and its
 * changes, the time signatures and the markers, every time in beats.
 * `sounds` names the file of each sound its clips play.
 */
export function writeDawproject(
  data: ArrangementData,
  mainVolume: number,
  sounds: ReadonlyMap<string, DawprojectSound>,
  application = { name: "audio/ui", version: "1" }
): { metadata: string; project: string; report: string[] } {
  const report: string[] = [];
  const returns = data.tracks.filter((track) => track.kind === "return");
  const played = data.tracks.filter(
    (track) => track.kind !== "return" && track.kind !== "main"
  );
  const ids = new Set(played.map((track) => track.id));
  const nested = (track: Track): string =>
    writeTrack(
      track,
      track.kind === "group" ? "submix" : "regular",
      returns,
      report,
      played.filter((each) => each.group === track.id).map(nested)
    );
  // The master channel: the main track's devices, at the main volume.
  const main: Track = {
    devices: data.tracks.find((track) => track.kind === "main")?.devices,
    id: "main",
    name: "Main",
    values: { volume: mainVolume },
  };
  const structure = [
    ...played
      .filter((track) => !(track.group && ids.has(track.group)))
      .map(nested),
    ...returns.map((track) => writeTrack(track, "effect", [], report)),
    writeTrack(main, "master", [], report),
  ];
  const lanes = laned(data.tracks).map((track) =>
    element("Lanes", { id: `lanes-${track.id}`, track: `track-${track.id}` }, [
      element(
        "Clips",
        { id: `clips-${track.id}` },
        writeClips(track, data, sounds, report)
      ),
      ...writeAutomation(track, data.points ?? [], report),
    ])
  );
  if (data.loop?.on) {
    report.push("The loop left out: the format has none");
  }
  const [first] = data.signatures ?? [];
  const meter = writeMeter(data);
  const project = element("Project", { version: "1.0" }, [
    element("Application", application),
    element("Transport", {}, [
      real("Tempo", "tempo", data.bpm ?? 120, "bpm", { max: 999, min: 20 }),
      element("TimeSignature", {
        denominator: first?.beatUnit ?? 4,
        id: "signature",
        numerator: first?.beatsPerBar ?? 4,
      }),
    ]),
    element("Structure", {}, structure),
    element("Arrangement", { id: "arrangement" }, [
      ...writeTempo(data),
      ...meter.signatures,
      element("Lanes", { id: "lanes", timeUnit: "beats" }, lanes),
      ...meter.markers,
    ]),
    element("Scenes"),
  ]);
  return {
    metadata: `${XML_HEAD}\n<MetaData/>\n`,
    project: `${XML_HEAD}\n${project}\n`,
    report,
  };
}

/** A whole `.dawproject` file: the documents, and a 32-bit WAV file of each sound a clip plays, its samples read by `samplesOf` (those it holds, by default). */
export async function exportDawproject(
  data: ArrangementData,
  mainVolume: number,
  samplesOf: (
    source: AudioSource
  ) => Promise<readonly Float32Array[] | null> = (source) =>
    Promise.resolve(source.channels ?? null)
): Promise<{ file: Blob; report: string[] }> {
  const used = new Set((data.clips ?? []).map((item) => item.source));
  const played = (data.sources ?? []).filter(
    (source): source is AudioSource =>
      source.kind === "audio" && used.has(source.id)
  );
  const taken = new Set<string>();
  const files: Record<string, Uint8Array> = {};
  const sounds = new Map<string, DawprojectSound>();
  // One after the other: each file takes a name the next cannot, and one sound read is in memory at a time.
  await played.reduce(async (done, source) => {
    await done;
    const channels = await samplesOf(source);
    if (!channels) {
      return;
    }
    const file = sampleFileName(source.name ?? source.id, "wav", taken);
    taken.add(file);
    const bytes = await (
      await encodeAudio(channels, {
        bitDepth: 32,
        format: "wav",
        sampleRate: source.rate,
      })
    ).arrayBuffer();
    files[`audio/${file}`] = new Uint8Array(bytes);
    sounds.set(source.id, {
      channels: channels.length,
      file,
      length: (channels[0]?.length ?? 0) / source.rate,
      rate: source.rate,
    });
  }, Promise.resolve());
  const { metadata, project, report } = writeDawproject(
    data,
    mainVolume,
    sounds
  );
  const zipped = zipSync({
    "metadata.xml": strToU8(metadata),
    "project.xml": strToU8(project),
    ...files,
  });
  return {
    file: new Blob([zipped.slice()], { type: "application/zip" }),
    report,
  };
}

// Reading -------------------------------------------------------------------

type TimeUnit = "beats" | "seconds";

const kids = (parent: Element, name: string) =>
  [...parent.children].filter((child) => child.tagName === name);
const kid = (parent: Element | undefined, name: string) =>
  parent ? kids(parent, name)[0] : undefined;
const numberAt = (el: Element | undefined, name: string, fallback = 0) => {
  const value = Number(el?.getAttribute(name));
  return el?.hasAttribute(name) && Number.isFinite(value) ? value : fallback;
};
const unitNamed = (written: string | null | undefined): TimeUnit | undefined =>
  written === "beats" || written === "seconds" ? written : undefined;

/** The time unit an element counts in: its own, or its clip's content's, or what it sits in. */
function unitOf(el: Element | null): TimeUnit {
  if (!el) {
    return "beats";
  }
  const own = unitNamed(el.getAttribute("timeUnit"));
  if (own) {
    return own;
  }
  const parent = el.parentElement;
  if (parent?.tagName === "Clip") {
    return (
      unitNamed(parent.getAttribute("contentTimeUnit")) ??
      unitOf(parent.parentElement)
    );
  }
  return unitOf(parent);
}

/** A parameter's value in the unit asked for, from the unit it was written in. */
function valueIn(
  el: Element | undefined,
  wanted: "decibel" | "linear" | "seconds"
): number | undefined {
  if (!el?.hasAttribute("value")) {
    return;
  }
  const value = Number(el.getAttribute("value"));
  const unit = el.getAttribute("unit");
  if (wanted === "decibel" && unit === "linear") {
    return decibelsOf(value);
  }
  if (wanted === "linear" && unit === "decibel") {
    return gainOf(value);
  }
  return value;
}

const TYPE_FROM_DAWPROJECT: Record<string, string> = {
  bell: "peak",
  highPass: "lowcut",
  highShelf: "highshelf",
  lowPass: "highcut",
  lowShelf: "lowshelf",
  notch: "notch",
};

/** A device of ours at its defaults, with what the file says over them. */
function madeDevice(
  device: {
    defaults: () => Record<string, ParameterValue>;
    id: string;
    sanitize: (state: never) => Record<string, ParameterValue>;
  },
  id: string,
  enabled: boolean,
  patch: Record<string, ParameterValue | undefined>
): TrackDevice {
  const state = { ...device.defaults() };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && !Number.isNaN(value)) {
      state[key] = value;
    }
  }
  return {
    device: device.id,
    id,
    ...(enabled ? {} : { on: false }),
    state: device.sanitize(state as never),
  };
}

/** The format's equalizer as ours: its first four bands. */
function readEqualizer(el: Element, track: string, report: string[]) {
  const bands = kids(el, "Band").toSorted(
    (a, b) => numberAt(a, "order") - numberAt(b, "order")
  );
  if (bands.length > EQUALIZER_BANDS.length) {
    report.push(`${track}: an equalizer's bands past the fourth left out`);
  }
  const patch: Record<string, ParameterValue | undefined> = {
    outputDb: valueIn(kid(el, "OutputGain"), "decibel"),
  };
  for (const [at, band] of bands.slice(0, EQUALIZER_BANDS.length).entries()) {
    const ours = EQUALIZER_BANDS[at];
    if (ours) {
      patch[ours.type] =
        TYPE_FROM_DAWPROJECT[band.getAttribute("type") ?? ""] ?? "peak";
      patch[ours.hz] = valueIn(kid(band, "Freq"), "linear");
      patch[ours.db] = valueIn(kid(band, "Gain"), "decibel");
      patch[ours.q] = valueIn(kid(band, "Q"), "linear");
    }
  }
  return patch;
}

/** One of the four devices the format describes, as ours, or null with a line of the report. */
function readDevice(
  el: Element,
  id: string,
  track: string,
  report: string[]
): TrackDevice | null {
  const enabled = kid(el, "Enabled")?.getAttribute("value") !== "false";
  const millis = (name: string) => {
    const value = valueIn(kid(el, name), "seconds");
    return value === undefined ? undefined : value * 1000;
  };
  const decibel = (name: string) => valueIn(kid(el, name), "decibel");
  switch (el.tagName) {
    case "Equalizer":
      return madeDevice(
        equalizerDevice,
        id,
        enabled,
        readEqualizer(el, track, report)
      );
    case "Compressor":
      return madeDevice(compressorDevice, id, enabled, {
        attackMs: millis("Attack"),
        makeupDb: decibel("OutputGain"),
        ratio: valueIn(kid(el, "Ratio"), "linear"),
        releaseMs: millis("Release"),
        thresholdDb: decibel("Threshold"),
      });
    case "NoiseGate":
      return madeDevice(gateDevice, id, enabled, {
        attackMs: millis("Attack"),
        floorDb: decibel("Range"),
        releaseMs: millis("Release"),
        thresholdDb: decibel("Threshold"),
      });
    case "Limiter":
      return madeDevice(limiterDevice, id, enabled, {
        ceilingDb: decibel("Threshold"),
        gainDb: decibel("InputGain"),
        releaseMs: millis("Release"),
      });
    default:
      report.push(
        `${track}: ${el.getAttribute("deviceName") ?? el.tagName} left out`
      );
      return null;
  }
}

/** Whether a track of the format is a group: it holds tracks, or it mixes them. */
const isGroup = (el: Element) =>
  kids(el, "Track").length > 0 ||
  (el.getAttribute("contentType") ?? "").split(" ").includes("tracks") ||
  kid(el, "Channel")?.getAttribute("role") === "submix";

/** What a track of the format holds, as ours names it. */
function kindOf(el: Element, role: string): Track["kind"] {
  if (role === "effect") {
    return "return";
  }
  if (isGroup(el)) {
    return "group";
  }
  const content = (el.getAttribute("contentType") ?? "audio").split(" ");
  return content.includes("notes") && !content.includes("audio")
    ? "midi"
    : "audio";
}

/** A pan's place from -50 to 50, from a value written from 0 to 1 or from -1 to 1. */
const panOf = (raw: number, unit: string | null) =>
  round((unit === "normalized" || !unit ? raw * 2 - 1 : raw) * PAN_RANGE);

/** The tempo map of the file, each tempo held to the next change: beats at a second of the song, and back. */
interface Tempo {
  beatsAt: (seconds: number) => number;
  /** The tempo at the start. */
  bpm: number;
  /** The tempo at a beat. */
  bpmAt: (beat: number) => number;
  secondsAt: (beat: number) => number;
}

/** Every element of the file with an id, which another names it by, and what reading it found. */
interface Reading {
  byId: ReadonlyMap<string, Element>;
  /** Our tracks, by the format's track id. */
  byTrack: Map<string, Track>;
  clips: Item[];
  /** The ids of the volume, pan and send parameters, by what they move: a track's `"<track>/<parameter>"`. */
  lanes: Map<string, { lane: string; pan: boolean }>;
  points: Item[];
  report: string[];
  /** The sounds clips play, by their file's path, and the tempo each was read at. */
  sounds: ReadSound[];
  sources: ClipSource[];
  tempo: Tempo;
}

/** A sound an import reads from the archive: its source's id, its file, and its beats. */
export interface ReadSound {
  id: string;
  name: string;
  path: string;
  tempi?: AudioSource["tempi"];
  tempo: number;
}

/** A time of the file in beats: as it is, or its seconds through the tempo map. */
const beatsOf = (reading: Reading, value: number, unit: TimeUnit) =>
  unit === "beats" ? value : reading.tempo.beatsAt(value);

/** A time inside a clip that starts at the beat `start`, from its start, in beats: seconds through the song's tempo there. */
const beatsInClip = (
  reading: Reading,
  start: number,
  value: number,
  unit: TimeUnit
) =>
  unit === "beats"
    ? value
    : reading.tempo.beatsAt(reading.tempo.secondsAt(start) + value) - start;

/** A place where the tempo changes, in beats and in seconds of the song. */
interface TempoMark {
  beat: number;
  bpm: number;
  ramp: boolean;
  second: number;
}

/** The tempo of the file: its transport's, and its tempo automation as changes, each held to the next. */
function readTempo(project: Element): {
  changes: { at: number; bpm: number; ramp?: boolean }[];
  tempo: Tempo;
} {
  const transport = numberAt(
    kid(kid(project, "Transport"), "Tempo"),
    "value",
    120
  );
  const automation = kid(kid(project, "Arrangement"), "TempoAutomation");
  const unit = automation ? unitOf(automation) : "beats";
  const written = (automation ? kids(automation, "RealPoint") : [])
    .map((point) => ({
      bpm: numberAt(point, "value", transport),
      ramp: point.getAttribute("interpolation") === "linear",
      time: numberAt(point, "time"),
    }))
    .toSorted((a, b) => a.time - b.time);
  const start: TempoMark = { beat: 0, bpm: transport, ramp: false, second: 0 };
  const marks = [start];
  for (const point of written) {
    const last = marks.at(-1) ?? start;
    if (point.time <= 0) {
      // A point at the start is the tempo there.
      start.bpm = point.bpm;
      continue;
    }
    const beat =
      unit === "beats"
        ? point.time
        : last.beat + ((point.time - last.second) * last.bpm) / 60;
    const second =
      unit === "seconds"
        ? point.time
        : last.second + ((point.time - last.beat) * 60) / last.bpm;
    marks.push({ beat, bpm: point.bpm, ramp: point.ramp, second });
  }
  return {
    changes: marks.slice(1).map((mark) => ({
      at: round(mark.beat),
      bpm: mark.bpm,
      ...(mark.ramp ? { ramp: true } : {}),
    })),
    tempo: {
      beatsAt: (seconds) => {
        const mark = marks.findLast((each) => each.second <= seconds) ?? start;
        return mark.beat + ((seconds - mark.second) * mark.bpm) / 60;
      },
      bpm: start.bpm,
      bpmAt: (beat) =>
        (marks.findLast((each) => each.beat <= beat) ?? start).bpm,
      secondsAt: (beat) => {
        const mark = marks.findLast((each) => each.beat <= beat) ?? start;
        return mark.second + ((beat - mark.beat) * 60) / mark.bpm;
      },
    },
  };
}

/** A track of the format as ours, with its channel's devices, volume, pan, mute and solo. */
function readTrack(
  reading: Reading,
  el: Element,
  role: string,
  id: string
): Track {
  const channel = kid(el, "Channel");
  const name = el.getAttribute("name") ?? id;
  const kind = kindOf(el, role);
  const devices = [...(kid(channel, "Devices")?.children ?? [])]
    .map((device, index) =>
      readDevice(device, `${id}-device-${index + 1}`, name, reading.report)
    )
    .filter((device): device is TrackDevice => device !== null);
  if (kind === "midi" && !devices.some((device) => device.instrument)) {
    // A MIDI track that comes with no instrument of ours gets a new MIDI track's.
    devices.unshift(deviceAt(`${id}-instrument`, NEW_INSTRUMENT));
  }
  const volume = valueIn(kid(channel, "Volume"), "linear");
  const pan = kid(channel, "Pan");
  const values: Record<string, number> = {};
  if (volume !== undefined) {
    values.volume = round(decibelsOf(volume));
  }
  if (pan?.hasAttribute("value")) {
    values.pan = panOf(numberAt(pan, "value", 0.5), pan.getAttribute("unit"));
  }
  const color = readColor(el.getAttribute("color"));
  return {
    ...(color ? { color } : {}),
    ...(devices.length > 0 ? { devices } : {}),
    id,
    kind,
    ...(kid(channel, "Mute")?.getAttribute("value") === "true"
      ? { muted: true }
      : {}),
    name,
    ...(channel?.getAttribute("solo") === "true" ? { soloed: true } : {}),
    ...(Object.keys(values).length > 0 ? { values } : {}),
  };
}

/** Every track of the structure, a group's tracks after it, with the group it plays into. */
function flatTracks(
  structure: Element,
  parent?: Element
): { el: Element; parent?: Element }[] {
  return kids(structure, "Track").flatMap((track) => [
    { el: track, parent },
    ...flatTracks(track, track),
  ]);
}

/** The parameters of a channel automation can move, by their ids: its volume and its pan. */
function channelLanes(reading: Reading, channel: Element, track: string) {
  const volume = kid(channel, "Volume")?.getAttribute("id");
  const pan = kid(channel, "Pan")?.getAttribute("id");
  if (volume) {
    reading.lanes.set(volume, { lane: `${track}/volume`, pan: false });
  }
  if (pan) {
    reading.lanes.set(pan, { lane: `${track}/pan`, pan: true });
  }
}

/** A track's sends to the returns they reach, among its values, and their volumes as parameters automation can move. */
function readSends(
  reading: Reading,
  from: Track,
  sends: readonly Element[],
  byChannel: ReadonlyMap<string, Track>
) {
  const values: Record<string, number> = { ...from.values };
  for (const send of sends) {
    const to = byChannel.get(send.getAttribute("destination") ?? "");
    if (to?.kind === "return") {
      // The format says it of each send; here a return takes all it is sent one way, so one sent before the fader makes it so.
      if (send.getAttribute("type") === "pre") {
        Object.assign(to, { preFader: true });
      }
      const volume = kid(send, "Volume");
      values[sendId(to.id)] = round(decibelsOf(valueIn(volume, "linear") ?? 0));
      const id = volume?.getAttribute("id");
      if (id) {
        reading.lanes.set(id, {
          lane: `${from.id}/${sendId(to.id)}`,
          pan: false,
        });
      }
    }
  }
  // In place: the track is the one the structure and the lanes already hold.
  Object.assign(from, { values });
}

/** A track of the structure as ours, in the group it is within, known by the format's id from now on. */
function placedTrack(
  reading: Reading,
  el: Element,
  parent: Element | undefined,
  role: string,
  id: string
): Track {
  const read = readTrack(reading, el, role, id);
  const group = parent
    ? reading.byTrack.get(parent.getAttribute("id") ?? "")?.id
    : undefined;
  const track = group ? { ...read, group } : read;
  reading.byTrack.set(el.getAttribute("id") ?? "", track);
  return track;
}

/** The master channel: the main output's volume, and its devices, the main track's. */
function readMaster(
  reading: Reading,
  el: Element
): { main?: Track; mainVolume: number } {
  const mainVolume = round(
    decibelsOf(valueIn(kid(kid(el, "Channel"), "Volume"), "linear") ?? 1)
  );
  const { devices } = readTrack(reading, el, "master", MAIN_TRACK);
  return devices?.length
    ? {
        main: { devices, id: MAIN_TRACK, kind: "main", name: "Main" },
        mainVolume,
      }
    : { mainVolume };
}

/** The tracks of the structure, the returns after them, their sends, and the main output's volume. */
function readStructure(reading: Reading, structure: Element | undefined) {
  const tracks: Track[] = [];
  const returns: Track[] = [];
  let mainVolume = 0;
  let main: Track | undefined;
  const sendsOf: { from: Track; sends: Element[] }[] = [];
  const byChannel = new Map<string, Track>();
  for (const { el, parent } of structure ? flatTracks(structure) : []) {
    const channel = kid(el, "Channel");
    const role = channel?.getAttribute("role") ?? "regular";
    if (role === "master") {
      ({ main, mainVolume } = readMaster(reading, el));
      continue;
    }
    const list = role === "effect" ? returns : tracks;
    const prefix = role === "effect" ? "return" : "track";
    const track = placedTrack(
      reading,
      el,
      parent,
      role,
      `${prefix}-${list.length + 1}`
    );
    list.push(track);
    if (channel) {
      byChannel.set(channel.getAttribute("id") ?? "", track);
      channelLanes(reading, channel, track.id);
      const sends = kid(channel, "Sends");
      if (sends) {
        sendsOf.push({ from: track, sends: kids(sends, "Send") });
      }
    }
  }
  for (const { from, sends } of sendsOf) {
    readSends(reading, from, sends, byChannel);
  }
  return {
    mainVolume,
    tracks: [...tracks, ...returns, ...(main ? [main] : [])],
  };
}

/** A clip's content, through one level of nested clips: its sound and warp map, or its notes. */
function contentOf(
  clip: Element,
  byId: ReadonlyMap<string, Element>
): {
  audio?: Element;
  notes?: Element;
  playStart: number;
  warps?: Element;
} | null {
  const playStart = numberAt(clip, "playStart");
  // An alias clip plays the content of another, named by its id.
  const shared = byId.get(clip.getAttribute("reference") ?? "");
  if (shared?.tagName === "Notes") {
    return { notes: shared, playStart };
  }
  if (shared?.tagName === "Audio") {
    return { audio: shared, playStart };
  }
  if (shared?.tagName === "Warps") {
    return { audio: kid(shared, "Audio"), playStart, warps: shared };
  }
  const warps = kid(clip, "Warps");
  if (warps) {
    return { audio: kid(warps, "Audio"), playStart, warps };
  }
  const audio = kid(clip, "Audio");
  if (audio) {
    return { audio, playStart };
  }
  const notes = kid(clip, "Notes");
  if (notes) {
    return { notes, playStart };
  }
  const inner = kids(kid(clip, "Clips") ?? clip, "Clip");
  const [only] = inner;
  if (inner.length === 1 && only && numberAt(only, "time") === 0) {
    const nested = contentOf(only, byId);
    return nested
      ? { ...nested, playStart: playStart + nested.playStart }
      : null;
  }
  return null;
}

/** What every clip has, whatever it plays: where it lies in beats, its fades, its colour and whether it plays. */
function clipItem(reading: Reading, el: Element, track: Track): Item {
  const unit = unitOf(el.parentElement);
  const fadeUnit = unitNamed(el.getAttribute("fadeTimeUnit")) ?? unit;
  const start = beatsOf(reading, numberAt(el, "time"), unit);
  const end = beatsOf(
    reading,
    numberAt(el, "time") + numberAt(el, "duration"),
    unit
  );
  // A fade in seconds lasts as many beats as the tempo where it is gives it.
  const fade = (name: string, at: number) => {
    const value = numberAt(el, name);
    return fadeUnit === "beats"
      ? value
      : (value * reading.tempo.bpmAt(at)) / 60;
  };
  const fadeIn = fade("fadeInTime", start);
  const fadeOut = fade("fadeOutTime", end);
  const color = readColor(el.getAttribute("color"));
  return {
    ...(color ? { color } : {}),
    ...(fadeIn > 0 ? { fadeIn: round(fadeIn) } : {}),
    ...(fadeOut > 0 ? { fadeOut: round(fadeOut) } : {}),
    id: `clip-${reading.clips.length + 1}`,
    lane: track.id,
    length: round(end - start),
    ...(el.getAttribute("enable") === "false" ? { muted: true } : {}),
    name: el.getAttribute("name") ?? track.name,
    start: round(start),
  };
}

/** A clip's loop, `[start, end]` in beats of what it plays, from its content's time. */
function loopOf(
  el: Element,
  toBeats: (value: number) => number
): readonly [number, number] | undefined {
  if (!(el.hasAttribute("loopStart") && el.hasAttribute("loopEnd"))) {
    return;
  }
  const loop = [
    round(toBeats(numberAt(el, "loopStart"))),
    round(toBeats(numberAt(el, "loopEnd"))),
  ] as const;
  return loop[1] > loop[0] ? loop : undefined;
}

/** A MIDI clip: its notes a source of their own; without a loop, it plays them once. */
function readMidiClip(
  reading: Reading,
  el: Element,
  item: Item,
  content: { notes: Element; playStart: number }
) {
  const unit = unitOf(content.notes);
  const contentUnit =
    unitNamed(el.getAttribute("contentTimeUnit")) ?? unitOf(el.parentElement);
  const toBeats = (value: number, inUnit: TimeUnit) =>
    beatsInClip(reading, item.start, value, inUnit);
  const notes: Item[] = kids(content.notes, "Note").map((note, index) => ({
    id: `note-${index + 1}`,
    lane: String(numberAt(note, "key", 60)),
    length: round(toBeats(numberAt(note, "duration"), unit)),
    start: round(toBeats(numberAt(note, "time"), unit)),
    velocity: Math.max(SOFTEST, Math.min(1, numberAt(note, "vel", 1))),
  }));
  const offset = round(toBeats(content.playStart, contentUnit));
  const loop = loopOf(el, (value) => toBeats(value, contentUnit));
  // Looped, it lasts as long as its loop; once through, as long as the clip plays it.
  const length = Math.max(
    loop ? loop[1] : offset + item.length,
    ...notes.map((note) => note.start + note.length)
  );
  const source: MidiSource = {
    id: `notes-${reading.sources.length + 1}`,
    kind: "midi",
    length: round(length),
    name: item.name,
    notes,
  };
  reading.sources.push(source);
  const whole = loop?.[0] === 0 && loop[1] === source.length;
  reading.clips.push({
    ...item,
    // A MIDI clip of ours loops its whole source unless told otherwise.
    loop: whole ? undefined : (loop ?? null),
    ...(offset > 0 ? { offset } : {}),
    source: source.id,
  });
}

/**
 * The tempo of a sound from a warp map, its beats `time` and its seconds
 * `content`: a tempo for each stretch between two markers, counted from the
 * sound's own start, so its beats are the clip's. The beat the clip's time 0
 * is in the sound comes with it.
 */
function warpTempo(
  points: readonly { content: number; time: number }[],
  fallback: number
): { shift: number; tempi?: AudioSource["tempi"]; tempo: number } {
  const tempos = points.slice(1).flatMap((point, index) => {
    const before = points[index] as { content: number; time: number };
    const seconds = point.content - before.content;
    return seconds > NEAR
      ? [{ at: before.time, bpm: (60 * (point.time - before.time)) / seconds }]
      : [];
  });
  const [first] = tempos;
  if (!(first && points[0])) {
    return {
      shift: points[0]
        ? points[0].content * (fallback / 60) - points[0].time
        : 0,
      tempo: fallback,
    };
  }
  // The sound's beat at its first marker: its seconds there at the first stretch's tempo.
  const shift = (points[0].content * first.bpm) / 60 - points[0].time;
  const tempi = tempos
    .slice(1)
    .filter(
      (each, index) => Math.abs(each.bpm - (tempos[index]?.bpm ?? 0)) > NEAR
    )
    .map((each) => ({ at: round(each.at + shift), bpm: round(each.bpm) }));
  return {
    shift,
    ...(tempi.length > 0 ? { tempi } : {}),
    tempo: round(first.bpm),
  };
}

const sameTempo = (a: ReadSound, b: Omit<ReadSound, "id" | "name">) =>
  a.path === b.path &&
  Math.abs(a.tempo - b.tempo) < NEAR &&
  JSON.stringify(a.tempi ?? []) === JSON.stringify(b.tempi ?? []);

/** An audio clip: its file a sound of the project, at the tempo its warp map gives it; without one, it plays at its own speed. */
function readAudioClip(
  reading: Reading,
  el: Element,
  item: Item,
  content: { audio?: Element; playStart: number; warps?: Element }
) {
  const path = kid(content.audio, "File")?.getAttribute("path");
  if (!path) {
    reading.report.push(`${item.name}: its audio file is not named, left out`);
    return;
  }
  const warpUnit = content.warps ? unitOf(content.warps) : "beats";
  const contentUnit =
    unitNamed(content.warps?.getAttribute("contentTimeUnit")) ?? "seconds";
  const clipStart = item.start;
  const points = (content.warps ? kids(content.warps, "Warp") : []).map(
    (warp) => ({
      content:
        contentUnit === "seconds"
          ? numberAt(warp, "contentTime")
          : (numberAt(warp, "contentTime") * 60) / reading.tempo.bpm,
      time: beatsInClip(reading, clipStart, numberAt(warp, "time"), warpUnit),
    })
  );
  const { shift, tempi, tempo } = warpTempo(
    points,
    reading.tempo.bpmAt(clipStart)
  );
  const wanted = { path, ...(tempi ? { tempi } : {}), tempo };
  let sound = reading.sounds.find((each) => sameTempo(each, wanted));
  if (!sound) {
    sound = {
      ...wanted,
      id: `sound-${reading.sounds.length + 1}`,
      name: (path.split("/").at(-1) ?? path).replace(EXTENSION, ""),
    };
    reading.sounds.push(sound);
  }
  // Where the clip starts in its sound: its play start, in the clip's beats, from the sound's start.
  const clipUnit =
    unitNamed(el.getAttribute("contentTimeUnit")) ??
    (content.warps ? warpUnit : "seconds");
  const toBeats = (value: number) => {
    if (clipUnit === "beats") {
      return value + shift;
    }
    // In seconds: of the clip's time through a warp map, else of the sound, at its tempo.
    return (
      (content.warps
        ? beatsInClip(reading, clipStart, value, "seconds")
        : (value * tempo) / 60) + shift
    );
  };
  const offset = round(toBeats(content.playStart));
  const loop = loopOf(el, toBeats);
  reading.clips.push({
    ...item,
    ...(loop ? { loop } : {}),
    ...(offset > 0 ? { offset } : {}),
    source: sound.id,
  });
}

function readClip(reading: Reading, el: Element, track: Track) {
  const content = contentOf(el, reading.byId);
  if (!content) {
    reading.report.push(
      `${el.getAttribute("name") ?? track.name}: a clip of a kind that cannot be read, left out`
    );
    return;
  }
  const item = clipItem(reading, el, track);
  if (content.notes) {
    readMidiClip(reading, el, item, {
      notes: content.notes,
      playStart: content.playStart,
    });
  } else {
    readAudioClip(reading, el, item, content);
  }
}

/** An envelope of a track's volume, pan or a send, as points of its lane; one of any other parameter is said. */
function readPoints(reading: Reading, el: Element, track: Track | undefined) {
  const target = kid(el, "Target")?.getAttribute("parameter") ?? "";
  const known = reading.lanes.get(target);
  if (!known) {
    reading.report.push(
      `${track?.name ?? "A track"}: automation of a parameter that has no counterpart, left out`
    );
    return;
  }
  const unit = unitOf(el);
  const valueUnit = el.getAttribute("unit");
  for (const point of kids(el, "RealPoint")) {
    const raw = numberAt(point, "value");
    let value = panOf(raw, valueUnit);
    if (!known.pan) {
      value = round(valueUnit === "decibel" ? raw : decibelsOf(raw));
    }
    reading.points.push({
      id: `point-${reading.points.length + 1}`,
      lane: known.lane,
      length: 0,
      start: round(beatsOf(reading, numberAt(point, "time"), unit)),
      value,
    });
  }
}

/** The lanes of the arrangement, each with the track its clips and envelopes belong to. */
function walkLanes(reading: Reading, el: Element, track: Track | undefined) {
  const owner = reading.byTrack.get(el.getAttribute("track") ?? "") ?? track;
  for (const child of el.children) {
    if (child.tagName === "Clips" && owner) {
      for (const clip of kids(child, "Clip")) {
        readClip(reading, clip, owner);
      }
    } else if (child.tagName === "Points") {
      readPoints(reading, child, owner);
    } else if (child.tagName === "Lanes") {
      walkLanes(reading, child, owner);
    }
  }
}

/** The markers and the time signatures, in beats: the transport's first, at 0. */
function readMeter(reading: Reading, project: Element) {
  const arrangement = kid(project, "Arrangement");
  const markersEl = kid(arrangement, "Markers");
  const markers = (markersEl ? kids(markersEl, "Marker") : []).map(
    (marker, index) => ({
      at: round(
        beatsOf(reading, numberAt(marker, "time"), unitOf(markersEl ?? null))
      ),
      name: marker.getAttribute("name") ?? `Marker ${index + 1}`,
    })
  );
  const transport = kid(kid(project, "Transport"), "TimeSignature");
  const changesEl = kid(arrangement, "TimeSignatureAutomation");
  const signatures = [
    {
      at: 0,
      beatsPerBar: numberAt(transport, "numerator", 4),
      beatUnit: numberAt(transport, "denominator", 4),
    },
    ...(changesEl ? kids(changesEl, "TimeSignaturePoint") : [])
      .map((point) => ({
        at: round(
          beatsOf(reading, numberAt(point, "time"), unitOf(changesEl ?? null))
        ),
        beatsPerBar: numberAt(point, "numerator", 4),
        beatUnit: numberAt(point, "denominator", 4),
      }))
      .filter((change) => change.at > 0),
  ];
  return { markers, signatures };
}

/**
 * A `project.xml`, parsed, read into the data of an arrangement session: its
 * tracks, returns and groups with their channels, its clips and their
 * sources, the automation of volumes, pans and sends, its markers, tempo
 * and time signatures; the main output's volume; the sounds its audio clips
 * play, by the path of their file in the archive; and what was left out.
 */
export function readDawproject(document: Document): {
  data: ArrangementData;
  mainVolume: number;
  report: string[];
  sounds: ReadSound[];
} {
  const project = document.documentElement;
  if (
    project?.tagName !== "Project" ||
    document.getElementsByTagName("parsererror").length > 0
  ) {
    throw new Error("This is not a DAWproject project.");
  }
  const { changes, tempo } = readTempo(project);
  const reading: Reading = {
    byId: new Map(
      [...project.querySelectorAll("[id]")].map((each) => [
        each.getAttribute("id") ?? "",
        each,
      ])
    ),
    byTrack: new Map(),
    clips: [],
    lanes: new Map(),
    points: [],
    report: [],
    sounds: [],
    sources: [],
    tempo,
  };
  const { mainVolume, tracks } = readStructure(
    reading,
    kid(project, "Structure")
  );
  const arrangement = kid(project, "Arrangement");
  if (arrangement) {
    walkLanes(reading, arrangement, undefined);
  }
  const { markers, signatures } = readMeter(reading, project);
  const automated = grouped(reading.points, (point) =>
    point.lane.slice(0, point.lane.indexOf("/"))
  );
  const [first] = signatures;
  const bar = (first.beatsPerBar * 4) / first.beatUnit;
  // As long as what it holds, in whole bars, and 64 bars at least, as a new project is.
  const end = Math.max(
    64 * bar,
    ...reading.clips.map((item) => item.start + item.length),
    ...markers.map((marker) => marker.at),
    ...reading.points.map((point) => point.start)
  );
  return {
    data: {
      bpm: tempo.bpm,
      clips: reading.clips,
      length: Math.ceil(end / bar - NEAR) * bar,
      markers,
      points: reading.points,
      signatures,
      sources: reading.sources,
      ...(changes.length > 0 ? { tempi: changes } : {}),
      tracks: tracks.map((track) => {
        const lanes = [
          ...new Set(
            (automated.get(track.id) ?? []).map((point) =>
              point.lane.slice(track.id.length + 1)
            )
          ),
        ];
        return lanes.length > 0 ? { ...track, automation: lanes } : track;
      }),
    },
    mainVolume,
    report: reading.report,
    sounds: reading.sounds,
  };
}

/**
 * A whole `.dawproject` file read: the arrangement, each sound its clips
 * play decoded on `context`, the main output's volume, and what was left
 * out or is missing. `parse` reads the XML, the browser's own `DOMParser`
 * by default.
 */
export async function importDawproject(
  file: Blob,
  context: BaseAudioContext,
  parse: (xml: string) => Document = (xml) =>
    new DOMParser().parseFromString(xml, "application/xml")
): Promise<{ data: ArrangementData; mainVolume: number; report: string[] }> {
  const entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const project: Uint8Array | undefined = entries["project.xml"];
  if (!project) {
    throw new Error("This archive has no project.xml: it is not a DAWproject.");
  }
  const read = readDawproject(parse(strFromU8(project)));
  const { report } = read;
  const decoded = new Map<string, Float32Array[] | null>();
  await read.sounds.reduce(async (done, sound) => {
    await done;
    if (decoded.has(sound.path)) {
      return;
    }
    const bytes: Uint8Array | undefined = entries[sound.path];
    if (!bytes) {
      report.push(`${sound.name}: its file is not in the archive`);
      decoded.set(sound.path, null);
      return;
    }
    try {
      decoded.set(
        sound.path,
        await decodeAudioChannels(context, bytes.slice().buffer)
      );
    } catch {
      report.push(
        `${sound.name}: its file is a sound this browser cannot read`
      );
      decoded.set(sound.path, null);
    }
  }, Promise.resolve());
  const sounds = read.sounds.flatMap((sound): AudioSource[] => {
    const channels = decoded.get(sound.path);
    return channels
      ? [
          {
            channels,
            id: sound.id,
            kind: "audio",
            name: sound.name,
            rate: context.sampleRate,
            ...(sound.tempi ? { tempi: sound.tempi } : {}),
            tempo: sound.tempo,
          },
        ]
      : [];
  });
  const kept = new Set([
    ...sounds.map((sound) => sound.id),
    ...(read.data.sources ?? []).map((source) => source.id),
  ]);
  return {
    data: {
      ...read.data,
      clips: (read.data.clips ?? []).filter((item) =>
        kept.has(item.source ?? "")
      ),
      sources: [...(read.data.sources ?? []), ...sounds],
    },
    mainVolume: read.mainVolume,
    report,
  };
}

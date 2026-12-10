import type {
  Device,
  DeviceState,
  EngineFactory,
  InstrumentEngine,
  ParameterDescriptor,
} from "@/engine/device";
import { midiToHz } from "@/engine/pitch";
import { electricPianoDevice } from "@/registry/bases/shared/devices/electric-piano/device";
import { createElectricPianoEngine } from "@/registry/bases/shared/devices/electric-piano/engine";
import { organDevice } from "@/registry/bases/shared/devices/organ/device";
import { createOrganEngine } from "@/registry/bases/shared/devices/organ/engine";
import { polySynthDevice } from "@/registry/bases/shared/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/shared/devices/poly-synth/engine";
import { stringMachineDevice } from "@/registry/bases/shared/devices/string-machine/device";
import { createStringMachineEngine } from "@/registry/bases/shared/devices/string-machine/engine";
import { tapeKeysDevice } from "@/registry/bases/shared/devices/tape-keys/device";
import { createTapeKeysEngine } from "@/registry/bases/shared/devices/tape-keys/engine";
import { createPolyphony } from "@/registry/lib/devices/polyphony";

/** A note's parameters, by id: its pitch in hertz, its velocity, and what else the instrument's notes have. */
type Note = Record<string, number>;

/** An instrument of the registry as the keys play it: its name, what its notes are made of, and an engine of it at its defaults. */
interface KeysInstrument {
  create: (ctx: BaseAudioContext) => InstrumentEngine<unknown, Note>;
  name: string;
  note: readonly ParameterDescriptor[];
}

/** Pairs a device with its engine, its notes taken as numbers by id. */
function instrument<const Parameters extends readonly ParameterDescriptor[]>(
  device: Device<Parameters>,
  create: EngineFactory<
    DeviceState<Parameters>,
    InstrumentEngine<DeviceState<Parameters>, never>
  >
): KeysInstrument {
  return {
    create: (ctx) =>
      create(ctx, device.defaults()) as unknown as InstrumentEngine<
        unknown,
        Note
      >,
    name: device.name,
    note: device.note ?? [],
  };
}

/** The instruments of the registry that play chords, which the keys can play through. */
export const KEYS_INSTRUMENTS = {
  "electric-piano": instrument(electricPianoDevice, createElectricPianoEngine),
  organ: instrument(organDevice, createOrganEngine),
  "poly-synth": instrument(polySynthDevice, createPolySynthEngine),
  "string-machine": instrument(stringMachineDevice, createStringMachineEngine),
  "tape-keys": instrument(tapeKeysDevice, createTapeKeysEngine),
} as const;

export type KeysInstrumentId = keyof typeof KEYS_INSTRUMENTS;

/** What the keys play when nothing is chosen. */
export const DEFAULT_KEYS_INSTRUMENT: KeysInstrumentId = "electric-piano";

/** The instruments, the default first, as a bench's choice lists them. */
export const KEYS_INSTRUMENT_CHOICES = [
  DEFAULT_KEYS_INSTRUMENT,
  ...(Object.keys(KEYS_INSTRUMENTS) as KeysInstrumentId[]).filter(
    (id) => id !== DEFAULT_KEYS_INSTRUMENT
  ),
];

/** How many notes it plays at once, unless told: a voice of the instrument each. */
const VOICES = 8;

/** Plays notes on an instrument, at times of the audio clock, each by an id its note off gives again. */
export interface KeysPlayer {
  dispose: () => void;
  noteOff: (id: string, at: number) => void;
  noteOn: (
    note: { pitch: number; velocity: number },
    id: string,
    at: number
  ) => void;
  /** Resolves once its engines are in the graph. */
  ready?: () => Promise<unknown>;
  /** Lets go of every note, as a stop does: one not begun yet as it begins, so it is not heard. */
  release: (at: number) => void;
  /** Gives every voice the instrument's controls, the ones sounding and the next, each moving as its engine ramps it. */
  update: (state: unknown) => void;
}

/**
 * The instrument `id` of the registry with a voice for each note it holds,
 * into `output`: an engine of it per voice at its defaults, `voices` of them
 * (eight unless told), the chords spread over them by the registry's
 * polyphony.
 */
export function createKeysPlayer(
  ctx: BaseAudioContext,
  id: KeysInstrumentId,
  output: AudioNode,
  voices = VOICES
): KeysPlayer {
  const chosen = KEYS_INSTRUMENTS[id];
  const engines = Array.from({ length: voices }, () => {
    const engine = chosen.create(ctx);
    engine.output.connect(output);
    return engine;
  });
  const spread = createPolyphony(engines);
  const defaults = Object.fromEntries(
    chosen.note.map((parameter) => [parameter.id, parameter.default])
  );
  // When each note held starts: an instrument let go before its note starts reads its envelope at a negative time.
  const starts = new Map<string, number>();
  const noteOff = (note: string, at: number) => {
    spread.noteOff(note, Math.max(at, starts.get(note) ?? at));
    starts.delete(note);
  };
  return {
    dispose: () => {
      for (const engine of engines) {
        engine.output.disconnect();
        engine.dispose();
      }
    },
    noteOff,
    noteOn: ({ pitch, velocity }, note, at) => {
      starts.set(note, at);
      spread.noteOn(
        { ...defaults, frequency: midiToHz(pitch), velocity } as Note,
        note,
        at
      );
    },
    ready: () => Promise.all(engines.map((engine) => engine.ready)),
    release: (at) => {
      for (const note of [...starts.keys()]) {
        noteOff(note, at);
      }
    },
    update: (state) => {
      for (const engine of engines) {
        engine.update(state);
      }
    },
  };
}

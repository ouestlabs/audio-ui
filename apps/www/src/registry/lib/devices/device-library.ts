import type {
  Device,
  DeviceState,
  EffectEngine,
  EngineFactory,
  InstrumentEngine,
  ParameterDescriptor,
  ParameterValue,
} from "@/engine/device";
import type { ChainDeviceDescription } from "@/models/chain";
import { autoPanDevice } from "@/registry/bases/devices/auto-pan/device";
import { createAutoPanEngine } from "@/registry/bases/devices/auto-pan/engine";
import { bassEnhancerDevice } from "@/registry/bases/devices/bass-enhancer/device";
import { createBassEnhancerEngine } from "@/registry/bases/devices/bass-enhancer/engine";
import { binauralPannerDevice } from "@/registry/bases/devices/binaural-panner/device";
import { createBinauralPannerEngine } from "@/registry/bases/devices/binaural-panner/engine";
import { channelEqDevice } from "@/registry/bases/devices/channel-eq/device";
import { createChannelEqEngine } from "@/registry/bases/devices/channel-eq/engine";
import { chorusDevice } from "@/registry/bases/devices/chorus/device";
import { createChorusEngine } from "@/registry/bases/devices/chorus/engine";
import { companderDevice } from "@/registry/bases/devices/compander/device";
import { createCompanderEngine } from "@/registry/bases/devices/compander/engine";
import { compressorDevice } from "@/registry/bases/devices/compressor/device";
import { createCompressorEngine } from "@/registry/bases/devices/compressor/engine";
import { deesserDevice } from "@/registry/bases/devices/deesser/device";
import { createDeesserEngine } from "@/registry/bases/devices/deesser/engine";
import { delayDevice } from "@/registry/bases/devices/delay/device";
import { createDelayEngine } from "@/registry/bases/devices/delay/engine";
import { distortionDevice } from "@/registry/bases/devices/distortion/device";
import { createDistortionEngine } from "@/registry/bases/devices/distortion/engine";
import { drumSynthDevice } from "@/registry/bases/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/registry/bases/devices/drum-synth/engine";
import { duckerDevice } from "@/registry/bases/devices/ducker/device";
import { createDuckerEngine } from "@/registry/bases/devices/ducker/engine";
import { electricPianoDevice } from "@/registry/bases/devices/electric-piano/device";
import { createElectricPianoEngine } from "@/registry/bases/devices/electric-piano/engine";
import { equalizerDevice } from "@/registry/bases/devices/equalizer/device";
import { createEqualizerEngine } from "@/registry/bases/devices/equalizer/engine";
import { exciterDevice } from "@/registry/bases/devices/exciter/device";
import { createExciterEngine } from "@/registry/bases/devices/exciter/engine";
import { expanderDevice } from "@/registry/bases/devices/expander/device";
import { createExpanderEngine } from "@/registry/bases/devices/expander/engine";
import { filterDevice } from "@/registry/bases/devices/filter/device";
import { createFilterEngine } from "@/registry/bases/devices/filter/engine";
import { fmSynthDevice } from "@/registry/bases/devices/fm-synth/device";
import { createFmSynthEngine } from "@/registry/bases/devices/fm-synth/engine";
import { frequencyShifterDevice } from "@/registry/bases/devices/frequency-shifter/device";
import { createFrequencyShifterEngine } from "@/registry/bases/devices/frequency-shifter/engine";
import { gateDevice } from "@/registry/bases/devices/gate/device";
import { createGateEngine } from "@/registry/bases/devices/gate/engine";
import { graphicEqDevice } from "@/registry/bases/devices/graphic-eq/device";
import { createGraphicEqEngine } from "@/registry/bases/devices/graphic-eq/engine";
import { guitarDevice } from "@/registry/bases/devices/guitar/device";
import { createGuitarEngine } from "@/registry/bases/devices/guitar/engine";
import { limiterDevice } from "@/registry/bases/devices/limiter/device";
import { createLimiterEngine } from "@/registry/bases/devices/limiter/engine";
import { lofiDevice } from "@/registry/bases/devices/lofi/device";
import { createLofiEngine } from "@/registry/bases/devices/lofi/engine";
import { midSideDevice } from "@/registry/bases/devices/mid-side/device";
import { createMidSideEngine } from "@/registry/bases/devices/mid-side/engine";
import { monoSynthDevice } from "@/registry/bases/devices/mono-synth/device";
import { createMonoSynthEngine } from "@/registry/bases/devices/mono-synth/engine";
import { multibandDevice } from "@/registry/bases/devices/multiband/device";
import { createMultibandEngine } from "@/registry/bases/devices/multiband/engine";
import { organDevice } from "@/registry/bases/devices/organ/device";
import { createOrganEngine } from "@/registry/bases/devices/organ/engine";
import { overdriveDevice } from "@/registry/bases/devices/overdrive/device";
import { createOverdriveEngine } from "@/registry/bases/devices/overdrive/engine";
import { phaserDevice } from "@/registry/bases/devices/phaser/device";
import { createPhaserEngine } from "@/registry/bases/devices/phaser/engine";
import { pocketSynthDevice } from "@/registry/bases/devices/pocket-synth/device";
import { createPocketSynthEngine } from "@/registry/bases/devices/pocket-synth/engine";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/devices/poly-synth/engine";
import { reduxDevice } from "@/registry/bases/devices/redux/device";
import { createReduxEngine } from "@/registry/bases/devices/redux/engine";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/devices/reverb/engine";
import { rotaryDevice } from "@/registry/bases/devices/rotary/device";
import { createRotaryEngine } from "@/registry/bases/devices/rotary/engine";
import { samplerDevice } from "@/registry/bases/devices/sampler/device";
import { createSamplerEngine } from "@/registry/bases/devices/sampler/engine";
import { saturatorDevice } from "@/registry/bases/devices/saturator/device";
import { createSaturatorEngine } from "@/registry/bases/devices/saturator/engine";
import { stringMachineDevice } from "@/registry/bases/devices/string-machine/device";
import { createStringMachineEngine } from "@/registry/bases/devices/string-machine/engine";
import { stutterDevice } from "@/registry/bases/devices/stutter/device";
import { createStutterEngine } from "@/registry/bases/devices/stutter/engine";
import { tapeKeysDevice } from "@/registry/bases/devices/tape-keys/device";
import { createTapeKeysEngine } from "@/registry/bases/devices/tape-keys/engine";
import { tiltEqDevice } from "@/registry/bases/devices/tilt-eq/device";
import { createTiltEqEngine } from "@/registry/bases/devices/tilt-eq/engine";
import { transientDevice } from "@/registry/bases/devices/transient/device";
import { createTransientEngine } from "@/registry/bases/devices/transient/engine";
import { unlimiterDevice } from "@/registry/bases/devices/unlimiter/device";
import { createUnlimiterEngine } from "@/registry/bases/devices/unlimiter/engine";
import { utilityDevice } from "@/registry/bases/devices/utility/device";
import { createUtilityEngine } from "@/registry/bases/devices/utility/engine";
import { vibeDevice } from "@/registry/bases/devices/vibe/device";
import { createVibeEngine } from "@/registry/bases/devices/vibe/engine";
import { wahDevice } from "@/registry/bases/devices/wah/device";
import { createWahEngine } from "@/registry/bases/devices/wah/engine";
import { waveShaperDevice } from "@/registry/bases/devices/wave-shaper/device";
import { createWaveShaperEngine } from "@/registry/bases/devices/wave-shaper/engine";

/** A device's state as a host keeps it: a value for each parameter id. */
export type AnyDeviceState = Readonly<Record<string, ParameterValue>>;

/**
 * Any engine of the library, an effect's or an instrument's, as a host holds
 * them side by side on a track: what both contracts share, an effect's input
 * and key where it has them, an instrument's notes where it has them, its
 * note as the parameters its `note` descriptors name.
 */
export type LibraryEngine = Omit<
  EffectEngine<AnyDeviceState>,
  "input" | "sidechain"
> &
  Partial<Pick<EffectEngine<AnyDeviceState>, "input" | "sidechain">> &
  Partial<
    Pick<
      InstrumentEngine<AnyDeviceState, Record<string, number>>,
      "noteOff" | "noteOn"
    >
  >;

/** A device of the library: its description, how to make its engine, and the shelf it sits on. */
export interface LibraryDevice {
  create: EngineFactory<AnyDeviceState, LibraryEngine>;
  device: Device<readonly ParameterDescriptor[]>;
  /** An instrument whose engine is the whole of it, one note at a time: a host makes one and gives it every note, as it glides from one to the next. */
  mono?: boolean;
  shelf: string;
}

/** Pairs a device with its engine, checked against each other, for a list that holds them all. */
function entry<const Parameters extends readonly ParameterDescriptor[]>(
  device: Device<Parameters>,
  create: EngineFactory<
    DeviceState<Parameters>,
    | EffectEngine<DeviceState<Parameters>>
    | InstrumentEngine<DeviceState<Parameters>, never>
  >,
  shelf: string,
  options: { mono?: boolean } = {}
): LibraryDevice {
  return {
    create: create as unknown as LibraryDevice["create"],
    device: device as unknown as LibraryDevice["device"],
    shelf,
    ...options,
  };
}

/**
 * Every device of the registry, with its engine, by shelf: what a host needs
 * to build a track's chain from the ids a project stores, and what a browser
 * shows. A device's panel is the face it has on its own page.
 */
export const DEVICE_LIBRARY: readonly LibraryDevice[] = [
  // Instruments
  entry(polySynthDevice, createPolySynthEngine, "Instruments"),
  entry(monoSynthDevice, createMonoSynthEngine, "Instruments", { mono: true }),
  entry(electricPianoDevice, createElectricPianoEngine, "Instruments"),
  entry(organDevice, createOrganEngine, "Instruments"),
  entry(stringMachineDevice, createStringMachineEngine, "Instruments"),
  entry(tapeKeysDevice, createTapeKeysEngine, "Instruments"),
  entry(guitarDevice, createGuitarEngine, "Instruments"),
  entry(drumSynthDevice, createDrumSynthEngine, "Instruments", {
    mono: true,
  }),
  entry(fmSynthDevice, createFmSynthEngine, "Instruments"),
  entry(samplerDevice, createSamplerEngine, "Instruments"),
  entry(pocketSynthDevice, createPocketSynthEngine, "Instruments"),
  entry(waveShaperDevice, createWaveShaperEngine, "Instruments"),
  // Dynamics
  entry(compressorDevice, createCompressorEngine, "Dynamics"),
  entry(limiterDevice, createLimiterEngine, "Dynamics"),
  entry(gateDevice, createGateEngine, "Dynamics"),
  entry(expanderDevice, createExpanderEngine, "Dynamics"),
  entry(duckerDevice, createDuckerEngine, "Dynamics"),
  entry(companderDevice, createCompanderEngine, "Dynamics"),
  entry(unlimiterDevice, createUnlimiterEngine, "Dynamics"),
  entry(multibandDevice, createMultibandEngine, "Dynamics"),
  entry(transientDevice, createTransientEngine, "Dynamics"),
  entry(deesserDevice, createDeesserEngine, "Dynamics"),
  // Tone
  entry(equalizerDevice, createEqualizerEngine, "Tone"),
  entry(channelEqDevice, createChannelEqEngine, "Tone"),
  entry(graphicEqDevice, createGraphicEqEngine, "Tone"),
  entry(tiltEqDevice, createTiltEqEngine, "Tone"),
  entry(exciterDevice, createExciterEngine, "Tone"),
  entry(bassEnhancerDevice, createBassEnhancerEngine, "Tone"),
  entry(filterDevice, createFilterEngine, "Tone"),
  // Distortion
  entry(saturatorDevice, createSaturatorEngine, "Distortion"),
  entry(overdriveDevice, createOverdriveEngine, "Distortion"),
  entry(distortionDevice, createDistortionEngine, "Distortion"),
  entry(reduxDevice, createReduxEngine, "Distortion"),
  entry(lofiDevice, createLofiEngine, "Distortion"),
  // Space
  entry(delayDevice, createDelayEngine, "Space"),
  entry(reverbDevice, createReverbEngine, "Space"),
  entry(chorusDevice, createChorusEngine, "Space"),
  // Motion
  entry(phaserDevice, createPhaserEngine, "Motion"),
  entry(autoPanDevice, createAutoPanEngine, "Motion"),
  entry(vibeDevice, createVibeEngine, "Motion"),
  entry(wahDevice, createWahEngine, "Motion"),
  entry(frequencyShifterDevice, createFrequencyShifterEngine, "Motion"),
  entry(rotaryDevice, createRotaryEngine, "Motion"),
  entry(stutterDevice, createStutterEngine, "Motion"),
  // Utility
  entry(utilityDevice, createUtilityEngine, "Utility"),
  entry(midSideDevice, createMidSideEngine, "Utility"),
  entry(binauralPannerDevice, createBinauralPannerEngine, "Utility"),
];

const byId = new Map(DEVICE_LIBRARY.map((item) => [item.device.id, item]));

/** The library's device with the stable id `id`, such as `audioui.compressor`. */
export function libraryDevice(id: string): LibraryDevice | undefined {
  return byId.get(id);
}

/** The library by shelf, in order: what a device browser lists. */
export const DEVICE_SHELVES: readonly {
  devices: readonly LibraryDevice[];
  label: string;
}[] = [...new Set(DEVICE_LIBRARY.map((item) => item.shelf))].map((label) => ({
  devices: DEVICE_LIBRARY.filter((item) => item.shelf === label),
  label,
}));

/** A device of the library as the device chains describe it (`createDeviceChains`): its name, whether it is an instrument, its state at rest, and the state it keeps. */
export function describeDevice(id: string): ChainDeviceDescription | undefined {
  const found = libraryDevice(id);
  return (
    found && {
      defaults: () => found.device.defaults() as AnyDeviceState,
      instrument: found.device.kind === "instrument",
      name: found.device.name,
      sanitize: (state) => found.device.sanitize(state) as AnyDeviceState,
    }
  );
}

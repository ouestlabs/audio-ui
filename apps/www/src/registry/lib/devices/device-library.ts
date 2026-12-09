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
import { autoPanDevice } from "@/registry/bases/shared/devices/auto-pan/device";
import { createAutoPanEngine } from "@/registry/bases/shared/devices/auto-pan/engine";
import { bassEnhancerDevice } from "@/registry/bases/shared/devices/bass-enhancer/device";
import { createBassEnhancerEngine } from "@/registry/bases/shared/devices/bass-enhancer/engine";
import { binauralPannerDevice } from "@/registry/bases/shared/devices/binaural-panner/device";
import { createBinauralPannerEngine } from "@/registry/bases/shared/devices/binaural-panner/engine";
import { channelEqDevice } from "@/registry/bases/shared/devices/channel-eq/device";
import { createChannelEqEngine } from "@/registry/bases/shared/devices/channel-eq/engine";
import { chorusDevice } from "@/registry/bases/shared/devices/chorus/device";
import { createChorusEngine } from "@/registry/bases/shared/devices/chorus/engine";
import { companderDevice } from "@/registry/bases/shared/devices/compander/device";
import { createCompanderEngine } from "@/registry/bases/shared/devices/compander/engine";
import { compressorDevice } from "@/registry/bases/shared/devices/compressor/device";
import { createCompressorEngine } from "@/registry/bases/shared/devices/compressor/engine";
import { deesserDevice } from "@/registry/bases/shared/devices/deesser/device";
import { createDeesserEngine } from "@/registry/bases/shared/devices/deesser/engine";
import { delayDevice } from "@/registry/bases/shared/devices/delay/device";
import { createDelayEngine } from "@/registry/bases/shared/devices/delay/engine";
import { distortionDevice } from "@/registry/bases/shared/devices/distortion/device";
import { createDistortionEngine } from "@/registry/bases/shared/devices/distortion/engine";
import { drumSynthDevice } from "@/registry/bases/shared/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/registry/bases/shared/devices/drum-synth/engine";
import { duckerDevice } from "@/registry/bases/shared/devices/ducker/device";
import { createDuckerEngine } from "@/registry/bases/shared/devices/ducker/engine";
import { electricPianoDevice } from "@/registry/bases/shared/devices/electric-piano/device";
import { createElectricPianoEngine } from "@/registry/bases/shared/devices/electric-piano/engine";
import { equalizerDevice } from "@/registry/bases/shared/devices/equalizer/device";
import { createEqualizerEngine } from "@/registry/bases/shared/devices/equalizer/engine";
import { exciterDevice } from "@/registry/bases/shared/devices/exciter/device";
import { createExciterEngine } from "@/registry/bases/shared/devices/exciter/engine";
import { expanderDevice } from "@/registry/bases/shared/devices/expander/device";
import { createExpanderEngine } from "@/registry/bases/shared/devices/expander/engine";
import { filterDevice } from "@/registry/bases/shared/devices/filter/device";
import { createFilterEngine } from "@/registry/bases/shared/devices/filter/engine";
import { fmSynthDevice } from "@/registry/bases/shared/devices/fm-synth/device";
import { createFmSynthEngine } from "@/registry/bases/shared/devices/fm-synth/engine";
import { frequencyShifterDevice } from "@/registry/bases/shared/devices/frequency-shifter/device";
import { createFrequencyShifterEngine } from "@/registry/bases/shared/devices/frequency-shifter/engine";
import { gateDevice } from "@/registry/bases/shared/devices/gate/device";
import { createGateEngine } from "@/registry/bases/shared/devices/gate/engine";
import { graphicEqDevice } from "@/registry/bases/shared/devices/graphic-eq/device";
import { createGraphicEqEngine } from "@/registry/bases/shared/devices/graphic-eq/engine";
import { guitarDevice } from "@/registry/bases/shared/devices/guitar/device";
import { createGuitarEngine } from "@/registry/bases/shared/devices/guitar/engine";
import { limiterDevice } from "@/registry/bases/shared/devices/limiter/device";
import { createLimiterEngine } from "@/registry/bases/shared/devices/limiter/engine";
import { lofiDevice } from "@/registry/bases/shared/devices/lofi/device";
import { createLofiEngine } from "@/registry/bases/shared/devices/lofi/engine";
import { midSideDevice } from "@/registry/bases/shared/devices/mid-side/device";
import { createMidSideEngine } from "@/registry/bases/shared/devices/mid-side/engine";
import { monoSynthDevice } from "@/registry/bases/shared/devices/mono-synth/device";
import { createMonoSynthEngine } from "@/registry/bases/shared/devices/mono-synth/engine";
import { multibandDevice } from "@/registry/bases/shared/devices/multiband/device";
import { createMultibandEngine } from "@/registry/bases/shared/devices/multiband/engine";
import { organDevice } from "@/registry/bases/shared/devices/organ/device";
import { createOrganEngine } from "@/registry/bases/shared/devices/organ/engine";
import { overdriveDevice } from "@/registry/bases/shared/devices/overdrive/device";
import { createOverdriveEngine } from "@/registry/bases/shared/devices/overdrive/engine";
import { phaserDevice } from "@/registry/bases/shared/devices/phaser/device";
import { createPhaserEngine } from "@/registry/bases/shared/devices/phaser/engine";
import { pocketSynthDevice } from "@/registry/bases/shared/devices/pocket-synth/device";
import { createPocketSynthEngine } from "@/registry/bases/shared/devices/pocket-synth/engine";
import { polySynthDevice } from "@/registry/bases/shared/devices/poly-synth/device";
import { createPolySynthEngine } from "@/registry/bases/shared/devices/poly-synth/engine";
import { reduxDevice } from "@/registry/bases/shared/devices/redux/device";
import { createReduxEngine } from "@/registry/bases/shared/devices/redux/engine";
import { reverbDevice } from "@/registry/bases/shared/devices/reverb/device";
import { createReverbEngine } from "@/registry/bases/shared/devices/reverb/engine";
import { rotaryDevice } from "@/registry/bases/shared/devices/rotary/device";
import { createRotaryEngine } from "@/registry/bases/shared/devices/rotary/engine";
import { samplerDevice } from "@/registry/bases/shared/devices/sampler/device";
import { createSamplerEngine } from "@/registry/bases/shared/devices/sampler/engine";
import { saturatorDevice } from "@/registry/bases/shared/devices/saturator/device";
import { createSaturatorEngine } from "@/registry/bases/shared/devices/saturator/engine";
import { stringMachineDevice } from "@/registry/bases/shared/devices/string-machine/device";
import { createStringMachineEngine } from "@/registry/bases/shared/devices/string-machine/engine";
import { stutterDevice } from "@/registry/bases/shared/devices/stutter/device";
import { createStutterEngine } from "@/registry/bases/shared/devices/stutter/engine";
import { tapeKeysDevice } from "@/registry/bases/shared/devices/tape-keys/device";
import { createTapeKeysEngine } from "@/registry/bases/shared/devices/tape-keys/engine";
import { tiltEqDevice } from "@/registry/bases/shared/devices/tilt-eq/device";
import { createTiltEqEngine } from "@/registry/bases/shared/devices/tilt-eq/engine";
import { transientDevice } from "@/registry/bases/shared/devices/transient/device";
import { createTransientEngine } from "@/registry/bases/shared/devices/transient/engine";
import { unlimiterDevice } from "@/registry/bases/shared/devices/unlimiter/device";
import { createUnlimiterEngine } from "@/registry/bases/shared/devices/unlimiter/engine";
import { utilityDevice } from "@/registry/bases/shared/devices/utility/device";
import { createUtilityEngine } from "@/registry/bases/shared/devices/utility/engine";
import { vibeDevice } from "@/registry/bases/shared/devices/vibe/device";
import { createVibeEngine } from "@/registry/bases/shared/devices/vibe/engine";
import { wahDevice } from "@/registry/bases/shared/devices/wah/device";
import { createWahEngine } from "@/registry/bases/shared/devices/wah/engine";
import { waveShaperDevice } from "@/registry/bases/shared/devices/wave-shaper/device";
import { createWaveShaperEngine } from "@/registry/bases/shared/devices/wave-shaper/engine";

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

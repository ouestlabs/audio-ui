import type {
  Device,
  DeviceState,
  EffectEngine,
  EngineFactory,
  InstrumentEngine,
  ParameterDescriptor,
  ParameterValue,
} from "@/lib/engine/device";
import type { ChainDeviceDescription } from "@/lib/models/chain";
import { autoPanDevice } from "@/components/audio-ui/devices/auto-pan/device";
import { createAutoPanEngine } from "@/components/audio-ui/devices/auto-pan/engine";
import { bassEnhancerDevice } from "@/components/audio-ui/devices/bass-enhancer/device";
import { createBassEnhancerEngine } from "@/components/audio-ui/devices/bass-enhancer/engine";
import { binauralPannerDevice } from "@/components/audio-ui/devices/binaural-panner/device";
import { createBinauralPannerEngine } from "@/components/audio-ui/devices/binaural-panner/engine";
import { channelEqDevice } from "@/components/audio-ui/devices/channel-eq/device";
import { createChannelEqEngine } from "@/components/audio-ui/devices/channel-eq/engine";
import { chorusDevice } from "@/components/audio-ui/devices/chorus/device";
import { createChorusEngine } from "@/components/audio-ui/devices/chorus/engine";
import { companderDevice } from "@/components/audio-ui/devices/compander/device";
import { createCompanderEngine } from "@/components/audio-ui/devices/compander/engine";
import { compressorDevice } from "@/components/audio-ui/devices/compressor/device";
import { createCompressorEngine } from "@/components/audio-ui/devices/compressor/engine";
import { deesserDevice } from "@/components/audio-ui/devices/deesser/device";
import { createDeesserEngine } from "@/components/audio-ui/devices/deesser/engine";
import { delayDevice } from "@/components/audio-ui/devices/delay/device";
import { createDelayEngine } from "@/components/audio-ui/devices/delay/engine";
import { distortionDevice } from "@/components/audio-ui/devices/distortion/device";
import { createDistortionEngine } from "@/components/audio-ui/devices/distortion/engine";
import { drumSynthDevice } from "@/components/audio-ui/devices/drum-synth/device";
import { createDrumSynthEngine } from "@/components/audio-ui/devices/drum-synth/engine";
import { duckerDevice } from "@/components/audio-ui/devices/ducker/device";
import { createDuckerEngine } from "@/components/audio-ui/devices/ducker/engine";
import { electricPianoDevice } from "@/components/audio-ui/devices/electric-piano/device";
import { createElectricPianoEngine } from "@/components/audio-ui/devices/electric-piano/engine";
import { equalizerDevice } from "@/components/audio-ui/devices/equalizer/device";
import { createEqualizerEngine } from "@/components/audio-ui/devices/equalizer/engine";
import { exciterDevice } from "@/components/audio-ui/devices/exciter/device";
import { createExciterEngine } from "@/components/audio-ui/devices/exciter/engine";
import { expanderDevice } from "@/components/audio-ui/devices/expander/device";
import { createExpanderEngine } from "@/components/audio-ui/devices/expander/engine";
import { filterDevice } from "@/components/audio-ui/devices/filter/device";
import { createFilterEngine } from "@/components/audio-ui/devices/filter/engine";
import { fmSynthDevice } from "@/components/audio-ui/devices/fm-synth/device";
import { createFmSynthEngine } from "@/components/audio-ui/devices/fm-synth/engine";
import { frequencyShifterDevice } from "@/components/audio-ui/devices/frequency-shifter/device";
import { createFrequencyShifterEngine } from "@/components/audio-ui/devices/frequency-shifter/engine";
import { gateDevice } from "@/components/audio-ui/devices/gate/device";
import { createGateEngine } from "@/components/audio-ui/devices/gate/engine";
import { graphicEqDevice } from "@/components/audio-ui/devices/graphic-eq/device";
import { createGraphicEqEngine } from "@/components/audio-ui/devices/graphic-eq/engine";
import { guitarDevice } from "@/components/audio-ui/devices/guitar/device";
import { createGuitarEngine } from "@/components/audio-ui/devices/guitar/engine";
import { limiterDevice } from "@/components/audio-ui/devices/limiter/device";
import { createLimiterEngine } from "@/components/audio-ui/devices/limiter/engine";
import { lofiDevice } from "@/components/audio-ui/devices/lofi/device";
import { createLofiEngine } from "@/components/audio-ui/devices/lofi/engine";
import { midSideDevice } from "@/components/audio-ui/devices/mid-side/device";
import { createMidSideEngine } from "@/components/audio-ui/devices/mid-side/engine";
import { monoSynthDevice } from "@/components/audio-ui/devices/mono-synth/device";
import { createMonoSynthEngine } from "@/components/audio-ui/devices/mono-synth/engine";
import { multibandDevice } from "@/components/audio-ui/devices/multiband/device";
import { createMultibandEngine } from "@/components/audio-ui/devices/multiband/engine";
import { organDevice } from "@/components/audio-ui/devices/organ/device";
import { createOrganEngine } from "@/components/audio-ui/devices/organ/engine";
import { overdriveDevice } from "@/components/audio-ui/devices/overdrive/device";
import { createOverdriveEngine } from "@/components/audio-ui/devices/overdrive/engine";
import { phaserDevice } from "@/components/audio-ui/devices/phaser/device";
import { createPhaserEngine } from "@/components/audio-ui/devices/phaser/engine";
import { pocketSynthDevice } from "@/components/audio-ui/devices/pocket-synth/device";
import { createPocketSynthEngine } from "@/components/audio-ui/devices/pocket-synth/engine";
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { createPolySynthEngine } from "@/components/audio-ui/devices/poly-synth/engine";
import { reduxDevice } from "@/components/audio-ui/devices/redux/device";
import { createReduxEngine } from "@/components/audio-ui/devices/redux/engine";
import { reverbDevice } from "@/components/audio-ui/devices/reverb/device";
import { createReverbEngine } from "@/components/audio-ui/devices/reverb/engine";
import { rotaryDevice } from "@/components/audio-ui/devices/rotary/device";
import { createRotaryEngine } from "@/components/audio-ui/devices/rotary/engine";
import { samplerDevice } from "@/components/audio-ui/devices/sampler/device";
import { createSamplerEngine } from "@/components/audio-ui/devices/sampler/engine";
import { saturatorDevice } from "@/components/audio-ui/devices/saturator/device";
import { createSaturatorEngine } from "@/components/audio-ui/devices/saturator/engine";
import { stringMachineDevice } from "@/components/audio-ui/devices/string-machine/device";
import { createStringMachineEngine } from "@/components/audio-ui/devices/string-machine/engine";
import { stutterDevice } from "@/components/audio-ui/devices/stutter/device";
import { createStutterEngine } from "@/components/audio-ui/devices/stutter/engine";
import { tapeKeysDevice } from "@/components/audio-ui/devices/tape-keys/device";
import { createTapeKeysEngine } from "@/components/audio-ui/devices/tape-keys/engine";
import { tiltEqDevice } from "@/components/audio-ui/devices/tilt-eq/device";
import { createTiltEqEngine } from "@/components/audio-ui/devices/tilt-eq/engine";
import { transientDevice } from "@/components/audio-ui/devices/transient/device";
import { createTransientEngine } from "@/components/audio-ui/devices/transient/engine";
import { unlimiterDevice } from "@/components/audio-ui/devices/unlimiter/device";
import { createUnlimiterEngine } from "@/components/audio-ui/devices/unlimiter/engine";
import { utilityDevice } from "@/components/audio-ui/devices/utility/device";
import { createUtilityEngine } from "@/components/audio-ui/devices/utility/engine";
import { vibeDevice } from "@/components/audio-ui/devices/vibe/device";
import { createVibeEngine } from "@/components/audio-ui/devices/vibe/engine";
import { wahDevice } from "@/components/audio-ui/devices/wah/device";
import { createWahEngine } from "@/components/audio-ui/devices/wah/engine";
import { waveShaperDevice } from "@/components/audio-ui/devices/wave-shaper/device";
import { createWaveShaperEngine } from "@/components/audio-ui/devices/wave-shaper/engine";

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
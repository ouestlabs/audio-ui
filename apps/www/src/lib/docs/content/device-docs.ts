import { autoPanDevice } from "@/registry/bases/devices/auto-pan/device";
import { bassEnhancerDevice } from "@/registry/bases/devices/bass-enhancer/device";
import { binauralPannerDevice } from "@/registry/bases/devices/binaural-panner/device";
import { channelEqDevice } from "@/registry/bases/devices/channel-eq/device";
import { chorusDevice } from "@/registry/bases/devices/chorus/device";
import { companderDevice } from "@/registry/bases/devices/compander/device";
import { compressorDevice } from "@/registry/bases/devices/compressor/device";
import { deesserDevice } from "@/registry/bases/devices/deesser/device";
import { delayDevice } from "@/registry/bases/devices/delay/device";
import { distortionDevice } from "@/registry/bases/devices/distortion/device";
import { drumSynthDevice } from "@/registry/bases/devices/drum-synth/device";
import { duckerDevice } from "@/registry/bases/devices/ducker/device";
import { electricPianoDevice } from "@/registry/bases/devices/electric-piano/device";
import { equalizerDevice } from "@/registry/bases/devices/equalizer/device";
import { exciterDevice } from "@/registry/bases/devices/exciter/device";
import { expanderDevice } from "@/registry/bases/devices/expander/device";
import { filterDevice } from "@/registry/bases/devices/filter/device";
import { fmSynthDevice } from "@/registry/bases/devices/fm-synth/device";
import { frequencyShifterDevice } from "@/registry/bases/devices/frequency-shifter/device";
import { gateDevice } from "@/registry/bases/devices/gate/device";
import { graphicEqDevice } from "@/registry/bases/devices/graphic-eq/device";
import { guitarDevice } from "@/registry/bases/devices/guitar/device";
import { limiterDevice } from "@/registry/bases/devices/limiter/device";
import { lofiDevice } from "@/registry/bases/devices/lofi/device";
import { midSideDevice } from "@/registry/bases/devices/mid-side/device";
import { monoSynthDevice } from "@/registry/bases/devices/mono-synth/device";
import { multibandDevice } from "@/registry/bases/devices/multiband/device";
import { organDevice } from "@/registry/bases/devices/organ/device";
import { overdriveDevice } from "@/registry/bases/devices/overdrive/device";
import { phaserDevice } from "@/registry/bases/devices/phaser/device";
import { pocketSynthDevice } from "@/registry/bases/devices/pocket-synth/device";
import { polySynthDevice } from "@/registry/bases/devices/poly-synth/device";
import { reduxDevice } from "@/registry/bases/devices/redux/device";
import { reverbDevice } from "@/registry/bases/devices/reverb/device";
import { rotaryDevice } from "@/registry/bases/devices/rotary/device";
import { samplerDevice } from "@/registry/bases/devices/sampler/device";
import { saturatorDevice } from "@/registry/bases/devices/saturator/device";
import { stringMachineDevice } from "@/registry/bases/devices/string-machine/device";
import { stutterDevice } from "@/registry/bases/devices/stutter/device";
import { tapeKeysDevice } from "@/registry/bases/devices/tape-keys/device";
import { tiltEqDevice } from "@/registry/bases/devices/tilt-eq/device";
import { transientDevice } from "@/registry/bases/devices/transient/device";
import { unlimiterDevice } from "@/registry/bases/devices/unlimiter/device";
import { utilityDevice } from "@/registry/bases/devices/utility/device";
import { vibeDevice } from "@/registry/bases/devices/vibe/device";
import { wahDevice } from "@/registry/bases/devices/wah/device";
import { waveShaperDevice } from "@/registry/bases/devices/wave-shaper/device";

/** The devices the docs describe, by the slug of their page. */
export const DEVICE_DOCS = {
  "auto-pan": autoPanDevice,
  "channel-eq": channelEqDevice,
  unlimiter: unlimiterDevice,
  compander: companderDevice,
  ducker: duckerDevice,
  expander: expanderDevice,
  "binaural-panner": binauralPannerDevice,
  stutter: stutterDevice,
  rotary: rotaryDevice,
  "bass-enhancer": bassEnhancerDevice,
  exciter: exciterDevice,
  "frequency-shifter": frequencyShifterDevice,
  wah: wahDevice,
  "graphic-eq": graphicEqDevice,
  "tilt-eq": tiltEqDevice,
  chorus: chorusDevice,
  compressor: compressorDevice,
  deesser: deesserDevice,
  delay: delayDevice,
  distortion: distortionDevice,
  equalizer: equalizerDevice,
  filter: filterDevice,
  gate: gateDevice,
  limiter: limiterDevice,
  "mid-side": midSideDevice,
  multiband: multibandDevice,
  overdrive: overdriveDevice,
  phaser: phaserDevice,
  "pocket-synth": pocketSynthDevice,
  "poly-synth": polySynthDevice,
  "electric-piano": electricPianoDevice,
  "fm-synth": fmSynthDevice,
  "mono-synth": monoSynthDevice,
  organ: organDevice,
  "string-machine": stringMachineDevice,
  "tape-keys": tapeKeysDevice,
  guitar: guitarDevice,
  "drum-synth": drumSynthDevice,
  sampler: samplerDevice,
  redux: reduxDevice,
  lofi: lofiDevice,
  reverb: reverbDevice,
  saturator: saturatorDevice,
  transient: transientDevice,
  utility: utilityDevice,
  vibe: vibeDevice,
  "wave-shaper": waveShaperDevice,
} as const;

export type DeviceDocName = keyof typeof DEVICE_DOCS;

export interface ControlRow {
  default: string;
  id: string;
  label: string;
  /** What it takes: a range with its unit, the options, or on and off. */
  range: string;
}

/** What a switch that every effect has does, so a page only writes it when it differs. */
export const ENABLED_TEXT =
  "Turns the device on. Off, the signal passes through unchanged.";

/** The controls of a device, as the device itself describes them: the docs cannot drift from the ranges and defaults in the code. */
export function deviceControlRows(name: DeviceDocName): ControlRow[] {
  const device = DEVICE_DOCS[name];
  return device.describe().parameters.map((parameter) => {
    // In English, as the page is: in the browser's locale, the numbers would differ from the server's and the page would not hydrate. A reading in a table has no trailing zero: "-70 dB", not "-70.0 dB".
    const format = (value: number | string | boolean) =>
      device
        .format(parameter.id as never, value, "en")
        .replace(/\.0(?!\d)/g, "");
    let range = "On or off";
    if (parameter.type === "string") {
      range = (parameter.options ?? [])
        .map((option) => option.label)
        .join(", ");
    } else if (
      parameter.type === "number" &&
      parameter.min !== undefined &&
      parameter.max !== undefined
    ) {
      range = `${format(parameter.min)} to ${format(parameter.max)}`;
    }
    return {
      default: format(parameter.default),
      id: parameter.id,
      label: parameter.label,
      range,
    };
  });
}

const DEVICE_CONTROLS_REGEX =
  /<DeviceControls\s+device="([^"]+)"\s*>([\s\S]*?)<\/DeviceControls>/g;
const CONTROL_REGEX = /<Control\s+id="([^"]+)"\s*>([\s\S]*?)<\/Control>/g;

/** The same table in Markdown, for the pages served as plain text. */
export function expandDeviceControls(content: string) {
  return content.replace(DEVICE_CONTROLS_REGEX, (match, name, body) => {
    if (!(name in DEVICE_DOCS)) {
      return match;
    }
    const texts = new Map<string, string>();
    for (const [, id, text] of body.matchAll(CONTROL_REGEX)) {
      texts.set(id, text.trim().replaceAll("\n", " "));
    }
    const rows = deviceControlRows(name as DeviceDocName).map(
      (row) =>
        `| ${row.label} | ${row.range} | ${row.default} | ${
          texts.get(row.id) ?? (row.id === "enabled" ? ENABLED_TEXT : "")
        } |`
    );
    return [
      "| Control | Range | Default | What it does |",
      "| --- | --- | --- | --- |",
      ...rows,
    ].join("\n");
  });
}

import WaveformRoot from "@/registry/bases/audio-ui/elements/svelte/WaveformRoot.svelte";
import { Waveform as WaveformPrimitive } from "@/registry/primitives/waveform/svelte/index";

/**
 * The styled waveform in Svelte: the headless parts, composed by their
 * author, in a root that gives each the React waveform's classes and paints
 * the sound on the GPU as the React one does, unless given another `paint`.
 */
export const Waveform = { ...WaveformPrimitive, Root: WaveformRoot };

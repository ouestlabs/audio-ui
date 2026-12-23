/**
 * The audio.js processors the registry's devices are built on, in one place:
 * a device's description takes its models, curves and offline processors
 * from here, so a project depends on the engine rather than on each atom.
 * They are the atoms' own, re-exported under the names the devices use, a file
 * for each family: a device takes the one it runs.
 */

export { highshelf, lowshelf, magnitude } from "./biquad";
export { compandStream } from "./compander";
export { compressor, compressorGain } from "./compressor";
export { fet, opto, varimu, vca } from "./compressor-models";
export { deesser } from "./deesser";
export { distortion } from "./distortion";
export { expander, expanderGain, upwardExpanderGain } from "./expander";
export { diodeLadder, korg35, moogLadder, oberheim } from "./filters";
export { limiterLatency } from "./limiter";
export { dattorro, fdn, freeverb, schroeder, spring } from "./reverbs";
export { unlimit, unlimitDeficitGain, unlimitGain } from "./unlimiter";

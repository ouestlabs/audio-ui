import { DEMO_SAMPLE_FILES, demoSample } from "@/lib/demo-samples";
import type { ChoiceParameter } from "@/lib/engine/device";

/** The script of the one sound, with no tracks. */
const ALONE = `audio('${DEMO_SAMPLE_FILES.chime}')`;

/** The script of two sounds mixed, a `const` each: the waveform draws them in a row each, by its name. */
const MIXED = `const Chime = audio('${DEMO_SAMPLE_FILES.chime}')
const Handpan = audio('${DEMO_SAMPLE_FILES.handpan}')`;

/** The script the bench starts from: two sounds with `several`, one without. */
export const scriptOf = (several: boolean) => (several ? MIXED : ALONE);

/** The files the script opens by name: audio.js's own samples, made in code. */
export const sourcesOf = () => ({
  [DEMO_SAMPLE_FILES.chime]: demoSample("chime"),
  [DEMO_SAMPLE_FILES.handpan]: demoSample("handpan"),
});

/** The values of one of the editor's settings, the default first, as the bench reads a choice. */
export const valuesOf = ({ default: first, options }: ChoiceParameter) => [
  first,
  ...options.map(({ value }) => value).filter((value) => value !== first),
];

/** The choices of one of the editor's settings as the bench's controls show them, the default first. */
export const choicesOf = (parameter: ChoiceParameter) =>
  valuesOf(parameter).map((value) => ({
    label:
      parameter.options.find((option) => option.value === value)?.label ??
      value,
    value,
  }));

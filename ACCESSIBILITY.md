# Accessibility

Audio controls are often drawn by hand and work with a mouse alone. audio/ui is made so that a knob, a fader or a timeline also works with a keyboard and a screen reader, in React, Vue, Svelte and plain HTML.

audio/ui has not had a formal audit against WCAG, so we claim no level of conformance. A barrier is a bug: please [report it](#report-a-barrier).

## What the components do

- **Keyboard.** The controls take the focus and the arrow keys. The page of each primitive lists its keys, such as [the knob's](https://www.audio-ui.dev/docs/components/base/knob).
- **Roles and values.** A value you set is a slider, most often a native range input. A meter has the role of a meter. Both say their value as text, with its unit when you give one: "-6 dB", not "50 percent".
- **Moving displays.** Meters, tuners and playheads are not announced as they move, so a screen reader is not flooded.
- **Motion.** The knob, the fader, the XY pad and the transport drop their transitions when the system asks for reduced motion.

## What is left to you

The components are copied into your project, and some of it is yours to do:

- Name each control with `aria-label` or its Label part. Only you know that a knob is the cutoff.
- Write the unit in the value, with `formatValue` or `getAriaValueText`.
- Keep a visible focus and enough contrast when you style a headless primitive or change the colors.

The [`audio-ui` skill](skills/audio-ui) gives the same rules to coding agents.

## How it is checked

The tests of the primitives run the same scenarios in the four frameworks on every pull request, and cover roles, names, values and keys. The checklist of a pull request asks to try a change to the interface with the keyboard. Neither replaces a person who uses a screen reader every day.

## Known limits

- In React, a value set by a screen reader or by voice control is dropped on the timeline, the waveform, the plot and the velocities of the sequencer. The arrow keys work. Followed in [#1073](https://github.com/ouestlabs/audio-ui/issues/1073).
- A waveform, a spectrum or a stereo field is a picture. Its handles and its position are read, the shape of the sound is not.
- The components have no styles of their own for forced colors, such as the contrast themes of Windows.

## Report a barrier

[Open a bug report](https://github.com/ouestlabs/audio-ui/issues/new?template=bug_report.yml) and say:

- the component, and the framework you use it in
- what you tried to do, and what happened
- your browser, your system and your assistive technology

With no GitHub account, write to [contact.ouest.labs@gmail.com](mailto:contact.ouest.labs@gmail.com).

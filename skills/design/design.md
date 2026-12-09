# Designing the interface

The headless primitives draw nothing. Whatever the project uses (Tailwind, CSS modules, plain CSS, no shadcn at all), the look is written by you. This is the process that keeps it from drifting into a generic one.

## 1. Choose a direction and say it

Before writing CSS, state one sentence: *"Direction: retro hardware, enamel panel, machined metal caps, one amber lamp."* Then every decision follows from it.

| User asks for | Direction | Kit |
| --- | --- | --- |
| Retro, vintage, analog, skeuomorphic, hardware, synth | Retro | `styles/retro.css` (a dark faceplate), taste in [hardware.md](./hardware.md) |
| A cream or silver hardware panel: drum machine, tape deck, sampler | Retro, light | `styles/tape.css` (with `styles/materials.css`), taste in [hardware.md](./hardware.md) |
| A large-format studio console channel: strip, desk, colored caps by section | Console | `styles/solidstate.css` (with `styles/materials.css`) |
| A mix-bus or buss compressor: brushed charcoal, big VU, backlit buttons | Rack | `styles/gunmetal.css` (with `styles/materials.css`) |
| A leveling limiter or opto leveling amplifier, in black or in silver with a blue plate | Rack | `styles/blacky.css`, `styles/bluey.css` or `styles/opto.css` (with `styles/materials.css`) |
| A black-face rack unit: limiter, compressor, preamp | Rack | `styles/blackface.css` (with `styles/materials.css`), `Vu` for the needle |
| A vintage tube compressor, warm grey with a cream VU | Tube | `styles/tube.css` (with `styles/materials.css`) |
| A glossy commercial software plugin window | Plugin | `styles/plugin.css` (with `styles/materials.css`) |
| Minimal, clean, editorial, quiet, light, Swiss | Minimal | `styles/minimal.css` |
| Modern, dark, pro, DAW, dense, flat | Modern | `styles/modern.css` |
| A mastering, analysis or metering panel: meters, a waveform, a spectrum, a loudness readout | Modern | `styles/modern.css` (with the analysis parts of the `audio-ui` skill's `components.md`) |
| Another look: a named era, an instrument, a material (modular, hi-fi, brutalist, Y2K, paper) | Compose it: [taste.md](./taste.md) and `styles/materials.css` |
| Nothing | Pick from the product: instrument or effect, retro; tool or player, minimal; workstation, modern | |
| Their own design system | Keep it. Use only `styles/base.css` for structure and style the parts with their tokens | |

Two directions in one panel is the most common failure. A hybrid needs a reason ("a flat workstation with one retro compressor panel"), and each panel stays pure.

## 2. Start from the kit, never from memory

1. Copy `styles/base.css` (the structure of every part; in TypeScript, add `declare module "*.css";` to a `.d.ts` so the CSS imports compile) and one skin into the project (`styles/materials.css` too for every skin but `retro`, `minimal`, `modern` and `brutalist`, and for a direction of your own).
2. Copy the markup of `Panel` from [directions.md](./directions.md): it is one code block, so take only the parts you need (a plugin with five knobs, a plot and two meters needs `KnobControl`, `SpectrumControl` and `Meter`). Its class names are the contract with the CSS, and its part tree is the verified one.
3. Change the skin's tokens (colors, sizes) before changing its rules.

A display-only app (a tuner, a readout, a scope) uses none of the knob, fader or meter markup: take the tokens and the type of a skin and draw the display yourself, keeping its contrast, focus and motion rules. The kit names only real parts, props, `data-*` attributes and CSS variables, and a test renders it in CI. When a part, prop or attribute is not in the kit or the component's docs page, do not invent it.

## 3. What every direction shares

- **One accent.** One signal color for value, selection and the active state. A second hue only for danger (clipping).
- **Type is a tool.** Labels small, uppercase, tracked; values in tabular numbers (`font-variant-numeric: tabular-nums`) so they do not jitter while dragging.
- **State is drawn.** `data-dragging`, `data-selected`, `data-active`, `data-clipping`, `data-disabled`, `:focus-visible` (rule `design-feedback-by-state`).
- **Hit areas.** A thumb drawn at 12px is still grabbed at 24px or more: widen with a pseudo-element, not with the drawing.
- **Contrast.** Value text and focus rings at 4.5:1 and 3:1 against what they sit on. Dim ink is for secondary labels only. Skeuomorphic depth never carries meaning alone: pair it with color or a mark.
- **Motion.** 60 to 120ms on a hit, on the properties that change, no bounce. Honor `prefers-reduced-motion`.
- **Scale.** Size with `rem` (--knob-size), so the panel scales with the user's text size, and never below 40px for a touch target.

## 4. The part gotchas

- Parts set inline `position`, `bottom`, `left`, `translate` and `rotate`. Do not fight them with classes; style around them (rule `design-structure-before-skin`).
- `Knob.Mark` goes inside `Knob.Control`: `.knob-mark` fills its nearest positioned ancestor, and the Root also holds the label and the value, so marks placed there land off the dial.
- `Knob.Thumb` rotates itself: a pointer drawn as its `::after` rotates with the value.
- `Meter.Indicator` is a full-height bar scaled to the level: anything painted on it squeezes with it. Put the zones on `Meter.Channel` (rule `design-meter-zones`).
- The Root's child of a `Meter` is a function of its channel count that returns the channels; the sized flex container is `Meter.Root`.
- A decorative element (screw, lamp, legend line) gets `aria-hidden="true"` and `pointer-events: none`.
- Registry components (`@audio-ui/knob`...) take `size`, `marks` and `orientation` before classes; the kit is for the headless parts.

## 5. Look before you finish

Open the page. Drag each control, tab to each one, check the focus ring, strike a pad, push a meter into clipping, and view it at a narrow width. A direction that only looks right in a screenshot is not done.

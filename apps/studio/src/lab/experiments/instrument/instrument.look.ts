import { RESPONSE_AXES } from "@/lib/instrument-controls";

/** The look of the instrument's bench beyond what its controls are: the classes its Vue and its web views share with React's, and the few words of its bar. */

/** A key of the computer, as the bar shows the ones that move a value: left out where the bar is too narrow for them, the keys still moving it. */
export const KBD_CLASS =
  "rounded-xs border px-1 font-mono text-[0.625rem] text-muted-foreground @max-[50rem]/bar:hidden";

/** The keys' look beyond the keyboard's own: the letter of the computer's key that plays one, at its foot, in the key's ink, and in the ink of the held colour while it is held. */
export const COMPUTER_KEY_CLASS =
  "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1.5 after:text-center after:font-medium after:text-[0.625rem] after:content-[attr(data-computer-key)] after:text-[color-mix(in_oklab,var(--piano-key-black)_55%,transparent)] data-[color=black]:after:text-[color-mix(in_oklab,var(--piano-key-white)_75%,transparent)] data-[selected]:data-[color]:after:text-primary-foreground";

/** The synth's name in the bar, its preset's under it, the two as tall as the fields beside them, so the bar keeps to one row. */
export const DEVICE_NAME_CLASS =
  "flex shrink-0 flex-col font-medium text-sm leading-4";

/** The bar's one row: the instrument's name, then the octave, the velocity and Hold, the last of them folded into the ⋯ popover while the row has no room for them (`bindFold`). */
export const BAR_ROW_CLASS = "flex min-w-0 items-center gap-4";

/** The octave, the velocity and Hold: what the bar folds, from the last. */
export const BAR_ITEMS = 3;

/** An item of the bar, as wide as it is, in the row or in the ⋯ popover. */
export const BAR_ITEM_CLASS = "flex shrink-0 items-center gap-1.5";

/** What the ⋯ button of the bar is called, and its popover. */
export const MORE_LABEL = "More controls";

/** The ⋯ popover of the bar, what its row has no room for in a column, in Vue and on the web as React's ui draws a popover. */
export const FOLDED_CLASS =
  "origin-(--transform-origin) flex max-h-(--available-height) max-w-(--available-width) flex-col items-start gap-3 overflow-y-auto overscroll-contain rounded-lg bg-popover p-2.5 text-popover-foreground text-sm shadow-md outline-none ring-1 ring-foreground/5 transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none dark:ring-foreground/10";

/** The instrument's name in the bar as the button that opens the menu of the five, as tall as the line it sits on, its caret after it. */
export const INSTRUMENT_TRIGGER_CLASS =
  "-mx-1 inline-flex w-fit items-center gap-0.5 rounded-sm px-1 font-medium text-sm leading-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-muted";

/** The caret after the instrument's name, pointing down to the menu. */
export const INSTRUMENT_CARET_CLASS = "size-3 rotate-90 text-muted-foreground";

/** The menu of the five instruments, in Vue and on the web as React's ui draws it. */
export const INSTRUMENT_MENU_CLASS =
  "origin-(--transform-origin) dark isolate min-w-40 overflow-y-auto overscroll-contain rounded-lg border-0 bg-popover/70 p-1 text-popover-foreground text-sm shadow-md outline-none ring-1 ring-foreground/10 backdrop-blur-2xl backdrop-saturate-150 transition-[opacity,scale] duration-150 ease-out data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none";

/** An instrument in the menu, its check at its end while it plays. */
export const INSTRUMENT_ITEM_CLASS =
  "relative flex w-full cursor-default select-none items-center gap-1.5 rounded-md px-1.5 py-1 pe-8 text-sm outline-none data-highlighted:bg-foreground/10";

/** The check of the instrument playing, at its item's end. */
export const INSTRUMENT_CHECK_CLASS =
  "absolute inset-e-2 flex size-4 items-center justify-center";

/** The preset's name under the instrument's, in the muted ink. */
export const PRESET_NAME_CLASS =
  "font-normal text-muted-foreground text-xs leading-4";

/** The star after the preset's name once a control moved since it was loaded: what it tells a pointer, and what a screen reader reads in its place. */
export const EDITED_MARK = {
  spoken: ", edited",
  text: "*",
  title: "Edited since it was loaded",
} as const;

/** The pad's height on the plot: the part above 0 dB, where the resonance's peak goes. */
export const FILTER_PAD_HEIGHT = `${(RESPONSE_AXES.maxY / (RESPONSE_AXES.maxY - RESPONSE_AXES.minY)) * 100}%`;

/** The panel's room, served first: as tall as its sections, the keyboard taking what is left; scrolled only where the keyboard at its shortest leaves too little. */
export const PANEL_AREA_CLASS = "flex min-h-0 flex-auto flex-col overflow-auto";

/** The panel, flat to the bench's edges: its sections side by side, wrapping where the bench is narrow, a hairline between them, their rows filling its room. A value is written in the muted ink, without the readout's badge. */
export const PANEL_CLASS =
  "flex flex-1 flex-wrap content-stretch gap-px bg-border [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none";

/** A section of the panel: its title, then its controls spread across it, as wide as its share of them (a `flex-grow` of their count). */
export const GROUP_CLASS =
  "flex min-w-fit basis-0 flex-col gap-2 bg-background px-4 py-2.5";

/** A section's title, as a device's face writes it, after its glyph. */
export const GROUP_TITLE_CLASS =
  "flex items-center gap-1 font-medium text-[10px] text-muted-foreground uppercase leading-none tracking-wider";

/** A section's glyph, a little taller than its title, the title as tall as the others. */
export const TITLE_GLYPH_CLASS = "-my-px size-3 shrink-0";

/** A section's controls, spread across it, their names on one line, in the middle of its height. */
export const GROUP_ROW_CLASS = "my-auto flex items-start justify-around gap-2";

/** The filter's pad over its response, in place of the cutoff's and the resonance's knobs: as tall as a knob with its name over it, its values under it as a knob's are; at least two knobs wide, it takes the room its section has. */
export const FILTER_CONTROL_CLASS = "flex min-w-44 flex-1 flex-col gap-1";

/** The response's frame: a pad's quiet surface, ringed and lifted as a knob is, the pad's thumb free to go past its edge, and the pad's focus ring around all of it. */
export const RESPONSE_FRAME_CLASS =
  "relative h-16 rounded-xl bg-muted/40 shadow-xs ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** What the response's plot wears, in every framework: its curve and the area under it in the controls' ink, over the grid's lines, 0 dB stronger, clipped to the frame's corners; the curve leaves through the floor rather than running along it, where the plot holds what falls below. */
export const RESPONSE_CLASSES = {
  area: "fill-primary/15 stroke-none",
  curve:
    "fill-none stroke-[1.5px] stroke-primary [clip-path:inset(0_0_1px)] [stroke-linecap:round] [stroke-linejoin:round]",
  grid: "[&_[data-part=line]]:stroke-foreground/10 [&_[data-part=line][data-zero]]:stroke-foreground/30",
  root: "pointer-events-none size-full overflow-hidden rounded-[inherit]",
} as const;

/** The pad over the response, the part above 0 dB: its own surface clear, with no grid, no crosshair and no ring of its own (the frame shows its focus), so the response shows through whole; its thumb drawn past its edge at a resonance of 0. */
export const FILTER_PAD_CLASS =
  "absolute inset-x-0 top-0 *:h-full [&_[data-slot=xypad-control]]:h-full [&_[data-slot=xypad-control]]:overflow-visible [&_[data-slot=xypad-control]]:bg-transparent! [&_[data-slot=xypad-control]]:ring-0! [&_[data-slot=xypad-crosshair]]:hidden [&_[data-slot=xypad-grid]]:hidden [&_[data-slot=xypad-thumb]]:outline-none";

/** The pad's values under it, as a knob's: each with its name, the cutoff's at its left, the resonance's at its right. */
export const FILTER_VALUES_CLASS =
  "flex justify-between gap-2 px-1 pt-0.5 font-medium text-[10px] text-muted-foreground tabular-nums leading-none";

/** The envelope beside its knobs, as the filter's pad is: as tall as a knob with its name over it, at least two knobs wide, ringed and lifted as a knob is, its focus ring around it; no hover and no crosshair of its own, a point being added nowhere, its handles close to its edges, and no label over a point, the knobs beside it showing the values as they move. */
export const ENVELOPE_CLASS =
  "h-16 min-w-44 flex-1 cursor-default p-2 shadow-xs ring-1 ring-foreground/10 hover:bg-muted/40 active:ring-1 active:ring-foreground/10 [&_[data-slot=envelope-point-value]]:hidden!";

/** The envelope's grid: none, its shape alone. */
export const NO_GRID = {};

/** A toggle of the panel, a button the height of a knob's dial in its middle. */
export const TOGGLE_CONTROL_CLASS = "my-2";

/** A fader of the panel, its name over it, narrower than a knob's room: the organ's drawbars side by side. */
export const FADER_COLUMN_CLASS = "flex min-w-8 flex-col items-center gap-1";

/** A fader of the panel, as tall as a knob with its value, its travel short of the ends by half its thumb, so the thumb stays in its room. */
export const FADER_CLASS =
  "py-2.5 data-[orientation=vertical]:h-16 [--fader-min-height:0px]";

/** The keyboard, under the panel: what the panel leaves, from 5rem to 14rem tall. */
export const KEYBOARD_CLASS = "max-h-56 shrink-0 grow-1000 basis-20 border-t";

/** The keyboard flat in the bench, to its edges, as the piano roll's keys are: no frame, no ring of its own (a key shows its focus). */
export const DOCKED_PIANO_CLASS =
  "h-full rounded-none border-0 bg-transparent ring-0 hover:ring-0 active:ring-0 has-focus-visible:ring-0";

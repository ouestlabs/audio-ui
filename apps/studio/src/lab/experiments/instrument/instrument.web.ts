import "@ui-sdk/web/menu";
import "@ui-sdk/web/popover";
import "@ui-sdk/web/toggle";
import { glyphs } from "@audio-ui/icons";
import { iconElement } from "@audio-ui/icons/dom";
import "@/components/audio-ui/envelope/web";
import "@/components/audio-ui/fader/web";
import "@/components/audio-ui/knob/web";
import "@/components/audio-ui/meter/web";
import "@/components/audio-ui/piano/web";
import "@/components/audio-ui/plot/web";
import "@/components/audio-ui/xypad/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import {
  BAR_ITEM_CLASS,
  BAR_ROW_CLASS,
  COMPUTER_KEY_CLASS,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  DEVICE_NAME_CLASS,
  DOCKED_PIANO_CLASS,
  EDITED_MARK,
  ENVELOPE_CLASS,
  FADER_CLASS,
  FADER_COLUMN_CLASS,
  FILTER_CONTROL_CLASS,
  FILTER_PAD_CLASS,
  FILTER_PAD_HEIGHT,
  FILTER_VALUES_CLASS,
  type FilterPad,
  FOLDED_CLASS,
  filterResponse,
  followInstrument,
  GROUP_CLASS,
  GROUP_ROW_CLASS,
  GROUP_TITLE_CLASS,
  INSTRUMENT_CARET_CLASS,
  INSTRUMENT_CHECK_CLASS,
  INSTRUMENT_ITEM_CLASS,
  INSTRUMENT_MENU_CLASS,
  INSTRUMENT_TRIGGER_CLASS,
  INSTRUMENTS,
  KBD_CLASS,
  KEYBOARD_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  MORE_LABEL,
  movesOf,
  OUTPUT_METER,
  PANEL_AREA_CLASS,
  PANEL_CLASS,
  type Playing,
  PRESET_NAME_CLASS,
  RESPONSE_AXES,
  RESPONSE_CLASSES,
  RESPONSE_FRAME_CLASS,
  RESPONSE_GRID,
  type Section,
  type Synth,
  type Synths,
  sectionsOf,
  shortLabel,
  TITLE_GLYPH_CLASS,
  TOGGLE_CONTROL_CLASS,
  VOLUME_CLASS,
  VOLUME_COLUMN_CLASS,
} from "@/lab/experiments/instrument/instrument.model";
import { cn } from "@/lib/utils";
import type { DeviceEnvelope } from "@/models/device/envelope";
import type { Parameter } from "@/models/parameter";
import type { Levels } from "@/models/signal/levels";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindFold, FOLD_HEAD, FOLD_ITEM } from "@/models/view/fold";
import {
  bindEnvelope,
  bindParameter,
  bindToggle,
  bindTrigger,
  bindXY,
} from "@/models/web";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/** A control's name over it, as a knob's, without what starts every name of its section. */
function nameOf(parameter: Parameter, section: Section) {
  const label = tag("span", CONTROL_LABEL_CLASS, [
    shortLabel(parameter.label, section.prefix),
  ]);
  label.setAttribute("aria-hidden", "true");
  label.title = parameter.label;
  return label;
}

/** A button of ui-sdk's toggle: `ui-toggle` around it, with the look of the React Toggle. */
function toggleButton(
  children: (Node | string)[],
  look: Parameters<typeof toggleVariants>[0]
) {
  const button = tag("button", cn(toggleVariants(look)), children);
  button.setAttribute("type", "button");
  return tag("ui-toggle", "", [button]);
}

/** The menu of the five instruments, in a `ui-menu` opened by the instrument's name: `choose` hears the one chosen. */
function instrumentMenu(choose: (id: string) => void) {
  const name = document.createTextNode("");
  const opener = tag("button", INSTRUMENT_TRIGGER_CLASS, [
    name,
    iconElement(glyphs.chevron, { className: INSTRUMENT_CARET_CLASS }),
  ]);
  opener.setAttribute("type", "button");
  const group = tag(
    "ui-menu-radio-group",
    "",
    INSTRUMENTS.map(({ device, id }) => {
      const check = tag("ui-menu-item-indicator", INSTRUMENT_CHECK_CLASS, [
        iconElement(glyphs.check),
      ]);
      const item = tag("ui-menu-radio-item", INSTRUMENT_ITEM_CLASS, [
        device.name,
        check,
      ]);
      item.setAttribute("value", id);
      item.setAttribute("close-on-select", "");
      return item;
    })
  );
  group.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    choose(String((event as CustomEvent<{ value: unknown }>).detail.value));
  });
  const content = tag("ui-menu-content", INSTRUMENT_MENU_CLASS, [group]);
  const menu = tag("ui-menu", "flex", [
    tag("ui-menu-trigger", "flex", [opener]),
    content,
  ]);
  menu.setAttribute("data-agent-hidden", "");
  return {
    menu,
    show: (label: string, playing: { id: string; name: string }) => {
      name.data = playing.name;
      opener.setAttribute("aria-label", `${label}: ${playing.name}`);
      content.setAttribute("aria-label", label);
      Object.assign(group, { value: playing.id });
    },
  };
}

/**
 * The instrument's bar as custom elements, as in React: the instrument's
 * name, a `ui-menu` of the five, its preset's under it, starred once a control
 * moved since it was loaded, the octave and the velocity of the computer's
 * keys in `ui-number-input`s, each with the letters that move it, and Hold in
 * a `ui-toggle`, on one row, the last of them moved into a `ui-popover` its ⋯
 * button opens while the row has no room for them. Returns its elements, and
 * how to take it away.
 */
export function mountInstrumentBarElements(
  into: Element,
  {
    hold,
    instrument,
    octave,
    synths,
    velocity,
  }: Omit<Playing, "keys"> & { synths: Synths }
) {
  const unbind: (() => void)[] = [];
  const menu = instrumentMenu((wanted) => {
    instrument.set(wanted, { reason: "menu", source: "user" });
  });
  // The preset's name, a star after it once a control moved since it was loaded, the instrument playing's.
  const preset = tag("span", PRESET_NAME_CLASS);
  unbind.push(
    followInstrument(instrument, synths, (playing) => {
      menu.show(instrument.label, playing);
      const showPreset = () => {
        const mark = tag("span", "", [EDITED_MARK.text]);
        mark.setAttribute("aria-hidden", "true");
        mark.title = EDITED_MARK.title;
        preset.replaceChildren(
          playing.presets.get(),
          ...(playing.presets.edited()
            ? [mark, tag("span", "sr-only", [EDITED_MARK.spoken])]
            : [])
        );
      };
      showPreset();
      return playing.presets.subscribe(showPreset);
    })
  );
  const hints = new Map<Parameter, HTMLElement[]>();
  const field = (parameter: Parameter) => {
    const input = parameterField(parameter.label);
    unbind.push(bindParameter(input, parameter, "field"));
    const kbds = [tag("kbd", KBD_CLASS), tag("kbd", KBD_CLASS)];
    hints.set(parameter, kbds);
    return tag("div", BAR_ITEM_CLASS, [tag("div", "w-32", [input]), ...kbds]);
  };
  const toggle = toggleButton([iconElement(glyphs.sustain), "Hold"], {
    variant: "outline",
  });
  unbind.push(bindToggle(toggle, hold));
  // The toggle's element draws no box of its own: the row measures the one around it.
  const items = [
    field(octave),
    field(velocity),
    tag("div", BAR_ITEM_CLASS, [toggle]),
  ];
  for (const [index, item] of items.entries()) {
    item.setAttribute(FOLD_ITEM, String(index));
  }
  const head = tag("span", DEVICE_NAME_CLASS, [menu.menu, preset]);
  head.setAttribute(FOLD_HEAD, "");
  // The ⋯ button, and the popover it opens with what the row has no room for.
  const opener = tag(
    "button",
    buttonVariants({ size: "icon", variant: "outline" }),
    [iconElement(glyphs.more)]
  );
  opener.setAttribute("type", "button");
  opener.setAttribute("aria-label", MORE_LABEL);
  const folded = tag("ui-popover-content", FOLDED_CLASS);
  folded.setAttribute("align", "end");
  folded.setAttribute("aria-label", MORE_LABEL);
  const more = tag("ui-popover", "flex", [
    tag("ui-popover-trigger", "flex", [opener]),
    folded,
  ]);
  more.setAttribute("data-agent-hidden", "");
  const bar = tag("div", BAR_ROW_CLASS, [head, ...items]);
  into.append(bar);
  // The first `kept` in the row, the others in the popover, the ⋯ button there only while it holds some.
  const place = (kept: number) => {
    folded.replaceChildren(...items.slice(kept));
    bar.append(...items.slice(0, kept));
    if (kept < items.length) {
      bar.append(more);
    } else {
      more.remove();
    }
  };
  unbind.push(bindFold(bar, items.length, place));

  // The letters of the computer's keys that move the octave and the velocity, as the page's keyboard writes them.
  const write = (layout?: ReadonlyMap<string, string>) => {
    const moves = movesOf(layout);
    for (const [parameter, letters] of [
      [octave, moves.octave],
      [velocity, moves.velocity],
    ] as const) {
      for (const [index, hint] of (hints.get(parameter) ?? []).entries()) {
        hint.textContent = letters[index] ?? "";
      }
    }
  };
  write();
  keyboardLayout().then(write);

  return {
    elements: { toggle },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      bar.remove();
    },
  };
}

/**
 * The instrument as custom elements, as in React: its panel, its controls in
 * its sections, each titled, the poly synth's cutoff and resonance on an
 * `audio-ui-xypad` over an `audio-ui-plot` of its response, the organ's
 * drawbars on `audio-ui-fader`s, a toggle in a `ui-toggle`, the others as
 * `audio-ui-knob`s, a choice's with a detent per option, an
 * `audio-ui-meter` of the output beside the volume's, and
 * `audio-ui-piano` under it, the keys the computer's keys play marked with
 * their letter; the computer's keys play it over the page. Returns its
 * elements, and how to take it away.
 */
export function mountInstrumentElements(
  into: Element,
  {
    keys,
    levels,
    octave,
    synth,
    velocity,
  }: Pick<Playing, "keys" | "octave" | "velocity"> & {
    levels: Levels;
    synth: Synth;
  }
) {
  let layout: ReadonlyMap<string, string> | undefined;
  const unbind: (() => void)[] = [];
  const { history } = synth;

  const control = (
    parameter: Parameter,
    section: Section,
    className = CONTROL_CLASS
  ) => {
    const label = nameOf(parameter, section);
    if (parameter.descriptor.kind === "toggle") {
      // A toggle on a button, its name over it.
      const button = toggleButton([iconElement(glyphs.power)], {
        size: "sm",
        variant: "outline",
      });
      button.firstElementChild?.classList.add(TOGGLE_CONTROL_CLASS);
      button.firstElementChild?.setAttribute("aria-label", parameter.label);
      unbind.push(bindToggle(button, parameter));
      return tag("div", className, [label, button]);
    }
    const knob = tag("audio-ui-knob", KNOB_CLASS);
    knob.setAttribute("aria-label", parameter.label);
    knob.setAttribute("editable", "");
    knob.setAttribute("size", "sm");
    knob.setAttribute("value-label", "always");
    // A number by its value, a choice by its detents.
    unbind.push(
      bindParameter(
        knob,
        parameter,
        parameter.descriptor.kind === "choice" ? "travel" : "control"
      )
    );
    return tag("div", className, [label, knob]);
  };
  // The filter's pad over its response: the curve and the values follow both.
  const filterControl = ({ cutoff, resonance }: FilterPad) => {
    const plot = tag("audio-ui-plot", RESPONSE_CLASSES.root);
    for (const [name, value] of Object.entries({
      "aria-hidden": "true",
      "data-agent-hidden": "",
      "max-x": String(RESPONSE_AXES.maxX),
      "max-y": String(RESPONSE_AXES.maxY),
      "min-x": String(RESPONSE_AXES.minX),
      "min-y": String(RESPONSE_AXES.minY),
      "scale-x": JSON.stringify(RESPONSE_AXES.scaleX),
    })) {
      plot.setAttribute(name, value);
    }
    const grid = tag("audio-ui-plot-grid", RESPONSE_CLASSES.grid);
    grid.setAttribute("x", JSON.stringify(RESPONSE_GRID.x));
    grid.setAttribute("y", JSON.stringify(RESPONSE_GRID.y));
    const area = tag("audio-ui-plot-curve", RESPONSE_CLASSES.area);
    area.setAttribute("fill-to", String(RESPONSE_AXES.minY));
    const curve = tag("audio-ui-plot-curve", RESPONSE_CLASSES.curve);
    for (const each of [area, curve]) {
      each.setAttribute("samples", "192");
    }
    plot.append(grid, area, curve);
    const pad = tag("audio-ui-xypad", "");
    pad.setAttribute("aria-label", `${cutoff.label} and ${resonance.label}`);
    pad.setAttribute("value-display", "hidden");
    const padArea = tag("div", FILTER_PAD_CLASS, [pad]);
    padArea.style.height = FILTER_PAD_HEIGHT;
    const cutoffValue = document.createTextNode("");
    const resonanceValue = document.createTextNode("");
    const values = tag("div", FILTER_VALUES_CLASS, [
      tag("span", "", [cutoffValue]),
      tag("span", "", [resonanceValue]),
    ]);
    values.setAttribute("aria-hidden", "true");
    const show = () => {
      const fn = filterResponse(Number(cutoff.get()), Number(resonance.get()));
      Object.assign(area, { fn });
      Object.assign(curve, { fn });
      cutoffValue.data = `${cutoff.label} ${cutoff.display()}`;
      resonanceValue.data = `${resonance.label} ${resonance.display()}`;
    };
    show();
    unbind.push(
      bindXY(pad, cutoff, resonance, history),
      cutoff.subscribe(show),
      resonance.subscribe(show)
    );
    return tag("div", FILTER_CONTROL_CLASS, [
      tag("div", RESPONSE_FRAME_CLASS, [plot, padArea]),
      values,
    ]);
  };
  // The envelope drawn before its knobs, with no grid: a person moves its points, its parameters follow.
  const envelopeControl = (envelope: DeviceEnvelope) => {
    const element = tag("audio-ui-envelope", ENVELOPE_CLASS);
    element.style.backgroundImage = "none";
    unbind.push(bindEnvelope(element, envelope, history));
    return element;
  };
  // The volume's knob with the output's meter beside its dial, drawn from the levels' source.
  const volumeControl = (volume: Parameter, section: Section) => {
    const meter = tag("audio-ui-meter", METER_CLASS) as HTMLElement & {
      source?: Levels["source"];
    };
    for (const [name, value] of Object.entries({
      "aria-label": levels.label,
      "data-agent-hidden": "",
      max: String(OUTPUT_METER.max),
      min: String(OUTPUT_METER.min),
      scale: OUTPUT_METER.scale,
      size: "sm",
      "warn-threshold": String(OUTPUT_METER.warnThreshold),
    })) {
      meter.setAttribute(name, value);
    }
    meter.source = levels.source;
    return tag("div", VOLUME_CLASS, [
      control(volume, section, VOLUME_COLUMN_CLASS),
      meter,
    ]);
  };
  // A control on a fader by its travel, its name over it: the organ's drawbars.
  const faderControl = (parameter: Parameter, section: Section) => {
    const fader = tag("audio-ui-fader", FADER_CLASS);
    fader.setAttribute("aria-label", parameter.label);
    fader.setAttribute("size", "sm");
    unbind.push(bindParameter(fader, parameter, "travel"));
    return tag("div", FADER_COLUMN_CLASS, [nameOf(parameter, section), fader]);
  };
  const groups = sectionsOf(synth).map((section) => {
    const title = tag(
      "span",
      GROUP_TITLE_CLASS,
      section.glyph
        ? [
            iconElement(section.glyph, { className: TITLE_GLYPH_CLASS }),
            section.label,
          ]
        : [section.label]
    );
    title.setAttribute("aria-hidden", "true");
    const element = tag("div", GROUP_CLASS, [
      title,
      tag("div", GROUP_ROW_CLASS, [
        ...(section.pad ? [filterControl(section.pad)] : []),
        ...(section.envelope ? [envelopeControl(section.envelope)] : []),
        ...(section.faders ?? []).map((parameter) =>
          faderControl(parameter, section)
        ),
        ...section.parameters.map((parameter) => control(parameter, section)),
        ...(section.volume ? [volumeControl(section.volume, section)] : []),
      ]),
    ]);
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", section.label);
    element.style.flexGrow = String(section.grow);
    return element;
  });

  const piano = tag("audio-ui-piano", DOCKED_PIANO_CLASS);
  unbind.push(bindTrigger(piano, keys));
  const panel = tag("div", "flex h-full flex-col", [
    tag("div", PANEL_AREA_CLASS, [tag("div", PANEL_CLASS, groups)]),
    tag("div", KEYBOARD_CLASS, [piano]),
  ]);
  into.append(panel);

  // The letter of the computer's key that plays each key, on it.
  const mark = () => {
    const letters = computerKeyLetters(Number(octave.get()), layout);
    for (const key of piano.querySelectorAll('[data-slot="piano-key"]')) {
      if (!key.hasAttribute("data-computer-keyed")) {
        key.setAttribute("data-computer-keyed", "");
        key.setAttribute(
          "class",
          cn(key.getAttribute("class"), COMPUTER_KEY_CLASS)
        );
      }
      const pitch = Number(
        key.closest("audio-ui-piano-key")?.getAttribute("pitch")
      );
      const letter = letters.get(pitch);
      for (const name of ["aria-keyshortcuts", "data-computer-key"]) {
        if (letter) {
          key.setAttribute(name, letter);
        } else {
          key.removeAttribute(name);
        }
      }
    }
  };
  mark();
  queueMicrotask(mark);
  // The keyboard draws its keys as it connects, and again as its pitches change.
  const drawn = new MutationObserver(mark);
  drawn.observe(piano, { childList: true, subtree: true });
  unbind.push(
    () => drawn.disconnect(),
    octave.subscribe(mark),
    bindComputerKeys(panel, { octave, trigger: keys, velocity })
  );
  keyboardLayout().then((found) => {
    layout = found;
    mark();
  });

  return {
    elements: { piano },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      panel.remove();
    },
  };
}

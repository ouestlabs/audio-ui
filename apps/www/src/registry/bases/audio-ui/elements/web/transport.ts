import { iconElement } from "@audio-ui/icons/dom";
import "@ui-sdk/web/menu";
import "@ui-sdk/web/tooltip";
import { dress, wear } from "@/registry/bases/audio-ui/elements/dress";
import {
  foldExtra,
  isExtraFolded,
  openExtra,
  SWITCHES,
  transportGlyphs,
} from "@/registry/bases/audio-ui/elements/transport-common";
import {
  ghostButton,
  transportChrome,
  transportMore,
  transportParts,
} from "@/registry/bases/audio-ui/elements/transport-parts";
import { cn } from "@/registry/lib/utils";
import { parts } from "@/registry/primitives/transport/web";

type Glyph = keyof typeof transportGlyphs;

/** A glyph of the bar's buttons: the metronome's with its needle, which swings while it clicks. */
const glyph = (name: Glyph, className?: string) =>
  iconElement(transportGlyphs[name], {
    className: cn("size-4", className),
    parts: {
      needle: {
        class: transportParts["transport-needle"],
        "data-slot": "transport-needle",
      },
    },
  });

/** An element of the bar's own, made with its attributes. */
function made(tag: string, attributes: Record<string, string> = {}) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

/** Text of a hint shown only while the bar plays, or only while it does not. */
const says = (text: string, className: string) => {
  const span = made("span", { class: className });
  span.textContent = text;
  return span;
};

/** A part with its hint: its name, and its key when it has one. */
function hinted(part: Element, label: string | Element[], shortcut?: string) {
  const tooltip = made("ui-tooltip", { style: "display: contents" });
  if (shortcut) {
    tooltip.setAttribute("shortcut", shortcut);
  }
  const trigger = made("ui-tooltip-trigger", { style: "display: contents" });
  trigger.appendChild(part);
  const content = made("ui-tooltip-content", { class: transportChrome.hint });
  for (const piece of typeof label === "string" ? [label] : label) {
    content.appendChild(
      typeof piece === "string" ? document.createTextNode(piece) : piece
    );
  }
  if (shortcut) {
    content.appendChild(
      made("ui-tooltip-shortcut", { class: transportChrome.key })
    );
  }
  tooltip.appendChild(trigger);
  tooltip.appendChild(content);
  return tooltip;
}

/** A button part: the `<button>` it wraps, with its glyph. */
function button(slot: string, name: Glyph, label?: string) {
  const part = made(`audio-ui-transport-${slot}`);
  const inner = made("button", {
    "data-slot": `transport-${slot}`,
    type: "button",
  });
  if (label) {
    inner.setAttribute("aria-label", label);
  }
  inner.appendChild(glyph(name));
  part.appendChild(inner);
  return part;
}

/** The attribute that shows each switch besides the loop, which the bar always shows. */
const SHOWN_BY: Record<(typeof SWITCHES)[number]["slot"], string | undefined> =
  {
    "automation-arm": "automatable",
    "count-in": "countable",
    loop: undefined,
    metronome: "metronomable",
    "punch-in": "punchable",
    "punch-out": "punchable",
  };

/**
 * What a narrow bar folds into a menu, as the React one does: the switches
 * it shows, each item pressing its own part, which the bar hides but keeps,
 * so the part stays what changes and what reports the change. Narrower
 * still, what the app put in the bar is an item too, which opens it; then
 * the app's own items, `own`, which keep the menu there. An item reads its
 * part's `aria-pressed` as the menu opens.
 */
function more(el: HTMLElement, extra: string | null, own: Element[]) {
  const menu = made("ui-menu", { style: "display: contents" });
  const trigger = made("ui-menu-trigger", { style: "display: contents" });
  const opener = made("button", {
    "aria-label": "More",
    class: own.length > 0 ? ghostButton : transportMore,
    "data-part": "transport-more",
    type: "button",
  });
  opener.appendChild(glyph("more"));
  trigger.appendChild(opener);
  const content = made("ui-menu-content", { class: transportChrome.menu });
  const partOf = (slot: string) =>
    el.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`);
  const items = SWITCHES.filter(({ slot }) => {
    const by = SHOWN_BY[slot];
    return by === undefined || el.hasAttribute(by);
  }).map(({ label, slot }) => {
    const item = made("ui-menu-checkbox-item", {
      class: transportChrome["menu-item"],
      value: slot,
    });
    const indicator = made("span", {
      class: transportChrome["menu-indicator"],
    });
    const mark = made("ui-menu-item-indicator");
    mark.appendChild(glyph("check"));
    indicator.appendChild(mark);
    item.appendChild(indicator);
    item.appendChild(glyph(slot));
    item.append(label);
    item.addEventListener("checkedchange", () => partOf(slot)?.click());
    content.appendChild(item);
    return { item, slot };
  });
  const fold = made("ui-menu-item", {
    class: transportChrome["menu-item"],
    value: "extra",
  });
  if (extra) {
    fold.appendChild(glyph("controls"));
    fold.append(extra);
    fold.addEventListener("select", () => openExtra(el, opener));
  }
  const ends =
    own.length > 0
      ? [
          made("ui-menu-separator", {
            class: transportChrome["menu-separator"],
          }),
          ...own,
        ]
      : [];
  for (const end of ends) {
    end.removeAttribute("slot");
    content.appendChild(end);
  }
  const look = () => {
    if (extra && isExtraFolded(el)) {
      content.insertBefore(fold, ends[0] ?? null);
    } else {
      fold.remove();
    }
    for (const { item, slot } of items) {
      Object.assign(item, {
        checked: partOf(slot)?.getAttribute("aria-pressed") === "true",
      });
    }
  };
  // As the menu opens, by the pointer or the keys.
  opener.addEventListener("pointerdown", look);
  opener.addEventListener("keydown", look);
  menu.appendChild(hinted(trigger, "More"));
  menu.appendChild(content);
  return menu;
}

/** The keys the app answers for the switches, as the bar's `shortcuts` attribute says them: `record: F9; loop: L`. */
const shortcutsOf = (el: HTMLElement): Record<string, string | undefined> =>
  Object.fromEntries(
    (el.getAttribute("shortcuts") ?? "")
      .split(";")
      .map((pair) => pair.split(":").map((part) => part.trim()))
      .filter(([slot, key]) => slot && key)
  );

/**
 * The bar's parts, for a transport written with none, as the React one
 * draws them: back, play, the record button with `recordable`, the loop, the
 * punch buttons with `punchable`, the metronome with `metronomable`, the
 * count-in with `countable`, the automation arm with `automatable`, the
 * position, a seek unless `seekable="false"`, the time, what the app put in
 * the bar (folded into the menu under the name `extra` says while it has no
 * room) and the ⋯ menu, ending with the app's own items, its children with
 * `slot="menu"`. Play says Stop with `stops`, and `shortcuts` the keys the
 * app answers for the buttons in their hints. Returns how to stop folding.
 */
function compose(el: HTMLElement) {
  const extra = el.getAttribute("extra");
  const own = [...el.querySelectorAll(':scope > [slot="menu"]')];
  for (const item of own) {
    item.remove();
  }
  const keys = shortcutsOf(el);
  const stops = el.hasAttribute("stops");
  let unfold: () => void = () => undefined;
  if (extra) {
    const panel = made("div", {
      "data-slot": "transport-extra",
      popover: "auto",
    });
    for (const child of [...el.childNodes]) {
      panel.appendChild(child);
    }
    el.appendChild(panel);
    unfold = foldExtra(el);
  }
  // Play shows play while it is paused, and pause (or stop) while it plays, by the bar's `data-playing`.
  const play = button("play", "play");
  play.querySelector("svg")?.classList.add("in-data-playing:hidden");
  play.firstElementChild?.appendChild(
    glyph(stops ? "stop" : "pause", "not-in-data-playing:hidden")
  );
  const seek = made("audio-ui-transport-seek");
  seek.appendChild(
    made("input", { "data-slot": "transport-seek", type: "range" })
  );
  const shown = (attribute: string, part: Element) =>
    el.hasAttribute(attribute) ? [part] : [];
  const bar = [
    hinted(
      button("rewind", "rewind"),
      "Back to the start",
      keys.rewind ?? "Home"
    ),
    hinted(
      play,
      [
        says("Play", "in-data-playing:hidden"),
        says(stops ? "Stop" : "Pause", "not-in-data-playing:hidden"),
      ],
      keys.play ?? "Space"
    ),
    ...shown(
      "recordable",
      hinted(button("record", "record"), "Record", keys.record)
    ),
    hinted(button("loop", "loop", "Loop"), "Loop", keys.loop),
    ...shown(
      "punchable",
      hinted(button("punch-in", "punch-in"), "Punch in", keys["punch-in"])
    ),
    ...shown(
      "punchable",
      hinted(button("punch-out", "punch-out"), "Punch out", keys["punch-out"])
    ),
    ...shown(
      "metronomable",
      hinted(button("metronome", "metronome"), "Metronome", keys.metronome)
    ),
    ...shown(
      "countable",
      hinted(button("count-in", "count-in"), "Count-in", keys["count-in"])
    ),
    ...shown(
      "automatable",
      hinted(
        button("automation-arm", "automation-arm"),
        "Automation arm",
        keys["automation-arm"]
      )
    ),
    made("audio-ui-transport-position"),
    ...(el.getAttribute("seekable") === "false" ? [] : [seek]),
    made("audio-ui-transport-time"),
  ];
  for (const part of bar.reverse()) {
    el.insertBefore(part, el.firstChild);
  }
  // The menu comes after what the app put in the bar.
  el.appendChild(more(el, extra, own));
  return unfold;
}

/**
 * The styled transport bar as custom elements: an `audio-ui-transport`
 * written with no parts gets the React bar's, and every part, its own or its
 * author's, wears the React bar's classes. Its attributes are the React
 * bar's props.
 */
wear(parts.Root, (el) => {
  const unfold = el.querySelector("audio-ui-transport-play")
    ? () => undefined
    : compose(el);
  const undress = dress(el, transportParts);
  return () => {
    unfold();
    undress();
  };
});

import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
import "@ui-sdk/web/menu";
import "@ui-sdk/web/tooltip";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type TransportShortcuts, transport } from "../core";
import { foldExtra, isExtraFolded, openExtra } from "../core/extra";
import { transportIcons } from "../core/icons";

/** How each part of the transport is drawn: the same classes as `react` and `vue`. */
export const transportParts = Object.freeze({
  transport:
    "@container/transport flex w-full min-w-0 items-center gap-3 @max-3xs/transport:gap-1",
  "transport-automation-arm": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-count-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-extra":
    "m-0 shrink-0 overflow-visible border-0 p-0 text-inherit not-in-data-extra-folded:static not-in-data-extra-folded:block not-in-data-extra-folded:bg-transparent in-data-extra-folded:rounded-lg in-data-extra-folded:bg-popover in-data-extra-folded:p-2.5 in-data-extra-folded:shadow-md in-data-extra-folded:ring-1 in-data-extra-folded:ring-foreground/10",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-metronome": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-more": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "not-in-data-extra-folded:@min-lg/transport:hidden"
  ),
  "transport-menu":
    "origin-(--transform-origin) dark isolate rounded-lg border-0 inset-ring-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-32 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0",
  "transport-menu-item":
    "relative flex w-full cursor-default select-none items-center gap-1.5 rounded-md px-1.5 py-1 pe-8 text-sm outline-none data-highlighted:bg-foreground/10",
  "transport-menu-indicator":
    "absolute inset-e-2 flex size-4 items-center justify-center",
  "transport-needle":
    "origin-[12.1px_15.1px] [transform-box:view-box] motion-safe:in-data-metronome:in-data-playing:rotate-(--transport-swing)",
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "@max-lg/transport:hidden in-data-extra-folded:hidden aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position":
    "w-16 shrink-0 font-mono text-sm tabular-nums in-data-counting:text-destructive",
  "transport-record": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "text-destructive aria-pressed:bg-destructive! aria-pressed:text-background! motion-safe:data-counting:animate-pulse"
  ),
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek":
    "h-1 min-w-24 flex-1 cursor-pointer accent-primary @max-2xl/transport:hidden",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums @max-2xl/transport:hidden",
});

const SVG = "http://www.w3.org/2000/svg";

/** A glyph of the transport's buttons, with the classes `className` adds: the metronome's with its needle, which swings while it clicks. */
function glyph(name: keyof typeof transportIcons, className?: string) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", cn("size-4", className));
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", transportIcons[name]);
  svg.append(path);
  if (name === "metronome") {
    const needle = document.createElementNS(SVG, "path");
    needle.setAttribute("class", transportParts["transport-needle"]);
    needle.setAttribute("d", transportIcons["metronome-needle"]);
    needle.setAttribute("data-slot", "transport-needle");
    svg.append(needle);
  }
  return svg;
}

/** A part of the bar that is written as its own element, with the classes it wears. */
function piece(tag: string, slot: keyof typeof transportParts) {
  const element = document.createElement(tag);
  element.setAttribute("data-slot", slot);
  element.setAttribute("class", transportParts[slot]);
  return element;
}

/** The tooltip's classes: the same as the React `TooltipContent` and `TooltipShortcut`. */
const tip = {
  content:
    "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md border-0 bg-foreground px-3 py-1.5 inset-ring-0 text-background text-xs",
  shortcut:
    "-my-0.5 ms-0.5 -me-2 inline-flex h-5 rounded-sm min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden",
};

/** A text of the hint, shown only while the bar's `data-playing` is as asked. */
function says(text: string, className: string) {
  const span = document.createElement("span");
  span.setAttribute("class", className);
  span.textContent = text;
  return span;
}

/** A button part with its hint: its name, and its key when it has one. */
function hinted(
  part: HTMLElement,
  label: string | HTMLElement[],
  shortcut?: string
) {
  const tooltip = document.createElement("ui-tooltip");
  tooltip.style.display = "contents";
  if (shortcut) {
    tooltip.setAttribute("shortcut", shortcut);
  }
  const trigger = document.createElement("ui-tooltip-trigger");
  trigger.style.display = "contents";
  trigger.append(part);
  const content = document.createElement("ui-tooltip-content");
  content.setAttribute("class", tip.content);
  content.append(...(typeof label === "string" ? [label] : label));
  if (shortcut) {
    const key = document.createElement("ui-tooltip-shortcut");
    key.setAttribute("class", tip.shortcut);
    content.append(key);
  }
  tooltip.append(trigger, content);
  return tooltip;
}

/** A part that holds a real button, which wears the classes: the part binds it, and it stays a button. */
function button(
  tag: string,
  slot: keyof typeof transportParts,
  glyphName: keyof typeof transportIcons,
  label?: string
) {
  const part = document.createElement(tag);
  const inner = document.createElement("button");
  inner.setAttribute("class", transportParts[slot]);
  inner.setAttribute("data-slot", slot);
  inner.setAttribute("type", "button");
  if (label) {
    inner.setAttribute("aria-label", label);
  }
  inner.append(glyph(glyphName));
  part.append(inner);
  return part;
}

/** The switches a narrow bar has no room for, by the part each one presses. */
const SWITCHES = [
  { label: "Loop", slot: "loop" },
  { label: "Punch in", slot: "punch-in" },
  { label: "Punch out", slot: "punch-out" },
  { label: "Metronome", slot: "metronome" },
  { label: "Count-in", slot: "count-in" },
  { label: "Automation arm", slot: "automation-arm" },
] as const;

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
 * What a narrow bar folds into a menu, as the React one does: the loop, the
 * punch, the metronome, the count-in and the automation arm, each item
 * pressing its own part, which the bar hides but keeps. An item reads its part's `aria-pressed` as the menu opens.
 */
function more(el: HTMLElement, extra: string | null) {
  const menu = document.createElement("ui-menu");
  menu.style.display = "contents";
  const trigger = document.createElement("ui-menu-trigger");
  trigger.style.display = "contents";
  const opener = document.createElement("button");
  opener.setAttribute("aria-label", "More");
  opener.setAttribute("class", transportParts["transport-more"]);
  opener.setAttribute("type", "button");
  opener.append(glyph("more"));
  trigger.append(opener);
  const content = document.createElement("ui-menu-content");
  content.setAttribute("class", transportParts["transport-menu"]);
  const partOf = (slot: string) =>
    el.querySelector<HTMLElement>(`[data-slot="transport-${slot}"]`);
  const items = SWITCHES.filter(({ slot }) => {
    const by = SHOWN_BY[slot];
    return by === undefined || el.hasAttribute(by);
  }).map(({ label, slot }) => {
    const item = document.createElement(
      "ui-menu-checkbox-item"
    ) as HTMLElement & {
      checked?: boolean;
    };
    item.setAttribute("class", transportParts["transport-menu-item"]);
    item.setAttribute("value", slot);
    const indicator = document.createElement("ui-menu-item-indicator");
    indicator.setAttribute("class", transportParts["transport-menu-indicator"]);
    indicator.append(glyph("check"));
    item.append(glyph(slot), label, indicator);
    item.addEventListener("checkedchange", () => partOf(slot)?.click());
    return { item, slot };
  });
  content.append(...items.map(({ item }) => item));
  const fold = document.createElement("ui-menu-item");
  if (extra) {
    fold.setAttribute("class", transportParts["transport-menu-item"]);
    fold.setAttribute("value", "extra");
    fold.append(glyph("controls"), extra);
    fold.addEventListener("select", () => openExtra(el, opener));
  }
  const look = () => {
    if (extra && isExtraFolded(el)) {
      content.append(fold);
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
  menu.append(hinted(trigger, "More"), content);
  return menu;
}

/** The keys the app answers for the switches, as the bar's `shortcuts` attribute says them: `record: F9; loop: L`. */
const shortcutsOf = (el: HTMLElement): TransportShortcuts =>
  Object.fromEntries(
    (el.getAttribute("shortcuts") ?? "")
      .split(";")
      .map((pair) => pair.split(":").map((part) => part.trim()))
      .filter(([slot, key]) => slot && key)
  );

/** The bar's parts, for a transport written with none: back, play, the record button with `recordable`, loop, the punch buttons with `punchable`, the metronome switch with `metronomable`, the count-in switch with `countable`, the automation arm with `automatable`, the position, a seek and the time; `shortcuts` says the keys the app answers for the switches in their hints. */
function compose(el: HTMLElement) {
  el.setAttribute(
    "class",
    cn(transportParts.transport, el.getAttribute("class"))
  );
  if (el.querySelector("audio-ui-transport-play")) {
    return;
  }
  const extra = el.getAttribute("extra");
  const keys = shortcutsOf(el);
  if (extra) {
    const panel = document.createElement("div");
    panel.setAttribute("class", transportParts["transport-extra"]);
    panel.setAttribute("data-slot", "transport-extra");
    panel.setAttribute("popover", "auto");
    panel.append(...el.childNodes);
    el.append(panel);
    // The bar folds it while it has no room for it.
    foldExtra(el);
  }
  // The play button draws play while it is paused and pause while it plays, by its `data-playing`.
  const play = button("audio-ui-transport-play", "transport-play", "play");
  play.querySelector("svg")?.classList.add("in-data-playing:hidden");
  play.firstElementChild?.append(glyph("pause", "not-in-data-playing:hidden"));
  const seek = document.createElement("audio-ui-transport-seek");
  const range = document.createElement("input");
  range.setAttribute("class", transportParts["transport-seek"]);
  range.setAttribute("data-slot", "transport-seek");
  range.setAttribute("type", "range");
  seek.append(range);
  el.prepend(
    hinted(
      button("audio-ui-transport-rewind", "transport-rewind", "rewind"),
      "Back to the start",
      "Home"
    ),
    hinted(
      play,
      [
        says("Play", "in-data-playing:hidden"),
        says("Pause", "not-in-data-playing:hidden"),
      ],
      "Space"
    ),
    ...(el.hasAttribute("recordable")
      ? [
          hinted(
            button("audio-ui-transport-record", "transport-record", "record"),
            "Record",
            keys.record
          ),
        ]
      : []),
    hinted(
      button("audio-ui-transport-loop", "transport-loop", "loop", "Loop"),
      "Loop",
      keys.loop
    ),
    ...(el.hasAttribute("punchable")
      ? [
          hinted(
            button(
              "audio-ui-transport-punch-in",
              "transport-punch-in",
              "punch-in"
            ),
            "Punch in",
            keys["punch-in"]
          ),
          hinted(
            button(
              "audio-ui-transport-punch-out",
              "transport-punch-out",
              "punch-out"
            ),
            "Punch out",
            keys["punch-out"]
          ),
        ]
      : []),
    ...(el.hasAttribute("metronomable")
      ? [
          hinted(
            button(
              "audio-ui-transport-metronome",
              "transport-metronome",
              "metronome"
            ),
            "Metronome",
            keys.metronome
          ),
        ]
      : []),
    ...(el.hasAttribute("countable")
      ? [
          hinted(
            button(
              "audio-ui-transport-count-in",
              "transport-count-in",
              "count-in"
            ),
            "Count-in",
            keys["count-in"]
          ),
        ]
      : []),
    ...(el.hasAttribute("automatable")
      ? [
          hinted(
            button(
              "audio-ui-transport-automation-arm",
              "transport-automation-arm",
              "automation-arm"
            ),
            "Automation arm",
            keys["automation-arm"]
          ),
        ]
      : []),
    piece("audio-ui-transport-position", "transport-position"),
    seek,
    piece("audio-ui-transport-time", "transport-time"),
    more(el, extra)
  );
}

/** The whole web adapter of the transport: a tag for each part. */
export const parts = createParts(transport, {
  "automation-arm": {
    display: "contents",
    tag: "audio-ui-transport-automation-arm",
    target: wrappedButton,
  },
  "count-in": {
    display: "contents",
    tag: "audio-ui-transport-count-in",
    target: wrappedButton,
  },
  loop: {
    display: "contents",
    tag: "audio-ui-transport-loop",
    target: wrappedButton,
  },
  metronome: {
    display: "contents",
    tag: "audio-ui-transport-metronome",
    target: wrappedButton,
  },
  play: {
    display: "contents",
    tag: "audio-ui-transport-play",
    target: wrappedButton,
  },
  position: { display: "block", tag: "audio-ui-transport-position" },
  "punch-in": {
    display: "contents",
    tag: "audio-ui-transport-punch-in",
    target: wrappedButton,
  },
  "punch-out": {
    display: "contents",
    tag: "audio-ui-transport-punch-out",
    target: wrappedButton,
  },
  record: {
    display: "contents",
    tag: "audio-ui-transport-record",
    target: wrappedButton,
  },
  rewind: {
    display: "contents",
    tag: "audio-ui-transport-rewind",
    target: wrappedButton,
  },
  root: {
    display: "block",
    events: {
      onAutomationArmChange: "automationarmchange",
      onCountInChange: "countinchange",
      onLoopChange: "loopchange",
      onMetronomeChange: "metronomechange",
      onPunchChange: "punchchange",
      onRecordingChange: "recordingchange",
    },
    properties: [
      "automationArm",
      "beatsAt",
      "countdown",
      "countIn",
      "defaultLoop",
      "defaultPunch",
      "loop",
      "metronome",
      "metronomeBeats",
      "nameOf",
      "player",
      "punch",
      "recording",
      "secondsAt",
    ],
    render: (el) => compose(el),
    tag: "audio-ui-transport",
  },
  seek: {
    display: "contents",
    tag: "audio-ui-transport-seek",
    target: wrappedChild("input"),
  },
  time: { display: "block", tag: "audio-ui-transport-time" },
});

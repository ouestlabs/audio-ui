import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
import "@ui-sdk/web/tooltip";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { transport } from "../core";
import { transportIcons } from "../core/icons";

/** How each part of the transport is drawn: the same classes as `react` and `vue`. */
export const transportParts = Object.freeze({
  transport: "flex items-center gap-3",
  "transport-loop": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-muted aria-pressed:text-foreground"
  ),
  "transport-play": buttonVariants({ size: "icon-sm", variant: "default" }),
  "transport-punch-in": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-punch-out": cn(
    buttonVariants({ size: "icon-sm", variant: "ghost" }),
    "aria-pressed:bg-destructive/15 aria-pressed:text-destructive"
  ),
  "transport-position": "w-16 font-mono text-sm tabular-nums",
  "transport-rewind": buttonVariants({ size: "icon-sm", variant: "ghost" }),
  "transport-seek": "h-1 min-w-24 flex-1 cursor-pointer accent-primary",
  "transport-time":
    "whitespace-nowrap font-mono text-muted-foreground text-xs tabular-nums",
});

const SVG = "http://www.w3.org/2000/svg";

/** A glyph of the transport's buttons. */
function glyph(name: keyof typeof transportIcons) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "size-4");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("viewBox", "0 0 24 24");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", transportIcons[name]);
  svg.append(path);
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
    "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-background text-xs",
  shortcut:
    "-my-0.5 ms-0.5 -me-2 inline-flex h-5 min-w-5 shrink-0 items-center justify-center whitespace-nowrap bg-background px-1.5 font-medium font-mono text-foreground text-xs empty:hidden",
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

/** The bar's parts, for a transport written with none: back, play, loop, the punch buttons with `punchable`, the position, a seek and the time. */
function compose(el: HTMLElement) {
  el.setAttribute(
    "class",
    cn(transportParts.transport, el.getAttribute("class"))
  );
  if (el.querySelector("audio-ui-transport-play")) {
    return;
  }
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
      button("audio-ui-transport-play", "transport-play", "play"),
      [
        says("Play", "in-data-playing:hidden"),
        says("Pause", "not-in-data-playing:hidden"),
      ],
      "Space"
    ),
    hinted(
      button("audio-ui-transport-loop", "transport-loop", "loop", "Loop"),
      "Loop"
    ),
    ...(el.hasAttribute("punchable")
      ? [
          hinted(
            button(
              "audio-ui-transport-punch-in",
              "transport-punch-in",
              "punch-in"
            ),
            "Punch in"
          ),
          hinted(
            button(
              "audio-ui-transport-punch-out",
              "transport-punch-out",
              "punch-out"
            ),
            "Punch out"
          ),
        ]
      : []),
    piece("audio-ui-transport-position", "transport-position"),
    seek,
    piece("audio-ui-transport-time", "transport-time")
  );
}

/** The whole web adapter of the transport: a tag for each part. */
export const parts = createParts(transport, {
  loop: {
    display: "contents",
    tag: "audio-ui-transport-loop",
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
  rewind: {
    display: "contents",
    tag: "audio-ui-transport-rewind",
    target: wrappedButton,
  },
  root: {
    display: "block",
    events: { onLoopChange: "loopchange", onPunchChange: "punchchange" },
    properties: [
      "beatsAt",
      "defaultLoop",
      "defaultPunch",
      "loop",
      "nameOf",
      "player",
      "punch",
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

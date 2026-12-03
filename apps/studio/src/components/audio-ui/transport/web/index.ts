import { createParts, wrappedButton, wrappedChild } from "@ui-sdk/web";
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
  "transport-time": "font-mono text-muted-foreground text-xs tabular-nums",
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
    button("audio-ui-transport-rewind", "transport-rewind", "rewind"),
    button("audio-ui-transport-play", "transport-play", "play"),
    button("audio-ui-transport-loop", "transport-loop", "loop", "Loop"),
    ...(el.hasAttribute("punchable")
      ? [
          button(
            "audio-ui-transport-punch-in",
            "transport-punch-in",
            "punch-in"
          ),
          button(
            "audio-ui-transport-punch-out",
            "transport-punch-out",
            "punch-out"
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

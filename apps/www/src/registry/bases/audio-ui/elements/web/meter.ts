import { channelLabel, type MeterState } from "@/primitives/meter";
import {
  meterParts,
  meterSizes,
} from "@/registry/bases/audio-ui/elements/meter-parts";
import {
  dress,
  piece,
  unwritten,
  wear,
} from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/meter/web";

/**
 * The styled meter as a custom element: an `audio-ui-meter` written with no
 * parts gets the React meter's, a channel for each level it holds or its
 * source gives, with its fill and its held peak, and a mark for each level of
 * its scale, and every part its classes. Its attributes are the React meter's
 * props: `size`, `orientation` (`vertical` by default), `marks` (JSON: levels
 * in dB) and `peak-marks` (`visible` or `hidden`). A meter written with parts
 * of its own keeps them, and wears the classes too.
 */

const decibels = (formatted: string) => `${formatted} dB`;

/** The channels the meter drew, in order. */
const drawnChannels = (el: HTMLElement) =>
  [...el.children].filter(
    (child) =>
      child.localName === "audio-ui-meter-channel" &&
      child.hasAttribute("data-generated")
  );

/** Makes, or takes away, channels so there are `count`, each named after the meter, as the React meter writes one for each level. */
function syncChannels(el: HTMLElement, count: number) {
  const drawn = drawnChannels(el);
  for (let index = drawn.length; index < count; index += 1) {
    const channel = piece("audio-ui-meter-channel", "meter-channel", {
      "data-generated": "",
      index: String(index),
    });
    Object.assign(channel, { getAriaValueText: decibels });
    channel.appendChild(piece("audio-ui-meter-indicator", "meter-indicator"));
    if (el.getAttribute("peak-marks") !== "hidden") {
      channel.appendChild(piece("audio-ui-meter-peak", "meter-peak"));
    }
    el.insertBefore(channel, el.querySelector("audio-ui-meter-mark"));
  }
  for (const channel of drawn.slice(count)) {
    channel.remove();
  }
  const label = el.getAttribute("aria-label");
  for (const [index, channel] of drawnChannels(el).entries()) {
    if (label) {
      channel.setAttribute("aria-label", channelLabel(label, index, count));
    }
  }
}

/** A mark for each level of `marks`, with its tick and its label; drawn again when they change. */
function composeMarks(el: HTMLElement) {
  for (const mark of el.querySelectorAll(
    ":scope > audio-ui-meter-mark[data-generated]"
  )) {
    mark.remove();
  }
  const levels = JSON.parse(el.getAttribute("marks") || "[]") as number[];
  const orientation = el.getAttribute("orientation") ?? "vertical";
  for (const level of levels) {
    const mark = piece("audio-ui-meter-mark", "meter-mark", {
      "data-generated": "",
      value: String(level),
    });
    mark.appendChild(
      piece("span", "meter-mark-tick", {
        "aria-hidden": "true",
        "data-orientation": orientation,
      })
    );
    const text = piece("span", "meter-mark-label");
    text.textContent = String(level);
    mark.appendChild(text);
    el.appendChild(mark);
  }
  if (levels.length > 0) {
    el.setAttribute("data-marks", "labels");
  } else {
    el.removeAttribute("data-marks");
  }
}

wear(parts.Root, (el, instance) => {
  const composed = unwritten(el);
  el.setAttribute("data-size", el.getAttribute("size") ?? "default");
  let count = -1;
  const paint = () => {
    const next = (instance.get() as MeterState).channelCount;
    if (composed && next !== count) {
      count = next;
      syncChannels(el, count);
    }
  };
  if (composed) {
    composeMarks(el);
  }
  paint();
  const undress = dress(el, meterParts, meterSizes);
  const attributes = new MutationObserver(() => {
    el.setAttribute("data-size", el.getAttribute("size") ?? "default");
    if (composed) {
      composeMarks(el);
    }
  });
  attributes.observe(el, { attributeFilter: ["marks", "size"] });
  const unsubscribe = instance.subscribe(paint);
  return () => {
    attributes.disconnect();
    unsubscribe();
    undress();
  };
});

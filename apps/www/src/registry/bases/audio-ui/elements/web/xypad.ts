import {
  dress,
  moveName,
  piece,
  unwritten,
  wear,
} from "@/registry/bases/audio-ui/elements/web/dress";
import {
  xypadParts,
  xypadSizes,
} from "@/registry/bases/audio-ui/elements/xypad-parts";
import { parts } from "@/registry/primitives/xypad/web";

/**
 * The styled XY pad as a custom element: an `audio-ui-xypad` written with no
 * parts gets the React pad's (the grid, the crosshair, the thumb with its
 * cursor, the value) and every part its classes. Its attributes are the React
 * pad's props: `size`, `fill` (the height left in a column in place of its
 * size's) and `value-display` (`visible` or `hidden`). A pad written with
 * parts of its own keeps them, and wears the classes too.
 */

const GRID_LINES = [20, 40, 60, 80];

/** The anatomy of the React pad, for a pad written with none. */
function compose(el: HTMLElement) {
  if (!unwritten(el)) {
    return;
  }
  const grid = piece("div", "xypad-grid", { "aria-hidden": "true" });
  for (const orientation of ["vertical", "horizontal"]) {
    for (const position of GRID_LINES) {
      const line = piece("div", "xypad-grid-line", {
        "data-orientation": orientation,
      });
      line.style.setProperty(
        orientation === "vertical" ? "left" : "top",
        `${position}%`
      );
      grid.appendChild(line);
    }
  }
  const thumb = piece("audio-ui-xypad-thumb", "xypad-thumb");
  moveName(el, thumb);
  for (const slot of [
    "xypad-cursor-glow",
    "xypad-cursor-dot",
    "xypad-cursor-highlight",
  ]) {
    thumb.appendChild(piece("div", slot));
  }
  const control = piece("audio-ui-xypad-control", "xypad-control");
  control.appendChild(grid);
  for (const orientation of ["vertical", "horizontal"]) {
    control.appendChild(
      piece("div", "xypad-crosshair", {
        "aria-hidden": "true",
        "data-orientation": orientation,
      })
    );
  }
  control.appendChild(thumb);
  if (el.getAttribute("value-display") !== "hidden") {
    control.appendChild(piece("audio-ui-xypad-value", "xypad-value"));
  }
  el.appendChild(control);
}

wear(parts.Root, (el) => {
  compose(el);
  el.setAttribute("data-size", el.getAttribute("size") ?? "default");
  const fill = el.hasAttribute("fill");
  if (fill) {
    el.setAttribute("data-fill", "");
  }
  // A pad that fills its column takes no size of its own, as in React.
  return dress(el, xypadParts, fill ? {} : xypadSizes);
});

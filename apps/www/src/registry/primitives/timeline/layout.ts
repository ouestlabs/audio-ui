export const UNIT_PROPERTY = "--timeline-unit";
/** Set on every placed part: where it sits, in units. */
export const OFFSET_PROPERTY = "--timeline-offset";
/** Set on every part that spans a stretch of the lane: how long it is, in units. */
export const LENGTH_PROPERTY = "--timeline-length";

/**
 * The width of one unit: a share of the lane when fitted, and when zoomed to a
 * lane that fills `room`, the width shown. The lane is then as wide as its
 * units, so a zoom changes its width alone: an inherited unit that changed
 * would restyle all that is in the lane. In px when zoomed to less, or while
 * the room is not known.
 */
export const unitLength = (zoom: number | null, duration: number, room = 0) =>
  zoom === null || (room > 0 && zoom * duration >= room)
    ? `calc(100% / ${duration > 0 ? duration : 1})`
    : `${zoom}px`;

/** Sets a lane's unit and width from the zoom, on the element itself. */
export function paintScale(
  el: HTMLElement,
  zoom: number | null,
  duration: number,
  room = 0
) {
  el.style.setProperty(UNIT_PROPERTY, unitLength(zoom, duration, room));
  el.style.minWidth = zoom === null ? "" : `${duration * zoom}px`;
}

/** Places a part at its `--timeline-offset` along the lane. */
export const placedAt = (value: number) => ({
  [OFFSET_PROPERTY]: String(value),
  left: `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`,
  position: "absolute",
});

/** Set on a part that moves every frame: one unit's width in px, for a transform, which a share of the lane cannot be. */
export const UNIT_X_PROPERTY = "--timeline-unit-x";

/**
 * Moves a part to its `--timeline-offset` by a transform of `--timeline-unit-x`:
 * a part that moves every frame, as the playhead does, lays nothing out.
 * `unit` gives a unit's width in px when it is known before any layout.
 */
export const movedTo = (value: number, unit?: number) => ({
  [OFFSET_PROPERTY]: String(value),
  ...(unit === undefined ? {} : { [UNIT_X_PROPERTY]: `${unit}px` }),
  left: "0",
  position: "absolute",
  transform: `translateX(calc(var(${UNIT_X_PROPERTY}, 0px) * var(${OFFSET_PROPERTY})))`,
  "will-change": "transform",
});

/** Places a part from `start` along the lane, `length` units long. */
export const placedOver = (start: number, length: number) => ({
  ...placedAt(start),
  [LENGTH_PROPERTY]: String(length),
  width: `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`,
});

/** The lane an element sits in. */
export const laneOf = (el: Element | null) =>
  el?.closest<HTMLElement>("[data-timeline-lane]") ?? null;

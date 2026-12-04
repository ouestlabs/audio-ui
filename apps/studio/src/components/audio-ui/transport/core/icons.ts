/** The glyphs of the transport's buttons, as paths on a 24 grid, the same in every framework. */
export const transportIcons = Object.freeze({
  /** A line of automation, and the dot that writes it. */
  "automation-arm":
    "M3 16 8 10l4 3 5-6 1.5 1.3-6.3 7.2-4-3-3.7 4.5zM19.5 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  check: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z",
  controls: "M3 7h18v2H3zM13 5h3v6h-3zM3 15h18v2H3zM7 13h3v6H7z",
  /** The beats counted before the bar: the first accented. */
  "count-in":
    "M4.5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM15 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM19 5h2v14h-2z",
  loop: "M17 1l4 4-4 4V6H5v4H3V5a2 2 0 0 1 2-2h12zM7 23l-4-4 4-4v3h12v-4h2v5a2 2 0 0 1-2 2H7z",
  metronome: "M9 3h6l4 18H5zM10.6 5 7.9 17h8.2L13.4 5z",
  /** The metronome's needle, drawn apart so it swings about its pivot, at 12.1, 15.1. */
  "metronome-needle": "M11.3 14.5 18.4 5.1l1.6 1.2-7.1 9.4z",
  more: "M4 10.5h3v3H4zM10.5 10.5h3v3h-3zM17 10.5h3v3h-3z",
  pause: "M7 5h3v14H7zM14 5h3v14h-3z",
  play: "M8 5v14l11-7z",
  "punch-in": "M18 5h2v14h-2zM3 11h8V7l5 5-5 5v-4H3z",
  "punch-out": "M4 5h2v14H4zM9 11h7V7l5 5-5 5v-4H9z",
  record: "M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z",
  rewind: "M6 5h2v14H6zM20 5v14L9 12z",
});

/** How far the metronome's needle leans from upright as it is drawn, in degrees: it swings as far the other way. */
export const NEEDLE_LEAN = 37;

// The editors and what is done in them: an arrangement's tracks, clips and lanes; and the marks of any interface.
import {
  arc,
  at,
  box,
  C,
  circle,
  clip,
  decay,
  dots,
  f,
  type Picture,
  path,
  peaks,
  picture,
  pills,
  plot,
  rectPath,
  rnd,
  said,
  spikes,
  star,
  under,
  unit,
} from "./kit.ts";

/** A sound's peaks across `x0` to `x1`, `n` of them, `scale` tall, about `y`. */
const sound = (
  x0: number,
  x1: number,
  n: number,
  scale: number,
  y = C,
  i = 3
) =>
  peaks(
    at(x0, x1, n),
    (x) => scale * said((x - x0) / (x1 - x0 || 1), x * i),
    y
  );
/** A plus, `s` each way from its middle. */
const plus = (x: number, y: number, s = 3.25) =>
  `M${x} ${y - s}V${y + s}M${x - s} ${y}H${x + s}`;
/** A point of a line: a square 4 wide about `cx, cy`, the ground cut around it so the line stops short of it. */
const handle = (classes: string, cx: number, cy: number) => [
  box("dk", cx - 3.25, cy - 3.25, 6.5, 6.5, 1.75),
  box(classes, cx - 2, cy - 2, 4, 4, 0.5),
];
/** A file's page, its corner folded, `w` by `h` from `x, y`. */
const page = (x: number, y: number, w: number, h: number, fold = 3.5) =>
  `M${x} ${y}H${x + w - fold}L${x + w} ${y + fold}V${y + h}H${x}ZM${x + w - fold} ${y}V${y + fold}H${x + w}`;
/** A magnifying lens: its glass, and its handle down to the right. */
const lens = (cx = 10.5, cy = 10.5, r = 6.75) => [
  ...circle("hl", cx, cy, r),
  ...path(
    "hl",
    `M${f(cx + r * Math.SQRT1_2)} ${f(cy + r * Math.SQRT1_2)}L20.75 20.75`
  ),
];
/** An arrow from `x0` to `x1` along `y`, its head at `x1`. */
const across = (x0: number, x1: number, y: number) => {
  const head = x1 > x0 ? -3 : 3;
  return `M${x0} ${y}H${x1}M${x1 + head} ${y - 3}L${x1} ${y}L${x1 + head} ${y + 3}`;
};
/** A numeral four, 6 across and 8 tall, from `x, y`. */
const four = (x: number, y: number) =>
  `M${x + 4} ${y + 8}V${y}L${x} ${y + 5.5}H${x + 6}`;

/** The strip a clip takes on its track, 4.25 to 19.75 by 6.5 to 17.5. */
const STRIP = { b: 17.5, l: 4.25, r: 19.75, t: 6.5 } as const;
/** The track a clip lies on: its line, out of the clip's strip each way. */
const lane = path("hl sf", `M2 ${C}H${STRIP.l}M${STRIP.r} ${C}H22`, 1.25);

/** A fade in and out inside the clip's strip: its level rising from its left and falling to its right, on equal power. */
const fadeLine = (x: number) =>
  17.5 -
  7.25 * Math.sin((Math.PI / 2) * Math.min(1, (x - 5) / 4.25, (19 - x) / 4.25));

export const editors: Record<string, Picture> = {
  // EDITORS
  tracks: picture(
    "Tracks: three lanes, each with its clip where it begins.",
    path("hl sf", "M2 5.5H8M14.5 12H22M2 18.5H6M17 18.5H22", 1.25),
    clip(9.5, 3.25, 12, 4.5),
    clip(2.5, 9.75, 10.5, 4.5, true),
    clip(7.5, 16.25, 8, 4.5)
  ),
  envelope: picture(
    "An envelope: struck, falling to where it is held, let go; the level it holds set.",
    path("hl sf", "M2.75 20.75H21.25", 1.25),
    path(
      "hl",
      "M3 20.75L7 4.5C8.5 9.5 9.75 11 13 11H16C17.5 11 18.5 20.75 21 20.75",
      1.75
    ),
    path("br cy rn ha", dots([[13, 11]]), 3.5)
  ),
  sequencer: picture(
    "A step sequencer: two rows of steps, those on filled, the one playing lit.",
    (() => {
      const cell = ([c, r]: readonly [number, number]) =>
        `M${f(2 + c * 5.33)} ${r ? 13 : 7}h4v4h-4z`;
      const off = [
        [1, 1],
        [2, 0],
        [3, 1],
      ] as const;
      const on = [
        [0, 1],
        [2, 1],
        [3, 0],
      ] as const;
      return [
        ...path("fl sf", off.map(cell).join("")),
        ...path("fl", on.map(cell).join("")),
        ...box("fl cy", 2, 7, 4, 4, 0),
        ...path("hl sf", "M4 3.5V5M4 19V20.5", 1.25),
      ];
    })()
  ),
  pianoRoll: picture(
    "A piano roll: its keys at the side, and notes, one picked.",
    box("fl sf", 2.75, 2.75, 5, 18.5, 1),
    path(
      "fl",
      rectPath(2.75, 5.75, 3, 2) +
        rectPath(2.75, 9.75, 3, 2) +
        rectPath(2.75, 15.75, 3, 2)
    ),
    path(
      "br rn",
      pills(
        [
          [10, 14, 18.75],
          [12.5, 17, 12.75],
          [17, 21.25, 4.75],
        ],
        1.25
      ),
      2.5
    ),
    path("br cy rn", pills([[15.5, 21.25, 8.75]], 1.25), 2.5)
  ),
  clip: picture(
    "A clip: a block laid on its track, its title bar over its body, whatever it holds.",
    lane,
    clip(STRIP.l, STRIP.t, STRIP.r - STRIP.l, STRIP.b - STRIP.t, true)
  ),
  automation: picture(
    "A value that moves: its points, and the curve between them, which stops short of each.",
    path("hl", "M4 17.5C10 17.5 13 6.5 20 6.5", 1.75),
    ...handle("fl", 4, 17.5),
    ...handle("fl cy", 20, 6.5)
  ),
  magnet: picture(
    "A magnet, to snap to the grid: its body, and its poles.",
    path(
      "fl sf",
      "M4 3H8.5V12.5A3.5 3.5 0 0 0 15.5 12.5V3H20V12.5A8 8 0 0 1 4 12.5Z"
    ),
    box("fl cy", 4, 3, 4.5, 4, 0),
    box("fl cy", 15.5, 3, 4.5, 4, 0)
  ),
  playhead: picture(
    "A playhead over a sound: its handle, and its line.",
    path(
      "br sf rn",
      peaks(
        [3, 5.5, 8, 16, 18.5, 21],
        (x) => 3.5 * said((x - 3) / 18, x * 5),
        14
      ),
      1.5
    ),
    path("hl cy", "M12 8V21.25"),
    path("fl cy", "M8.75 2.75H15.25V6L12 9L8.75 6Z")
  ),
  split: picture(
    "A clip cut in two on its track: the halves, and the cut between them.",
    lane,
    clip(STRIP.l, STRIP.t, 6.5, STRIP.b - STRIP.t),
    clip(13.25, STRIP.t, 6.5, STRIP.b - STRIP.t),
    path("hl cy", "M12 3.5V20.5", 1.75)
  ),
  join: picture(
    "Clips joined on their track: one clip, and where its halves met.",
    lane,
    clip(STRIP.l, STRIP.t, STRIP.r - STRIP.l, STRIP.b - STRIP.t),
    path("hl cy ds", "M12 10V17.5")
  ),
  fade: picture(
    "A clip faded in and out: its body under the fades, and the fades' curves.",
    lane,
    box("fl", STRIP.l, STRIP.t, STRIP.r - STRIP.l, 2, 1),
    path("fl sf", under(fadeLine, 5, 19, 17.5, 34)),
    path("hl cy", plot(fadeLine, 5, 19, 34), 1.75)
  ),
  noFades: picture(
    "Fades taken off a clip: its faded body, struck through.",
    lane,
    box("fl", STRIP.l, STRIP.t, STRIP.r - STRIP.l, 2, 1),
    path("fl sf", under(fadeLine, 5, 19, 17.5, 34)),
    path("hl cy", "M6.5 10L17.5 16.75", 1.75)
  ),
  insertTime: picture(
    "Time opened: a place, and what follows going on from it.",
    path("br sf rn", sound(3, 6, 2, 3), 1.5),
    path("hl cy", "M9 3.5V20.5", 1.75),
    path("hl", "M12 12H20.5M17.5 9L20.5 12L17.5 15")
  ),
  takes: picture(
    "A track's takes: its clip on top, the take lanes under it, the piece of each it plays.",
    clip(2.5, 3.5, 19, 5),
    path(
      "br sf rn",
      pills(
        [
          [2.5, 21.5, 13],
          [2.5, 21.5, 18.5],
        ],
        1.5
      ),
      3
    ),
    path(
      "br cy rn",
      pills(
        [
          [2.5, 10, 13],
          [13, 21.5, 18.5],
        ],
        1.5
      ),
      3
    )
  ),
  addLane: picture(
    "A lane added under the others.",
    path("hl", "M2.5 4.5H21.5M2.5 11.25H21.5"),
    path("hl sf ds", "M2.5 18H12", 1.25),
    path("hl cy", plus(18, 18))
  ),
  addAutomation: picture(
    "An automation lane added: its curve between two points, and the plus.",
    path("hl", "M4 13.5C8 13.5 10 5.5 14.5 5.5", 1.75),
    ...handle("fl", 4, 13.5),
    ...handle("fl", 14.5, 5.5),
    path("hl cy", plus(18, 17.5))
  ),
  addAudioTrack: picture(
    "An audio track added: its sound, and the plus.",
    path("br rn", sound(3, 13, 5, 6.5, 10)),
    path("hl cy", plus(18, 17.5))
  ),
  addMidiTrack: picture(
    "A MIDI track added: its notes, and the plus.",
    path(
      "br rn",
      pills(
        [
          [2, 9, 14],
          [5.5, 12.5, 9],
          [9.5, 16.5, 4],
        ],
        1.5
      ),
      3
    ),
    path("hl cy", plus(18, 17.5))
  ),
  copyToTrack: picture(
    "A take copied down onto its track.",
    path("br sf rn", pills([[4, 20, 4.5]], 1.5), 3),
    path("hl cy", "M12 8.5V15.5M9 12.5L12 15.5L15 12.5"),
    path("br rn", pills([[4, 20, 19.5]], 1.5), 3)
  ),
  triplets: picture(
    "Triplets: three notes beamed, and the bracket under them.",
    path("br", "M6.5 4.5H19.5", 2),
    path("hl", "M6.5 4V14M13 4V14M19.5 4V14", 1.25),
    path(
      "fl",
      [4.75, 11.25, 17.75]
        .map(
          (x) => `M${x} 15.5a1.85 1.4 -20 1 0 3.5 -1a1.85 1.4 -20 1 0 -3.5 1z`
        )
        .join("")
    ),
    path("hl cy", "M4 18.5V20.75H20V18.5")
  ),
  finerGrid: picture(
    "A finer grid: its lines, and the lines put between them.",
    path("hl sf", "M2.75 2.75H21.25M2.75 21.25H21.25", 1.25),
    path("br", "M4 5V19M12 5V19M20 5V19", 1.5),
    path("br cy", "M8 5V19M16 5V19", 1.5)
  ),
  widerGrid: picture(
    "A wider grid: its lines, and the lines taken from between them.",
    path("hl sf", "M2.75 2.75H21.25M2.75 21.25H21.25", 1.25),
    path("br", "M4 5V19M12 5V19M20 5V19", 1.5),
    path("hl cy ds", "M8 5V19M16 5V19")
  ),
  fit: picture(
    "Every track fitted into the height: the tracks, and the height they fill.",
    path("hl", "M2.75 3H21.25M2.75 21H21.25"),
    path(
      "br sf rn",
      pills(
        [
          [4, 14, 7.5],
          [4, 14, 12],
          [4, 14, 16.5],
        ],
        1.5
      ),
      3
    ),
    path(
      "hl cy",
      "M19 5.25V18.75M16.5 7.75L19 5.25L21.5 7.75M16.5 16.25L19 18.75L21.5 16.25"
    )
  ),

  // INTERFACE
  simplify: picture(
    "Simplify: a line of many points made one curve between two, the curve lit.",
    path(
      "hl sf",
      "M4 17.5L6.5 12.5L8.5 16.5L11 9.5L13 13.5L15.5 5.5L17.5 9.5L20 6.5",
      1.25
    ),
    path("hl cy", "M4 17.5C10 17.5 13 6.5 20 6.5", 1.75),
    ...handle("fl", 4, 17.5),
    ...handle("fl", 20, 6.5)
  ),
  fold: picture(
    "Folded rows: the rows that hold notes kept, the others closed up on them.",
    path(
      "br rn",
      pills(
        [
          [2.5, 8, 12],
          [9.5, 14.5, 12],
          [16, 21.5, 12],
        ],
        1.25
      ),
      2.5
    ),
    path("hl cy", "M12 2.5V8M9 5L12 8L15 5M12 21.5V16M9 19L12 16L15 19")
  ),
  select: picture(
    "Select: a marquee drawn round notes, the ones it takes lit.",
    box("hl ds", 8.5, 2.75, 12.75, 12.5, 1),
    path(
      "br cy rn",
      pills(
        [
          [11, 18.5, 6.5],
          [13, 19, 11.5],
        ],
        1.25
      ),
      2.5
    ),
    path("br rn", pills([[2.75, 9.5, 19.5]], 1.25), 2.5)
  ),
  check: picture(
    "Done, or chosen.",
    path("hl", "M4.5 12.5L9.5 17.5L19.5 6.5", 1.75)
  ),
  scissors: picture(
    "Cut: scissors.",
    circle("hl", 6.5, 17.5, 3),
    circle("hl", 17.5, 17.5, 3),
    path("hl cy", "M8.5 15.25L18.5 3.5M15.5 15.25L5.5 3.5")
  ),
  copy: picture(
    "Copy: a page, and its copy over it.",
    box("hl sf", 2.75, 2.75, 12.5, 12.5, 1.5),
    box("hl dkf cy", 8.75, 8.75, 12.5, 12.5, 1.5)
  ),
  clipboard: picture(
    "Paste: a clipboard, and what it holds.",
    box("hl", 4.25, 4.5, 15.5, 16.75, 1.5),
    box("hl dkf", 8.5, 2.75, 7, 3.75, 1),
    path(
      "br rn cy",
      pills(
        [
          [7.5, 16.5, 11],
          [7.5, 13.5, 15],
        ],
        0.75
      ),
      1.5
    )
  ),
  duplicate: picture(
    "Duplicate: a clip, and its copy right after it.",
    path(
      "hl sf",
      "M4 6.5H9.5A1.25 1.25 0 0 1 10.75 7.75V16.25A1.25 1.25 0 0 1 9.5 17.5H4A1.25 1.25 0 0 1 2.75 16.25V7.75A1.25 1.25 0 0 1 4 6.5ZM2.75 9.25H10.75"
    ),
    path(
      "hl cy",
      "M14.5 6.5H20A1.25 1.25 0 0 1 21.25 7.75V16.25A1.25 1.25 0 0 1 20 17.5H14.5A1.25 1.25 0 0 1 13.25 16.25V7.75A1.25 1.25 0 0 1 14.5 6.5ZM13.25 9.25H21.25"
    )
  ),
  trash: picture(
    "Delete: a bin.",
    path("hl cy", "M3.5 6H20.5M9.5 6V3.5H14.5V6"),
    path("hl", "M6 6L7 20.5H17L18 6"),
    path("hl sf", "M10 10V16.5M14 10V16.5", 1.25)
  ),
  droplet: picture(
    "A colour: a drop, round under its point, and the light on it.",
    path("hl", "M12 2.75L17.41 10.9A6.5 6.5 0 1 1 6.59 10.9Z"),
    path("hl cy", arc(12, 14.5, 4, 205, 255))
  ),
  pencil: picture(
    "Draw, or rename: a pencil.",
    path("hl", "M5.5 15L15.5 5L19 8.5L9 18.5Z"),
    path("hl sf", "M13.5 7L17 10.5", 1.25),
    path("hl cy", "M5.5 15L9 18.5L4 20Z")
  ),
  lock: picture(
    "Locked: the padlock shut.",
    path("hl cy", "M8 10.5V7.5a4 4 0 0 1 8 0v3"),
    box("hl", 4.75, 10.5, 14.5, 10, 2),
    path("br rn", dots([[12, 15.5]]), 2.5)
  ),
  lockOpen: picture(
    "Unlocked: the padlock open.",
    path("hl cy", "M8 10.5V7.5a4 4 0 0 1 7.75-1.4"),
    box("hl", 4.75, 10.5, 14.5, 10, 2),
    path("br rn", dots([[12, 15.5]]), 2.5)
  ),
  link: picture(
    "Linked: two links of a chain, held together, such as values that keep their proportions.",
    path("hl", "M10 8.25H7.25a3.75 3.75 0 0 0 0 7.5H10"),
    path("hl", "M14 8.25h2.75a3.75 3.75 0 0 1 0 7.5H14"),
    path("hl cy", "M8.5 12h7")
  ),
  power: picture(
    "On and off.",
    path("hl cy", "M12 3.25V11", 1.75),
    path("hl", arc(12, 13, 8, 40, 320))
  ),
  clock: picture(
    "Time: a clock.",
    circle("hl", C, C, 9),
    path("hl sf", "M12 4.5V5.75M19.5 12H18.25M12 19.5V18.25M4.5 12H5.75", 1.25),
    path("hl cy", "M12 7.5V12L15.25 14", 1.75)
  ),
  plus: picture("Add.", path("hl", plus(12, 12, 7), 1.75)),
  minus: picture("Take away, or hide.", path("hl", "M5 12H19", 1.75)),
  ellipsis: picture(
    "More: what else can be done.",
    path(
      "br rn",
      dots([
        [5.5, C],
        [12, C],
        [18.5, C],
      ]),
      3.5
    )
  ),
  arrowUp: picture(
    "Up.",
    path("hl", "M12 19.5V4.5M6 10.5L12 4.5L18 10.5", 1.75)
  ),
  arrowDown: picture(
    "Down.",
    path("hl", "M12 4.5V19.5M6 13.5L12 19.5L18 13.5", 1.75)
  ),
  arrowLeft: picture(
    "Left, or back.",
    path("hl", "M19.5 12H4.5M10.5 6L4.5 12L10.5 18", 1.75)
  ),
  arrowRight: picture(
    "Right, or on.",
    path("hl", "M4.5 12H19.5M13.5 6L19.5 12L13.5 18", 1.75)
  ),
  reverse: picture(
    "Played backwards: a hit dying away the other way, and the way back.",
    path("hl cy", "M20.5 5H4M7 2L4 5L7 8"),
    path(
      "br rn",
      peaks(
        at(4, 20, 7),
        (x) => 5 * decay(24 - x, 2, 7) * (0.7 + 0.3 * rnd(x * 3)),
        15
      ),
      1.5
    )
  ),
  chevronRight: picture(
    "A row folded or unfolded.",
    path("hl", "M9 5.5L15.5 12L9 18.5", 1.75)
  ),
  chevronLeft: picture(
    "A chevron to the left: back, or what folds away that way.",
    path("hl", "M15 5.5L8.5 12L15 18.5", 1.75)
  ),
  chevronUp: picture(
    "A chevron up: what opens above, or less.",
    path("hl", "M5.5 15L12 8.5L18.5 15", 1.75)
  ),
  chevronDown: picture(
    "A chevron down: what opens below, a menu or a row.",
    path("hl", "M5.5 9L12 15.5L18.5 9", 1.75)
  ),
  chevronsUpDown: picture(
    "A value picked from a list: up and down.",
    path("hl", "M8 9.25L12 5.25L16 9.25M8 14.75L12 18.75L16 14.75", 1.75)
  ),
  rotateCcw: picture(
    "Given back to what it was: the way round, backwards.",
    path("hl", "M4.75 8.5A8 8 0 1 1 4 13", 1.75),
    path("hl cy", "M4 3.75V8.5H8.75")
  ),
  // BORROWED, FROM THE APPS
  locator: picture(
    "A locator: a flag set at a place in time, on its ruler.",
    path("hl sf", "M2.5 20.5H21.5", 1.25),
    path("hl", "M8 3.5V20.5"),
    path("fl cy", "M8 3.5H17.5L15 7.25L17.5 11H8Z")
  ),
  timeSignature: picture(
    "A time signature: four beats to the bar, each a quarter note.",
    path("hl cy", four(9, 2.5)),
    path("hl", four(9, 13.5))
  ),
  compare: picture(
    "Before and after: the sound as it was, the sound as it is, and the line you hear them across.",
    path("br sf rn", spikes([3.5, 6.25, 9], [4, 6.5, 5])),
    path("br rn", spikes([15, 17.75, 20.5], [5, 7, 4])),
    path("hl cy", "M12 3V21"),
    path("br cy rn ha", dots([[12, 12]]), 3.5)
  ),
  addRack: picture(
    "A rack added: its units, and the plus.",
    unit(2.75, 3, 18.5, 5),
    unit(2.75, 9.5, 12.5, 5),
    path("hl", "M8.25 5.5H13.25M7.75 12H10.25"),
    path("hl cy", plus(18, 18))
  ),
  process: picture(
    "A sound processed: its peaks, and the spark of what is done to it.",
    path("br rn", spikes([3, 6, 9, 12, 15], [4, 7, 8.5, 6, 3.5])),
    path("fl cy", star(19, 5.5, 3.5))
  ),
  zoomIn: picture(
    "Zoom in: the lens, and the plus.",
    lens(),
    path("hl cy", plus(10.5, 10.5, 3))
  ),
  zoomOut: picture(
    "Zoom out: the lens, and the minus.",
    lens(),
    path("hl cy", "M7.5 10.5H13.5")
  ),
  importAudio: picture(
    "A sound brought in: its file, and the arrow into it.",
    path("hl", page(2.75, 2.75, 11, 18.5)),
    path("br sf rn", spikes([5.5, 8.25, 11], [2.5, 4, 3], 13.5)),
    path("hl cy", across(21.5, 15.75, 12))
  ),
  exportAudio: picture(
    "A sound sent out: its file, and the arrow out of it.",
    path("hl", page(2.75, 2.75, 11, 18.5)),
    path("br sf rn", spikes([5.5, 8.25, 11], [2.5, 4, 3], 13.5)),
    path("hl cy", across(15.75, 21.5, 12))
  ),
};

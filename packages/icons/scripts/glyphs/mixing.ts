// Tracks and the mix: what a track does in the mixer (solo, arm, monitor, pan, send) and where its sound goes
// (a bus, a group, the master), and what is done to it there (phase, width, freeze, bounce); MIDI, its notes and
// its controllers, and the instruments that play it.
import {
  arc,
  box,
  C,
  CONE,
  circle,
  clip,
  dots,
  f,
  keys,
  type Picture,
  path,
  picture,
  pills,
  plot,
  polar,
  scalePath,
  spikes,
} from "./kit.ts";

/** A snowflake: three strokes through the middle, each arm branching near its end. */
const snowflake = (r = 9, at = 5.75, b = 2.5) =>
  [0, 60, 120]
    .map((a) => {
      const [x0, y0] = polar(C, C, r, a);
      const [x1, y1] = polar(C, C, r, a + 180);
      return `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
    })
    .concat(
      [0, 60, 120, 180, 240, 300].map((d) => {
        const [px, py] = polar(C, C, at, d);
        const [ax, ay] = polar(px, py, b, d - 45);
        const [bx, by] = polar(px, py, b, d + 45);
        return `M${f(ax)} ${f(ay)}L${f(px)} ${f(py)}L${f(bx)} ${f(by)}`;
      })
    )
    .join("");

/** A note's head, as notation draws it: a filled oval, tilted, `6.5 * k` across. */
const head = (cx: number, cy: number, k = 1) => {
  const p = (dx: number, dy: number) => `${f(cx + dx * k)} ${f(cy + dy * k)}`;
  return `M${p(-3.25, 1.1)}C${p(-3.6, -1.1)} ${p(0.75, -3.2)} ${p(2.9, -1.75)}C${p(4.5, -0.5)} ${p(0.4, 3.35)} ${p(-3.25, 1.1)}Z`;
};
/** A wheel's slot and its wheel, as a keyboard's pitch and modulation wheels are drawn, from `x`. */
const wheel = (x: number, mark: number) => [
  ...box("hl", x, 5, 5.5, 14, 2),
  ...path("hl sf", `M${x + 2.75} 7.5V16.5`, 1.25),
  ...path("hl cy", `M${x + 1.25} ${mark}H${x + 4.25}`),
];

export const mixing: Record<string, Picture> = {
  // MIXING
  solo: picture(
    "A track soloed: its sound alone, the lanes of the others silent.",
    path("hl sf", "M2.5 5H21.5M2.5 19H21.5", 1.25),
    path(
      "br cy rn",
      spikes([4.5, 7.5, 10.5, 13.5, 16.5, 19.5], [2.5, 4, 5, 3.5, 4.5, 2])
    )
  ),
  arm: picture(
    "A track armed to record: its record button, lit.",
    circle("hl", C, C, 7.5),
    circle("fl rd", C, C, 3.75)
  ),
  monitor: picture(
    "Input monitoring: what comes in, heard as it comes.",
    path("hl", scalePath(CONE, 1, 8.5, 0)),
    path("hl cy", "M2.5 12H9M6.5 9.5L9 12L6.5 14.5")
  ),
  pan: picture(
    "Pan: a sound placed between left and right, here a little right of the middle.",
    path("hl sf", arc(C, C, 9, -135, 135)),
    path("hl", "M12 2.5V5"),
    path("hl cy", arc(C, C, 9, 0, 50), 1.75),
    circle("hl", C, C, 5),
    path("hl", `M${C} ${C}L${polar(C, C, 5, 50).map(f).join(" ")}`)
  ),
  send: picture(
    "A send: a track's signal, and the share of it sent off to a bus.",
    path("hl", "M2.5 16.5H21.5"),
    path("hl cy", "M8 16.5C8 11 12 7.5 17.5 7.5M14.5 4.5L17.5 7.5L14.5 10.5")
  ),
  bus: picture(
    "A bus: the tracks sent into it, summed, and its one way out.",
    path("hl", "M5.5 3.5V10M12 3.5V10M18.5 3.5V10M12 14V20.5"),
    box("fl cy", 2.5, 10.25, 19, 3.5, 1.75)
  ),
  group: picture(
    "A group: its track on top, and the tracks gathered under it.",
    box("fl cy", 2.5, 3.5, 19, 3.5, 1.75),
    path("hl sf", "M4.25 7V17.5H7M4.25 12H7", 1.25),
    box("fl sf", 7.5, 10.25, 14, 3.5, 1.75),
    box("fl sf", 7.5, 15.75, 14, 3.5, 1.75)
  ),
  master: picture(
    "The master: every track summed, and out to the speakers.",
    path("hl sf", "M2.5 5L10 12M2.5 12H10M2.5 19L10 12", 1.25),
    path("hl cy", scalePath(CONE, 1, 8.5, 0))
  ),
  phase: picture(
    "Phase inverted: the polarity sign.",
    circle("hl", C, C, 6.5),
    path("hl cy", "M5.5 18.5L18.5 5.5")
  ),
  width: picture(
    "Stereo width: the image pushed out to its edges.",
    path("hl", "M3.5 6V18M20.5 6V18"),
    path(
      "hl cy",
      "M10 12H6.5M8.75 9.5L6.25 12L8.75 14.5M14 12H17.5M15.25 9.5L17.75 12L15.25 14.5"
    )
  ),
  freeze: picture(
    "Freeze: a track rendered and held, as a snowflake.",
    path("hl cy", snowflake())
  ),
  bounce: picture(
    "A bounce: a track's sound printed into a clip.",
    path("br sf rn", spikes([3, 5.5, 8], [4.5, 8, 5.5])),
    path("hl cy", "M10 12H14M12.5 10L14.5 12L12.5 14"),
    clip(16, 4.5, 6, 15)
  ),

  // MIDI
  velocity: picture(
    "Velocity: how hard each note was played, one of them being set.",
    path("hl sf", "M2.5 20.5H21.5", 1.25),
    path("hl", "M4.5 20.5V10.5M14.5 20.5V13.5M19.5 20.5V9.5"),
    path(
      "br rn",
      dots([
        [4.5, 10.5],
        [14.5, 13.5],
        [19.5, 9.5],
      ]),
      3.5
    ),
    path("hl cy", "M9.5 20.5V6.5"),
    path("br cy rn", dots([[9.5, 6.5]]), 3.5)
  ),
  quantize: picture(
    "Quantize: notes set on the grid, the one just snapped lit.",
    path("hl sf", "M4.5 3V21M12 3V21M19.5 3V21", 1.25),
    path(
      "br rn",
      pills(
        [
          [4.5, 10.5, 6.5],
          [4.5, 9, 17.5],
        ],
        1.25
      ),
      2.5
    ),
    path("br cy rn", pills([[12, 18.5, 12]], 1.25), 2.5)
  ),
  legato: picture(
    "Legato: notes held each until the next, under the slur that joins them.",
    path(
      "br rn",
      pills(
        [
          [2.5, 9, 19.5],
          [9, 15.5, 16],
          [15.5, 21.5, 12.5],
        ],
        1.25
      ),
      2.5
    ),
    path("hl cy", "M3 13C6 6 15.5 3.5 21 7.5")
  ),
  invert: picture(
    "Inverted: notes turned upside down about a line, the turned ones lit.",
    path("hl sf ds", "M2.5 12H21.5", 1.25),
    path(
      "br rn",
      pills(
        [
          [3, 10, 8.5],
          [14, 21, 4.5],
        ],
        1.25
      ),
      2.5
    ),
    path(
      "br cy rn",
      pills(
        [
          [3, 10, 15.5],
          [14, 21, 19.5],
        ],
        1.25
      ),
      2.5
    )
  ),
  chance: picture(
    "Chance: the die a note's playing is left to, its middle pip lit.",
    box("hl", 3.75, 3.75, 16.5, 16.5, 2),
    path(
      "br rn",
      dots([
        [8.5, 8.5],
        [15.5, 15.5],
      ]),
      3.5
    ),
    path("br cy rn", dots([[12, 12]]), 3.5)
  ),
  chord: picture(
    "A chord: its notes stacked on a staff, on one stem.",
    path("hl sf", "M2.5 7H21.5M2.5 11H21.5M2.5 15H21.5M2.5 19H21.5", 1.25),
    path("fl cy", head(10, 19, 0.8) + head(10, 15, 0.8) + head(10, 11, 0.8)),
    path("hl", "M12.5 18.5V3.5")
  ),
  scale: picture(
    "A scale: its notes climbing the staff, one after the other.",
    path("hl sf", "M2.5 9H21.5M2.5 13H21.5M2.5 17H21.5", 1.25),
    path(
      "fl cy",
      head(4.5, 19, 0.75) +
        head(9.5, 17, 0.75) +
        head(14.5, 15, 0.75) +
        head(19.5, 13, 0.75)
    ),
    path("hl", "M6.5 18.5V9.5M11.5 16.5V7.5M16.5 14.5V5.5M21.5 12.5V3.5")
  ),
  arpeggiator: picture(
    "An arpeggiator: a chord played one note after the other, up and back down, the top one lit.",
    path(
      "br rn",
      pills(
        [
          [2, 9, 17],
          [6.5, 13.5, 12],
          [15, 22, 12],
        ],
        1.5
      ),
      3
    ),
    path("br rn cy", pills([[11, 18, 7]], 1.5), 3)
  ),
  pitchBend: picture(
    "Pitch bend: its wheel, pushed up, and the note it bends.",
    wheel(2.75, 9),
    path("hl sf ds", "M14 16.5H21.75", 1.25),
    path("hl", "M10.5 16.5H14C17 16.5 17.5 8 21.75 8", 1.75)
  ),
  modWheel: picture(
    "The modulation wheel: its wheel, and the note it makes shake.",
    wheel(2.75, 15),
    path(
      "hl",
      plot(
        (x) => 12 - (x - 11.5) * 0.45 * Math.sin((x - 11.5) * 1.6),
        11.5,
        21.5,
        40
      )
    )
  ),
  sustain: picture(
    "The sustain pedal: its base, its pivot, and its plate pressed down.",
    box("fl sf", 3, 17.5, 18, 3, 1),
    path("fl cy", "M5.25 15.25L19.25 8.5L20.25 10.75L6.25 17.5Z"),
    circle("fl", 5.75, 16.5, 1.75)
  ),
  sampler: picture(
    "A sampler: a sound, played from the keys under it.",
    path(
      "br rn cy",
      spikes([5, 8.5, 12, 15.5, 19], [1.5, 3, 4, 2.5, 1.5], 6.25)
    ),
    keys(2.5, 13.5, 19, 8, 5, [0, 1, 3], 4.75)
  ),
  drumMachine: picture(
    "A drum machine: its pads, one struck.",
    box("hl", 2.75, 4.5, 18.5, 15, 2),
    path("hl sf", "M6 8H18", 1.25),
    box("fl sf", 5.5, 11, 3.5, 3, 1),
    box("fl cy", 10.25, 11, 3.5, 3, 1),
    box("fl sf", 15, 11, 3.5, 3, 1),
    box("fl sf", 5.5, 15, 3.5, 2.5, 1),
    box("fl sf", 10.25, 15, 3.5, 2.5, 1),
    box("fl sf", 15, 15, 3.5, 2.5, 1)
  ),
};

// Tracks and the mix: what a track does in the mixer (solo, arm, monitor, pan, send) and where its sound goes
// (a bus, a group, the master), and what is done to it there (phase, width, freeze, bounce).
import {
  arc,
  box,
  C,
  CONE,
  circle,
  f,
  type Picture,
  path,
  picture,
  pills,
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
    "A track armed to record: its header, and the record button lit.",
    box("hl", 2.75, 7, 18.5, 10, 2),
    circle("fl rd", 7.5, C, 2.5),
    path("hl sf", "M11.5 10.5H18M11.5 13.5H16", 1.25)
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
    box("fl", 2.5, 10.25, 19, 3.5, 1.75)
  ),
  group: picture(
    "A group: its track on top, and the tracks gathered under it.",
    box("fl", 2.5, 3.5, 19, 3.5, 1.75),
    path("hl sf", "M4.25 7V17.5H7M4.25 12H7", 1.25),
    box("fl sf", 7.5, 10.25, 14, 3.5, 1.75),
    box("fl sf", 7.5, 15.75, 14, 3.5, 1.75)
  ),
  master: picture(
    "The master: every track summed, and out to the speakers.",
    path("hl sf", "M2.5 5L10 12M2.5 12H10M2.5 19L10 12", 1.25),
    path("hl", scalePath(CONE, 1, 8.5, 0))
  ),
  phase: picture(
    "Phase inverted: the polarity sign, its stroke lit.",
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
    path("hl", snowflake())
  ),
  bounce: picture(
    "A bounce: notes played into a sound.",
    path(
      "br sf rn",
      pills(
        [
          [2.5, 7, 7],
          [4, 8.5, 12],
          [2.5, 6, 17],
        ],
        1.25
      ),
      2.5
    ),
    path("hl cy", "M10 12H14M12.5 10L14.5 12L12.5 14"),
    path("br rn", spikes([16.5, 19, 21.5], [3.5, 6, 4]))
  ),
};

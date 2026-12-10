// Controls, displays and the transport: what a person turns, reads and presses.
import {
  arc,
  B,
  box,
  C,
  CONE,
  circle,
  dots,
  f,
  ground,
  hump,
  keys,
  L,
  type Picture,
  path,
  picture,
  plot,
  polar,
  R,
  slash,
  spikes,
  theirs,
  under,
} from "./kit.ts";

/** The play's triangle, its corners rounded by a line drawn round it. */
const PLAY = "M8 5.5v13l10.5-6.5z";
/** The metronome's case. */
const METRONOME = "M9.4 3.5h5.2l4 17H5.4z";

export const controls: Record<string, Picture> = {
  // CONTROLS
  knob: picture(
    "A knob: its travel, the value it is set to, its body and its pointer.",
    path("hl sf", arc(C, C, 9, -135, 135)),
    path("hl cy", arc(C, C, 9, -135, 45), 1.75),
    circle("hl", C, C, 5),
    path("hl", `M${C} ${C}L${polar(C, C, 5, 45).map(f).join(" ")}`)
  ),
  faders: picture(
    "Faders: three slots, each level under its cap, the one being set lit.",
    path("hl sf", "M5 3V21M12 3V21M19 3V21", 1.25),
    path("br rn", "M5 14V21M12 8V21M19 11V21", 1.5),
    box("fl", 2.75, 12.75, 4.5, 2.5, 0.75),
    box("fl cy", 9.75, 6.75, 4.5, 2.5, 0.75),
    box("fl", 16.75, 9.75, 4.5, 2.5, 0.75)
  ),
  fader: picture(
    "A fader: its scale, its slot, the level under its cap.",
    path("hl sf", "M5 4H7M5 8H7M5 12H7M5 16H7M5 20H7", 1.25),
    path("hl sf", "M14 3V21", 1.25),
    path("br rn", "M14 11V21", 1.5),
    box("fl cy", 10, 8.75, 8, 3.5, 1)
  ),
  xyPad: picture(
    "A pad that holds two values: its field, and the point set across and up.",
    box("hl", 2.75, 2.75, 18.5, 18.5, 2),
    path("hl sf", "M15 3V21M3 9H21", 1.25),
    path("br cy rn ha", dots([[15, 9]]), 3.5)
  ),
  pad: picture(
    "A drum pad: its rim, and the rubber struck.",
    box("hl", 3.5, 3.5, 17, 17, 2),
    box("fl sf", 7.5, 7.5, 9, 9, 1),
    path("br cy rn", dots([[17, 7]]), 2.5)
  ),
  piano: picture(
    "A keyboard: its white keys, the black keys between them.",
    keys(2.5, 6.25, 19, 11.5, 5, [0, 1, 3], 6.75, 2)
  ),
  mute: picture(
    "A track's mute: its speaker, its sound struck out.",
    path("hl", CONE),
    path(
      "hl sf",
      "M14.18 8.82A4.5 4.5 0 0 1 14.18 15.18M17.01 5.99A8.5 8.5 0 0 1 17.01 18.01"
    ),
    slash(3.5, 3.5, 20.5, 20.5)
  ),

  // DISPLAYS
  waveform: picture(
    "A sound drawn whole: its peaks in the soft ink, its body inside them, lit (audio.js's).",
    theirs("gl-waveform", (x, y) => [x, 12 + 0.85 * (y - 12)]).map((each) =>
      each.ink ? each : { ...each, ink: "accent" as const }
    )
  ),
  meter: picture(
    "A level meter: two channels against their scale, the peak held over one.",
    path("br sf", "M9 21V3M15 21V3", 3.5),
    path("br", "M9 21V10M15 21V13", 3.5),
    path("br cy", "M7.25 6.5H10.75", 1.5)
  ),
  gauge: picture(
    "A dial gauge: its scale, its needle, the pivot.",
    path("hl sf", arc(C, 14, 9, -110, 110)),
    path(
      "hl sf",
      [-110, -55, 0, 55, 110]
        .map((a) => {
          const [x0, y0] = polar(C, 14, 9, a);
          const [x1, y1] = polar(C, 14, 6.75, a);
          return `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
        })
        .join(""),
      1.25
    ),
    path("hl cy", `M${C} 14L${polar(C, 14, 8, 38).map(f).join(" ")}`, 1.75),
    circle("fl", C, 14, 1.75)
  ),
  spectrum: picture(
    "A spectrum: the level at each frequency, the area under it.",
    (() => {
      const S = (p: number) =>
        (0.1 +
          0.95 * hump(p, 0.18, 0.1) +
          0.6 * hump(p, 0.4, 0.09) +
          0.45 * hump(p, 0.62, 0.08) +
          0.25 * hump(p, 0.82, 0.07)) *
        (1 - 0.3 * p);
      const y = (x: number) => B - 17 * S((x - L) / (R - L));
      return [...path("fl sf", under(y, L, R)), ...path("hl cy", plot(y))];
    })()
  ),
  waterfall: picture(
    "Spectra one behind the other, its peak moving as time goes back, each hidden, with a gap, where a nearer one stands.",
    [0.56, 0.42, 0.28].flatMap((peak, i) => {
      const k = 2 - i;
      const x0 = L + 2.5 * k;
      const x1 = x0 + 15;
      const base = B - 0.5 - 5.5 * k;
      const y = (x: number) => {
        const p = (x - x0) / (x1 - x0);
        return (
          base -
          8 *
            Math.sin(Math.PI * p) ** 0.7 *
            (0.25 + hump(p, peak, 0.16) + 0.4 * hump(p, peak + 0.3, 0.09))
        );
      };
      return [
        ...(k < 2
          ? path(
              "dk",
              ground(y, x0, x1, (k ? 1.25 : 1.75) / 2 + 0.75, base + 1, 32)
            )
          : []),
        ...path(k ? "hl sf" : "hl cy", plot(y, x0, x1, 32), k ? 1.25 : 1.75),
      ];
    })
  ),
  scope: picture(
    "An oscilloscope's trace, and the level it is triggered at, marked at its edge.",
    path("hl sf ds", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      plot((x) => {
        const a = (2 * Math.PI * (x - L)) / 10;
        return C - 6 * (Math.sin(a) + 0.35 * Math.sin(2 * a + 0.6));
      }, 4.5),
      1.75
    ),
    path("fl cy", `M${L} ${C - 2.5}L${L + 3} ${C}L${L} ${C + 2.5}Z`)
  ),
  plot: picture(
    "A curve on its axes, and the point dragged on it.",
    path("hl sf", "M2.75 3V21.25H21", 1.25),
    path(
      "hl",
      plot((x) => 19 - 15 * ((x - L) / 20) ** 2.2, 5, R),
      1.75
    ),
    path("br cy rn ha", dots([[15, 19 - 15 * (13 / 20) ** 2.2]]), 3.5)
  ),

  // TRANSPORT
  play: picture("Play.", path("fl cy", PLAY), path("hl cy", PLAY)),
  pause: picture(
    "Pause.",
    box("fl cy", 6.25, 5, 3.75, 14, 1),
    box("fl cy", 14, 5, 3.75, 14, 1)
  ),
  stop: picture("Stop.", box("fl cy", 5.75, 5.75, 12.5, 12.5, 1.5)),
  record: picture("Record.", circle("fl rd", C, C, 6.5)),
  skipBack: picture(
    "Back to the start: its bar, and the way back to it.",
    path("br", "M6 5.5V18.5", 2.25),
    path("fl cy", "M18.5 5.5v13L9 12z"),
    path("hl cy", "M18.5 5.5v13L9 12z")
  ),
  fastForward: picture(
    "Forward, fast: one step, and the next lit.",
    path("fl", "M5 7v10l6.5-5z"),
    path("hl", "M5 7v10l6.5-5z"),
    path("fl cy", "M12.5 7v10l6.5-5z"),
    path("hl cy", "M12.5 7v10l6.5-5z")
  ),
  skipForward: picture(
    "On to the end: the way there, and its bar.",
    path("fl cy", "M5.5 5.5v13L15 12z"),
    path("hl cy", "M5.5 5.5v13L15 12z"),
    path("br", "M18 5.5V18.5", 2.25)
  ),
  previousMarker: picture(
    "Back to the locator before: its flag, and the way back to it.",
    path("hl", "M5 4.5V19.5"),
    path("fl", "M5 4.5H10L8.75 6.75L10 9H5Z"),
    path("fl cy", "M20 6.5v11l-7.5-5.5z"),
    path("hl cy", "M20 6.5v11l-7.5-5.5z")
  ),
  nextMarker: picture(
    "On to the next locator: the way there, and its flag.",
    path("fl cy", "M4 6.5v11l7.5-5.5z"),
    path("hl cy", "M4 6.5v11l7.5-5.5z"),
    path("hl", "M19 4.5V19.5"),
    path("fl", "M19 4.5H14L15.25 6.75L14 9H19Z")
  ),
  loop: picture(
    "A loop: two arrows going round, the one going on lit.",
    path(
      "hl cy",
      "M3.5 12V9.75A2.75 2.75 0 0 1 6.25 7H19.5M16.5 4L19.5 7L16.5 10"
    ),
    path(
      "hl",
      "M20.5 12V14.25A2.75 2.75 0 0 1 17.75 17H4.5M7.5 20L4.5 17L7.5 14"
    )
  ),
  metronome: picture(
    'A metronome: its case, and its needle with its weight, leaning (`data-part="needle"`), which swings about 12.1, 15.1.',
    path("hl", METRONOME),
    path("hl", "M6.6 17H17.4"),
    path("hl cy part:needle", "M12.1 15.1L18.1 7.1"),
    path("br cy rn part:needle", dots([[16.55, 9.17]]), 3)
  ),
  punchIn: picture(
    "Recording from a place: the sound already there before its bar, the sound recorded after it.",
    path("br sf rn", spikes([3, 5.75, 8.5], [3, 5, 3.5])),
    path("br", "M11.5 3.5V20.5", 2),
    path("br rd rn", spikes([14.5, 17.5, 20.5], [5, 7.5, 4]))
  ),
  punchOut: picture(
    "Recording until a place: the sound recorded before its bar, the sound already there after it.",
    path("br rd rn", spikes([3.5, 6.5, 9.5], [4, 7.5, 5])),
    path("br", "M12.5 3.5V20.5", 2),
    path("br sf rn", spikes([15.5, 18.25, 21], [3.5, 5, 3]))
  ),
  countIn: picture(
    "The beats counted before the bar, the first accented.",
    path("br cy rn", dots([[4, C]]), 3.5),
    path(
      "br rn",
      dots([
        [8.5, C],
        [13, C],
      ]),
      3.5
    ),
    path("hl", "M18 5V19", 1.75)
  ),
  automationArm: picture(
    "Automation armed: the line written on its lane, and the dot that writes it.",
    path("hl sf", "M2.5 20.5H21.5", 1.25),
    path("hl", "M2.5 17H7.5L13 8.5H14.75", 1.75),
    circle("fl rd", 19, 8.5, 2.75)
  ),
};

// What makes and changes a sound: the signal's ends, the effects, the oscillators and the filters; the docs'
// own pictures; and audio.js's utilities, drawn as its modules are.
import {
  arc,
  at,
  audible,
  B,
  box,
  C,
  circle,
  dB2,
  decay,
  dots,
  f,
  hump,
  L,
  line,
  live,
  log10,
  mag2,
  type Picture,
  path,
  peaks,
  picture,
  pills,
  plot,
  polar,
  R,
  response,
  ring,
  rnd,
  said,
  slash,
  spikes,
  star,
  T,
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

/** A response over the audible range, held in the field, across `x0` to `x1`. */
const held = (
  dB: (hz: number) => number,
  y: (v: number) => number,
  x0 = L,
  x1 = R,
  n = 64
) => {
  const hz = audible(x0, x1);
  return line(
    at(x0, x1, n + 1).map(
      (x) => [x, Math.min(B, Math.max(T, y(dB(hz(x)))))] as const
    )
  );
};
/** The middle of the audible range, where the filters are set. */
const F0 = 632;
const Q = Math.SQRT1_2;
/** A second-order filter's response in dB, `top` its numerator's size squared at `w`. */
const second =
  (top: (w: number) => number, q = Q) =>
  (hz: number) => {
    const w = hz / F0;
    return dB2(top(w) / mag2(1 - w * w, w / q));
  };
const shelf = (g: number, high: boolean) => (hz: number) => {
  const A = 10 ** (g / 40);
  const w = high ? F0 / hz : hz / F0;
  const k = (w * Math.sqrt(A)) / Q;
  return dB2((A * A * mag2(A - w * w, k)) / mag2(1 - A * w * w, k));
};
const bell = (g: number, q: number) => (hz: number) => {
  const A = 10 ** (g / 40);
  const w = hz / F0;
  const d = 1 - w * w;
  return dB2(mag2(d, (w * A) / q) / mag2(d, w / (A * q)));
};
/** A pass or a cut: flat at 7, 30 dB down at the field's foot. */
const passY = (v: number) => 7 - 0.5 * v;
/** A shelf or a bell, about the flat line through the middle. */
const boostY = (v: number) => C - 0.75 * v;
const filter = (
  about: string,
  dB: (hz: number) => number,
  y: (v: number) => number,
  flat: boolean
) =>
  picture(
    about,
    flat ? path("hl sf", `M${L} ${C}H${R}`, 1.25) : [],
    path("hl", held(dB, y), 1.75),
    path("br cy rn", dots([[C, Math.min(B - 0.75, y(dB(F0)))]]), 3.5)
  );

/** One period of a wave across the field, about its axis. */
const wave = (about: string, y: (p: number) => number) =>
  picture(
    about,
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      plot((x) => C - 7.5 * y(Math.min(0.9999, (x - L) / 20)), L, R, 400),
      1.75
    )
  );

/** A speaker of a pair: its cabinet, its woofer and its tweeter, `x` its left. */
/** A speaker, as audio.js draws its speakers: its box and its cone, `w` by `h` about the middle. */
const cabinet = (x: number, w: number, h: number) => [
  ...box("hl", x, C - h / 2, w, h, 1),
  ...circle("fl", x + w / 2, C, w / 2 - 1),
];

/** A microphone, `dx` across: its capsule, its grille and its stand. */
const micOf = (dx: number) => [
  ...box("hl", 8.25 + dx, 2.75, 7.5, 11.75, 3.75),
  ...path(
    "hl sf",
    `M${10.5 + dx} 7H${13.5 + dx}M${10.5 + dx} 10H${13.5 + dx}`,
    1.25
  ),
  ...path(
    "hl",
    `M${4.5 + dx} 11A7.5 7.5 0 0 0 ${19.5 + dx} 11M${12 + dx} 18.5V21.25M${8 + dx} 21.25H${16 + dx}`
  ),
];

export const sound_: Record<string, Picture> = {
  // SIGNAL
  mic: picture("A microphone: its capsule and its stand.", micOf(0)),
  micon: picture(
    "A microphone on: its capsule and its stand, and the live dot.",
    micOf(-1),
    live(20, 4)
  ),
  micslash: picture(
    "A microphone off: its capsule and its stand, struck through.",
    micOf(0),
    slash(4, 3.5, 20, 19.5)
  ),
  speaker: picture(
    "A monitor: its cabinet, its tweeter and its woofer.",
    box("hl", 6, 3, 12, 18, 2),
    circle("fl", C, 7.5, 1.25),
    circle("hl", C, 14.5, 3.75),
    circle("fl", C, 14.5, 1.25)
  ),
  headphones: picture(
    "Headphones: the band, and the two cups.",
    path("hl", "M4 15V12a8 8 0 0 1 16 0v3"),
    box("fl", 2.75, 13, 4.5, 8, 1.5),
    box("fl", 16.75, 13, 4.5, 8, 1.5)
  ),
  midi: picture(
    "A MIDI socket: its five pins round it, and its notch.",
    circle("hl", C, C, 9),
    path(
      "br rn",
      dots([-90, -45, 0, 45, 90].map((a) => polar(C, 13, 5.5, a))),
      2.25
    ),
    path("br", "M10.5 3.75H13.5", 2)
  ),
  stereo: picture(
    "Stereo: two speakers, left and right, each playing towards the other.",
    cabinet(2.75, 5, 8),
    cabinet(16.25, 5, 8),
    path("hl cy", arc(5.25, C, 4.75, 55, 125) + arc(18.75, C, 4.75, 235, 305))
  ),
  mono: picture(
    "Mono: one speaker in the middle, its sound the same on both sides.",
    cabinet(9, 6, 8),
    path("hl cy", arc(C, C, 6.5, 55, 125) + arc(C, C, 6.5, 235, 305))
  ),
  tape: picture(
    "A cassette: its two reels, and the tape between them.",
    box("hl", 2.75, 5, 18.5, 14, 2),
    path("hl", ring(8.5, 10.5, 2) + ring(15.5, 10.5, 2)),
    path("hl sf", "M8.5 12.5H15.5", 1.25),
    path("hl sf", "M7 19L8.5 15.5H15.5L17 19", 1.25)
  ),
  vinyl: picture(
    "A record: its grooves, its label, the hole through it.",
    circle("hl", C, C, 9),
    path("hl sf", ring(C, C, 6), 1.25),
    circle("fl", C, C, 2.5),
    circle("dk", C, C, 0.75)
  ),
  jack: picture(
    "A jack plug: its cable, its body, its tip.",
    path("hl sf", "M2 12H6.5"),
    box("fl", 6.5, 9, 7.5, 6, 1),
    path("br", "M14 12H21.5", 2.25),
    box("dk", 18, 10, 0.75, 4)
  ),
  patchbay: picture(
    "A patchbay: its two rows of sockets, and the cable patched from one to the other.",
    path(
      "hl",
      [ring(6, 7, 1.5), ring(14, 7, 1.5), ring(18, 7, 1.5)]
        .concat([ring(6, 17, 1.5), ring(10, 17, 1.5), ring(18, 17, 1.5)])
        .join("")
    ),
    path("hl cy", "M10 7C10 13 14 11 14 17", 1.75),
    path(
      "br cy rn",
      dots([
        [10, 7],
        [14, 17],
      ]),
      3.5
    )
  ),
  audiograph: picture(
    "Nodes connected into a graph, the one sounding lit.",
    path("hl", "M5 12L12 5.5M5 12L12 18.5M12 5.5L19 12M12 18.5L19 12"),
    circle("hl dkf", 5, 12, 2.25),
    circle("hl dkf", 12, 5.5, 2.25),
    circle("hl dkf", 12, 18.5, 2.25),
    circle("fl cy", 19, 12, 2.5)
  ),

  // EFFECTS
  amp: picture(
    "An amplifier: its panel with its knobs and its lamp lit, and its two speakers.",
    box("hl", 2.75, 4.75, 18.5, 14.5, 1.5),
    path("hl sf", "M3.5 9H20.5", 1.25),
    path(
      "br rn",
      dots([
        [6.5, 6.9],
        [9.5, 6.9],
      ]),
      1.75
    ),
    path("br cy rn", dots([[17.5, 6.9]]), 2),
    circle("fl", 8, 14.1, 2),
    circle("fl", 16, 14.1, 2)
  ),
  spatial: picture(
    "A source placed between two speakers.",
    box("hl", 2.75, 4, 5.5, 7, 1),
    circle("fl", 5.5, 7.5, 1.25),
    box("hl", 15.75, 4, 5.5, 7, 1),
    circle("fl", 18.5, 7.5, 1.25),
    path("hl sf", "M7 12.5L10 15.5M17 12.5L14 15.5", 1.25),
    circle("hl", C, 17.5, 3),
    circle("fl cy", C, 7.5, 1.75)
  ),
  rack: picture(
    "A unit of a rack: its screws, its knob, its lamp lit.",
    box("hl", 2.75, 6.75, 18.5, 10.5, 1),
    path(
      "br sf rn",
      dots([
        [5, 9.25],
        [5, 14.75],
        [19, 9.25],
        [19, 14.75],
      ]),
      1.5
    ),
    path("hl", ring(10, C, 2.25), 1.25),
    path("br sf rn", pills([[13, 16.25, C]], 0.75), 1.5),
    path("br cy rn", dots([[16, 9.25]]), 1.75)
  ),
  compressor: picture(
    "A compressor's curve, what comes in against what goes out: one to one up to the threshold, flatter over it, the line it would have gone on dashed.",
    (() => {
      const t = -24;
      const ratio = 4;
      const knee = 12;
      const out = (v: number) => {
        if (v < t - knee / 2) {
          return v;
        }
        if (v > t + knee / 2) {
          return t + (v - t) / ratio;
        }
        return v + ((1 / ratio - 1) * (v - t + knee / 2) ** 2) / (2 * knee);
      };
      const x = (v: number) => R + (20 * v) / 60;
      const y = (v: number) => T - (20 * v) / 60;
      return [
        ...path("hl sf", "M2 2V22H22", 1.25),
        ...path("hl sf ds", `M${f(x(t))} ${f(y(t))}L22 2`, 1.25),
        ...path(
          "hl",
          line(at(-60, 0, 41).map((v) => [x(v), y(out(v))] as const)),
          1.75
        ),
        ...path("br cy rn", dots([[x(t), y(out(t))]]), 3.5),
      ];
    })()
  ),
  delay: picture(
    "An echo: the same hit, quieter each time it comes back.",
    path("br rn", spikes([4, 9, 14, 19], [8, 6.25, 4.5, 3]))
  ),
  reverb: picture(
    "A room's answer to a clap: the sound straight, its first reflections, the tail dying away.",
    path(
      "br rn",
      spikes(
        [4, 7, 9.5, ...at(12, 21.5, 6)],
        [8.5, 5.5, 4.5, ...at(12, 21.5, 6).map((x) => 4.25 * decay(x, 11, 4.5))]
      )
    )
  ),
  distortion: picture(
    "A wave driven until it clips: its crests cut off, and what was cut.",
    (() => {
      const a = (x: number) => 9 * Math.sin((2 * Math.PI * (x - L)) / 20);
      const crest = (x0: number, x1: number) =>
        plot((x) => C - a(x), x0, x1, 16);
      // Where the wave passes 5: its crest from there to where it comes back.
      const edge = (Math.asin(5 / 9) / (2 * Math.PI)) * 20;
      return [
        ...path(
          "hl sf",
          crest(L + edge, L + 10 - edge) + crest(L + 10 + edge, R - edge),
          1.25
        ),
        ...path(
          "hl",
          plot((x) => C - Math.max(-5, Math.min(5, a(x))), L, R, 80),
          1.75
        ),
      ];
    })()
  ),
  limiter: picture(
    "A limiter: a sound's peaks held under its ceiling, above and below.",
    path(
      "br rn",
      spikes([4, 7.25, 10.5, 13.75, 17, 20.25], [2.5, 4.5, 3, 4.5, 4.5, 2])
    ),
    path("hl cy", "M2.5 6.25H21.5M2.5 17.75H21.5")
  ),
  gate: picture(
    "A gate's curve: shut under its threshold, one to one over it, the line it would have gone on dashed.",
    (() => {
      const t = -36;
      const out = (v: number) => (v >= t ? v : Math.max(-60, t + (v - t) * 4));
      const x = (v: number) => R + (20 * v) / 60;
      const y = (v: number) => T - (20 * v) / 60;
      return [
        ...path("hl sf", "M2 2V22H22", 1.25),
        ...path("hl sf ds", `M2 22L${f(x(t))} ${f(y(t))}`, 1.25),
        ...path(
          "hl",
          line(at(-60, 0, 61).map((v) => [x(v), y(out(v))] as const)),
          1.75
        ),
        ...path("br cy rn", dots([[x(t), y(t)]]), 3.5),
      ];
    })()
  ),
  deesser: picture(
    "A de-esser: the response flat, cut where a voice's s hisses, and the cut being made.",
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      response((hz) => -10 * hump(log10(hz / 6300), 0, 0.2), boostY),
      1.75
    ),
    path(
      "br cy rn",
      dots([[L + (20 * log10(6300 / 20)) / 3, boostY(-10)]]),
      3.5
    )
  ),
  chorus: picture(
    "A chorus: the same wave, played again a little out of step, twice.",
    path(
      "hl sf",
      [0.55, -0.55]
        .map((phase) =>
          plot(
            (x) => C - 6 * Math.sin((2 * Math.PI * (x - L)) / 13 + phase),
            L,
            R,
            60
          )
        )
        .join(""),
      1.25
    ),
    path(
      "hl",
      plot((x) => C - 6 * Math.sin((2 * Math.PI * (x - L)) / 13), L, R, 60),
      1.75
    )
  ),
  flanger: picture(
    "A flanger: a comb of notches across the sound, close and regular.",
    path("hl sf", `M${L} 6H${R}`, 1.25),
    path(
      "hl",
      plot(
        (x) =>
          6 + 12 * (1 - Math.abs(Math.cos((Math.PI * (x - L)) / 5.75)) ** 0.5),
        L,
        R,
        160
      )
    )
  ),
  phaser: picture(
    "A phaser: two notches in the sound, wide and far apart.",
    path("hl sf", `M${L} 7H${R}`, 1.25),
    path(
      "hl",
      plot((x) => 7 + 11 * hump(x, 8, 1.4) + 11 * hump(x, 16, 1.4), L, R, 120),
      1.75
    )
  ),
  tremolo: picture(
    "A tremolo: a sound whose level rises and falls, slowly, over and over.",
    path(
      "hl sf",
      [1, -1]
        .map((side) =>
          plot(
            (x) =>
              C -
              side *
                (1.25 +
                  6 * (0.5 + 0.5 * Math.cos((2 * Math.PI * (x - 3)) / 9))),
            2.5,
            21.5,
            60
          )
        )
        .join(""),
      1.25
    ),
    path(
      "br rn",
      spikes(
        at(3, 21, 9),
        at(3, 21, 9).map(
          (x) => 0.75 + 5 * (0.5 + 0.5 * Math.cos((2 * Math.PI * (x - 3)) / 9))
        )
      )
    )
  ),
  bitcrusher: picture(
    "A bitcrusher: the wave, held in steps, coarse in time and in level.",
    path(
      "hl sf",
      plot((x) => C - 7 * Math.sin((2 * Math.PI * (x - L)) / 20), L, R, 60),
      1.25
    ),
    path(
      "hl",
      at(2, 19.5, 8)
        .map((x0, k) => {
          const v =
            Math.round(3.5 * Math.sin((2 * Math.PI * (x0 + 1.25 - L)) / 20)) *
            2;
          return `${k ? "L" : "M"}${f(x0)} ${f(C - v)}H${f(x0 + 2.5)}`;
        })
        .join("")
    )
  ),
  vocoder: picture(
    "A vocoder: a voice, and the synth it gives its words to.",
    box("hl", 3.25, 3.5, 5, 9, 2.5),
    path("hl", "M2 9.75A3.75 3.75 0 0 0 9.5 9.75M5.75 13.5V17M3.25 17H8.25"),
    path("hl", "M12 15.5L15 9V15.5L18 9V15.5L21 9V15.5")
  ),
  lfo: picture(
    "An LFO: a slow wave, and the value it gives now.",
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      plot((x) => C - 7 * Math.sin((2 * Math.PI * (x - L)) / 16), L, R, 80),
      1.75
    ),
    path("br cy rn", dots([[8, C - 7 * Math.sin((2 * Math.PI * 6) / 16)]]), 3.5)
  ),
  sidechain: picture(
    "A sidechain: each hit of the key, and the sound ducking under it.",
    path("br cy rn", spikes([4.5, 12, 19.5], [3.5, 3.5, 3.5], 6.5)),
    path(
      "hl",
      plot(
        (x) => {
          const since = Math.min(
            ...[4.5, 12, 19.5].map((k) => (x >= k ? x - k : 99)),
            x + 3
          );
          return 14 + 5 * Math.exp(-since / 2.2);
        },
        L,
        R,
        120
      )
    )
  ),

  // OSCILLATORS
  sine: wave("A sine.", (p) => Math.sin(2 * Math.PI * p)),
  square: wave("A square.", (p) => (p < 0.5 ? 1 : -1)),
  sawtooth: wave("A sawtooth.", (p) => (p < 0.5 ? 2 * p : 2 * p - 2)),
  triangle: wave("A triangle.", (p) => {
    if (p < 0.25) {
      return 4 * p;
    }
    return p < 0.75 ? 2 - 4 * p : 4 * p - 4;
  }),

  // FILTERS
  lowpass: filter(
    "A low-pass: flat, then falling away past its cutoff, set.",
    second(() => 1),
    passY,
    false
  ),
  highpass: filter(
    "A high-pass: rising to flat from its cutoff, set.",
    second((w) => w ** 4),
    passY,
    false
  ),
  bandpass: filter(
    "A band-pass: the band about its centre, set, let through.",
    second((w) => (w / 1.2) ** 2, 1.2),
    (v) => 6 - 0.5 * v,
    false
  ),
  notch: filter(
    "A notch: one narrow band taken out at its centre, set.",
    second((w) => (1 - w * w) ** 2, 0.45),
    (v) => 6 - 0.5 * v,
    false
  ),
  lowshelf: filter(
    "A low shelf: the lows raised, about the frequency set.",
    shelf(10, false),
    boostY,
    true
  ),
  highshelf: filter(
    "A high shelf: the highs raised, about the frequency set.",
    shelf(10, true),
    boostY,
    true
  ),
  peak: filter(
    "A bell: one band raised about its centre, set.",
    bell(10, 1.2),
    boostY,
    true
  ),

  // DOCS
  tuningfork: picture(
    "A tuning fork: the reference every sound is set against.",
    path("hl", "M8 3V10.5a4 4 0 0 0 8 0V3"),
    path("br", "M12 14.5V21.5", 2.25),
    path("hl sf", "M4.5 4V8M19.5 4V8", 1.25)
  ),
  shapes: picture(
    "Shapes: the pieces a part is built of.",
    circle("fl sf", 7.5, 7.5, 4.75),
    box("hl", 11.75, 11.75, 9.5, 9.5, 1.5)
  ),
  braces: picture(
    "Code: its braces, and the lines between them.",
    path(
      "hl",
      "M8 3.5a2 2 0 0 0-2 2v4a2.5 2.5 0 0 1-2.25 2.5A2.5 2.5 0 0 1 6 14.5v4a2 2 0 0 0 2 2M16 3.5a2 2 0 0 1 2 2v4a2.5 2.5 0 0 0 2.25 2.5A2.5 2.5 0 0 0 18 14.5v4a2 2 0 0 1-2 2"
    ),
    path(
      "br sf rn",
      pills(
        [
          [9.5, 14.5, 9.5],
          [9.5, 13, 14.5],
        ],
        0.75
      ),
      1.5
    )
  ),
  grid: picture(
    "Four tiles: a catalog, one picked.",
    box("hl", 4, 4, 6, 6, 1),
    box("hl", 14, 4, 6, 6, 1),
    box("hl", 4, 14, 6, 6, 1),
    box("fl cy", 14, 14, 6, 6, 1)
  ),
  note: picture(
    "An eighth note.",
    path("hl", "M14 17.5V3.5C14 6 18.5 7 18.5 11", 1.5),
    path("fl", "M7 17.5a3.6 2.7 -20 1 0 7.2 -1a3.6 2.7 -20 1 0 -7.2 1z")
  ),
  insert: picture(
    "A unit slid into a rack: its rails, the unit under, and the one put in.",
    path("hl sf", "M3 2.75V21.25M21 2.75V21.25", 1.25),
    box("fl sf", 5, 14, 14, 5.5, 1),
    box("hl", 5, 4.5, 14, 6, 1),
    path("br cy rn", dots([[16, 7.5]]), 1.75)
  ),
  crate: picture(
    "A crate of records, one pulled up.",
    path("br sf", "M6.5 13V7M10 13V8.5M17.5 13V6", 2.25),
    path("br cy", "M13.75 13V3.5", 2.25),
    path("hl dkf", "M3 11.75H21V20.75H3Z")
  ),
  dial: picture(
    "A dial: the part a knob is dressed on, its body and its pointer.",
    circle("fl sf", C, C, 8.5),
    path("hl", `M${C} ${C}L${polar(C, C, 8.5, -40).map(f).join(" ")}`, 1.75),
    circle("fl", C, C, 1.25)
  ),
  contrast: picture(
    "Light and dark: a disc, half of it shaded.",
    circle("hl", C, C, 8.5),
    path("fl sf", "M12 3.5a8.5 8.5 0 0 1 0 17z")
  ),

  // AGENTS
  sparkle: picture(
    "An agent: a spark, and a small one it gave off.",
    path("fl", star(10, 10, 7.5)),
    path("fl cy", star(18.25, 17.5, 3.25))
  ),
  bot: picture(
    "A bot: its head, its eyes, its antenna lit.",
    box("hl", 3.75, 7.75, 16.5, 12.5, 3),
    path(
      "br rn",
      dots([
        [9, 14],
        [15, 14],
      ]),
      2.75
    ),
    path("hl", "M12 7.75V5.25"),
    path("br cy rn", dots([[12, 3.5]]), 2.5)
  ),

  // AUDIO.JS'S UTILITIES
  extractaudio: picture(
    "A film, and the sound taken out of it.",
    box("hl sf", 2.75, 4.75, 10.5, 14.5, 1.25),
    path("hl sf", "M5.5 4.75V19.25M10.5 4.75V19.25", 1.25),
    path("br cy rn", sound(16, 21, 3, 5.5), 1.75)
  ),
  videoaudio: picture(
    "A film whose sound is swapped for another.",
    box("hl sf", 2.75, 4.75, 10.5, 14.5, 1.25),
    path("hl sf", "M5.5 4.75V19.25M10.5 4.75V19.25", 1.25),
    path("hl", "M15.5 9H21.25L19.25 7M21.25 15H15.5L17.5 17")
  ),
  convert: picture(
    "A sound turned from one format into another and back.",
    path("hl", `${arc(C, C, 8, -60, 40)}M19 3.5V7.75H14.75`),
    path("hl", `${arc(C, C, 8, 120, 220)}M5 20.5V16.25H9.25`),
    path("br cy rn", sound(9.5, 14.5, 3, 2.75), 1.5)
  ),
  normalize: picture(
    "A sound raised to the level it is to stand at: its bounds, and its loudest peak touching them.",
    path("hl sf ds", "M2.75 3.25H21.25M2.75 20.75H21.25", 1.25),
    path(
      "br rn",
      peaks(at(4, 20, 6), (x) => (7.5 * said((x - 4) / 16, x * 3)) / 1.25, C)
    ),
    path(
      "br cy rn",
      peaks([16], () => 8.25)
    )
  ),
  clean: picture(
    "A sound clear of the specks round it.",
    path(
      "br sf rn",
      dots([
        [4, 4.5],
        [19.5, 20],
        [8, 20.5],
        [16.5, 3.5],
      ]),
      1.75
    ),
    path(
      "hl",
      plot(
        (x) =>
          C -
          6 *
            Math.sin((2 * Math.PI * (x - L)) / 14) *
            hump((x - L) / 20, 0.5, 0.45)
      ),
      1.75
    )
  ),
  musicalkey: picture(
    "A key: its sharp, and a note in it.",
    path("hl", "M5 4.5V19M9.5 3.5V18M2.5 9.5L12 7.25M2.5 15.5L12 13.25", 1.25),
    path("hl", "M19.5 17V4.5L21.5 6", 1.5),
    path("fl cy", "M14.5 17a2.6 2.1 -20 1 0 5.2 -.8a2.6 2.1 -20 1 0 -5.2 .8z")
  ),
  bpm: picture(
    "A sound's hits, and its beats marked over them.",
    path("br sf rn", sound(3, 21, 7, 4, 15), 1.5),
    path("br cy rn", "M3 3.5V6.5M9 3.5V6.5M15 3.5V6.5M21 3.5V6.5", 1.75)
  ),
  vocalremover: picture(
    "A song with its voice taken out: the sides kept, the middle gone.",
    (() => {
      let band = "";
      let voice = "";
      for (const x of at(2.75, 21.25, 7)) {
        const p = (x - 2.75) / 18.5;
        const v =
          4.5 *
          (0.25 +
            hump(p, 0.2, 0.18) +
            0.9 * hump(p, 0.55, 0.16) +
            hump(p, 0.88, 0.14)) *
          (0.75 + 0.25 * rnd(x));
        const a = 1.5 + 2 * rnd(x * 7);
        band += `M${f(x)} ${f(C - v - 1.75 - a)}V${f(C - v - 1.75)}M${f(x)} ${f(C + v + 1.75)}V${f(C + v + 1.75 + a)}`;
        voice += `M${f(x)} ${f(C - v)}V${f(C + v)}`;
      }
      return [...path("br", band, 1.5), ...path("br sf ds", voice, 1.5)];
    })()
  ),
  pitchtempo: picture(
    "A sound higher and faster: its wave, and the ways it goes.",
    path(
      "hl",
      plot(
        (x) => C - 4 * Math.sin((2 * Math.PI * (x - L)) / (7 - 0.15 * (x - L))),
        L,
        13,
        60
      ),
      1.75
    ),
    path(
      "hl cy",
      "M18 10V3.5M15.5 6L18 3.5L20.5 6M18 14V20.5M15.5 18L18 20.5L20.5 18"
    )
  ),
  tuner: picture(
    "A tuner: its scale, the middle where a note is in tune, and its needle near it.",
    path("hl sf", arc(C, 18, 9.5, -70, 70)),
    path("hl", "M12 7V9.5"),
    path("hl sf", "M4.5 12.5L6 13.5M19.5 12.5L18 13.5", 1.25),
    path("hl cy", `M${C} 18L${polar(C, 18, 9, 12).map(f).join(" ")}`, 1.75),
    circle("fl", C, 18, 2.25)
  ),
  spectrogram: picture(
    "A spectrogram: time across, frequency up, a voice's harmonics in it.",
    path(
      "hl sf",
      at(4, 20, 5)
        .map((x) => `M${f(x)} 20.5V3.5`)
        .join(""),
      1.25
    ),
    path(
      "br rn",
      at(4, 20, 5)
        .map((x) => {
          const lift = 1.5 * Math.sin((x - 4) / 4);
          return [17, 11.5, 6]
            .map(
              (y, k) =>
                `M${f(x)} ${f(y - lift * (k + 1) * 0.5 + 1.25)}V${f(y - lift * (k + 1) * 0.5 - 1.25)}`
            )
            .join("");
        })
        .join("")
    )
  ),
  roommeasure: picture(
    "A room measured: a speaker sounding in it, and the microphone hearing it.",
    box("hl sf", 2.75, 2.75, 18.5, 18.5, 1.5, 1.25),
    path("fl", "M5.5 10H7.5L10 7.75V16.25L7.5 14H5.5Z"),
    path("hl", arc(10, C, 3.25, 50, 130) + arc(10, C, 6, 50, 130), 1.25),
    path("br cy rn", dots([[18.5, C]]), 2.75)
  ),
  audiotomidi: picture(
    "A sound turned into notes.",
    path("br sf rn", sound(2.75, 9, 4, 5), 1.5),
    path("hl", "M10.5 12H13M11.75 10.25L13.5 12L11.75 13.75", 1.25),
    path(
      "br rn",
      pills(
        [
          [15, 22, 16.5],
          [15, 19, 7.5],
        ],
        1.25
      ),
      2.5
    ),
    path("br cy rn", pills([[17, 22, 12]], 1.25), 2.5)
  ),
  desilence: picture(
    "A sound with its silence taken out: the two parts drawn together.",
    path(
      "br rn",
      sound(2.75, 8.25, 3, 5) + sound(15.75, 21.25, 3, 5, C, 5),
      1.5
    ),
    path("hl cy", "M10 9L12 12L10 15M14 9L12 12L14 15", 1.25)
  ),
  dewow: picture(
    "A sound's slow drift taken out: what it wandered on, and the sound on its line.",
    path(
      "hl sf",
      plot((x) => C + 4 * Math.sin((x - L) / 3.2), L, R),
      1.25
    ),
    path("br rn", sound(3, 21, 8, 3.5), 1.5)
  ),
  latency: picture(
    "Latency: a click sent, the same heard later, and the time between.",
    path("br sf", "M5 21V9", 2),
    path("br", "M17 21V9", 2),
    path("hl cy", "M5 4V7M5 5.5H17M17 4V7", 1.5),
    path("hl sf", "M2.75 21.25H21.25", 1.25)
  ),
  losslesscheck: picture(
    "A sound checked for what was lost: the copy's wave over the first, the same, and nothing missing.",
    path(
      "hl sf",
      plot((x) => 15 - 4 * Math.sin((x - L) * 0.62), L, 15.5),
      1.25
    ),
    path(
      "hl",
      plot((x) => 10 - 4 * Math.sin((x - L) * 0.62), L, 15.5)
    ),
    path("hl cy", "M16.5 12.5L18.5 14.5L22 10.5", 1.75)
  ),
  prosody: picture(
    "A voice's tune as it speaks: what it says, and the line its pitch draws.",
    path(
      "hl",
      "M4.75 3.75H19.25a2 2 0 0 1 2 2V15.25a2 2 0 0 1-2 2H11L6.5 20.75V17.25H4.75a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
    ),
    path("br sf rn", sound(6, 18, 5, 2.25, 11.25), 1.5),
    path(
      "hl cy",
      plot((x) => 8 - 1.75 * Math.sin((x - 6) / 2.2), 6, 18, 30),
      1.5
    )
  ),
  stems: picture(
    "A song split into its parts: its drums, its bass, its voice.",
    path(
      "fl",
      [3, 9, 15]
        .map(
          (x0) =>
            `M${x0} 7.5${plot((x) => 7.5 - 4.5 * decay(x, x0, 1.4), x0, x0 + 5, 12).replace("M", "L")}V7.5Z`
        )
        .join("")
    ),
    path(
      "hl",
      plot((x) => 13.75 - 2 * Math.sin((x - L) * 0.9), 2.75, 21.25, 60),
      1.5
    ),
    path("br cy rn", sound(3, 21, 7, 2.5, 19.5), 1.5)
  ),
  tone: picture(
    "A tone made: a pure wave, and the pitch it is set to.",
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      plot((x) => C - 7 * Math.sin((2 * Math.PI * (x - L)) / 10), L, R, 120),
      1.75
    ),
    path("br cy rn", dots([[4.5, C - 7]]), 3.25)
  ),
  transcribe: picture(
    "A voice written down: what it said, and the lines it becomes.",
    path("br rn", sound(2.75, 8.75, 3, 7)),
    path("hl sf", "M10 12H12.5M11.25 10.25L13 12L11.25 13.75", 1.25),
    path(
      "br rn",
      pills(
        [
          [15, 22, 7],
          [15, 22, 12],
        ],
        0.75
      ),
      1.5
    ),
    path("br cy rn", pills([[15, 19.5, 17]], 0.75), 1.5)
  ),
};

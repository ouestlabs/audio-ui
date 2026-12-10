// What makes and changes a sound: the signal's ends, the effects, the oscillators and the filters; the pictures
// first drawn for the docs; and audio.js's utilities, drawn as its modules are.
import {
  arc,
  at,
  audible,
  B,
  box,
  C,
  COLUMNS,
  circle,
  cols,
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
  said,
  slash,
  spikes,
  star,
  T,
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
/** A tilt: the response turned about the middle, gently, the lows down and the highs up, `g` dB toward the ends. */
const tilt = (g: number) => (hz: number) =>
  g * (2 / Math.PI) * Math.atan(Math.log2(hz / F0) / 5);
/** A level in against a level out, -60 to 0 dB each way, across and up the field: where a dynamics curve is drawn. */
const levelX = (v: number) => R + (20 * v) / 60;
const levelY = (v: number) => T - (20 * v) / 60;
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
    path("br cy rn ha", dots([[C, Math.min(B - 0.75, y(dB(F0)))]]), 3.5)
  );

/** One period of a wave across the field, about its axis. */
const wave = (about: string, y: (p: number) => number) =>
  picture(
    about,
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl cy",
      plot((x) => C - 7.5 * y(Math.min(0.9999, (x - L) / 20)), L, R, 400),
      1.75
    )
  );

/** A speaker, as audio.js draws its speakers: its box and its cone, `w` by `h` about the middle. */
const cabinet = (x: number, w: number, h: number) => [
  ...box("hl", x, C - h / 2, w, h, 1),
  ...circle("fl", x + w / 2, C, w / 2 - 1.25),
];
/** The sound a speaker sends, an arc each way, out past a pair of speakers or one. */
const SENT = arc(C, C, 8.5, 55, 125) + arc(C, C, 8.5, 235, 305);

/** A microphone, `dx` across: its capsule, its grille and its stand. */
const micOf = (dx: number, lit = false) => [
  ...box(lit ? "hl cy" : "hl", 8.25 + dx, 2.75, 7.5, 11.75, 3.75),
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
  mic: picture(
    "A microphone: its capsule, lit, and its stand.",
    micOf(0, true)
  ),
  micOn: picture(
    "A microphone on: its capsule and its stand, and the live dot.",
    micOf(-1),
    live(20, 4)
  ),
  micOff: picture(
    "A microphone off: its capsule and its stand, struck through.",
    micOf(0),
    slash(4, 3.5, 20, 19.5)
  ),
  speaker: picture(
    "A monitor: its cabinet, its tweeter and its woofer.",
    box("hl", 6, 3, 12, 18, 2),
    circle("fl", C, 7.5, 1.25),
    circle("fl cy", C, 14.5, 3.5)
  ),
  headphones: picture(
    "Headphones: the band, and the two cups.",
    path("hl", "M4 15V12a8 8 0 0 1 16 0v3"),
    box("fl cy", 2.75, 13, 4.5, 8, 1.5),
    box("fl cy", 16.75, 13, 4.5, 8, 1.5)
  ),
  midi: picture(
    "A MIDI socket: its five pins round it, and its notch.",
    circle("hl", C, C, 9),
    path(
      "br rn cy",
      dots([-90, -45, 0, 45, 90].map((a) => polar(C, 13, 5.5, a))),
      2.25
    ),
    path("br", "M10.5 3.75H13.5", 2)
  ),
  stereo: picture(
    "Stereo: a pair of speakers, left and right, and the sound they send.",
    cabinet(6.25, 5.5, 10),
    cabinet(12.25, 5.5, 10),
    path("hl cy", SENT)
  ),
  mono: picture(
    "Mono: one speaker, the same sound sent both ways.",
    cabinet(8.75, 6.5, 11),
    path("hl cy", SENT)
  ),
  cassetteTape: picture(
    "A cassette: its two reels, and the tape between them.",
    box("hl", 2.75, 5, 18.5, 14, 2),
    path("hl cy", ring(8.5, 10.5, 2) + ring(15.5, 10.5, 2)),
    path("hl sf", "M8.5 12.5H15.5", 1.25),
    path("hl sf", "M7 19L8.5 15.5H15.5L17 19", 1.25)
  ),
  vinylRecord: picture(
    "A record: the light on its grooves, its label, the hole through it.",
    circle("hl", C, C, 9),
    path("hl sf", arc(C, C, 6.25, 20, 110) + arc(C, C, 6.25, 200, 290), 1.25),
    circle("fl cy", C, C, 2.75),
    circle("dk", C, C, 0.75)
  ),
  jack: (() => {
    /** A point of the plug, `t` along it from its cable's end at the bottom left, `s` to its side. */
    const along = (t: number, s = 0) =>
      `${f(3.5 + (t + s) * Math.SQRT1_2)} ${f(20.5 - (t - s) * Math.SQRT1_2)}`;
    const band = (t0: number, t1: number, s: number) =>
      `M${along(t0, -s)}L${along(t1, -s)}L${along(t1, s)}L${along(t0, s)}Z`;
    return picture(
      "A jack plug: its cable, its body, its tip.",
      path("hl sf", `M${along(0)}L${along(6)}`),
      path("fl", band(6, 14, 3)),
      path("fl cy", band(14, 22, 1.125)),
      path("dk", band(17.5, 18.25, 1.5))
    );
  })(),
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
  audioGraph: picture(
    "Nodes connected into a graph, the one sounding lit.",
    path("hl", "M5 12L12 5.5M5 12L12 18.5M12 5.5L19 12M12 18.5L19 12"),
    circle("hl dkf", 5, 12, 2.25),
    circle("hl dkf", 12, 5.5, 2.25),
    circle("hl dkf", 12, 18.5, 2.25),
    circle("fl cy", 19, 12, 2.5)
  ),

  // EFFECTS
  amp: picture(
    "An amplifier: its handle, its knobs, its lamp lit, and the grille over its speaker.",
    path("hl", "M9.5 5V3.5H14.5V5"),
    box("hl", 2.75, 5, 18.5, 14, 1.5),
    path(
      "br rn",
      dots([
        [6.5, 8],
        [9.5, 8],
      ]),
      2.5
    ),
    path("br cy rn", dots([[17.5, 8]]), 2.5),
    path("hl sf", "M5.5 12H18.5M5.5 14.5H18.5M5.5 17H18.5", 1.25)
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
    "A rack: three units stacked, their ears screwed, the display of the middle one lit.",
    unit(2.75, 3, 18.5, 5),
    unit(2.75, 9.5, 18.5, 5),
    unit(2.75, 16, 18.5, 5),
    path("hl", "M8.25 5.5H13.25M8.25 18.5H13.25"),
    path("hl cy", "M8.25 12H15.75")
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
        ...path("br cy rn ha", dots([[x(t), y(out(t))]]), 3.5),
      ];
    })()
  ),
  delay: picture(
    "An echo: the same hit, quieter each time it comes back.",
    path("br rn cy", spikes([4], [8])),
    path("br rn", spikes([9, 14, 19], [6.25, 4.5, 3]))
  ),
  reverb: picture(
    "A room's answer to a clap: the sound straight, its first reflections, the tail dying away.",
    path("br rn cy", spikes([4], [8.5])),
    path(
      "br rn",
      spikes(
        [7, 9.5, ...at(12, 21.5, 6)],
        [5.5, 4.5, ...at(12, 21.5, 6).map((x) => 4.25 * decay(x, 11, 4.5))]
      )
    )
  ),
  distortion: picture(
    "A wave driven until it clips: its crests cut off flat, and what was cut, lifted off it.",
    (() => {
      const a = (x: number) => 8 * Math.sin((2 * Math.PI * (x - L)) / 20);
      // Where the wave passes 3.5, its ceiling: the crest from there to where it comes back.
      const edge = (Math.asin(3.5 / 8) / (2 * Math.PI)) * 20;
      // A crest above (up = -1) or below (up = 1), moved 2 off the wave.
      const crest = (x0: number, x1: number, up: number) =>
        `M${f(x0)} ${f(C + up * 5.5)}${plot((x) => C - a(x) + up * 2, x0, x1, 16).replace("M", "L")}Z`;
      return [
        ...path(
          "fl cy",
          crest(L + edge, L + 10 - edge, -1) + crest(L + 10 + edge, R - edge, 1)
        ),
        ...path(
          "hl",
          plot((x) => C - Math.max(-3.5, Math.min(3.5, a(x))), L, R, 80),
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
        ...path("br cy rn ha", dots([[x(t), y(t)]]), 3.5),
      ];
    })()
  ),
  deEsser: picture(
    "A de-esser: the response flat, cut where a voice's s hisses, and the cut being made.",
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      response((hz) => -10 * hump(log10(hz / 6300), 0, 0.2), boostY),
      1.75
    ),
    path(
      "br cy rn ha",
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
      "hl cy",
      plot((x) => C - 6 * Math.sin((2 * Math.PI * (x - L)) / 13), L, R, 60),
      1.75
    )
  ),
  flanger: picture(
    "A flanger: a comb of notches across the sound, close and regular.",
    path("hl sf", `M${L} 6H${R}`, 1.25),
    path(
      "hl cy",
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
      "hl cy",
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
      "br rn cy",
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
      "hl cy",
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
    path("hl cy", "M12 15.5L15 9V15.5L18 9V15.5L21 9V15.5")
  ),
  lfo: picture(
    "An LFO: a slow wave, and the value it gives now.",
    path("hl sf", `M${L} ${C}H${R}`, 1.25),
    path(
      "hl",
      plot((x) => C - 7 * Math.sin((2 * Math.PI * (x - L)) / 16), L, R, 80),
      1.75
    ),
    path(
      "br cy rn ha",
      dots([[8, C - 7 * Math.sin((2 * Math.PI * 6) / 16)]]),
      3.5
    )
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
  expander: picture(
    "An expander's curve: steeper than one to one either side of the threshold, the line it would have gone on dashed.",
    (() => {
      const t = -30;
      const out = (v: number) => Math.max(-60, Math.min(0, t + 1.75 * (v - t)));
      return [
        ...path("hl sf", "M2 2V22H22", 1.25),
        ...path("hl sf ds", "M2 22L22 2", 1.25),
        ...path(
          "hl",
          line(at(-60, 0, 61).map((v) => [levelX(v), levelY(out(v))] as const)),
          1.75
        ),
        ...path("br cy rn ha", dots([[levelX(t), levelY(t)]]), 3.5),
      ];
    })()
  ),
  compander: picture(
    "A compander's curve, drawn by its points: the quiet parts turned down, the loud ones held under, the line it would have gone on dashed.",
    (() => {
      const [quiet, middle, loud] = [
        [levelX(-40), levelY(-52)],
        [levelX(-14), levelY(-14)],
        [R, levelY(-8)],
      ] as const;
      return [
        ...path("hl sf", "M2 2V22H22", 1.25),
        ...path("hl sf ds", "M2 22L22 2", 1.25),
        ...path("hl", line([[L, B], quiet, middle, loud]), 1.75),
        ...path("br rn ha", dots([quiet, loud]), 2.5),
        ...path("br cy rn ha", dots([middle]), 3.5),
      ];
    })()
  ),
  unlimiter: picture(
    "An unlimiter: a sound's ceiling, above and below, and the attacks it had flattened given back over it.",
    path("hl sf ds", "M2.5 6.75H21.5M2.5 17.25H21.5", 1.25),
    path("br rn", spikes([7.25, 10.5, 17, 20.25], [3.5, 3, 3.75, 2])),
    path("br cy rn", spikes([4, 13.75], [8.5, 8]))
  ),
  multiband: (() => {
    /** The top of the sound's spectrum, gently falling across the field. */
    const top = (x: number) => 6 + 0.3 * (x - L) + 1.5 * Math.sin(x * 1.3);
    return picture(
      "A multiband compressor: the sound split in three bands, the middle one turned down under where it was.",
      path("fl sf", under(top, L, 7.75, 21) + under(top, 16.25, R, 21)),
      path(
        "fl cy",
        under((x) => top(x) + 5, 9.25, 14.75, 21)
      ),
      path("hl sf ds", plot(top, 9.25, 14.75, 16), 1.25)
    );
  })(),
  transient: picture(
    "A transient shaper: a hit, its attack raised and what rings after it shortened, over the hit as it was.",
    path(
      "fl sf",
      under((x) => 21 - 11.5 * decay(x, 9, 5), 9, R, 21)
    ),
    path(
      "hl",
      `M2 21H9V3.5${plot((x) => 21 - 17.5 * decay(x, 9, 2.5), 9, R, 60).replace("M", "L")}`
    ),
    path("br cy rn ha", dots([[9, 3.5]]), 3.5)
  ),
  exciter: (() => {
    /** Where partial `n` of the sound stands, every 3 across. */
    const partial = (n: number) => 0.5 + 3 * n;
    return picture(
      "An exciter: a sound's partials, and the new ones made over its highs.",
      path(
        "br rn",
        cols([1, 2, 3, 4].map(partial), (x) => 15 / ((x - 0.5) / 3) ** 0.7, 21)
      ),
      path(
        "br cy rn",
        cols([5, 6, 7].map(partial), (x) => 9 - 0.5 * (x - 15.5), 21)
      )
    );
  })(),
  bassEnhancer: picture(
    "A bass enhancer: a bass's harmonics added, and the fundamental the ear hears from them.",
    path("hl cy ds", "M4 21V4", 1.75),
    path(
      "br rn",
      cols([8, 12, 16, 20], (x) => 13 - 0.625 * (x - 8), 21)
    )
  ),
  autoPan: picture(
    "An auto pan: the sound swung from one speaker to the other and back.",
    path("hl", "M3 5V19M21 5V19"),
    path(
      "hl cy",
      line(
        at(3, 21, 81).map(
          (y) => [C + 6 * Math.sin((2 * Math.PI * (y - 3)) / 12), y] as const
        )
      ),
      1.75
    )
  ),
  vibe: picture(
    "A vibe: the lamp that throbs inside it, lit.",
    path(
      "hl",
      "M9.25 17.25V15.5C7.25 14.25 5.75 12.25 5.75 9.5a6.25 6.25 0 0 1 12.5 0c0 2.75-1.5 4.75-3.5 6V17.25ZM9.75 20.75H14.25"
    ),
    path("hl cy", "M10.25 13V10.25a1.75 1.75 0 0 1 3.5 0V13", 1.75)
  ),
  wah: picture(
    "A wah: its resonant band, and the way it is swept up and down the sound.",
    path(
      "hl",
      held(
        second((w) => (w / 2.5) ** 2, 2.5),
        (v) => 4 - 0.45 * v,
        L,
        R,
        96
      ),
      1.75
    ),
    path(
      "hl cy",
      "M8.5 18.5H15.5M10.25 16.75L8.5 18.5L10.25 20.25M13.75 16.75L15.5 18.5L13.75 20.25"
    )
  ),
  rotary: (() => {
    /** Where an arrow round the speaker ends, at `a`, and its barbs from there. */
    const head = (a: number, barbs: string) =>
      `M${polar(C, C, 9, a).map(f).join(" ")}${barbs}`;
    return picture(
      "A rotary speaker: its horn turning, and the way it turns.",
      path(
        "fl cy",
        "M12 11.25L17.5 9V15L12 12.75ZM12 11.25L6.5 9V15L12 12.75Z"
      ),
      path(
        "hl",
        `${arc(C, C, 9, 25, 155)}${head(155, "l-0.5 -3")}${head(155, "l3 -0.75")}${arc(C, C, 9, 205, 335)}${head(335, "l0.5 3")}${head(335, "l-3 0.75")}`
      )
    );
  })(),
  stutter: (() => {
    /** The slice caught, its three peaks across from `x`, `k` times as loud. */
    const slice = (x: number, k: number) =>
      spikes(
        [x, x + 2, x + 4],
        [3.5, 7, 4.5].map((h) => h * k)
      );
    return picture(
      "A stutter: a slice of the sound caught, then played again and again, quieter each time.",
      path("hl sf", "M8.75 3.5V20.5M15.75 3.5V20.5", 1.25),
      path("br cy rn", slice(3, 1)),
      path("br rn", slice(10.25, 0.75) + slice(17.25, 0.5))
    );
  })(),

  // OSCILLATORS
  waveSine: wave("A sine.", (p) => Math.sin(2 * Math.PI * p)),
  waveSquare: wave("A square.", (p) => (p < 0.5 ? 1 : -1)),
  waveSawtooth: wave("A sawtooth.", (p) => (p < 0.5 ? 2 * p : 2 * p - 2)),
  waveTriangle: wave("A triangle.", (p) => {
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
  peaking: filter(
    "A bell: one band raised about its centre, set.",
    bell(10, 1.2),
    boostY,
    true
  ),
  channelEq: (() => {
    /** A knob of the strip at `x`: its body, and its pointer turned to `a`. */
    const knob = (x: number, a: number) =>
      `${ring(x, C, 3.25)}M${x} ${C}L${polar(x, C, 3.25, a).map(f).join(" ")}`;
    return picture(
      "A channel EQ: its knobs for the lows, the mids and the highs, the mids being turned.",
      path("hl", knob(5, -40) + knob(19, 10)),
      path("hl cy", knob(C, 50))
    );
  })(),
  graphicEq: picture(
    "A graphic EQ: a slider for each band, set to a curve, one being moved.",
    path("hl sf", "M4 3V21M8 3V21M12 3V21M16 3V21M20 3V21", 1.25),
    path(
      "br rn",
      dots([
        [4, 7],
        [8, 12],
        [16, 12.5],
        [20, 7.5],
      ]),
      3.5
    ),
    path("br cy rn ha", dots([[12, 15]]), 3.5)
  ),
  tiltEq: (() => {
    const hz = audible(L, R);
    const y = (x: number) => boostY(tilt(24)(hz(x)));
    return picture(
      "A tilt EQ: the response tilted about its pivot, set, the lows taken down as the highs go up.",
      path("fl sf", `${plot(y, L, C)}H${L}Z${plot(y, C, R)}V${C}H${C}Z`),
      path("hl", plot(y, L, R, 96), 1.75),
      path("br cy rn ha", dots([[C, C]]), 3.5)
    );
  })(),

  // FIRST DRAWN FOR THE DOCS
  tuningFork: picture(
    "A tuning fork: the reference every sound is set against.",
    path("hl", "M8 3V10.5a4 4 0 0 0 8 0V3"),
    path("br", "M12 14.5V21.5", 2.25),
    path("hl cy", "M4.5 4V8M19.5 4V8")
  ),
  shapes: picture(
    "Shapes: the pieces a part is built of.",
    circle("hl cy", 7.5, 7.5, 4.75),
    box("hl", 11.75, 11.75, 9.5, 9.5, 1.5)
  ),
  braces: picture(
    "Code: its braces, and the lines between them.",
    path(
      "hl",
      "M8 3.5a2 2 0 0 0-2 2v4a2.5 2.5 0 0 1-2.25 2.5A2.5 2.5 0 0 1 6 14.5v4a2 2 0 0 0 2 2M16 3.5a2 2 0 0 1 2 2v4a2.5 2.5 0 0 0 2.25 2.5A2.5 2.5 0 0 0 18 14.5v4a2 2 0 0 1-2 2"
    ),
    path(
      "br rn cy",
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
  layoutGrid: picture(
    "Four tiles: a catalog, one picked.",
    box("hl", 4, 4, 6, 6, 1),
    box("hl", 14, 4, 6, 6, 1),
    box("hl", 4, 14, 6, 6, 1),
    box("hl cy", 14, 14, 6, 6, 1)
  ),
  note: picture(
    "An eighth note.",
    path("hl", "M14 17.5V3.5C14 6 18.5 7 18.5 11", 1.5),
    path("fl cy", "M7 17.5a3.6 2.7 -20 1 0 7.2 -1a3.6 2.7 -20 1 0 -7.2 1z")
  ),
  insert: picture(
    "An effect put in a signal's way: a pedal on the line, its lamp lit.",
    path("hl sf", "M2 12H7M17 12H22", 1.25),
    box("hl", 7, 4, 10, 16, 2),
    path("br cy rn", dots([[C, 7.25]]), 2.5),
    box("fl sf", 8.75, 10.5, 6.5, 7.75, 1)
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
    path("hl cy", `M${C} ${C}L${polar(C, C, 8.5, -40).map(f).join(" ")}`, 1.75),
    circle("fl", C, C, 1.25)
  ),
  contrast: picture(
    "Light and dark: a disc, and the half of it shaded.",
    circle("hl", C, C, 8.5),
    path("hl cy", "M12 6.5A5.5 5.5 0 0 1 12 17.5Z")
  ),

  // AGENTS
  sparkles: picture(
    "An agent: a spark, and a small one it gave off.",
    path("fl", star(10, 10, 7.5)),
    path("fl cy", star(18.25, 17.5, 3.25))
  ),
  bot: picture(
    "A bot: its head, its eyes, its antenna.",
    box("hl", 3.75, 7.75, 16.5, 12.5, 3),
    path(
      "br rn cy",
      dots([
        [9, 14],
        [15, 14],
      ]),
      2.75
    ),
    path("hl", "M12 7.75V5.25"),
    path("br rn", dots([[12, 3.5]]), 2.5)
  ),

  // AUDIO.JS'S UTILITIES
  extractAudio: picture(
    "A film, and the sound taken out of it.",
    box("hl sf", 2.75, 4.75, 10.5, 14.5, 1.25),
    path("hl sf", "M5.5 4.75V19.25M10.5 4.75V19.25", 1.25),
    path("br cy rn", sound(16, 21, 3, 5.5), 1.75)
  ),
  videoAudio: picture(
    "A film whose sound is swapped for another.",
    box("hl sf", 2.75, 4.75, 10.5, 14.5, 1.25),
    path("hl sf", "M5.5 4.75V19.25M10.5 4.75V19.25", 1.25),
    path("hl cy", "M15.5 9H21.25L19.25 7M21.25 15H15.5L17.5 17")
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
  musicalKey: picture(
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
  vocalRemover: picture(
    "A song with its voice taken out: the sides kept, the middle faded.",
    (() => {
      let sides = "";
      let voice = "";
      for (const [x, all, middle] of COLUMNS) {
        sides += `M${x} ${C - all}V${C - middle}M${x} ${C + middle}V${C + all}`;
        voice += `M${x} ${C - middle}V${C + middle}`;
      }
      return [...path("br cy", sides, 1.5), ...path("br sf", voice, 1.5)];
    })()
  ),
  pitchTempo: picture(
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
    "A tuner: the two ways a note can be off, and the middle where it is in tune, lit.",
    path("hl", "M2.75 7.75L9 12L2.75 16.25ZM21.25 7.75L15 12L21.25 16.25Z"),
    path("br cy rn", dots([[C, C]]), 3.5)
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
      "br rn cy",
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
  roomMeasure: picture(
    "A room measured: a speaker sounding in it, and the microphone hearing it.",
    box("hl sf", 2.75, 2.75, 18.5, 18.5, 1.5, 1.25),
    path("fl", "M5.5 10H7.5L10 7.75V16.25L7.5 14H5.5Z"),
    path("hl", arc(10, C, 3.25, 50, 130) + arc(10, C, 6, 50, 130), 1.25),
    path("br cy rn", dots([[18.5, C]]), 2.75)
  ),
  audioToMidi: picture(
    "A sound turned into notes.",
    path("br sf rn", sound(2.75, 9, 4, 7), 1.5),
    path("hl cy", "M10 12H14M12.5 10L14.5 12L12.5 14"),
    path(
      "br rn",
      pills(
        [
          [16, 22, 19],
          [16, 20, 5],
          [17.5, 22, 12],
        ],
        1.25
      ),
      2.5
    )
  ),
  midiToAudio: picture(
    "Notes turned into a sound.",
    path(
      "br sf rn",
      pills(
        [
          [2.5, 7, 5],
          [4, 8.5, 12],
          [2.5, 6, 19],
        ],
        1.25
      ),
      2.5
    ),
    path("hl cy", "M10 12H14M12.5 10L14.5 12L12.5 14"),
    path("br rn", spikes([16.5, 19, 21.5], [4, 6.5, 4.5]))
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
    path("br rn cy", sound(3, 21, 8, 3.5), 1.5)
  ),
  latency: picture(
    "Latency: a click sent, the same heard later, and the time between.",
    path("br sf", "M5 21V9", 2),
    path("br", "M17 21V9", 2),
    path("hl cy", "M5 4V7M5 5.5H17M17 4V7", 1.5),
    path("hl sf", "M2.75 21.25H21.25", 1.25)
  ),
  losslessCheck: picture(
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
    path("br cy rn ha", dots([[4.5, C - 7]]), 3.25)
  ),
  transcribe: picture(
    "A voice written down: what it said, and the lines it becomes.",
    path("br rn", sound(2.75, 8.75, 3, 9)),
    path("hl sf", "M10 12H12.5M11.25 10.25L13 12L11.25 13.75", 1.25),
    path(
      "br rn",
      pills(
        [
          [15, 22, 5],
          [15, 22, 12],
        ],
        0.75
      ),
      1.5
    ),
    path("br cy rn", pills([[15, 19.5, 19]], 0.75), 1.5)
  ),
};

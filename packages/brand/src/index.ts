/** The two lobes of audio.js's mark, the audio/ui pictogram: half a wave above the axis, half below. */
export const MARK_LOBES = [
  "M0 50.4159C5.08842 50.4159 8.70378 49.9251 17.0681 24.9808C27.8621 -7.20948 35.9058 -10.5986 47.7771 50.4159H0Z",
  "M95.5543 50.416C90.4658 50.416 86.8505 50.9067 78.4862 75.8511C67.6922 108.041 59.6484 111.43 47.7771 50.416H95.5543Z",
] as const;

/** The mark's own box, where the live mark draws and its stroke may overflow. */
export const MARK_BOX = "0 0 96 101";

/** The box of a mark drawn alone (an icon, an image), wide enough to hold its 4.5 stroke. */
export const MARK_VIEWBOX = "-2.25 0 100.05 101";

/** The mark's stroke, which rounds the lobes as audio.js draws them. */
export const MARK_STROKE = 4.5;

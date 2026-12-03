/** A position in beats as bars, beats and sixteenths: `"3.2.1"`. */
export function barsOfBeats(beats: number, beatsPerBar: number): string {
  const sixteenths = Math.max(0, Math.floor(beats * 4));
  const beat = Math.floor(sixteenths / 4);
  const bar = Math.floor(beat / beatsPerBar) + 1;
  return `${bar}.${(beat % beatsPerBar) + 1}.${(sixteenths % 4) + 1}`;
}

/** Seconds as a player's clock says them: `0:05`, `12:03`. */
export function clock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

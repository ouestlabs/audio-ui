/** Turns a second, a second of sound: how fast a mark turns while sound plays. */
export declare const PACE: number;

/** How a mark moves with what an editor does, by name. */
export declare const sways: Record<
  "play" | "record" | "rest" | "scrub" | "work",
  Record<string, unknown>
>;

/** What a mark answers to: set its motion, or turn it. */
export interface Mark {
  readonly phase: number;
  set: (changes: Record<string, unknown>) => void;
  turn: (turns: number) => void;
}

/**
 * Draws the wordmark's mark live in the static one's place: the wordmark holds
 * a `.logo` with an `svg` (the static mark) and a hidden `canvas`. Returns
 * `null` without WebGL, where the static mark stays.
 */
export declare function mark(
  wordmark: Element,
  settings?: Record<string, unknown>,
  look?: Record<string, unknown>
): Mark | null | undefined;

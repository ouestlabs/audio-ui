import type { MethodName } from "@audio/scrub";

/** The name the scrub's processor registers under. */
export const SCRUB_PROCESSOR = "audioui-scrub";

/** A way to hear a moment, as `@audio/scrub` names it. */
export type ScrubMethod = MethodName;

/** What the scrub's processor is told: the sound to hear, a moment of it, or to fall silent. */
export type ScrubMessage =
  | { channels: Float32Array[]; sampleRate: number; type: "sound" }
  | {
      band: [number, number] | null;
      method: ScrubMethod;
      time: number;
      type: "play";
    }
  | { type: "stop" };

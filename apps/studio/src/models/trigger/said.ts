import { announce } from "@ui-sdk/core";
import type { Source } from "@/models/model";
import type { Trigger, TriggerEvent } from "@/models/trigger";

/** How long the notes struck together are gathered before they are said, in milliseconds: the steps of one call. */
const GATHER_MS = 50;

/** Names as a sentence lists them: `C4, E4 and G4`. */
const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });

/** What a strike is said as, its notes after it; a note played for a length ends unsaid, said once as it is struck. */
function verbOf({ reason, type }: TriggerEvent) {
  if (type === "off") {
    return reason === "play" ? undefined : "Let go of";
  }
  return reason === "play" ? "Played" : "Held";
}

/**
 * Says to a screen reader what `sources` strike and let go on `trigger`, the
 * agent's alone by default, which a person sees on the keys but does not
 * hear done: the notes struck together at once, "Held C4, E4 and G4", not key
 * by key. Returns how to stop.
 */
export function sayNotes(
  trigger: Trigger,
  {
    say = (text: string) => announce(text),
    sources = ["agent"],
  }: {
    say?: (text: string) => void;
    sources?: readonly Source[];
  } = {}
): () => void {
  // The notes gathered, by what they are said as, in the order they came.
  const gathered = new Map<string, string[]>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    timer = undefined;
    const sentences = [...gathered].map(
      ([verb, names]) => `${verb} ${LIST.format(names)}`
    );
    gathered.clear();
    say(`${sentences.join(". ")}.`);
  };
  const stop = trigger.onNote((event) => {
    const verb = verbOf(event);
    if (verb === undefined || !sources.includes(event.source)) {
      return;
    }
    gathered.set(verb, [
      ...(gathered.get(verb) ?? []),
      trigger.nameOf(event.target),
    ]);
    timer ??= setTimeout(flush, GATHER_MS);
  });
  return () => {
    stop();
    clearTimeout(timer);
    gathered.clear();
  };
}

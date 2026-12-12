/** What a call of a script takes: a number, a text, a list, named values, or another sound. */
export type SoundValue =
  | boolean
  | null
  | number
  | string
  | readonly SoundValue[]
  | { readonly [key: string]: SoundValue }
  | SoundChain;

/** Where something stands in a script's text: from its first character to the one after its last. */
export interface ScriptPlace {
  readonly from: number;
  readonly to: number;
}

/** Where a value stands in a script's text, with where each item of a list, and each value of an object by its key, stands. */
export interface ValuePlace extends ScriptPlace {
  readonly items?: readonly ValuePlace[];
  readonly keys?: Readonly<Record<string, ValuePlace>>;
}

/** A call of a sound's chain: an op of audio.js and what it takes. */
export interface SoundCall {
  readonly args: readonly SoundValue[];
  readonly name: string;
}

/**
 * A step of a chain as the text holds it: its call, which runs, or is turned
 * off, commented out where it stands; where it stands and where each of its
 * arguments does, in its comment for one turned off; and the group it is in.
 */
export interface SoundStep {
  readonly call: SoundCall;
  /** Where its comment stands, its marks included, for a step turned off. */
  readonly comment?: ScriptPlace;
  /** The group it is in, by its place among the chain's groups. */
  readonly group?: number;
  /** Whether it runs: a step turned off is commented out. */
  readonly on: boolean;
  /** Where it stands, from its dot to its closing parenthesis. */
  readonly place: ScriptPlace;
  /** Where each of its arguments stands, in order. */
  readonly places: readonly ValuePlace[];
}

/** Steps of a chain grouped under a name: a comment alone on its line, over the steps set in under it. */
export interface SoundGroup {
  readonly name: string;
  /** Where its comment stands. */
  readonly place: ScriptPlace;
  /** Its first and its last step, by their places among the chain's steps. */
  readonly steps: readonly [number, number];
}

/** A sound as a script writes it: `audio(source)`, then the calls made on it, in order. */
export interface SoundChain {
  /** The calls that run, in order: a step turned off is none of them. */
  readonly calls: readonly SoundCall[];
  readonly groups: readonly SoundGroup[];
  /** Where it stands, from `audio` to the end of its last step. */
  readonly place: ScriptPlace;
  /** What it opens: a name or an address, a number of seconds of silence, or nothing for an empty sound. */
  readonly source: SoundValue | undefined;
  /** Where its source stands; none for an empty sound. */
  readonly sourcePlace?: ValuePlace;
  /** Every step, those that run and those turned off, in the order they stand. */
  readonly steps: readonly SoundStep[];
}

/** A sound of a script: its chain, and its name where a statement gives it one (`const chime = audio(…)`), with where each stands. */
export interface SoundStatement {
  readonly chain: SoundChain;
  readonly name: string | null;
  /** Where its name stands. */
  readonly namePlace?: ScriptPlace;
  /** Where the statement stands, from its first word to the end of its chain. */
  readonly place: ScriptPlace;
}

/** A script: one sound, or several named ones (`const chime = audio(…)`, a line each), heard together. */
export interface SoundScript {
  readonly sounds: readonly SoundStatement[];
}

/** Why a script does not read, and where it stops: `at`, the place in its text. */
export class ScriptError extends SyntaxError {
  readonly at: number;

  constructor(what: string, at: number) {
    super(`${what} at ${at} of the script`);
    this.at = at;
    this.name = "ScriptError";
  }
}

/** The chains read, told apart from an object a call takes. */
const chains = new WeakSet<object>();

/** Whether a value of a script is a sound. */
export const isChain = (value: unknown): value is SoundChain =>
  typeof value === "object" && value !== null && chains.has(value);

const SPACE = /\s/;
const NAME_START = /[A-Za-z_$]/;
const NAME_PART = /[\w$]/;
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const ESCAPES: Record<string, string> = {
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v",
};
const WORDS: Record<string, SoundValue> = {
  false: false,
  Infinity: Number.POSITIVE_INFINITY,
  null: null,
  true: true,
};

/** A comment passed over: where it stands, with its marks and within them, whether it is a block's, and whether it begins its line and how far that line is set in. */
interface Comment {
  readonly alone: boolean;
  readonly block: boolean;
  readonly indent: number;
  readonly inner: ScriptPlace;
  readonly place: ScriptPlace;
}

/** Whether `at` is the first of its line's text, and how far that line is set in, in spaces and tabs. */
function lineOf(text: string, at: number) {
  let start = at;
  while (start > 0 && text[start - 1] !== "\n") {
    start -= 1;
  }
  let first = start;
  while (text[first] === " " || text[first] === "\t") {
    first += 1;
  }
  return { alone: first === at, indent: first - start };
}

/** Steps of the chain being read, as found, before their groups are known. */
type Found = Omit<SoundStep, "group">;

/** A comment alone on its line, no call, which heads the steps set in under it. */
interface Head {
  readonly indent: number;
  readonly name: string;
  readonly place: ScriptPlace;
  /** The step after it, by its place among the steps. */
  readonly step: number;
}

/** The groups the heads make: each over the steps set in under it, never over another's. */
function groupsOf(
  text: string,
  steps: readonly Found[],
  heads: readonly Head[]
) {
  const groups: SoundGroup[] = [];
  for (const head of heads) {
    let last = head.step - 1;
    for (let index = head.step; index < steps.length; index += 1) {
      const step = steps[index] as Found;
      const line = lineOf(text, step.comment?.from ?? step.place.from);
      if (!line.alone || line.indent <= head.indent) {
        break;
      }
      last = index;
    }
    const before = groups.at(-1);
    if (last >= head.step && !(before && before.steps[1] >= head.step)) {
      groups.push({
        name: head.name,
        place: head.place,
        steps: [head.step, last],
      });
    }
  }
  return groups;
}

/** A reader of `text` from `start` to `end`: the script's sounds, or the calls a comment holds. */
function reader(text: string, start = 0, end = text.length) {
  let at = start;
  const comments: Comment[] = [];
  const fail = (what: string): never => {
    throw new ScriptError(what, at);
  };
  /** Passes over the comment at `at`, a line's or a block's, kept with where it stands; whether there was one. */
  const passComment = () => {
    const block = text.startsWith("/*", at);
    if (!(block || text.startsWith("//", at))) {
      return false;
    }
    const close = text.indexOf(block ? "*/" : "\n", at + 2);
    if (block && (close === -1 || close + 2 > end)) {
      fail("Unclosed comment");
    }
    const inner = close === -1 || close > end ? end : close;
    const to = block ? inner + 2 : inner;
    const { alone, indent } = lineOf(text, at);
    comments.push({
      alone,
      block,
      indent,
      inner: { from: at + 2, to: inner },
      place: { from: at, to },
    });
    at = to;
    return true;
  };
  const skip = () => {
    while (at < end) {
      const char = text[at] ?? "";
      if (SPACE.test(char) || char === ";") {
        at += 1;
      } else if (!passComment()) {
        return;
      }
    }
  };
  const peek = () => {
    skip();
    return at < end ? (text[at] ?? "") : "";
  };
  const expect = (char: string) => {
    if (peek() !== char) {
      fail(`Expected ${char}`);
    }
    at += 1;
  };
  const name = () => {
    skip();
    const first = at;
    if (at >= end || !NAME_START.test(text[at] ?? "")) {
      fail("Expected a name");
    }
    while (at < end && NAME_PART.test(text[at] ?? "")) {
      at += 1;
    }
    return text.slice(first, at);
  };
  const quoted = () => {
    const quote = text[at];
    at += 1;
    let out = "";
    while (at < end && text[at] !== quote) {
      const char = text[at] ?? "";
      if (char === "\\") {
        const next = text[at + 1] ?? "";
        if (next === "u") {
          out += String.fromCharCode(
            Number.parseInt(text.slice(at + 2, at + 6), 16)
          );
          at += 6;
          continue;
        }
        out += ESCAPES[next] ?? next;
        at += 2;
        continue;
      }
      out += char;
      at += 1;
    }
    if (at >= end) {
      fail("Unclosed text");
    }
    at += 1;
    return out;
  };
  const list = <T>(close: string, item: () => T) => {
    const items: T[] = [];
    while (peek() !== close) {
      items.push(item());
      if (peek() === ",") {
        at += 1;
      } else if (peek() !== close) {
        fail(`Expected , or ${close}`);
      }
    }
    at += 1;
    return items;
  };
  const value = (): readonly [SoundValue, ValuePlace] => {
    const char = peek();
    const from = at;
    if (char === "'" || char === '"') {
      const read = quoted();
      return [read, { from, to: at }];
    }
    if (char === "[") {
      at += 1;
      const items = list("]", value);
      return [
        items.map(([each]) => each),
        { from, items: items.map(([, place]) => place), to: at },
      ];
    }
    if (char === "{") {
      at += 1;
      const entries = list("}", () => {
        const key = peek() === "'" || peek() === '"' ? quoted() : name();
        expect(":");
        const [each, place] = value();
        return [key, each, place] as const;
      });
      return [
        Object.fromEntries(entries.map(([key, each]) => [key, each])),
        {
          from,
          keys: Object.fromEntries(
            entries.map(([key, , place]) => [key, place])
          ),
          to: at,
        },
      ];
    }
    NUMBER.lastIndex = at;
    const number = NUMBER.exec(text);
    if (number && at + number[0].length <= end) {
      at += number[0].length;
      return [Number(number[0]), { from, to: at }];
    }
    if (text.startsWith("-Infinity", at)) {
      at += "-Infinity".length;
      return [Number.NEGATIVE_INFINITY, { from, to: at }];
    }
    const word = name();
    if (word === "audio") {
      return [chain(from), { from, to: at }];
    }
    if (word in WORDS) {
      return [WORDS[word] ?? null, { from, to: at }];
    }
    // Where the word begins: what stops the script.
    at = from;
    return fail(`Unknown ${word}`);
  };
  /** A step's call, past its dot at `from`, which runs where `on`, or is turned off in the comment `held`. */
  const step = (from: number, on: boolean, held?: ScriptPlace): Found => {
    at += 1;
    const called = name();
    expect("(");
    const args = list(")", value);
    return {
      call: { args: args.map(([each]) => each), name: called },
      ...(held ? { comment: held } : {}),
      on,
      place: { from, to: at },
      places: args.map(([, place]) => place),
    };
  };
  /** The calls a comment holds, each a step turned off; none where it holds anything else. */
  const offIn = (held: Comment): Found[] | null => {
    const inside = reader(text, held.inner.from, held.inner.to);
    try {
      return inside.calls(held.place);
    } catch {
      return null;
    }
  };
  /** A chain, past its `audio`, which starts at `from`: its steps, those commented out among them, and the groups the comments alone on their lines head. */
  const chain = (from: number): SoundChain => {
    expect("(");
    const [source, sourcePlace] = list(")", value)[0] ?? [];
    const found: Found[] = [];
    const heads: Head[] = [];
    let to = at;
    let seen = comments.length;
    // The comments since the last step: calls commented out, steps turned off; a comment alone on its line, maybe a group's head.
    const between = () => {
      for (const held of comments.slice(seen)) {
        const off = offIn(held);
        if (off?.length) {
          found.push(...off);
          to = Math.max(to, held.place.to);
        } else if (!held.block && held.alone) {
          heads.push({
            indent: held.indent,
            name: text.slice(held.inner.from, held.inner.to).trim(),
            place: held.place,
            step: found.length,
          });
        }
      }
      seen = comments.length;
    };
    while (peek() === ".") {
      between();
      found.push(step(at, true));
      to = at;
      // The comments in its arguments are its own.
      seen = comments.length;
    }
    // Those after the last step, to the next sound or the end, are the chain's too.
    between();
    const groups = groupsOf(text, found, heads);
    const steps = found.map((each, index) => {
      const group = groups.findIndex(
        ({ steps: [first, last] }) => index >= first && index <= last
      );
      return group === -1 ? each : { ...each, group };
    });
    const made: SoundChain = {
      calls: steps.filter(({ on }) => on).map(({ call }) => call),
      groups,
      place: { from, to },
      source,
      ...(sourcePlace ? { sourcePlace } : {}),
      steps,
    };
    chains.add(made);
    return made;
  };
  return {
    /** The calls a comment holds, turned off; it holds nothing else. */
    calls: (held: ScriptPlace): Found[] => {
      const off: Found[] = [];
      while (peek() === ".") {
        off.push(step(at, false, held));
      }
      if (peek()) {
        fail("Expected a call");
      }
      return off;
    },
    /** The script's sounds, a statement each. */
    sounds: (): SoundStatement[] => {
      const sounds: SoundStatement[] = [];
      while (peek()) {
        const first = at;
        const word = name();
        if (word === "const" || word === "let") {
          skip();
          const nameFrom = at;
          const named = name();
          const namePlace = { from: nameFrom, to: at };
          expect("=");
          skip();
          const audioFrom = at;
          if (name() !== "audio") {
            fail("Expected audio(…)");
          }
          const made = chain(audioFrom);
          sounds.push({
            chain: made,
            name: named,
            namePlace,
            place: { from: first, to: made.place.to },
          });
        } else if (word === "audio") {
          const made = chain(first);
          sounds.push({
            chain: made,
            name: null,
            place: { from: first, to: made.place.to },
          });
        } else {
          at = first;
          fail("Expected audio(…)");
        }
      }
      return sounds;
    },
  };
}

/**
 * Reads a script of audio.js as its editor writes it: `audio('take.wav')`
 * and a chain of calls, `.gain(-3, { at: 1, d: 2 })`, each taking numbers,
 * texts, lists, objects and other sounds; or several sounds, a `const` each,
 * heard together. Nothing in it runs: it is read into calls, and what is not
 * one is refused with where it is. It keeps where each sound, step and value
 * stands; a call commented out in a chain (`// .fade(0.5)`, `/* .fade(0.5) *\/`)
 * is a step turned off, which runs not, and a comment alone on its line heads
 * the steps set in under it as a group, by its name.
 */
export function readScript(text: string): SoundScript {
  return { sounds: reader(text).sounds() };
}

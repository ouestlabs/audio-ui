/** What a call of a script takes: a number, a text, a list, named values, or another sound. */
export type SoundValue =
  | boolean
  | null
  | number
  | string
  | readonly SoundValue[]
  | { readonly [key: string]: SoundValue }
  | SoundChain;

/** A call of a sound's chain: an op of audio.js and what it takes. */
export interface SoundCall {
  readonly args: readonly SoundValue[];
  readonly name: string;
}

/** A sound as a script writes it: `audio(source)`, then the calls made on it, in order. */
export interface SoundChain {
  readonly calls: readonly SoundCall[];
  /** What it opens: a name or an address, a number of seconds of silence, or nothing for an empty sound. */
  readonly source: SoundValue | undefined;
}

/** A script: one sound, or several named ones (`const chime = audio(…)`, a line each), heard together. */
export interface SoundScript {
  readonly sounds: readonly {
    readonly chain: SoundChain;
    readonly name: string | null;
  }[];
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

/**
 * Reads a script of audio.js as its editor writes it: `audio('take.wav')`
 * and a chain of calls, `.gain(-3, { at: 1, d: 2 })`, each taking numbers,
 * texts, lists, objects and other sounds; or several sounds, a `const` each,
 * heard together. Nothing in it runs: it is read into calls, and what is not
 * one is refused with where it is.
 */
export function readScript(text: string): SoundScript {
  let at = 0;
  const fail = (what: string): never => {
    throw new SyntaxError(`${what} at ${at} of the script`);
  };
  const skip = () => {
    while (at < text.length) {
      const char = text[at] ?? "";
      if (SPACE.test(char) || char === ";") {
        at += 1;
      } else if (text.startsWith("//", at)) {
        const end = text.indexOf("\n", at);
        at = end === -1 ? text.length : end;
      } else {
        return;
      }
    }
  };
  const peek = () => {
    skip();
    return text[at] ?? "";
  };
  const expect = (char: string) => {
    if (peek() !== char) {
      fail(`Expected ${char}`);
    }
    at += 1;
  };
  const name = () => {
    skip();
    const start = at;
    if (!NAME_START.test(text[at] ?? "")) {
      fail("Expected a name");
    }
    while (NAME_PART.test(text[at] ?? "")) {
      at += 1;
    }
    return text.slice(start, at);
  };
  const quoted = () => {
    const quote = text[at];
    at += 1;
    let out = "";
    while (at < text.length && text[at] !== quote) {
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
    if (at >= text.length) {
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
  const value = (): SoundValue => {
    const char = peek();
    if (char === "'" || char === '"') {
      return quoted();
    }
    if (char === "[") {
      at += 1;
      return list("]", value);
    }
    if (char === "{") {
      at += 1;
      return Object.fromEntries(
        list("}", () => {
          const key = peek() === "'" || peek() === '"' ? quoted() : name();
          expect(":");
          return [key, value()] as const;
        })
      );
    }
    NUMBER.lastIndex = at;
    const number = NUMBER.exec(text);
    if (number) {
      at += number[0].length;
      return Number(number[0]);
    }
    if (text.startsWith("-Infinity", at)) {
      at += "-Infinity".length;
      return Number.NEGATIVE_INFINITY;
    }
    const word = name();
    if (word === "audio") {
      return chain();
    }
    if (word in WORDS) {
      return WORDS[word] ?? null;
    }
    return fail(`Unknown ${word}`);
  };
  /** A chain, past its `audio`. */
  const chain = (): SoundChain => {
    expect("(");
    const [source] = list(")", value);
    const calls: SoundCall[] = [];
    while (peek() === ".") {
      at += 1;
      const call = name();
      expect("(");
      calls.push({ args: list(")", value), name: call });
    }
    const made = { calls, source };
    chains.add(made);
    return made;
  };
  const sounds: SoundScript["sounds"][number][] = [];
  while (peek()) {
    const start = at;
    const word = name();
    if (word === "const" || word === "let") {
      const named = name();
      expect("=");
      if (name() !== "audio") {
        fail("Expected audio(…)");
      }
      sounds.push({ chain: chain(), name: named });
    } else if (word === "audio") {
      sounds.push({ chain: chain(), name: null });
    } else {
      at = start;
      fail("Expected audio(…)");
    }
  }
  return { sounds };
}

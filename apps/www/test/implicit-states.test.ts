import { expect, test } from "bun:test";
import { basename } from "node:path";
import { Glob } from "bun";
import { implicitStates } from "./implicit-states";

/**
 * Keeps implicit state machines from coming back: two flags kept side by side
 * allow combinations that make no sense, where one value names each state
 * (**State machine** in CONTEXT.md). It reads the registry, the site, the DAW,
 * the studio and the packages.
 *
 * `fixtures/implicit-states.json` lists the ones that were there first: take an
 * entry out once its flags are one value. Flags that are truly independent,
 * every combination of which makes sense, can be added by hand, and the pull
 * request says why.
 */

const ROOT = `${import.meta.dir}/../../..`;
const KNOWN = `${import.meta.dir}/fixtures/implicit-states.json`;
const SOURCES = [
  "apps/www/src/**/*.{ts,tsx}",
  "apps/{daw,studio}/src/**/*.{ts,tsx}",
  "packages/*/src/**/*.{ts,tsx}",
];
const NOT_SOURCE = /\.d\.ts$|\.test\.tsx?$|\.gen\.ts$|\/node_modules\//;
// shadcn's own, and what an app installs from the registry, read where it is written.
const INSTALLED =
  /^apps\/www\/src\/components\/ui\/|^apps\/(?:daw|studio)\/src\/(?:components\/(?:ui|audio-ui)|lib\/(?:engine|models|webgl))\//;
const APP_LIB = /^apps\/(?:daw|studio)\/src\/(?:lib|hooks)\/[^/]+$/;

const filesOf = (patterns: string[]) =>
  patterns.flatMap((pattern) => [...new Glob(pattern).scanSync(ROOT)]);

const registryNames = new Set(
  filesOf([
    "apps/www/src/registry/lib/**/*.{ts,tsx}",
    "apps/www/src/registry/bases/hooks/**/*.{ts,tsx}",
  ]).map((path) => basename(path))
);

const files = filesOf(SOURCES)
  .filter(
    (path) =>
      !(
        NOT_SOURCE.test(path) ||
        INSTALLED.test(path) ||
        (APP_LIB.test(path) && registryNames.has(basename(path)))
      )
  )
  .sort();

const found = (
  await Promise.all(
    files.map(async (path) =>
      implicitStates(await Bun.file(`${ROOT}/${path}`).text(), path).map(
        (machine) => `${path} > ${machine}`
      )
    )
  )
).flat();

const known: string[] = await Bun.file(KNOWN).json();

test("no new implicit state machine: flags kept side by side are one value", () => {
  expect(found.filter((machine) => !known.includes(machine))).toEqual([]);
});

test("a listed state machine that is gone, or changed, leaves the list", () => {
  expect(known.filter((machine) => !found.includes(machine))).toEqual([]);
});

const machines = (source: string) => implicitStates(source, "source.tsx");

test("two flags that closures set and read are a machine", () => {
  expect(
    machines(`function createPlayer() {
      let playing = false;
      let counting: boolean;
      return {
        count: () => { counting = true; },
        play: () => { playing = !counting; },
        playing: () => playing,
      };
    }`)
  ).toEqual(["createPlayer: counting, playing"]);
});

test("a component's booleans are a machine, in state or in a ref", () => {
  expect(
    machines(`const CodePanel = memo(() => {
      const [typing, setTyping] = useState(false);
      const loading = React.useRef<boolean>(true);
      const [open] = useState(() => props.open ?? false);
    });`)
  ).toEqual(["CodePanel: loading, open, typing"]);
});

test("a class's own booleans are a machine", () => {
  expect(
    machines(`class Recorder {
      static debug = false;
      readonly live = true;
      #armed = false;
      private recording: boolean;
    }`)
  ).toEqual(["Recorder: armed, recording"]);
});

test("an effect's flags are named by the component around it", () => {
  expect(
    machines(`function Editor() {
      useEffect(() => {
        let gone = false;
        let queued = false;
        const draw = () => { queued = gone; };
        return () => { gone = queued; };
      });
    }`)
  ).toEqual(["Editor > useEffect: gone, queued"]);
});

test("one flag, a plain variable and one value of several names are none", () => {
  expect(
    machines(`function read(list) {
      let disposed = false;
      let some = false;
      let every = true;
      let state: "idle" | "playing" = "idle";
      for (const item of list) {
        some = some || item;
        every = every && item;
      }
      return {
        dispose: () => { disposed = true; state = "idle"; },
        play: () => { if (!disposed) { state = "playing"; } },
      };
    }`)
  ).toEqual([]);
});

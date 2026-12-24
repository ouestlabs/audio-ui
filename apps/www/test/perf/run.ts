/**
 * The work each component gives the main thread, frame by frame, while a hand
 * plays it: on the docs' own pages, in Chrome, on a processor slowed to a
 * modest laptop's. `bun run test:perf` measures them all, `bun run test:perf
 * arrangement pad` the pages named. It fails when one frame in twenty takes
 * longer than 60 frames a second leave it, or than the scenario's own budget.
 *
 * `SITE_URL` is the site measured: production, unless it names another, such
 * as `http://localhost:4000`. Two addresses with a comma are measured in turn,
 * to compare a change with what it changes. `PERF_ROUNDS` is how many times
 * each gesture is made (3): a figure is the median of them. `CHROME_PATH`
 * points at another Chrome than the machine's.
 */
import { chromium, type Page } from "playwright-core";
import { type Frame, framesOf, quantile, type TraceEvent } from "./frames.ts";
import { GESTURE_MS, type Gesture, type Stage } from "./gestures.ts";
import { type Scenario, SUBJECTS, type Subject } from "./scenarios.ts";

const SITES = (process.env.SITE_URL ?? "https://www.audio-ui.dev").split(",");
const ROUNDS = Number(process.env.PERF_ROUNDS ?? 3);
/** What a frame may take on the slowed processor, in ms: 60 a second there leave room for 120 and beyond at full speed. */
const BUDGET_MS = 1000 / 60;
/** What `exercise` takes on the slowed processor, in ms: an Apple M1's, 4 times slower. */
const EXERCISE_MS = 29;

/** Runs `step` for each item once the last is done: a measure has the machine to itself. */
const inTurn = <T, R>(items: readonly T[], step: (item: T) => Promise<R>) =>
  items.reduce<Promise<R[]>>(
    async (done, item) => [...(await done), await step(item)],
    Promise.resolve([])
  );

/** What a frame is made of, in small: a script, elements to style and to lay out. The best time of 20, in ms. */
function exercise() {
  const times = Array.from({ length: 20 }, () => {
    const started = performance.now();
    const box = document.body.appendChild(document.createElement("div"));
    for (let index = 0; index < 2400; index += 1) {
      const item = box.appendChild(document.createElement("span"));
      item.textContent = String(Math.sqrt(index));
      item.style.cssText = `display:inline-block;width:${index % 60}px`;
    }
    box.getBoundingClientRect();
    box.remove();
    return performance.now() - started;
  });
  return Math.min(...times);
}

/** Counts React's commits, and keeps the frames coming whether something moves or not. Installed before the page's own scripts. */
function instrument() {
  const page = window as unknown as Record<string, unknown> & {
    commits: number;
  };
  page.commits = 0;
  const nothing = () => undefined;
  page.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    checkDCE: nothing,
    inject: () => 1,
    isDisabled: false,
    onCommitFiberRoot: () => {
      page.commits += 1;
    },
    onCommitFiberUnmount: nothing,
    onPostCommitFiberRoot: nothing,
    renderers: new Map(),
    supportsFiber: true,
  };
  const next = () => requestAnimationFrame(next);
  next();
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter(
  (name) => !SUBJECTS.some(({ page }) => page === name)
);
if (unknown.length > 0) {
  const pages = SUBJECTS.map(({ page }) => page).join(", ");
  console.error(`No scenario for ${unknown.join(", ")}. The pages: ${pages}.`);
  process.exit(1);
}

const browser = await chromium.launch({
  // A machine with no graphics card, such as CI's, draws WebGL on its processor.
  args: ["--enable-unsafe-swiftshader"],
  channel: "chrome",
  executablePath: process.env.CHROME_PATH,
});

/** How many times to slow this machine: the same work then takes the same time on every one. */
async function slowdown(): Promise<number> {
  const page = await browser.newPage();
  const rate = EXERCISE_MS / (await page.evaluate(exercise));
  await page.close();
  return Math.max(1, rate);
}

const rate = await slowdown();

const commits = (page: Page) =>
  page.evaluate(() => (window as unknown as { commits: number }).commits);

/** The frames drawn, and React's commits for each, while `act` runs on the slowed processor. */
async function traced(page: Page, act: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const events: TraceEvent[] = [];
  cdp.on("Tracing.dataCollected", ({ value }) =>
    events.push(...(value as unknown as TraceEvent[]))
  );
  const before = await commits(page);
  await cdp.send("Tracing.start", {
    categories: "devtools.timeline,disabled-by-default-devtools.timeline",
    transferMode: "ReportEvents",
  });
  await act();
  const complete = new Promise((resolve) =>
    cdp.once("Tracing.tracingComplete", resolve)
  );
  await cdp.send("Tracing.end");
  await complete;
  const made = (await commits(page)) - before;
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.detach();
  const frames = framesOf(events);
  return { commits: made / frames.length, frames };
}

type Round = Awaited<ReturnType<typeof traced>>;

/** One scenario's figures, each the median of its rounds. */
function figures(rounds: readonly Round[]) {
  const median = (read: (round: Round) => number) =>
    quantile(rounds.map(read), 0.5);
  const work = (share: number) =>
    median(({ frames }) =>
      quantile(
        frames.map((frame) => frame.work),
        share
      )
    );
  const mean = (key: keyof Frame) =>
    median(
      ({ frames }) =>
        frames.reduce((sum, frame) => sum + frame[key], 0) / frames.length
    );
  return {
    commits: median((round) => round.commits),
    elements: mean("elements"),
    forced: mean("forced"),
    heavy: work(0.95),
    layout: mean("layout"),
    paint: mean("paint"),
    script: mean("script"),
    style: mean("style"),
    typical: work(0.5),
  };
}

/** Prints a scenario's figures on one line, and says whether it holds its budget, named when it is its own. */
function report(
  title: string,
  got: ReturnType<typeof figures>,
  budget?: number
): boolean {
  const holds = got.heavy <= (budget ?? BUDGET_MS);
  const ms = (value: number) => value.toFixed(1).padStart(5);
  const allowed = budget ? ` of${ms(budget)}` : "";
  console.log(
    [
      `  ${holds ? "pass" : "FAIL"} ${title.padEnd(32)}${ms(got.typical)} ms, 1 in 20 over${ms(got.heavy)}${allowed}`,
      `script${ms(got.script)}, style${ms(got.style)}, layout${ms(got.layout)}, paint${ms(got.paint)}`,
      `${got.elements.toFixed(0).padStart(3)} restyled,${ms(got.forced)} forced, ${got.commits.toFixed(2)} commits`,
    ].join(" | ")
  );
  return holds;
}

/** Presses the preview's Play and lets what it starts settle, unless it plays already: a song ends. */
async function play({ page, preview }: Stage) {
  const button = preview.getByRole("button", { exact: true, name: "Play" });
  if ((await button.count()) > 0) {
    await button.first().click();
    await page.waitForTimeout(800);
  }
}

/** Makes a gesture once, unmeasured. One the component does not take would always hold its frames: the preview must change on the way, and stay where it is. */
async function rehearse(stage: Stage, gesture: Gesture) {
  const { page, preview } = stage;
  const clip = (await preview.boundingBox()) ?? undefined;
  const look = async (wait: number) => {
    await page.waitForTimeout(wait);
    return page.screenshot({ clip });
  };
  const [[first, second]] = await Promise.all([
    // Not as far apart as the first is from the start: presses on three clips in turn would be back on the same one.
    inTurn([GESTURE_MS / 4, GESTURE_MS / 3], look),
    gesture(stage),
  ]);
  const { y } = (await preview.boundingBox()) ?? {};
  if (y !== clip?.y || (second && first?.equals(second))) {
    throw new Error("the component does not take the gesture");
  }
}

/** Opens a component's page and measures its scenarios. The number that failed. */
async function measure(
  { page: name, preview: demo, scenarios }: Subject,
  site: string
): Promise<number> {
  const context = await browser.newContext({
    viewport: { height: 900, width: 1440 },
  });
  await context.addInitScript(instrument);
  const page = await context.newPage();
  await page.goto(`${site}/docs/components/base/${name}`);
  const preview = page
    .locator(
      demo ? `[data-preview="${demo}"]` : '[data-slot="component-preview"]'
    )
    .first();
  const show = () =>
    preview.evaluate((element) => element.scrollIntoView({ block: "center" }));
  // On a busy machine the site takes the page back to its top as it starts, after it loaded: the demo is shown again, and mounts there.
  await show();
  await page.waitForTimeout(1000);
  await show();
  // It makes its sounds, and the page settles.
  await page.waitForTimeout(2000);
  const stage = { page, preview };
  const run = async (scenario: Scenario) => {
    const { after, before, budget, gesture, playing } = scenario;
    const where = SITES.length > 1 ? ` (${new URL(site).host})` : "";
    const title = `${name}, ${scenario.name}${where}`;
    const make = async <T>(act: () => Promise<T>) => {
      if (playing) {
        await play(stage);
      }
      await before?.(stage);
      const made = await act();
      await after?.(stage);
      return made;
    };
    try {
      await make(() => rehearse(stage, gesture));
      const rounds = await inTurn(Array.from({ length: ROUNDS }), () =>
        make(() => traced(page, () => gesture(stage)))
      );
      return report(title, figures(rounds), budget);
    } catch (error) {
      console.log(`  FAIL ${title}: ${(error as Error).message}`);
      return false;
    }
  };
  const held = await inTurn(scenarios, run);
  await context.close();
  return held.filter((holds) => !holds).length;
}

const subjects = SUBJECTS.filter(
  ({ page }) => wanted.length === 0 || wanted.includes(page)
);
console.log(
  `The processor slowed ${rate.toFixed(1)} times, ${BUDGET_MS.toFixed(1)} ms a frame.`
);
const failed = await inTurn(subjects, (subject) =>
  inTurn(SITES, (site) => measure(subject, site))
);
await browser.close();
const over = failed.flat().reduce((sum, count) => sum + count, 0);
console.log(over === 0 ? "\nEvery frame holds." : `\n${over} over budget.`);
process.exit(over === 0 ? 0 : 1);

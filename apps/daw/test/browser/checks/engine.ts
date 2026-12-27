/** The checks of docs/daw-spec/engine.md. */
import type { Browser } from "playwright-core";
import { assert, type Checks, open, started } from "../helpers";

const RUNNING = /Running/;
const RATE = /\d+\.\d kHz/;
const LATENCY = /\d+\.\d ms out/;
const SAVED = /Saved/;
// Chromium counts the sound going short (`playbackStats`).
const DROPOUTS = /\d+ dropouts?/;

interface Heard {
  contexts: AudioContext[];
}

/** The workstation with its audio contexts at hand, playing. */
async function playing(browser: Browser) {
  const shared = await (
    await browser.newContext({ viewport: { height: 1000, width: 1440 } })
  ).newPage();
  await shared.addInitScript(() => {
    const page = window as unknown as Heard;
    page.contexts = [];
    window.AudioContext = class extends AudioContext {
      constructor(asked?: AudioContextOptions) {
        super(asked);
        page.contexts.push(this);
      }
    };
  });
  const page = await open(browser, { shared });
  await page.keyboard.press("Space");
  await started(page);
  return page;
}

export const checks: Checks = {
  "ENG-001: the engine line says whether it runs, its rate, its latency, its dropouts, and that the project is saved":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      const line = page.getByRole("region", { name: "Engine" });
      await Promise.all(
        [RUNNING, RATE, LATENCY, DROPOUTS, SAVED].map((said) =>
          line.filter({ hasText: said }).waitFor({ timeout: 10_000 })
        )
      );
    },

  "ENG-003: playback stops when the system takes the audio away, and does not restart as it comes back":
    async (browser) => {
      const page = await playing(browser);
      const play = page.getByRole("button", { exact: true, name: "Play" });
      await page.evaluate(() =>
        Promise.all(
          (window as unknown as Heard).contexts.map((each) => each.suspend())
        )
      );
      await play.waitFor({ timeout: 5000 });
      await page.evaluate(() =>
        Promise.all(
          (window as unknown as Heard).contexts.map((each) => each.resume())
        )
      );
      await page
        .getByRole("region", { name: "Engine" })
        .filter({ hasText: RUNNING })
        .waitFor();
      await page.waitForTimeout(1000);
      assert(await play.isVisible(), "it stays stopped");
      await page.keyboard.press("Space");
      await started(page);
    },

  "ENG-003: a change of output while it plays, which suspends the audio an instant, does not stop it":
    async (browser) => {
      const page = await playing(browser);
      const states = await page.evaluate(async () => {
        const [context] = (window as unknown as Heard).contexts as [
          AudioContext & { setSinkId: (to: { type: "none" }) => Promise<void> },
        ];
        const seen: string[] = [];
        context.addEventListener("statechange", () => seen.push(context.state));
        await context.setSinkId({ type: "none" });
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return seen;
      });
      assert(states.includes("suspended"), `the audio was: ${states}`);
      assert(
        await page
          .getByRole("button", { exact: true, name: "Stop" })
          .isVisible(),
        "it plays on"
      );
    },
};

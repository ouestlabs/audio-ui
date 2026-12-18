/** The checks of docs/daw-spec/engine.md. */
import { type Checks, open } from "../helpers";

const RUNNING = /Running/;
const RATE = /\d+\.\d kHz/;
const LATENCY = /\d+\.\d ms out/;
const SAVED = /Saved/;
// Chromium counts the sound going short (`playbackStats`).
const DROPOUTS = /\d+ dropouts?/;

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
};

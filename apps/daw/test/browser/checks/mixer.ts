/** The checks of docs/daw-spec/mixer.md. */
import { assert, type Checks, open } from "../helpers";

export const checks: Checks = {
  "MIX-001: the mixer has a channel for each track, the returns after them, then the main output":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channels = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[role="tabpanel"] [role="group"][aria-label]'
          ),
        ]
          .map((group) => group.getAttribute("aria-label") ?? "")
          .filter(
            (name) =>
              name !== "Mixer" &&
              !name.endsWith(" switches") &&
              !name.endsWith(" level")
          )
      );
      assert(
        JSON.stringify(channels) ===
          JSON.stringify([
            "1 MIDI",
            "2 MIDI",
            "3 Audio",
            "4 Audio",
            "A Reverb",
            "B Delay",
            "Main",
          ]),
        `the channels are ${channels.join(", ")}`
      );
    },
  "MIX-002: each channel fits the panel, its fader and meter above its Solo and Mute, nothing scrolling down":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const laid = await page.evaluate(() => {
        const list = document.querySelector('[data-slot="mixer-channels"]');
        const strips = [
          ...document.querySelectorAll('[data-slot="mixer-strip"]'),
        ];
        const overlaps = strips.flatMap((strip) => {
          const switches = strip
            .querySelector('[role="group"][aria-label$="switches"]')
            ?.getBoundingClientRect();
          const lowest = Math.max(
            ...[
              ...strip.querySelectorAll(
                '[data-slot="fader-control"], [data-slot="meter"]'
              ),
            ].map((part) => part.getBoundingClientRect().bottom)
          );
          return switches &&
            (lowest > switches.top + 0.5 ||
              switches.bottom > strip.getBoundingClientRect().bottom + 0.5)
            ? [strip.getAttribute("aria-label")]
            : [];
        });
        const fader = strips[0]
          ?.querySelector('[data-slot="fader-control"]')
          ?.getBoundingClientRect().height;
        return {
          down: list ? list.scrollHeight - list.clientHeight : -1,
          fader: fader ?? 0,
          overlaps,
        };
      });
      assert(
        laid.overlaps.length === 0,
        `under the switches: ${laid.overlaps.join(", ")}`
      );
      assert(laid.down <= 0, `the channels scroll down ${laid.down} px`);
      assert(laid.fader > 40, `a fader is ${laid.fader} px tall`);
    },

  "MIX-015: folded, the panel under the arrangement is no taller than its bar, and opens as tall as it was":
    async (browser) => {
      const page = await open(browser);
      const height = () =>
        page.evaluate(
          () =>
            document.getElementById("panel")?.getBoundingClientRect().height ??
            0
        );
      const opened = await height();
      await page.getByRole("button", { name: "Fold the panel" }).click();
      await page.waitForFunction(
        () =>
          (document.getElementById("panel")?.getBoundingClientRect().height ??
            0) <= 48
      );
      await page.getByRole("button", { name: "Open the panel" }).click();
      await page.waitForFunction(
        (was) =>
          Math.abs(
            (document.getElementById("panel")?.getBoundingClientRect().height ??
              0) - was
          ) < 2,
        opened
      );
      assert(opened > 100, `the panel opens ${opened} px tall`);
    },
  "MIX-020: the tracks picked go in a group by Cmd+G, and folded it hides them and their channels":
    async (browser) => {
      const page = await open(browser);
      const labels = () => page.locator("[data-track-label]").allTextContents();
      const name = (track: string) =>
        page.locator("[data-track-label]", { hasText: track });
      await name("1 MIDI").click();
      await name("2 MIDI").click({ modifiers: ["Shift"] });
      await page.keyboard.press("ControlOrMeta+g");
      await name("Group 1").waitFor();
      assert(
        (await labels()).slice(0, 4).join() === "Group 1,1 MIDI,2 MIDI,3 Audio",
        `grouped, the tracks are ${(await labels()).join(", ")}`
      );
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channels = () =>
        page
          .locator('[data-slot="mixer-strip"]')
          .evaluateAll((strips) =>
            strips.map((strip) => [
              strip.getAttribute("aria-label"),
              strip.querySelector('[data-slot="mixer-group"]')?.textContent,
            ])
          );
      const [group, first] = await channels();
      assert(
        group?.[0] === "Group 1" && first?.join() === "1 MIDI,Group 1",
        `the first channels are ${JSON.stringify([group, first])}`
      );
      await page.getByRole("button", { name: "Fold Group 1" }).click();
      await name("1 MIDI").waitFor({ state: "detached" });
      assert(
        !(await channels()).some(([channel]) => channel === "1 MIDI"),
        "a folded group leaves the channels of its tracks"
      );
      await page.getByRole("button", { name: "Fold Group 1" }).click();
      await name("Group 1").click();
      await page.keyboard.press("ControlOrMeta+Shift+g");
      await name("Group 1").waitFor({ state: "detached" });
      assert(
        (await labels()).slice(0, 3).join() === "1 MIDI,2 MIDI,3 Audio",
        `ungrouped, the tracks are ${(await labels()).join(", ")}`
      );
    },
};

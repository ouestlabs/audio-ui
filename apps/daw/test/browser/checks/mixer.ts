/** The checks of docs/daw-spec/mixer.md. */
import {
  assert,
  type Checks,
  clipsAre,
  drag,
  dropChord,
  mainReaches,
  open,
  placeOn,
  showClip,
  times,
} from "../helpers";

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

  "MIX-011: each channel's meter moves with what it plays, the main's too, and rests when the sound stops":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 60);
      await clipsAre(page, "track-1", "0+95");
      await page.getByRole("tab", { name: "Mixer" }).click();
      const level = (channel: string) =>
        page
          .locator(`[data-slot="mixer-strip"][aria-label="${channel}"]`)
          .getByRole("meter")
          .evaluateAll((meters) =>
            Math.max(
              ...meters.map((meter) =>
                Number(meter.getAttribute("aria-valuenow"))
              )
            )
          );
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await mainReaches(page, -30);
      const [playing, silent] = [
        await level("3 Audio"),
        await level("4 Audio"),
      ];
      assert(
        playing > -30 && silent <= -60,
        `the channel that plays reads ${playing} dB, a silent one ${silent} dB`
      );
      await page.getByRole("button", { exact: true, name: "Stop" }).click();
      await mainReaches(page, -55, true);
    },

  "MIX-016: the main track stays whole at the right of the mixer as the channels scroll beside it, one line between two channels, their faders ending level":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const lane = await placeOn(page, "track-1", 4);
      await page.mouse.click(lane.x, lane.y);
      await times(12, () => page.keyboard.press("Control+t"));
      const read = (to: "end" | "start") =>
        page.evaluate((side) => {
          const channels = document.querySelector(
            '[data-slot="mixer-channels"]'
          ) as HTMLElement;
          channels.scrollLeft = side === "end" ? channels.scrollWidth : 0;
          const mixer = document.querySelector('[data-slot="mixer"]');
          const main = document.querySelector('[data-slot="mixer-main"]');
          const right = (element: Element | null) =>
            element?.getBoundingClientRect().right ?? 0;
          return {
            channels: right(channels),
            main: main?.getBoundingClientRect().left ?? 0,
            mainEnd: right(main),
            mixer: right(mixer),
            scrolls: channels.scrollWidth > channels.clientWidth,
          };
        }, to);
      const start = await read("start");
      assert(start.scrolls, "the channels scroll");
      assert(
        Math.abs(start.mainEnd - start.mixer) <= 1 &&
          start.channels <= start.main + 1,
        `the main is whole at the right: ${JSON.stringify(start)}`
      );
      const end = await read("end");
      assert(end.main === start.main, "scrolled, the main has not moved");
      const strips = await page
        .locator('[data-slot="mixer-strip"]')
        .evaluateAll((all) =>
          all.map((strip, index) => {
            const style = getComputedStyle(strip);
            const next = all[index + 1]?.getBoundingClientRect().left;
            return {
              gap:
                next === undefined
                  ? 0
                  : next - strip.getBoundingClientRect().right,
              lines:
                Number.parseFloat(style.borderInlineStartWidth) +
                Number.parseFloat(style.borderInlineEndWidth),
            };
          })
        );
      assert(
        strips.every(({ gap, lines }) => Math.abs(gap) < 0.5 && lines <= 1),
        `between the channels: ${JSON.stringify(strips)}`
      );
      const ends = await page
        .locator('[data-slot="mixer-channels"] [data-slot="fader-control"]')
        .evaluateAll((faders) => [
          ...new Set(
            faders.map((fader) =>
              Math.round(fader.getBoundingClientRect().bottom)
            )
          ),
        ]);
      assert(ends.length === 1, `the faders end at ${ends.join(", ")}`);
    },

  "MIX-018: a click on a clip's title bar shows it in the clip view, the mixer staying where it is":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "first", 5);
      await clipsAre(page, "track-1", "0+8");
      await dropChord(page, '[data-track="track-2"]', "second", 5);
      await clipsAre(page, "track-2", "0+8");
      await page.getByRole("tab", { name: "Mixer" }).click();
      const view = await showClip(page, "track-1", 0);
      const named = (name: string) =>
        page.locator("[data-clip-view]", { hasText: name }).waitFor();
      await named("first");
      await showClip(page, "track-2", 0);
      await named("second");
      assert((await view.count()) === 1, "one clip view");
      assert(
        (await page
          .getByRole("tab", { name: "Mixer" })
          .getAttribute("aria-selected")) === "true",
        "the mixer stays"
      );
    },

  "MIX-019: a channel's Solo and Mute are its track header's, each moved by the other":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channel = page.locator(
        '[data-slot="mixer-strip"][aria-label="1 MIDI"]'
      );
      const header = page.locator('[data-track-name="track-3"]');
      const both = async (name: string) =>
        [
          await channel
            .getByRole("button", { name })
            .getAttribute("aria-pressed"),
          await header
            .getByRole("button", { name })
            .getAttribute("aria-pressed"),
        ].join();
      await channel.getByRole("button", { name: "Solo 1 MIDI" }).click();
      assert(
        (await both("Solo 1 MIDI")) === "true,true",
        "soloed in the mixer, the header says so"
      );
      await header.getByRole("button", { name: "Solo 1 MIDI" }).click();
      await header.getByRole("button", { name: "Mute 1 MIDI" }).click();
      assert(
        (await both("Solo 1 MIDI")) === "false,false" &&
          (await both("Mute 1 MIDI")) === "true,true",
        "switched in the header, the mixer says so"
      );
    },

  "MIX-007: a return's Pre takes what each track sends it before the fader, one step of undo":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const pre = page
        .locator('[data-slot="mixer-strip"][aria-label="A Reverb"]')
        .getByRole("button", {
          name: "A Reverb is sent before each track's fader",
        });
      const pressed = () => pre.getAttribute("aria-pressed");
      assert((await pressed()) === "false", "a return starts after the fader");
      assert(
        (await page
          .locator(
            '[data-slot="mixer-strip"][aria-label="3 Audio"] [data-part="pre-fader"]'
          )
          .count()) === 0,
        "a track has no Pre of its own"
      );
      await pre.click();
      assert((await pressed()) === "true", "pressed, it takes them before");
      await page.keyboard.press("ControlOrMeta+z");
      assert((await pressed()) === "false", "an undo takes it back");
    },

  "MIX-023: a channel's pan and sends turn by a drag up and down, and a drag across moves nothing":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channel = page.locator(
        '[data-slot="mixer-strip"][aria-label="3 Audio"]'
      );
      const turns = async (name: string) => {
        const knob = channel.getByRole("slider", { name });
        const box = await knob.boundingBox();
        assert(box, `${name} is drawn`);
        const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        const rest = await knob.inputValue();
        await drag(page, at, { x: at.x + 60, y: at.y });
        assert(
          (await knob.inputValue()) === rest,
          `${name} moved by a drag across`
        );
        await drag(page, at, { x: at.x, y: at.y - 40 });
        assert(
          Number(await knob.inputValue()) > Number(rest),
          `${name} stays at ${rest} after a drag up`
        );
      };
      await turns("Pan");
      await turns("Send A Reverb");
      assert(
        (await channel.getByRole("slider", { name: "Send" }).count()) === 2,
        "every send is shown"
      );
    },
};

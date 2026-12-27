/** The checks of docs/daw-spec/mixer.md. */
import {
  addFromLibrary,
  assert,
  type Checks,
  clipsAre,
  drag,
  dropChord,
  mainReaches,
  open,
  pickClip,
  placeOn,
  showDevices,
  songWith,
  stretch,
  times,
  waitSaved,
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
  "MIX-015: the panel shows the clip, the devices or the mixer, one at a time, under one bar":
    async (browser) => {
      const page = await open(browser);
      const height = (selector: string) =>
        page.evaluate(
          (asked) =>
            document.querySelector(asked)?.getBoundingClientRect().height ?? 0,
          selector
        );
      const tracks = '[data-slot="timeline-viewport"]';
      const was = await height(tracks);
      const views = () =>
        page.evaluate(() =>
          [
            "[data-clip-view][data-open]",
            '[data-slot="device-chain"]',
            '[data-slot="mixer-strip"]',
          ].map((view) => document.querySelector(view) !== null)
        );
      for (const [name, shown] of [
        ["Clip", "true,false,false"],
        ["Mixer", "false,false,true"],
        ["Devices", "false,true,false"],
      ] as const) {
        // biome-ignore lint/performance/noAwaitInLoops: one tab after the other, as a person presses them.
        await page.getByRole("tab", { name }).click();
        await page.waitForTimeout(300);
        assert(
          `${await views()}` === shown,
          `on ${name}, the panel shows ${await views()}`
        );
        assert(
          Math.abs((await height(tracks)) - was) < 2,
          `on ${name}, the tracks take ${await height(tracks)} px, not ${was}`
        );
      }
      // Folded on the clip, it opens on it again.
      await page.getByRole("tab", { name: "Clip" }).click();
      await page.locator('[data-clip-view-action="toggle"]').click();
      await page.getByRole("button", { name: "Open the panel" }).waitFor();
      await page.getByRole("button", { name: "Open the panel" }).click();
      await page.locator("[data-clip-view][data-open]").waitFor();
    },

  "MIX-015: dragged down, the panel keeps a device whole, then folds": async (
    browser
  ) => {
    const page = await open(browser);
    await page.locator("[data-track-label]", { hasText: "1 MIDI" }).click();
    await addFromLibrary(page, "Dynamics", "Compressor");
    const chain = page.locator('[data-slot="device-chain"]');
    await chain.getByText("Compressor").first().waitFor();
    const line = page.locator('main [data-slot="resizable-handle"]');
    const dragDown = async (by: number) => {
      const box = await line.boundingBox();
      assert(box, "the panel has a line to drag");
      await page.mouse.move(box.x + 400, box.y);
      await page.mouse.down();
      await page.mouse.move(box.x + 400, box.y + by, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(300);
    };
    const cut = () =>
      chain.evaluate((element) => element.scrollHeight - element.clientHeight);
    assert((await cut()) <= 0, `it opens ${await cut()} px short`);
    await dragDown(60);
    assert((await cut()) <= 0, `dragged, it is ${await cut()} px short`);
    await chain.getByRole("button", { name: "Fold Compressor" }).waitFor();
    await dragDown(500);
    await page.getByRole("button", { name: "Open the panel" }).waitFor();
  },
  "MIX-014: with tracks selected, a channel's fader moves theirs by as much and its Mute mutes them all, one step of undo":
    async (browser) => {
      const page = await open(browser);
      const name = (track: string) =>
        page.locator("[data-track-label]", { hasText: track });
      await name("3 Audio").click();
      await name("4 Audio").click({ modifiers: ["Shift"] });
      await page.getByRole("tab", { name: "Mixer" }).click();
      const strip = (track: string) =>
        page.locator(`[data-slot="mixer-strip"][aria-label="${track}"]`);
      // Its fader in decibels, as it reads it out.
      const volume = (track: string) =>
        strip(track)
          .getByRole("slider", { name: "Volume" })
          .getAttribute("aria-valuetext")
          .then((text) => Number.parseFloat(text ?? ""));
      const [three, four, other] = [
        await volume("3 Audio"),
        await volume("4 Audio"),
        await volume("1 MIDI"),
      ];
      await strip("3 Audio").getByRole("slider", { name: "Volume" }).focus();
      await page.keyboard.press("PageDown");
      const moved = (await volume("3 Audio")) - three;
      assert(moved < 0, `the fader moved by ${moved}`);
      const along = (await volume("4 Audio")) - four;
      assert(
        Math.abs(along - moved) < 0.15,
        `the other selected moved by ${along}, not ${moved}`
      );
      assert((await volume("1 MIDI")) === other, "a track not selected stays");
      await strip("3 Audio")
        .getByRole("button", { name: "Mute 3 Audio" })
        .click();
      const muted = async () =>
        [
          await strip("3 Audio")
            .getByRole("button", { name: "Mute 3 Audio" })
            .getAttribute("aria-pressed"),
          await strip("4 Audio")
            .getByRole("button", { name: "Mute 4 Audio" })
            .getAttribute("aria-pressed"),
        ].join();
      assert((await muted()) === "true,true", "Mute mutes both");
      await page.keyboard.press("ControlOrMeta+z");
      assert((await muted()) === "false,false", "one undo unmutes both");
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
      await clipsAre(page, "track-1", "0+120");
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

  "MIX-017: a channel moves by its name, from the keys or dragged, its row with it, one step of undo":
    async (browser) => {
      const page = await open(browser);
      await page.getByRole("tab", { name: "Mixer" }).click();
      const channels = () =>
        page
          .locator('[data-slot="mixer-strip"]:not([data-kind="return"])')
          .evaluateAll((strips) =>
            strips.map((strip) => strip.getAttribute("aria-label")).join()
          );
      const rows = () =>
        page.locator("[data-track-label]").evaluateAll((labels) =>
          labels
            .map((label) => label.textContent)
            .filter(
              (text) => !(text?.includes(" Reverb") || text?.includes(" Delay"))
            )
            .join()
        );
      const name = (track: string) =>
        page.getByRole("button", { name: `${track}, its devices` });
      const start = "1 MIDI,2 MIDI,3 Audio,4 Audio";
      assert(
        (await channels()) === start,
        `the channels start ${await channels()}`
      );
      await name("3 Audio").focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowLeft");
      const moved = "1 MIDI,3 Audio,2 MIDI,4 Audio";
      assert((await channels()) === moved, `a step left: ${await channels()}`);
      await page.keyboard.press("Space");
      await page
        .locator('[data-slot="mixer"] [aria-live]')
        .filter({ hasText: "3 Audio, place 2 of 4, dropped." })
        .waitFor();
      assert((await rows()) === moved, `the rows follow: ${await rows()}`);
      await page.keyboard.press("ControlOrMeta+z");
      assert((await channels()) === start, "one undo puts it back");
      await name("4 Audio").focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("Home");
      assert(
        (await channels()) === "4 Audio,1 MIDI,2 MIDI,3 Audio",
        `Home takes it first: ${await channels()}`
      );
      await page.keyboard.press("Escape");
      assert((await channels()) === start, "Escape puts it back");
      const from = await name("1 MIDI").boundingBox();
      const to = await name("3 Audio").boundingBox();
      assert(from && to, "the names are there");
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width, to.y + to.height / 2, {
        steps: 12,
      });
      await page.mouse.up();
      await page.waitForFunction(
        () =>
          [
            ...document.querySelectorAll(
              '[data-slot="mixer-strip"]:not([data-kind="return"])'
            ),
          ]
            .map((strip) => strip.getAttribute("aria-label"))
            .join() === "2 MIDI,3 Audio,1 MIDI,4 Audio"
      );
      assert(
        (await page
          .getByRole("tab", { name: "Mixer" })
          .getAttribute("aria-selected")) === "true",
        "a drag shows no devices"
      );
    },

  "MIX-026: a ducker's Key from list offers the other tracks of clips, and the track picked is kept with the project, one step of undo":
    async (browser) => {
      const page = await open(browser, {
        song: songWith({
          "track-2": [{ device: "audioui.ducker", id: "ducker", state: {} }],
        }),
      });
      await showDevices(page, "4 Audio");
      await page
        .getByRole("button", { name: "Key from: its own sound" })
        .click();
      const offered = await page
        .getByRole("menu", { name: "Key from" })
        .getByRole("menuitemradio")
        .allTextContents();
      assert(
        offered.join() === "Its own sound,1 MIDI,2 MIDI,3 Audio",
        `the list offers ${offered.join()}`
      );
      const own = page.getByRole("button", { name: "Key from: its own sound" });
      const keyed = page.getByRole("button", { name: "Key from: 3 Audio" });
      await page.getByRole("menuitemradio", { name: "3 Audio" }).click();
      await keyed.waitFor();
      await page.keyboard.press("ControlOrMeta+z");
      await own.waitFor();
      await own.click();
      await page.getByRole("menuitemradio", { name: "3 Audio" }).click();
      await keyed.waitFor();
      await waitSaved(page);
      await open(browser, { shared: page });
      await showDevices(page, "4 Audio");
      await keyed.waitFor();
    },

  "MIX-022: a track's header meters what its channel plays, and a muted one reads nothing":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 60);
      await clipsAre(page, "track-1", "0+120");
      await page.getByRole("tab", { name: "Mixer" }).click();
      // The taller bar of a header's pair, once it is over (or under) `share` of its height: hidden from a screen reader, the pair says no level.
      const headerReaches = (track: string, share: number, under = false) =>
        page.waitForFunction(
          ([name, limit, below]) => {
            const bars = [
              ...document.querySelectorAll(
                `[role="group"][aria-label="${name}"] [data-part="track-meter"] [data-slot="meter-indicator"]`
              ),
            ].map((bar) => new DOMMatrix(getComputedStyle(bar).transform).d);
            const tallest = Math.max(...bars);
            return (
              bars.length === 2 && (below ? tallest < limit : tallest > limit)
            );
          },
          [track, share, under] as const,
          { timeout: 15_000 }
        );
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await headerReaches("3 Audio", 0.25);
      await headerReaches("4 Audio", 0.01, true);
      await page
        .locator("#arrangement")
        .getByRole("button", { name: "Mute 3 Audio" })
        .click();
      await headerReaches("3 Audio", 0.05, true);
      await page.getByRole("button", { exact: true, name: "Stop" }).click();
    },

  "MIX-011 and MIX-025: a channel reads its loudest sample in dB and the main the mix's loudness in LUFS, kept once the sound stops, until pressed":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "chord", 60);
      await clipsAre(page, "track-1", "0+120");
      await page.getByRole("tab", { name: "Mixer" }).click();
      const reading = (channel: string, name: string) =>
        page
          .locator(
            `[data-slot="mixer${channel === "Main" ? "-main" : "-strip"}"][aria-label="${channel}"]`
          )
          .getByRole("button", { name: `${channel}, ${name}` });
      const value = async (channel: string, name: string) =>
        Number.parseFloat(
          ((await reading(channel, name).textContent()) ?? "").replace(
            `${channel}, ${name} `,
            ""
          )
        );
      await page.getByRole("button", { exact: true, name: "Play" }).click();
      await mainReaches(page, -30);
      // The integrated loudness counts 400 ms windows: it reads once one is over.
      await page.waitForTimeout(1500);
      await page.getByRole("button", { exact: true, name: "Stop" }).click();
      await mainReaches(page, -55, true);
      const [loudest, silent, lufs] = [
        await value("3 Audio", "loudest"),
        await value("4 Audio", "loudest"),
        await value("Main", "integrated loudness"),
      ];
      assert(
        loudest > -30 && loudest < 0 && Number.isNaN(silent),
        `stopped, the channel that played reads ${loudest} dB, a silent one ${silent}`
      );
      assert(lufs > -60 && lufs < 0, `the main reads ${lufs} LUFS`);
      await reading("3 Audio", "loudest").click();
      await reading("Main", "integrated loudness").click();
      assert(
        Number.isNaN(await value("3 Audio", "loudest")) &&
          Number.isNaN(await value("Main", "integrated loudness")),
        "pressed, each starts again"
      );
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

  "MIX-018: a click on a clip shows it in the panel, whatever it showed, and Enter gives it the keys":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "first", 16);
      await clipsAre(page, "track-1", "0+32");
      await dropChord(page, '[data-track="track-2"]', "second", 16);
      await clipsAre(page, "track-2", "0+32");
      const tab = (name: string) => page.getByRole("tab", { name });
      const named = (name: string) =>
        page
          .locator("[data-clip-view][data-open] [data-clip-view-action]", {
            hasText: name,
          })
          .waitFor();
      const inPanel = () =>
        page.evaluate(
          () => document.activeElement?.closest("[data-clip-view]") !== null
        );
      // On its title bar, over the mixer.
      await tab("Mixer").click();
      await pickClip(page, "track-1", 0);
      await named("first");
      assert(!(await inPanel()), "the keys stay on the arrangement");
      // Under it, over another clip, then over the devices.
      const body = await placeOn(page, "track-2", 16);
      await page.mouse.click(body.x, body.y);
      await named("second");
      await tab("Devices").click();
      await page.mouse.click(body.x, body.y);
      await named("second");
      assert(!(await inPanel()), "the keys stay on the arrangement");
      await tab("Mixer").click();
      await page
        .locator('[data-track="track-1"] [data-slot="timeline-clip-input"]')
        .press("Enter");
      await named("first");
      await page.waitForFunction(() =>
        document.activeElement?.closest("[data-clip-view]")
      );
    },
  "MIX-018: a drag of a clip, of its edge or across it, and a click with Shift leave the panel as it is":
    async (browser) => {
      const page = await open(browser);
      await dropChord(page, '[data-track="track-1"]', "first", 16);
      await clipsAre(page, "track-1", "0+32");
      await page.getByRole("tab", { name: "Mixer" }).click();
      const stays = async (what: string) => {
        await page.waitForTimeout(500);
        assert(
          (await page.locator("[data-clip-view][data-open]").count()) === 0,
          `${what} leaves the mixer`
        );
      };
      const header = await placeOn(page, "track-1", 8, 8);
      await drag(page, header, await placeOn(page, "track-1", 24, 8));
      await clipsAre(page, "track-1", "16+32");
      await stays("a drag of the clip");
      const end = await placeOn(page, "track-1", 48, 8);
      await drag(
        page,
        { x: end.x - 2, y: end.y },
        await placeOn(page, "track-1", 40, 8)
      );
      await clipsAre(page, "track-1", "16+24");
      await stays("a drag of its edge");
      await drag(
        page,
        await placeOn(page, "track-1", 24),
        await placeOn(page, "track-1", 32)
      );
      assert(
        (await stretch(page)) === "24 to 32",
        `the time selected is ${await stretch(page)}`
      );
      await stays("a drag across it");
      const inside = await placeOn(page, "track-1", 28, 8);
      await page.keyboard.down("Shift");
      await page.mouse.click(inside.x, inside.y);
      await page.keyboard.up("Shift");
      await stays("a click with Shift");
    },
  "MIX-018: a click on a clip opens a folded panel at once, and a double-click ends on the clip it began on":
    async (browser) => {
      const page = await open(browser);
      // The last track of clips: the panel opens over where it was.
      await dropChord(page, '[data-track="track-2"]', "second", 16);
      await clipsAre(page, "track-2", "0+32");
      const shown = page.locator("[data-clip-view][data-open]");
      const fold = async () => {
        await page.locator('[data-clip-view-action="toggle"]').click();
        await page.getByRole("button", { name: "Open the panel" }).waitFor();
        await page.waitForTimeout(300);
      };
      /** Presses twice, the second once the panel has opened and moved the tracks. */
      const doublePress = async (at: { x: number; y: number }) => {
        await page.mouse.click(at.x, at.y);
        await shown.waitFor();
        await page.mouse.down({ clickCount: 2 });
        await page.mouse.up({ clickCount: 2 });
      };
      await page.getByRole("button", { name: "Fold the panel" }).click();
      await page.getByRole("button", { name: "Open the panel" }).waitFor();
      await page.waitForTimeout(300);
      const header = await placeOn(page, "track-2", 16, 8);
      await doublePress(header);
      const field = page.getByRole("textbox", { name: "Clip name" });
      await field.fill("renamed");
      await field.press("Enter");
      await page.waitForFunction(
        () =>
          document
            .querySelector(
              '[data-track="track-2"] [data-slot=timeline-clip-title]'
            )
            ?.textContent?.trim() === "renamed"
      );
      await fold();
      const body = await placeOn(page, "track-2", 16);
      await doublePress(body);
      await page.waitForFunction(() =>
        document.activeElement?.closest("[data-clip-view]")
      );
      await shown
        .locator("[data-clip-view-action]", { hasText: "renamed" })
        .waitFor();
      await clipsAre(page, "track-2", "0+32");
      // Over, it holds nothing back: a press under the pointer is heard again.
      await fold();
    },

  "MIX-019: a channel's Solo, Mute and Arm are its track header's, each moved by the other":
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
      await channel.getByRole("button", { name: "Arm 1 MIDI" }).click();
      assert(
        (await both("Arm 1 MIDI")) === "true,true",
        "armed in the mixer, the header says so"
      );
      assert(
        (await page
          .locator('[data-slot="mixer-strip"][aria-label="A Reverb"]')
          .getByRole("button", { name: "Arm A Reverb" })
          .count()) === 0,
        "a return has no arm"
      );
    },

  "MIX-024: a MIDI track with no instrument has no fader, pan, sends or peak, nor automation, and a new MIDI track holds an instrument":
    async (browser) => {
      const page = await open(browser);
      await showDevices(page, "1 MIDI");
      await page.getByRole("button", { name: "Fold Pocket Synth" }).focus();
      await page.keyboard.press("Delete");
      await page.getByRole("tab", { name: "Mixer" }).click();
      const strip = (name: string) =>
        page.locator(`[data-slot="mixer-strip"][aria-label="${name}"]`);
      const controls = (name: string) =>
        strip(name).locator('input, [data-part="level-reading"]');
      await strip("1 MIDI")
        .getByRole("button", { name: "Mute 1 MIDI" })
        .waitFor();
      assert(
        (await controls("1 MIDI").count()) === 0,
        "a track with no instrument has no fader, pan, send or peak"
      );
      assert(
        (await controls("2 MIDI").count()) > 0,
        "a track with one has them"
      );
      await strip("1 MIDI")
        .getByRole("button", { name: "Mute 1 MIDI" })
        .waitFor();
      assert(
        (await page
          .getByRole("button", { name: "Automation of 1 MIDI" })
          .count()) === 0 &&
          (await page
            .getByRole("button", { name: "Automation of 2 MIDI" })
            .count()) === 1,
        "only the track with an output has an automation button"
      );
      const before = await page
        .locator('[data-slot="mixer-strip"][data-kind="midi"]')
        .count();
      await page.keyboard.press("Control+Shift+t");
      const added = page
        .locator('[data-slot="mixer-strip"][data-kind="midi"]')
        .nth(before);
      await added.waitFor();
      assert(
        (await added.locator("input").count()) > 0,
        "a new MIDI track holds an instrument, so it has a fader"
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

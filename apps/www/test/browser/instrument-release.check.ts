import {
  DEVICE_LIBRARY,
  libraryDevice,
} from "@/registry/lib/devices/device-library";
import {
  createKeysPlayer,
  DEFAULT_KEYS_INSTRUMENT,
} from "@/registry/lib/devices/keys-instrument";
import {
  createVoicePool,
  type NotePlayer,
} from "@/registry/lib/devices/voice-pool";
import { KIT } from "@/registry/lib/drums/drum-machine";
import { createDrumRackEngine } from "@/registry/lib/drums/drum-rack";
import { assert, check } from "./harness.ts";

const RATE = 48_000;
const SECONDS = 1;

/** Renders a second of what `play` tells the instrument `make` makes. */
async function render(
  make: (ctx: BaseAudioContext, output: AudioNode) => NotePlayer,
  play: (player: NotePlayer) => void
) {
  // An instrument that draws its noise draws the same in every render.
  let seed = 1;
  Math.random = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  const ctx = new OfflineAudioContext(1, SECONDS * RATE, RATE);
  const player = make(ctx, ctx.destination);
  await player.ready();
  play(player);
  const rendered = await ctx.startRendering();
  return rendered.getChannelData(0);
}

/** The loudest sample from `from` to `to`, in seconds. */
const peak = (samples: Float32Array, from: number, to = SECONDS) =>
  samples
    .subarray(Math.round(from * RATE), Math.round(to * RATE))
    .reduce((most, value) => Math.max(most, Math.abs(value)), 0);

const note = { pitch: 48, velocity: 1 };

const instruments: Record<
  string,
  (ctx: BaseAudioContext, output: AudioNode) => NotePlayer
> = {
  ...Object.fromEntries(
    DEVICE_LIBRARY.filter(({ device }) => device.kind === "instrument").map(
      (entry) => [
        entry.device.id,
        (ctx: BaseAudioContext, output: AudioNode) =>
          createVoicePool(
            ctx,
            entry,
            entry.device.defaults() as never,
            undefined,
            4,
            output
          ),
      ]
    )
  ),
  "the drum rack": (ctx, output) => {
    const drums = createDrumRackEngine(ctx, libraryDevice);
    drums.output.connect(output);
    drums.update(KIT);
    return drums;
  },
  "the keys": (ctx, output) => {
    const keys = createKeysPlayer(ctx, DEFAULT_KEYS_INSTRUMENT, output);
    return {
      dispose: keys.dispose,
      noteOff: (time, id) => keys.noteOff(id, time),
      noteOn: (each, time, id) => keys.noteOn(each, id, time),
      ready: async () => {
        await keys.ready?.();
      },
      release: keys.release,
    };
  },
};

for (const [name, make] of Object.entries(instruments)) {
  const struck = name === "the drum rack" ? { pitch: 36, velocity: 1 } : note;

  check(
    `MID-005: ${name} takes back the notes told ahead at a stop`,
    async () => {
      // The notes of the next moments: a short one already told to end, its repeat, and a held one.
      const ahead = (player: NotePlayer) => {
        player.noteOn(struck, 0.1, "short");
        player.noteOff(0.14, "short");
        player.noteOn(struck, 0.15, "again");
        player.noteOff(0.19, "again");
        player.noteOn({ ...struck, pitch: struck.pitch }, 0.2, "held");
      };
      const heard = await render(make, ahead);
      assert(
        peak(heard, 0.1) > 0.01,
        "the notes sound when nothing stops them"
      );
      const stopped = await render(make, (player) => {
        ahead(player);
        player.release(0.05);
      });
      const left = peak(stopped, 0);
      // What the instrument sounds like with nothing played: some have a hum of their own.
      const idle = peak(await render(make, () => undefined), 0);
      assert(left <= idle + 1e-4, `something sounds after the stop: ${left}`);
    }
  );

  check(
    `MID-005: ${name} plays a note told after a stop, and no other`,
    async () => {
      const clean = await render(make, (player) =>
        player.noteOn(struck, 0.06, "new")
      );
      const after = await render(make, (player) => {
        player.noteOn(struck, 0.1, "old");
        player.noteOff(0.14, "old");
        player.noteOn(struck, 0.15, "older");
        player.release(0.05);
        player.noteOn(struck, 0.06, "new");
      });
      for (const [from, to] of [
        [0.06, 0.1],
        [0.1, 0.15],
        [0.15, 0.2],
        [0.2, 0.4],
      ] as const) {
        const expected = peak(clean, from, to);
        const got = peak(after, from, to);
        assert(
          Math.abs(got - expected) <= 0.25 * expected + 0.005,
          `from ${from} to ${to} it peaks at ${got}, ${expected} with no stop before`
        );
      }
    }
  );
}

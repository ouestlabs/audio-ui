import { expect, mock, test } from "bun:test";
import { render } from "@testing-library/react";
import { act } from "react";
import { createParameter } from "@/models/parameter";
import { createSequence } from "@/models/sequence";
import { createLevels } from "@/models/signal/levels";
import { createTracks } from "@/models/tracks";
import { dragAlong } from "./drag-row.ts";

mock.module("@/lib/utils", () => ({
  cn: (...classes: unknown[]) => classes.filter(Boolean).join(" "),
}));

// Imported once its modules are replaced.
const { Mixer } = await import("@/registry/bases/audio-ui/panels/mixer");

// happy-dom lays nothing out: nothing is under a pointer for a drag's scroll to find.
document.elementsFromPoint = () => [];

const LANES = [
  { id: "drums", label: "Drums" },
  { id: "bass", label: "Bass" },
  { id: "keys", label: "Keys" },
];

const levelsOf = (track: null | string) =>
  createLevels({ id: `${track}`, label: "Out" });

test("a channel dragged shows no devices, and the names answer their keys after it", async () => {
  const sequence = createSequence({
    id: "song",
    kind: "clips",
    label: "Song",
    lanes: LANES,
    length: 16,
    step: 1,
  });
  const tracks = createTracks({
    initial: LANES.map(({ id }) => ({ id })),
    parameters: [
      { default: 0, id: "volume", label: "Volume", max: 6, min: -70 },
    ],
    sequence,
  });
  const shown: string[] = [];
  const show = (track: string) => shown.push(track);
  const { container } = render(
    <Mixer
      levelsOf={levelsOf}
      main={createParameter({
        default: 0,
        id: "main",
        label: "Main",
        max: 6,
        min: -70,
      })}
      onShowDevices={show}
      tracks={tracks}
    />
  );
  const name = (track: string) =>
    container.querySelector(`[data-channel="${track}"]`) as HTMLElement;
  const strips = [
    ...container.querySelectorAll<HTMLElement>(
      '[data-slot="mixer-channels"] > [data-slot="mixer-strip"]'
    ),
  ];
  await dragAlong(strips, name("drums"), name("keys"));
  expect(tracks.get().map(({ id }) => id)).toEqual(["bass", "keys", "drums"]);
  expect(shown).toEqual([]);
  // Enter on a button is its click.
  act(() => name("bass").click());
  expect(shown).toEqual(["bass"]);
});

import { afterEach, describe, expect, it } from "bun:test";
import { midi } from "@audio-ui/icons/glyphs";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useEffect } from "react";
import { LabProvider } from "@/lab/context";
import { BenchView } from "@/lab/elements/bench";
import { Settings } from "@/lab/elements/inspector/settings";
import type { LabSearch } from "@/lab/lib/search";
import type { BenchProps, Experiment } from "@/lab/types";

afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A bench that adds a device to its choice once it runs, as a page learns one, and takes it away as it leaves. */
function Bench({ onOptionsChange }: BenchProps) {
  useEffect(() => {
    onOptionsChange?.("device", [{ label: "Keys, 2", value: "Keys%2C 2" }]);
    return () => onOptionsChange?.("device", []);
  }, [onOptionsChange]);
  return null;
}

const experiment: Experiment = {
  Bench,
  code: () => "",
  confirm: "",
  controls: [
    {
      description: "The device that plays.",
      icon: midi,
      key: "device",
      label: "device",
      options: [
        { label: "Off", value: "off" },
        { label: "Every one", value: "all" },
      ],
    },
  ],
  examples: [],
  id: "options",
  name: "Options",
  notes: [],
};

describe("the settings of a bench", () => {
  it("add to a choice the options its bench learns as it runs, after its own, and choose one of them", async () => {
    let search: LabSearch = {};
    const onSearchChange = (change: (current: LabSearch) => LabSearch) => {
      search = change(search);
    };
    render(
      <LabProvider
        experiment={experiment}
        onSearchChange={onSearchChange}
        search={search}
      >
        <BenchView />
        <Settings />
      </LabProvider>
    );
    await act(() => wait(50));
    const choices = within(
      screen.getByRole("radiogroup", { name: "device" })
    ).getAllByRole("radio");
    expect(choices.map((choice) => choice.textContent)).toStrictEqual([
      "Off",
      "Every one",
      "Keys, 2",
    ]);
    await act(async () => {
      fireEvent.click(choices[2] as Element);
      await wait(20);
    });
    expect(search.on).toBe("device.Keys%2C 2");
  });
});

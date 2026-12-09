import {
  type ComponentProps,
  type MouseEvent,
  useCallback,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Waveform } from "@/registry/bases/shared/audio-ui/elements/waveform";

const RATE = 22_050;
const SECONDS = 8;

/** A made-up sound, in place of a decoded file: a kick every half second under a chord that swells, a little apart left and right. */
const CHANNELS = [0, 1].map((side) =>
  Float32Array.from({ length: RATE * SECONDS }, (_, index) => {
    const time = index / RATE;
    const beat = time % 0.5;
    const kick =
      Math.sin(2 * Math.PI * 50 * beat * (1 + 3 * Math.exp(-beat * 40))) *
      Math.exp(-beat * 9);
    const chord =
      [220, 261.63, 329.63].reduce(
        (sum, hz) => sum + Math.sin(2 * Math.PI * hz * (time + side / 500)),
        0
      ) / 3;
    const swell = 0.3 + 0.7 * Math.sin((Math.PI * time) / SECONDS) ** 2;
    return 0.6 * kick + 0.3 * swell * chord;
  })
);

const MARKERS = [
  { id: "intro", label: "Intro", time: 0 },
  { id: "drop", label: "Drop", length: 2, time: 4 },
];

const VIEWS = [
  { label: "Wave", value: "wave" },
  { label: "Spectrogram", value: "spectrogram" },
] as const;

/** What the rows show: an agent may ask for the notes too. */
type View = NonNullable<ComponentProps<typeof Waveform>["view"]>;

export default function WaveformEditorDemo() {
  const [view, setView] = useState<View>("wave");
  const choose = useCallback((event: MouseEvent<HTMLElement>) => {
    setView(event.currentTarget.getAttribute("value") as View);
  }, []);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex gap-1">
        {VIEWS.map((each) => (
          <Button
            aria-pressed={view === each.value}
            key={each.value}
            onClick={choose}
            size="sm"
            value={each.value}
            variant={view === each.value ? "secondary" : "ghost"}
          >
            {each.label}
          </Button>
        ))}
      </div>
      <Waveform
        aria-label="Loop"
        channels={CHANNELS}
        className="h-40"
        defaultMarkers={MARKERS}
        duration={SECONDS}
        grid
        levelRuler
        onViewChange={setView}
        ruler
        selectable
        view={view}
        zoomable
      />
    </div>
  );
}

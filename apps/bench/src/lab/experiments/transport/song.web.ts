import "@/components/audio-ui/waveform/web";
import {
  loopOf,
  loopTo,
  PEAKS,
  SONG_BEATS,
  seekTo,
} from "@/lab/experiments/transport/song.model";
import { positionSourceOf, type Transport } from "@/models/transport";

/** What the song wears: the same classes as the React one. */
const songClasses = {
  bar: "h-[calc(var(--waveform-level)*100%)] w-full rounded-full bg-muted-foreground/40 data-played:bg-primary",
  bars: "absolute inset-0 flex items-center gap-px px-1",
  control:
    "h-full cursor-pointer overflow-hidden rounded-lg bg-muted/40 ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  edge: "pointer-events-auto absolute inset-y-0 w-1.5 cursor-ew-resize bg-primary/60 has-focus-visible:bg-primary",
  playhead: "absolute inset-y-0 w-px bg-primary",
  region:
    "pointer-events-none absolute inset-y-0 bg-primary/10 data-[loop=off]:opacity-40",
  root: "relative h-16 w-96",
};

/** An element with its attributes and children, as a page writes it. */
function tag(
  name: string,
  attributes: Record<string, string> = {},
  children: Element[] = []
) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

/**
 * The song as `audio-ui-waveform`, bound to the transport as the React one is:
 * the playhead is the position, a press or a drag seeks, and the region is the
 * loop. Returns the elements, and how to take them away.
 */
export function mountSongElements(into: Element, transport: Transport) {
  const say = (value: number) => transport.nameOf(value);
  const bars = tag(
    "audio-ui-waveform-bars",
    { class: songClasses.bars, count: "64" },
    Array.from({ length: 64 }, (_, index) =>
      tag("audio-ui-waveform-bar", {
        class: songClasses.bar,
        index: String(index),
      })
    )
  );
  const control = tag(
    "audio-ui-waveform-control",
    { "aria-label": "Song position", class: songClasses.control },
    [bars, tag("audio-ui-waveform-playhead", { class: songClasses.playhead })]
  );
  Object.assign(control, { getAriaValueText: say });
  const edges = (["start", "end"] as const).map((edge) => {
    const handle = tag(`audio-ui-waveform-region-${edge}`, {
      "aria-label": `Loop ${edge}`,
      class: `${songClasses.edge} ${edge === "start" ? "left-0" : "right-0"}`,
      region: "loop",
    });
    Object.assign(handle, { getAriaValueText: say });
    return handle;
  });
  const region = tag(
    "audio-ui-waveform-region",
    { class: songClasses.region, region: "loop" },
    edges
  );
  const root = tag(
    "audio-ui-waveform",
    {
      "aria-label": "Song",
      class: songClasses.root,
      "data-agent-hidden": "",
      duration: String(SONG_BEATS),
      step: "1",
    },
    [control, region]
  );
  Object.assign(root, { peaks: PEAKS, source: positionSourceOf(transport) });
  const show = () => {
    const loop = loopOf(transport);
    region.setAttribute("data-loop", loop.on ? "on" : "off");
    Object.assign(region, { value: [...loop.range] });
  };
  show();
  into.append(root);
  const stop = transport.subscribe(show);
  const onSeek = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: number;
    }>;
    seekTo(transport, detail.value, {
      cancel: () => event.preventDefault(),
      reason: detail.reason,
      source: detail.source,
    });
  };
  const onRegion = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: [number, number];
    }>;
    loopTo(transport, detail.value, {
      cancel: () => event.preventDefault(),
      reason: detail.reason,
      source: detail.source,
    });
    if (event.defaultPrevented) {
      show();
    }
  };
  root.addEventListener("input", onSeek);
  root.addEventListener("regionchange", onRegion);
  return {
    elements: { root },
    remove: () => {
      stop();
      root.removeEventListener("input", onSeek);
      root.removeEventListener("regionchange", onRegion);
      root.remove();
    },
  };
}

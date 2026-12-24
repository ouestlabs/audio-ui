import "@/registry/primitives/timeline/web/index.ts";
import { flush } from "./helpers.ts";
import { type TimelineTree, timelineSuite } from "./timeline-suite.ts";

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Values as attributes, as an author writes them: a function or a source is a property. */
function attributes(values: Record<string, unknown>) {
  const written: string[] = [];
  for (const [name, value] of Object.entries(values)) {
    if (
      value === undefined ||
      value === false ||
      typeof value === "function" ||
      (typeof value === "object" && value !== null && "getSnapshot" in value)
    ) {
      continue;
    }
    const text = typeof value === "object" ? JSON.stringify(value) : value;
    written.push(value === true ? kebab(name) : `${kebab(name)}='${text}'`);
  }
  return written.join(" ");
}

timelineSuite("custom elements", async (tree: TimelineTree) => {
  const container = document.body.appendChild(document.createElement("div"));
  const inner =
    (tree.playhead
      ? "<audio-ui-timeline-playhead></audio-ui-timeline-playhead>"
      : "") +
    (tree.region
      ? `<audio-ui-timeline-region region='${tree.region.region}' default-value='${JSON.stringify(tree.region.defaultValue)}' ${tree.region.drawable ? "drawable" : ""} ${tree.region.label ? `aria-label='${tree.region.label}'` : ""}>` +
        `<audio-ui-timeline-region-start region='${tree.region.region}' aria-label='Loop start'></audio-ui-timeline-region-start>` +
        `<audio-ui-timeline-region-end region='${tree.region.region}' aria-label='Loop end'></audio-ui-timeline-region-end>` +
        "</audio-ui-timeline-region>"
      : "") +
    (tree.clip
      ? `<audio-ui-timeline-clip clip='${tree.clip.clip}' default-value='${JSON.stringify(tree.clip.defaultValue)}' ${tree.clip.defaultFade === undefined ? "" : `default-fade='${tree.clip.defaultFade}'`} ${tree.clip.label ? `aria-label='${tree.clip.label}'` : ""}>` +
        `<audio-ui-timeline-clip-header clip='${tree.clip.clip}'></audio-ui-timeline-clip-header>` +
        `<audio-ui-timeline-clip-fade-in clip='${tree.clip.clip}'></audio-ui-timeline-clip-fade-in>` +
        `<audio-ui-timeline-clip-fade-out clip='${tree.clip.clip}'></audio-ui-timeline-clip-fade-out>` +
        `<audio-ui-timeline-clip-trim-start clip='${tree.clip.clip}'></audio-ui-timeline-clip-trim-start>` +
        `<audio-ui-timeline-clip-trim-end clip='${tree.clip.clip}'></audio-ui-timeline-clip-trim-end>` +
        `<audio-ui-timeline-clip-fade-in-handle clip='${tree.clip.clip}'></audio-ui-timeline-clip-fade-in-handle>` +
        `<audio-ui-timeline-clip-fade-out-handle clip='${tree.clip.clip}'></audio-ui-timeline-clip-fade-out-handle>` +
        "</audio-ui-timeline-clip>"
      : "") +
    (tree.mark
      ? `<audio-ui-timeline-mark ${attributes(tree.mark)}></audio-ui-timeline-mark>`
      : "");
  const ruler = tree.ruler
    ? `<audio-ui-timeline-ruler ${tree.ruler.label ? `aria-label='${tree.ruler.label}'` : ""}>${tree.lane ? "" : inner}</audio-ui-timeline-ruler>`
    : "";
  const lane = tree.lane
    ? `<audio-ui-timeline-lane ${attributes(tree.lane)}>${inner}</audio-ui-timeline-lane>`
    : "";
  const track = tree.track
    ? `<audio-ui-timeline-track track='${tree.track.track}' ${tree.track.height ? `height='${tree.track.height}'` : ""}>` +
      `<audio-ui-timeline-track-resize-handle track='${tree.track.track}' ${tree.track.label ? `aria-label='${tree.track.label}'` : ""}></audio-ui-timeline-track-resize-handle>` +
      "</audio-ui-timeline-track>"
    : "";
  container.innerHTML = `<audio-ui-timeline ${attributes(tree.options)}>${tree.scrollbar ? `<audio-ui-timeline-scrollbar ${tree.scrollbar.label ? `aria-label='${tree.scrollbar.label}'` : ""}><audio-ui-timeline-scroll-thumb></audio-ui-timeline-scroll-thumb></audio-ui-timeline-scrollbar>` : ""}<audio-ui-timeline-viewport>${ruler}${lane}${track}</audio-ui-timeline-viewport></audio-ui-timeline>`;
  const root = container.querySelector("audio-ui-timeline") as HTMLElement & {
    selectedClipsSource?: unknown;
    source?: unknown;
    zoomSource?: unknown;
  };
  if (tree.options.source) {
    root.source = tree.options.source;
  }
  if (tree.options.selectedClipsSource) {
    root.selectedClipsSource = tree.options.selectedClipsSource;
  }
  if (tree.options.zoomSource) {
    root.zoomSource = tree.options.zoomSource;
  }
  const listen = (
    type: string,
    handler: (detail: Record<string, unknown>, event: Event) => void
  ) =>
    root.addEventListener(type, (event) => {
      if (event.target !== root) {
        return;
      }
      handler((event as CustomEvent).detail, event);
    });
  listen("input", (detail, event) =>
    tree.options.onPositionChange(detail.value as number, {
      cancel: () => event.preventDefault(),
      reason: detail.reason as string,
    })
  );
  listen("change", (detail) =>
    tree.options.onPositionCommitted(detail.value as number, {
      reason: detail.reason as string,
    })
  );
  listen("zoomchange", (detail, event) =>
    tree.options.onZoomChange(detail.value as number, {
      cancel: () => event.preventDefault(),
      reason: detail.reason as string,
    })
  );
  listen("selectionchange", (detail, event) =>
    tree.options.onSelectionChange(detail.value as number[], {
      cancel: () => event.preventDefault(),
      reason: detail.reason as string,
    })
  );
  listen("trackheightchange", (detail, event) =>
    tree.options.onTrackHeightChange(detail.value as number | undefined, {
      cancel: () => event.preventDefault(),
      reason: detail.reason as string,
      track: detail.track as string,
    })
  );
  listen("clipchange", (detail, event) =>
    tree.options.onClipChange(detail.value as never, {
      cancel: () => event.preventDefault(),
      clip: detail.clip as string,
      reason: detail.reason as string,
      target: detail.target as string,
    })
  );
  listen("clipselect", (detail) =>
    tree.options.onClipSelectedChange(detail.value as boolean, {
      clip: detail.clip as string,
    })
  );
  listen("clipremove", (detail) =>
    tree.options.onClipRemove(detail.clip as string)
  );
  listen("regionchange", (detail, event) =>
    tree.options.onRegionChange(detail.value as never, {
      cancel: () => event.preventDefault(),
      edge: detail.edge as string,
      reason: detail.reason as string,
      region: detail.region as string,
    })
  );
  listen("markchange", (detail, event) =>
    tree.options.onMarkChange(detail.value as number, {
      cancel: () => event.preventDefault(),
      mark: detail.mark as string,
      reason: detail.reason as string,
    })
  );
  await flush(3);
  return {
    act: async (interact) => {
      interact();
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    container,
    unmount: () => container.remove(),
  };
});

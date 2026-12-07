import Clip from "./Clip.svelte";
import ClipFade from "./ClipFade.svelte";
import ClipFadeHandle from "./ClipFadeHandle.svelte";
import ClipHandle from "./ClipHandle.svelte";
import Mark from "./Mark.svelte";
import { parts } from "./parts";
import Region from "./Region.svelte";
import RegionHandle from "./RegionHandle.svelte";
import Ruler from "./Ruler.svelte";
import Scrollbar from "./Scrollbar.svelte";
import TrackResizeHandle from "./TrackResizeHandle.svelte";

/** The parts with no look: the styled timeline wears them, and so can a look of your own. */
export const Timeline = {
  BarTicks: parts.BarTicks,
  Clip,
  ClipFade,
  ClipFadeHandle,
  ClipHandle,
  ClipHeader: parts.ClipHeader,
  Lane: parts.Lane,
  Mark,
  Playhead: parts.Playhead,
  Region,
  RegionHandle,
  Root: parts.Root,
  Ruler,
  Scrollbar,
  ScrollThumb: parts.ScrollThumb,
  TimeTicks: parts.TimeTicks,
  Track: parts.Track,
  TrackHeader: parts.TrackHeader,
  TrackResizeHandle,
  TrackScrollbar: parts.TrackScrollbar,
  Viewport: parts.Viewport,
};

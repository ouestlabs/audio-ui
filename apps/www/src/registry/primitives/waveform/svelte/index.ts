import Box from "./Box.svelte";
import Control from "./Control.svelte";
import EditHandle from "./EditHandle.svelte";
import GainLine from "./GainLine.svelte";
import LevelRuler from "./LevelRuler.svelte";
import Markers from "./Markers.svelte";
import { parts } from "./parts";
import RegionHandle from "./RegionHandle.svelte";
import Scrollbar from "./Scrollbar.svelte";
import SelectionHandle from "./SelectionHandle.svelte";
import Warp from "./Warp.svelte";

export const Waveform = {
  Box,
  Warp,
  Cues: parts.Cues,
  Edit: parts.Edit,
  EditHandle,
  GainLine,
  Gaps: parts.Gaps,
  Clipping: parts.Clipping,
  Edges: parts.Edges,
  Grid: parts.Grid,
  Measure: parts.Measure,
  Others: parts.Others,
  Guides: parts.Guides,
  Snap: parts.Snap,
  Selection: parts.Selection,
  SelectionHandle,
  Spectrogram: parts.Spectrogram,
  Notes: parts.Notes,
  Take: parts.Take,
  Wave: parts.Wave,
  Control,
  Hover: parts.Hover,
  LevelLines: parts.LevelLines,
  LevelRuler,
  Marker: parts.Marker,
  MarkerLines: parts.MarkerLines,
  Markers,
  Playhead: parts.Playhead,
  Region: parts.Region,
  RegionHandle,
  Root: parts.Root,
  Ruler: parts.Ruler,
  ScrollThumb: parts.ScrollThumb,
  Scrollbar,
  Thumb: parts.Thumb,
  TrackFoot: parts.TrackFoot,
  TrackHead: parts.TrackHead,
  TrackLock: parts.TrackLock,
  TrackMute: parts.TrackMute,
  TrackScrollbar: parts.TrackScrollbar,
  TrackSolo: parts.TrackSolo,
};

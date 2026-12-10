import { LockIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useId,
  useRef,
} from "react";
import { createSpectralStretches, weighedLeaves } from "@/engine/analysis";
import {
  HANDLE,
  waveformParts,
} from "@/registry/bases/shared/audio-ui/elements/waveform-parts";
import { cn } from "@/registry/lib/utils";
import { formatTime } from "@/registry/primitives/waveform/core";
import { Waveform as WaveformPrimitive } from "@/registry/primitives/waveform/react";
import { createWaveformPaint } from "@/webgl/editor";

/** The wave and the spectrogram drawn on the GPU, coloured and weighted by the engine's analysis. */
const PAINT = createWaveformPaint({
  stretches: createSpectralStretches,
  weigh: weighedLeaves,
});

type RootProps = ComponentProps<typeof WaveformPrimitive.Root>;
type RegionCallbacks = Pick<RootProps, "onRegionChange" | "onRegionCommitted">;

/** What a region part reads: the regions' callbacks, and the name of the region it is in. */
const RegionHandlers = createContext<RefObject<
  Map<string, RegionCallbacks>
> | null>(null);
const RegionName = createContext<string | null>(null);

type WaveformProps = Omit<RootProps, "children"> &
  Pick<ComponentProps<typeof WaveformPrimitive.Control>, "getAriaValueText"> & {
    children?: ReactNode;
    /** Shows lines behind the sound at the ruler's times. */
    grid?: boolean;
    /** Shows the levels on the right of the sound, and their lines behind it with the grid. */
    levelRuler?: boolean;
    /** Shows the scrollbar and the time ruler under the sound. */
    ruler?: boolean;
    /** With the playhead, its grip, which a drag moves: off, the line alone, the sound sought with a click. @default true */
    thumb?: boolean;
    variant?: "default" | "playhead";
  };

/** The playhead's line, and its grip unless `thumb` is off. */
function WaveformPlayhead({ thumb }: { thumb: boolean }) {
  return (
    <>
      <WaveformPrimitive.Playhead
        className={waveformParts["waveform-playhead"]}
      />
      {thumb ? (
        <WaveformPrimitive.Thumb className={waveformParts["waveform-thumb"]} />
      ) : null}
    </>
  );
}

/** The scrollbar and the time ruler under the sound. */
function WaveformTimes() {
  return (
    <>
      <WaveformPrimitive.Scrollbar
        aria-label="Scroll"
        className={waveformParts["waveform-scrollbar"]}
        data-slot="waveform-scrollbar"
      >
        <WaveformPrimitive.ScrollThumb
          className={waveformParts["waveform-scroll-thumb"]}
          data-slot="waveform-scroll-thumb"
        />
      </WaveformPrimitive.Scrollbar>
      <WaveformPrimitive.Ruler
        className={waveformParts["waveform-ruler"]}
        data-slot="waveform-ruler"
      />
    </>
  );
}

/** What an editor selects: the stretch, with a handle on each edge, and those of its edits. */
function WaveformSelection({ editable }: { editable?: boolean }) {
  return (
    <WaveformPrimitive.Selection
      className={waveformParts["waveform-selection"]}
      data-slot="waveform-selection"
    >
      <WaveformPrimitive.SelectionHandle
        aria-label="Selection start"
        className={waveformParts["waveform-selection-start"]}
        edge="start"
      />
      <WaveformPrimitive.SelectionHandle
        aria-label="Selection end"
        className={waveformParts["waveform-selection-end"]}
        edge="end"
      />
      {editable ? (
        <>
          <WaveformPrimitive.EditHandle
            aria-label="Move"
            className={waveformParts["waveform-move"]}
            edit="move"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Fade in"
            className={waveformParts["waveform-fade-in"]}
            edit="fade-in"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Level"
            className={waveformParts["waveform-gain"]}
            edit="gain"
          />
          <WaveformPrimitive.EditHandle
            aria-label="Fade out"
            className={waveformParts["waveform-fade-out"]}
            edit="fade-out"
          />
        </>
      ) : null}
    </WaveformPrimitive.Selection>
  );
}

/** What the pointer reads in an editor: its time, the cues, the one a press takes, and the distance to the selection. */
function WaveformAim() {
  return (
    <>
      <WaveformPrimitive.Cues
        className={waveformParts["waveform-cues"]}
        data-slot="waveform-cues"
      />
      <WaveformPrimitive.Snap
        className={waveformParts["waveform-snap"]}
        data-slot="waveform-snap"
      />
      <WaveformPrimitive.Measure
        className={waveformParts["waveform-measure"]}
        data-slot="waveform-measure"
      />
      <WaveformHover format={formatTime} />
    </>
  );
}

/** What is over a track's row, and the line under it. */
function WaveformTrackParts({ name }: { name: string }) {
  return (
    <>
      <WaveformPrimitive.TrackHead
        className={waveformParts["waveform-track-head"]}
        data-slot="waveform-track-head"
        value={name}
      >
        {name}
      </WaveformPrimitive.TrackHead>
      <WaveformPrimitive.TrackMute
        className={waveformParts["waveform-track-mute"]}
        data-slot="waveform-track-mute"
        value={name}
      >
        M
      </WaveformPrimitive.TrackMute>
      <WaveformPrimitive.TrackSolo
        className={waveformParts["waveform-track-solo"]}
        data-slot="waveform-track-solo"
        value={name}
      >
        S
      </WaveformPrimitive.TrackSolo>
      <WaveformPrimitive.TrackLock
        className={waveformParts["waveform-track-lock"]}
        data-slot="waveform-track-lock"
        value={name}
      >
        <LockIcon aria-hidden="true" />
      </WaveformPrimitive.TrackLock>
      <WaveformPrimitive.TrackFoot
        className={waveformParts["waveform-track-foot"]}
        data-slot="waveform-track-foot"
        value={name}
      />
    </>
  );
}

function Waveform({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  children,
  className,
  getAriaValueText,
  grid = false,
  levelRuler = false,
  onRegionChange,
  onRegionCommitted,
  paint = PAINT,
  ruler = false,
  thumb = true,
  variant = "default",
  ...props
}: WaveformProps) {
  const regions = useRef(new Map<string, RegionCallbacks>());
  // A region hears its own changes through its props; the waveform hears all of them.
  const changeRegion = useCallback<NonNullable<RootProps["onRegionChange"]>>(
    (value, details) => {
      regions.current.get(details.region)?.onRegionChange?.(value, details);
      onRegionChange?.(value, details);
    },
    [onRegionChange]
  );
  const commitRegion = useCallback<NonNullable<RootProps["onRegionCommitted"]>>(
    (value, details) => {
      regions.current.get(details.region)?.onRegionCommitted?.(value, details);
      onRegionCommitted?.(value, details);
    },
    [onRegionCommitted]
  );
  return (
    <RegionHandlers value={regions}>
      <WaveformPrimitive.Root
        className={waveformParts.waveform}
        data-slot="waveform"
        onRegionChange={changeRegion}
        onRegionCommitted={commitRegion}
        paint={paint}
        {...props}
      >
        {props.markers || props.defaultMarkers ? (
          <WaveformPrimitive.Markers
            aria-label="Markers"
            className={waveformParts["waveform-markers"]}
            data-slot="waveform-markers"
          />
        ) : null}
        <WaveformPrimitive.Control
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={cn(waveformParts["waveform-control"], className)}
          data-slot="waveform-control"
          getAriaValueText={getAriaValueText}
        >
          {grid ? (
            <WaveformPrimitive.Grid
              className={waveformParts["waveform-grid"]}
              data-slot="waveform-grid"
            />
          ) : null}
          {grid && levelRuler ? (
            <WaveformPrimitive.LevelLines
              className={waveformParts["waveform-level-lines"]}
              data-slot="waveform-level-lines"
            />
          ) : null}
          <WaveformPrimitive.Wave
            className={waveformParts["waveform-wave"]}
            data-slot="waveform-wave"
          />
          <WaveformPrimitive.Spectrogram
            className={waveformParts["waveform-spectrogram"]}
            data-slot="waveform-spectrogram"
          />
          <WaveformPrimitive.Notes
            className={waveformParts["waveform-notes"]}
            data-slot="waveform-notes"
          />
          <WaveformPrimitive.Take
            className={waveformParts["waveform-take"]}
            data-slot="waveform-take"
          />
          <WaveformPrimitive.Edges
            className={waveformParts["waveform-edges"]}
            data-slot="waveform-edges"
          />
          <WaveformPrimitive.Clipping
            className={waveformParts["waveform-clipping"]}
            data-slot="waveform-clipping"
          />
          {children}
          {props.selectable ? (
            <WaveformPrimitive.Others
              className={waveformParts["waveform-others"]}
              data-slot="waveform-others"
            />
          ) : null}
          {props.selectable ? (
            <WaveformSelection editable={props.editable} />
          ) : null}
          {props.selectable && props.editable ? (
            <WaveformPrimitive.Edit
              className={waveformParts["waveform-edit"]}
              data-slot="waveform-edit"
            />
          ) : null}
          {props.markers || props.defaultMarkers ? (
            <WaveformPrimitive.MarkerLines
              className={waveformParts["waveform-marker-lines"]}
              data-slot="waveform-marker-lines"
            />
          ) : null}
          {props.selectable && props.editable ? (
            <WaveformPrimitive.Warp
              aria-label="Cues"
              className={waveformParts["waveform-warp"]}
              data-slot="waveform-warp"
            />
          ) : null}
          {props.selectable ? (
            <WaveformPrimitive.Box
              aria-label="Band"
              className={waveformParts["waveform-box"]}
              data-slot="waveform-box"
            />
          ) : null}
          {props.editable ? (
            <WaveformPrimitive.GainLine
              aria-label="Gain line"
              className={waveformParts["waveform-gain-line"]}
              data-slot="waveform-gain-line"
            />
          ) : null}
          <WaveformPrimitive.Guides
            className={waveformParts["waveform-guides"]}
            data-slot="waveform-guides"
          />
          {props.selectable ? <WaveformAim /> : null}
          {variant === "playhead" ? <WaveformPlayhead thumb={thumb} /> : null}
          <WaveformPrimitive.Gaps
            className={waveformParts["waveform-gaps"]}
            data-slot="waveform-gaps"
          />
          {props.tracks?.map(({ name }) => (
            <WaveformTrackParts key={name} name={name} />
          ))}
          {props.tracks?.length ? (
            <WaveformPrimitive.TrackScrollbar
              className={waveformParts["waveform-track-scrollbar"]}
              data-slot="waveform-track-scrollbar"
            />
          ) : null}
        </WaveformPrimitive.Control>
        {levelRuler ? (
          <WaveformPrimitive.LevelRuler
            aria-label="Levels"
            className={waveformParts["waveform-level-ruler"]}
            data-slot="waveform-level-ruler"
          />
        ) : null}
        {ruler ? <WaveformTimes /> : null}
      </WaveformPrimitive.Root>
    </RegionHandlers>
  );
}

type WaveformRegionProps = Omit<
  ComponentProps<typeof WaveformPrimitive.Region>,
  "region"
> & {
  /** The region's name, in what the waveform reports. Defaults to one of its own. */
  region?: string;
  /** A move or a resize, as `[start, end]`. */
  onValueChange?: RegionCallbacks["onRegionChange"];
  onValueCommit?: RegionCallbacks["onRegionCommitted"];
};

/** A stretch of the audio, `[start, end]`, with handles to move and resize it. */
function WaveformRegion({
  className,
  onValueChange,
  onValueCommit,
  region,
  ...props
}: WaveformRegionProps) {
  const own = useId();
  const name = region ?? own;
  const regions = use(RegionHandlers);
  useEffect(() => {
    const handlers = regions?.current;
    handlers?.set(name, {
      onRegionChange: onValueChange,
      onRegionCommitted: onValueCommit,
    });
    return () => {
      handlers?.delete(name);
    };
  }, [name, onValueChange, onValueCommit, regions]);
  return (
    <RegionName value={name}>
      <WaveformPrimitive.Region
        className={cn(waveformParts["waveform-region"], className)}
        data-slot="waveform-region"
        region={name}
        {...props}
      />
    </RegionName>
  );
}

function WaveformRegionHandle({
  className,
  ...props
}: Omit<ComponentProps<typeof WaveformPrimitive.RegionHandle>, "region">) {
  const region = use(RegionName);
  return (
    <WaveformPrimitive.RegionHandle
      className={cn(HANDLE, className)}
      region={region ?? ""}
      {...props}
    />
  );
}

function WaveformMarker({
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof WaveformPrimitive.Marker>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <WaveformPrimitive.Marker
      className={cn(waveformParts["waveform-marker"], className)}
      data-slot="waveform-marker"
      {...props}
    >
      {children ? (
        <span
          className={waveformParts["waveform-marker-label"]}
          data-slot="waveform-marker-label"
        >
          {children}
        </span>
      ) : null}
    </WaveformPrimitive.Marker>
  );
}

/** A line under the pointer, with its position written beside it by `format`: left out, only the line shows. */
function WaveformHover({
  className,
  ...props
}: ComponentProps<typeof WaveformPrimitive.Hover>) {
  return (
    <WaveformPrimitive.Hover
      className={cn(waveformParts["waveform-hover"], className)}
      data-slot="waveform-hover"
      {...props}
    />
  );
}

export {
  Waveform,
  WaveformHover,
  WaveformMarker,
  WaveformRegion,
  WaveformRegionHandle,
};

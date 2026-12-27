import { chevronDown, chevronRight, midiNotes } from "@audio-ui/icons/glyphs";
import { FadersIcon, GlyphIcon, KnobIcon } from "@audio-ui/icons/react";
import { type ReactNode, useCallback } from "react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";

/** What the panel under the arrangement shows, one at a time: the selected clip, the selected track's devices, or the mixer. */
export type PanelView = "clip" | "devices" | "mixer";

/** A view's tab, which says it is pressed even when it is the one already shown: a change of tab does not. */
function PanelTab({
  icon,
  label,
  onPress,
  tight,
  view,
}: {
  icon: ReactNode;
  label: string;
  onPress?: (view: PanelView) => void;
  tight?: boolean;
  view: PanelView;
}) {
  const press = useCallback(() => onPress?.(view), [onPress, view]);
  return (
    <TabsTrigger onClick={press} title={label} value={view}>
      {icon}
      <span className={tight ? "@max-[80rem]/panel:sr-only" : undefined}>
        {label}
      </span>
    </TabsTrigger>
  );
}

/** The panel's views, as tabs, beside its bar. */
export function PanelTabs({
  onPress,
  tight = false,
}: {
  /** A press on a tab, even the one already shown: the folded panel opens on it. */
  onPress?: (view: PanelView) => void;
  /** Where the panel is narrow, the tabs are their icons alone, to leave the clip's tools their room. */
  tight?: boolean;
}) {
  return (
    <TabsList className="shrink-0">
      <PanelTab
        icon={<GlyphIcon aria-hidden="true" glyph={midiNotes} />}
        label="Clip"
        onPress={onPress}
        tight={tight}
        view="clip"
      />
      <PanelTab
        icon={<KnobIcon aria-hidden="true" />}
        label="Devices"
        onPress={onPress}
        tight={tight}
        view="devices"
      />
      <PanelTab
        icon={<FadersIcon aria-hidden="true" />}
        label="Mixer"
        onPress={onPress}
        tight={tight}
        view="mixer"
      />
    </TabsList>
  );
}

/**
 * The bar of the panel under the arrangement, beside its tabs: the caret that
 * folds the panel and what it shows. Open, a press anywhere on it folds the
 * panel; folded, the panel is its bar alone, and the whole bar opens it, as
 * the library's strip does on the left. Over a clip, the clip view's own bar
 * takes its place.
 */
export function PanelBar({
  folded,
  onFoldedChange,
  title,
}: {
  folded: boolean;
  onFoldedChange: (folded: boolean) => void;
  /** What the view shows: the track whose devices these are, the clip folded away. */
  title?: ReactNode;
}) {
  const open = useCallback(() => onFoldedChange(false), [onFoldedChange]);
  const fold = useCallback(() => onFoldedChange(true), [onFoldedChange]);
  return (
    <div
      className="relative flex min-h-10 shrink-0 items-center gap-2 p-1 ps-2 text-xs data-open:border-b"
      data-folded={folded ? "" : undefined}
      data-open={folded ? undefined : ""}
      data-slot="panel-bar"
    >
      {folded ? (
        <>
          <button
            aria-expanded={false}
            aria-label="Open the panel"
            className="absolute inset-0 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            onClick={open}
            type="button"
          />
          <GlyphIcon
            className="pointer-events-none relative size-4 shrink-0 text-muted-foreground"
            glyph={chevronRight}
          />
        </>
      ) : (
        <button
          aria-expanded
          aria-label="Fold the panel"
          className="flex size-5 after:absolute after:inset-0 hover:after:bg-muted/40 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          onClick={fold}
          type="button"
        >
          {/* The clip view's chevron, down while it is open. */}
          <GlyphIcon className="size-4 shrink-0" glyph={chevronDown} />
        </button>
      )}
      <span className="pointer-events-none relative min-w-0 flex-1 truncate font-medium">
        {title}
      </span>
    </div>
  );
}

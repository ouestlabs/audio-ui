import { categories, type IconEntry } from "@audio-ui/icons/catalog";
import { icons } from "@audio-ui/icons/react";
import { createParts } from "@ui-sdk/react/primitive";
import * as React from "react";
import { useCustomizer } from "@/components/customizer/customizer-context";
import { iconPicker } from "@/components/icons/icon-picker";
import { useIcons } from "@/components/icons/icons-context";
import { ComponentEmptyState } from "@/components/site/layout/empty-state";
import { Button } from "@/components/ui/button";

const parts = createParts(iconPicker, {
  group: "div",
  item: "div",
  label: "div",
  root: "div",
});

/** The anchor of a category's group on the page, which the sidebar links to. */
export const categoryId = (category: string) => category.toLowerCase();

function Tile({ entry, size }: { entry: IconEntry; size: number }) {
  const Icon = icons[entry.name as keyof typeof icons];
  return (
    <parts.Item
      className="flex h-24 cursor-pointer flex-col items-center justify-center gap-2.5 rounded-lg border border-transparent text-site-muted-foreground outline-none transition-colors hover:bg-site-muted hover:text-site-foreground focus-visible:ring-2 focus-visible:ring-site-foreground/40 aria-selected:border-site-border aria-selected:bg-site-muted aria-selected:text-site-foreground"
      value={entry.name}
    >
      <Icon aria-hidden="true" size={size} />
      <span className="max-w-full truncate px-1 text-xs">{entry.name}</span>
    </parts.Item>
  );
}

/** The icons the search shows, by category, drawn at the size of the panel: the one picked is in the panel. */
export function IconGrid() {
  const { active, query, setQuery, setSelected, size, visible } = useIcons();
  const { setCustomizerOpen } = useCustomizer();
  // A press opens the panel, which a narrow window hides; the arrows only move through the icons.
  const open = React.useCallback(
    () => setCustomizerOpen(true),
    [setCustomizerOpen]
  );
  const clear = React.useCallback(() => setQuery(""), [setQuery]);
  const sections = categories
    .map((category) => ({
      category,
      entries: visible.filter((entry) => entry.category === category),
    }))
    .filter((section) => section.entries.length > 0);

  if (visible.length === 0) {
    return (
      <ComponentEmptyState
        className="border"
        description={`No icon matches “${query}”. Try a word like “filter” or “wave”.`}
        title="No icons found"
      >
        <Button onClick={clear} size="sm" variant="outline">
          Clear the search
        </Button>
      </ComponentEmptyState>
    );
  }
  return (
    <parts.Root
      aria-label="Icons"
      className="flex min-w-0 flex-col gap-6"
      onAction={open}
      onValueChange={setSelected}
      value={active?.name ?? null}
    >
      {sections.map((section) => (
        <div
          className="scroll-mt-4"
          id={categoryId(section.category)}
          key={section.category}
        >
          <parts.Group className="flex flex-col gap-1" value={section.category}>
            <parts.Label
              className="px-1 font-medium text-site-muted-foreground text-xs"
              value={section.category}
            >
              {section.category}
              <span
                aria-hidden="true"
                className="ps-1.5 tabular-nums opacity-60"
              >
                {section.entries.length}
              </span>
            </parts.Label>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1">
              {section.entries.map((entry) => (
                <Tile entry={entry} key={entry.name} size={size} />
              ))}
            </div>
          </parts.Group>
        </div>
      ))}
    </parts.Root>
  );
}

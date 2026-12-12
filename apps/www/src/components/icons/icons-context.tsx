import { catalog, type IconEntry } from "@audio-ui/icons/catalog";
import { createContext, use, useCallback, useMemo } from "react";
import { useMounted } from "@/hooks/use-mounted";
import { searchText, useSearchParams } from "@/lib/site/search";

/** The sizes an icon is drawn and saved at, in pixels. */
export const ICON_SIZES = [16, 24, 32] as const;

export type IconSize = (typeof ICON_SIZES)[number];

/** What the page shows, kept in its address (`/icons?q=filter&icon=lowpass&size=32`): a reload or a link shows the same. */
const ADDRESS = {
  icon: searchText,
  q: searchText,
  size: (value: unknown) =>
    ICON_SIZES.find((size) => String(size) === searchText(value)) ?? null,
};

/** The size an address with none shows, left out of the address. */
const DEFAULT_SIZE: IconSize = 24;

const WHITESPACE = /\s+/;

/** Every word of the query is in the name, the category or a keyword. */
function matches(entry: IconEntry, query: string) {
  const words = query.toLowerCase().split(WHITESPACE).filter(Boolean);
  const text = [entry.name, entry.glyph, entry.category, ...entry.keywords]
    .join(" ")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

interface IconsContextValue {
  /** The icon in the panel: the one picked when the search shows it, else the first shown. */
  active: IconEntry | undefined;
  query: string;
  setQuery: (query: string) => void;
  setSelected: (name: string) => void;
  setSize: (size: IconSize) => void;
  size: IconSize;
  /** The icons the search shows, in the catalog's order. */
  visible: IconEntry[];
}

const IconsContext = createContext<IconsContextValue | null>(null);

/**
 * What the icons' page is showing, shared by the parts of the frame around it:
 * the search in the bar, the grid, and the panel with the icon picked and its
 * size. Each is kept in the address, replaced as it changes.
 */
export function IconsProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useSearchParams(ADDRESS);
  // The page is prerendered with no address: its first render draws what the HTML holds, then what the address says.
  const mounted = useMounted();
  const query = (mounted && address.q) || "";
  const selected = (mounted && address.icon) || "";
  const size = (mounted && address.size) || DEFAULT_SIZE;
  const setQuery = useCallback(
    (next: string) => {
      setAddress({ q: next || null });
    },
    [setAddress]
  );
  const setSelected = useCallback(
    (name: string) => {
      setAddress({ icon: name || null });
    },
    [setAddress]
  );
  const setSize = useCallback(
    (next: IconSize) => {
      setAddress({ size: next === DEFAULT_SIZE ? null : next });
    },
    [setAddress]
  );
  const visible = useMemo(
    () => catalog.filter((entry) => matches(entry, query)),
    [query]
  );
  const active =
    visible.find((entry) => entry.name === selected) ??
    visible[0] ??
    catalog.find((entry) => entry.name === selected);
  const value = useMemo(
    () => ({
      active,
      query,
      setQuery,
      setSelected,
      setSize,
      size,
      visible,
    }),
    [active, query, setQuery, setSelected, setSize, size, visible]
  );
  return <IconsContext value={value}>{children}</IconsContext>;
}

export function useIcons() {
  const context = use(IconsContext);
  if (!context) {
    throw new Error("useIcons must be used within an IconsProvider");
  }
  return context;
}

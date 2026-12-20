import type { ColorScheme } from "@ui-sdk/core";
import type { FrameRate } from "@/lab/lib/frame-rate";
import type { Framework } from "@/lab/lib/search";
import type { Model, ModelCallResult, ModelChange } from "@/lib/models/model";

const FRAMEWORKS: readonly Framework[] = ["react", "vue", "web"];
const THEMES = ["system", "light", "dark"] as const;
type Theme = (typeof THEMES)[number];

/** What the studio around the bench is now, and what it is asked to change. */
export interface StudioHost {
  /** The page's frame rate over the last half second, as the header shows it: `null` while nothing counts frames. */
  frameRate: () => FrameRate | null;
  open: (page: string) => void;
  /** The pages of the studio, by id, in the order of its list. */
  pages: readonly string[];
  read: () => { framework: Framework; page: string; panelOpen: boolean };
  setFramework: (framework: Framework) => void;
  togglePanel: () => void;
}

const refused = (error: string): ModelCallResult => ({ error, ok: false });

/**
 * The studio as an agent sees it, beside the components on the bench: the
 * page open, the framework they are drawn in, the theme, the bottom panel and
 * the page's frame rate, and the same changes a person makes from the header.
 */
export function createStudioModel(
  host: StudioHost,
  scheme: Pick<ColorScheme, "get" | "set">
): Model {
  const listeners = new Set<(change: ModelChange) => void>();
  const tell = (previous: unknown, value: unknown, reason: string) => {
    for (const listener of listeners) {
      listener({ previous, reason, source: "agent", type: "commit", value });
    }
  };
  const read = () => {
    const { framework, page, panelOpen } = host.read();
    const { resolved, value } = scheme.get();
    return {
      frameRate: host.frameRate(),
      framework,
      frameworks: FRAMEWORKS,
      page,
      pages: host.pages,
      panelOpen,
      theme: value,
      themeShown: resolved,
      themes: THEMES,
    };
  };
  const calls: Record<string, (arg: unknown) => ModelCallResult> = {
    open: (page) => {
      if (typeof page !== "string" || !host.pages.includes(page)) {
        return refused(`A page is one of ${host.pages.join(", ")}.`);
      }
      const previous = host.read().page;
      host.open(page);
      tell(previous, page, "open");
      return { ok: true, page };
    },
    setFramework: (framework) => {
      if (!FRAMEWORKS.includes(framework as Framework)) {
        return refused(`A framework is one of ${FRAMEWORKS.join(", ")}.`);
      }
      const previous = host.read().framework;
      host.setFramework(framework as Framework);
      tell(previous, framework, "framework");
      return { framework, ok: true };
    },
    setTheme: (theme) => {
      if (!THEMES.includes(theme as Theme)) {
        return refused(`A theme is one of ${THEMES.join(", ")}.`);
      }
      const previous = scheme.get().value;
      scheme.set(theme as Theme);
      tell(previous, theme, "theme");
      return { ok: true, theme };
    },
    togglePanel: () => {
      const previous = host.read().panelOpen;
      host.togglePanel();
      tell(previous, !previous, "panel");
      return { ok: true, panelOpen: !previous };
    },
  };
  return {
    agent: {
      actions: Object.keys(calls),
      call: (action, [arg]) =>
        calls[action]?.(arg) ?? refused(`The studio has no ${action}.`),
      component: "studio",
      read,
    },
    id: "studio",
    label: "Studio",
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

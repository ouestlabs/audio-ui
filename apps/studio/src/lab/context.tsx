import {
  createResizableController,
  type ResizableController,
} from "@ui-sdk/react/resizable";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { type Bridge, type Entry, useBridge } from "@/lab/agent/use-bridge";
import {
  changeSettings,
  type LabSearch,
  readSettings,
  readView,
  resetSetup,
  type View,
} from "@/lab/lib/search";
import type { Experiment, Settings } from "@/lab/types";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";
import { readSavedLayout } from "@/lib/site/saved-layout";

/** An option of a choice of the settings. */
type Option = { label: string; value: string };

type LabState = View & {
  journal: Entry[];
  panelOpen: boolean;
  /** The options the bench adds to its choices as it runs, by key. */
  options: Readonly<Record<string, readonly Option[]>>;
  /** The question the agent waits on, until a person answers it. */
  pending: Bridge["pending"];
  settings: Settings;
  snapshot: Bridge["snapshot"];
  /** Whether the browser hands the page's tools to an agent, `null` until the page is hydrated. */
  webmcp: boolean | null;
  width: number | null;
};

type LabActions = Pick<
  Bridge,
  "act" | "answer" | "clearJournal" | "log" | "query" | "refresh"
> & {
  closePanel: () => void;
  /** Shows a width while it is being chosen, without writing it to the link. */
  previewWidth: (width: number) => void;
  resetSetup: () => void;
  /** Puts `options` after the choice `key`'s own, in place of the last ones. */
  setOptions: (key: string, options: readonly Option[]) => void;
  setSettings: (changes: Settings) => void;
  setView: (changes: Partial<View>) => void;
  setWidth: (width: number | null) => void;
  /** Reads whether the bottom panel is open, once a person resized it. */
  syncPanel: () => void;
  togglePanel: () => void;
};

interface LabMeta {
  experiment: Experiment;
  /** The rows of the page: the bench above the bottom panel. */
  rows: ResizableController;
}

interface LabValue {
  actions: LabActions;
  meta: LabMeta;
  state: LabState;
}

const PANEL = "lab-panel";

const LabContext = createContext<LabValue | null>(null);

/** The lab's state, its actions and what doesn't change, for every part of the lab. */
export function useLab() {
  const value = use(LabContext);
  if (value === null) {
    throw new Error("Lab parts need a LabProvider.");
  }
  return value;
}

/**
 * The lab of one experiment. It is the only part that knows where the state
 * comes from: what someone else should see is in the link (`search`), what
 * is happening now is in the bridge, and every part reads it with `useLab()`
 * rather than through props.
 */
export function LabProvider({
  children,
  experiment,
  onSearchChange,
  search,
}: {
  children: ReactNode;
  experiment: Experiment;
  onSearchChange: (change: (current: LabSearch) => LabSearch) => void;
  search: LabSearch;
}) {
  const { framework, mode, panel: panelTab, policy, tab } = readView(search);
  const { on } = search;
  // The framework is a choice for the whole studio, which an experiment reads as a flag of its settings.
  const settings = useMemo(
    () => ({
      ...readSettings(on),
      vue: framework === "vue",
      web: framework === "web",
    }),
    [on, framework]
  );
  const savedWidth = search.width ?? null;
  const bridge = useBridge(policy);
  const rows = useMemo(() => createResizableController(), []);
  const [panelOpen, setPanelOpen] = useState(
    () => readSavedLayout("lab-rows", ["lab-main", PANEL])?.[1] !== 0
  );
  const [preview, setPreview] = useState<number | null>(null);
  const [options, setAllOptions] = useState<
    Readonly<Record<string, readonly Option[]>>
  >({});
  const setOptions = useCallback((key: string, added: readonly Option[]) => {
    setAllOptions((current) => ({ ...current, [key]: added }));
  }, []);
  const [previewOver, setPreviewOver] = useState(savedWidth);
  if (previewOver !== savedWidth) {
    setPreviewOver(savedWidth);
    setPreview(null);
  }
  const width = preview ?? savedWidth;

  const syncPanel = useCallback(() => {
    setPanelOpen(!rows.isCollapsed(PANEL));
  }, [rows]);
  const togglePanel = useCallback(() => {
    if (rows.isCollapsed(PANEL)) {
      rows.expand(PANEL);
    } else {
      rows.collapse(PANEL);
    }
  }, [rows]);
  const closePanel = useCallback(() => {
    rows.collapse(PANEL);
  }, [rows]);
  const setView = useCallback(
    (changes: Partial<View>) => {
      onSearchChange((current) => ({ ...current, ...changes }));
    },
    [onSearchChange]
  );
  const setSettings = useCallback(
    (changes: Settings) => {
      onSearchChange((current) => changeSettings(current, changes));
    },
    [onSearchChange]
  );
  const setWidth = useCallback(
    (next: number | null) => {
      onSearchChange((current) => ({ ...current, width: next ?? undefined }));
    },
    [onSearchChange]
  );
  const reset = useCallback(() => {
    onSearchChange(resetSetup);
  }, [onSearchChange]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setPanelOpen(!rows.isCollapsed(PANEL));
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [rows]);
  useShortcut("shift+r", reset, {
    description: "Reset settings",
    when: outsideTypeahead,
  });
  useShortcut("mod+j", togglePanel, { description: "Toggle panel" });

  const { journal, pending, snapshot, webmcp } = bridge;
  const { act, answer, clearJournal, log, query, refresh } = bridge;

  const value = useMemo<LabValue>(
    () => ({
      actions: {
        act,
        answer,
        clearJournal,
        closePanel,
        log,
        previewWidth: setPreview,
        query,
        refresh,
        resetSetup: reset,
        setOptions,
        setSettings,
        setView,
        setWidth,
        syncPanel,
        togglePanel,
      },
      meta: { experiment, rows },
      state: {
        framework,
        journal,
        mode,
        options,
        panel: panelTab,
        panelOpen,
        pending,
        policy,
        settings,
        snapshot,
        tab,
        webmcp,
        width,
      },
    }),
    [
      act,
      answer,
      clearJournal,
      closePanel,
      experiment,
      framework,
      journal,
      log,
      mode,
      options,
      panelOpen,
      panelTab,
      pending,
      policy,
      query,
      refresh,
      reset,
      rows,
      setOptions,
      setSettings,
      setView,
      setWidth,
      settings,
      snapshot,
      syncPanel,
      tab,
      togglePanel,
      webmcp,
      width,
    ]
  );

  return <LabContext value={value}>{children}</LabContext>;
}

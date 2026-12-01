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

type LabState = View & {
  panelOpen: boolean;
  settings: Settings;
  width: number | null;
};

interface LabActions {
  closePanel: () => void;
  /** Shows a width while it is being chosen, without writing it to the link. */
  previewWidth: (width: number) => void;
  resetSetup: () => void;
  setSettings: (changes: Settings) => void;
  setView: (changes: Partial<View>) => void;
  setWidth: (width: number | null) => void;
  /** Reads whether the bottom panel is open, once a person resized it. */
  syncPanel: () => void;
  togglePanel: () => void;
}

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
 * comes from: what someone else should see is in the link (`search`), and
 * every part reads it with `useLab()` rather than through props.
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
  const { mode, panel: panelTab, policy, tab } = readView(search);
  const { on } = search;
  const settings = useMemo(() => readSettings(on), [on]);
  const savedWidth = search.width ?? null;
  const rows = useMemo(() => createResizableController(), []);
  const [panelOpen, setPanelOpen] = useState(
    () => readSavedLayout("lab-rows", ["lab-main", PANEL])?.[1] !== 0
  );
  const [preview, setPreview] = useState<number | null>(null);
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

  const value = useMemo<LabValue>(
    () => ({
      actions: {
        closePanel,
        previewWidth: setPreview,
        resetSetup: reset,
        setSettings,
        setView,
        setWidth,
        syncPanel,
        togglePanel,
      },
      meta: { experiment, rows },
      state: {
        mode,
        panel: panelTab,
        panelOpen,
        policy,
        settings,
        tab,
        width,
      },
    }),
    [
      closePanel,
      experiment,
      mode,
      panelOpen,
      panelTab,
      policy,
      reset,
      rows,
      setSettings,
      setView,
      setWidth,
      settings,
      syncPanel,
      tab,
      togglePanel,
      width,
    ]
  );

  return <LabContext value={value}>{children}</LabContext>;
}

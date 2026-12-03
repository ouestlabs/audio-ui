import { createCookieStorage } from "@ui-sdk/core";
import { resizableStorageKey } from "@ui-sdk/core/resizable";
import type { ResizableStorage } from "@ui-sdk/react/resizable";
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { requestCookie } from "@/lib/site/request-cookie";

const layouts = z.record(z.string(), z.array(z.number()));

/** Where the panels' sizes are kept: a cookie, which the server reads too. */
export const layoutStorage: ResizableStorage = {
  getItem: (key) => createCookieStorage(key, { cookie: requestCookie() }).get(),
  setItem: (key, value) => {
    createCookieStorage(key).set(value);
  },
};

/** The sizes saved for these panels of a group, or `undefined` when none are. */
export function readSavedLayout(
  id: string,
  panels: string[]
): number[] | undefined {
  try {
    const saved: unknown = JSON.parse(
      layoutStorage.getItem(resizableStorageKey(id)) ?? "{}"
    );
    const layout = layouts.safeParse(saved).data?.[panels.join(",")];
    return layout?.length === panels.length ? layout : undefined;
  } catch {
    return undefined;
  }
}

const unchanged = () => undefined;
const subscribeNothing = () => unchanged;

/**
 * The size a panel starts at: the saved one, or `size`. A panel saved shut
 * opens again at `size` once the page is hydrated, so its button can show it.
 */
export function useFirstSize<Size>(
  saved: number | undefined,
  size: Size
): number | Size {
  const hydrating = useSyncExternalStore(
    subscribeNothing,
    () => false,
    () => true
  );
  return saved === undefined || (saved === 0 && !hydrating) ? size : saved;
}

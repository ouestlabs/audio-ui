import { useLocation, useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";

type Search = Record<string, unknown>;
type Reader = (value: unknown) => unknown;
type Readers = Record<string, Reader>;

/** What a page's address can hold: the router writes each as the link's text. */
export type SearchValue = string | number | boolean;

export type SearchOf<R extends Readers> = {
  [Key in keyof R]: ReturnType<R[Key]>;
};

export interface SearchOptions {
  /** Whether a change adds a page to the history or replaces the one read. */
  history?: "push" | "replace";
}

/** A value of the address as written: the router reads `?size=100` as a number and `?custom=true` as a boolean. */
export function searchText(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

/** Reads a value of `values`, and nothing for any other. */
export const oneOf =
  <const Value extends string>(values: readonly Value[]) =>
  (value: unknown): Value | null => {
    const text = searchText(value);
    return values.find((each) => each === text) ?? null;
  };

/** Reads `true` as true and any other value as false, as the address writes a boolean. */
export const searchBoolean = (value: unknown) => {
  const text = searchText(value);
  return text === null ? null : text.toLowerCase() === "true";
};

/** Reads a whole number. */
export const searchInteger = (value: unknown) => {
  const number = Number.parseInt(searchText(value) ?? "", 10);
  return Number.isNaN(number) ? null : number;
};

/**
 * What the address says for each key of `readers`, read by its reader, and the
 * way to change it. The router keeps the address: a change goes to the same
 * page with its search changed, the scroll and the hash left as they are, and
 * `null` takes a key out. It is over once the page shows it.
 */
export function useSearchParams<const R extends Readers>(
  readers: R,
  { history = "replace" }: SearchOptions = {}
) {
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  // As text, so the page renders again only when one of its values changes.
  const written = useLocation({
    select: (location) =>
      JSON.stringify(
        Object.keys(readers).map(
          (key) => (location.search as Search)[key] ?? null
        )
      ),
  });
  const values = useMemo(() => {
    const raw: unknown[] = JSON.parse(written);
    return Object.fromEntries(
      Object.entries(readers).map(([key, read], index) => [
        key,
        read(raw[index]),
      ])
    ) as SearchOf<R>;
  }, [readers, written]);

  const set = useCallback(
    (
      update: Partial<Record<keyof R, SearchValue | null>>,
      options: SearchOptions = {}
    ) =>
      navigate({
        hash: true,
        replace: (options.history ?? history) === "replace",
        resetScroll: false,
        search: (previous: Search) => {
          const next = { ...previous };
          for (const [key, value] of Object.entries(update)) {
            if (value === null || value === undefined) {
              delete next[key];
            } else {
              next[key] = value;
            }
          }
          return next;
        },
        state: true,
        to: pathname,
      } as never),
    [history, navigate, pathname]
  );

  return [values, set] as const;
}

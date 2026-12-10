import { createLocalStorage, createPreference } from "@ui-sdk/core";
import { usePreference } from "@ui-sdk/react/preferences";
import { useQueryState } from "nuqs";
import { useCallback, useEffect } from "react";

/** The value a choice holds until the reader makes one. */
const NONE = "none";

/**
 * A choice of the reader kept in their browser and in the address (`?name=`),
 * a link's value winning over the one kept: what the framework and the styling
 * of the docs are. It is a ui-sdk preference under `key`, put on the page as
 * `attribute` before the first paint. Null until chosen, and on the server,
 * where the pages are prerendered for any choice.
 */
export function createKeptChoice<const T extends string>({
  attribute,
  key,
  onChange,
  param,
  values,
}: {
  attribute: `data-${string}`;
  /** Where the browser keeps it. */
  key: string;
  /** Told of each choice made here or in another tab, to mirror it on the document. */
  onChange?: (value: T | null) => void;
  /** The address' parameter. */
  param: string;
  values: readonly T[];
}) {
  const isValid = (value: unknown): value is T =>
    values.some((each) => each === value);
  const chosen = (value: string) => (isValid(value) ? value : null);

  const preference = createPreference({
    attribute,
    defaultValue: NONE,
    global: true,
    onValueChange: (value, { reason }) => {
      // The choice read back on load is the one the page was drawn with.
      if (reason !== "restore") {
        onChange?.(chosen(value));
      }
    },
    storage: createLocalStorage(key),
    values: [NONE, ...values],
  });

  const read = () => chosen(preference.get().value);

  /** Keeps a choice in the browser and tells every reader of it, the address left as it is: a choice that goes to another page carries it in that page's link. */
  function remember(next: T | null) {
    preference.set(next ?? NONE);
  }

  /** The choice, as the reader made it in the sidebar, a tab or the customizer, and the way to choose. */
  function useChoice() {
    const [value, setValue] = useQueryState(param);
    const kept = chosen(usePreference(preference).value);
    // A link that names a choice makes it, for the pages that come next.
    useEffect(() => {
      if (isValid(value) && value !== read()) {
        remember(value);
      }
    }, [value]);
    const choose = useCallback(
      (next: T | null) => {
        remember(next);
        setValue(next);
      },
      [setValue]
    );
    return [isValid(value) ? value : kept, choose] as const;
  }

  return { isValid, preference, read, remember, useChoice };
}

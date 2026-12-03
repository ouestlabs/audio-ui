import type { Ref } from "react";
import { useCallback } from "react";

const isCleanup = (value: unknown): value is () => void =>
  typeof value === "function";

const assign = <T>(ref: Ref<T> | undefined, value: T | null): unknown => {
  if (typeof ref === "function") {
    return ref(value);
  }
  if (ref !== null && ref !== undefined) {
    ref.current = value;
  }
  return undefined;
};

const merge = <T>(
  ref: Ref<T> | undefined,
  own: (node: T) => unknown,
  node: T
) => {
  const release = own(node);
  const cleanup = assign(ref, node);
  return () => {
    if (isCleanup(release)) {
      release();
    }
    if (isCleanup(cleanup)) {
      cleanup();
    } else {
      assign(ref, null);
    }
  };
};

const useMergedRef = <T>(ref: Ref<T> | undefined, own: (node: T) => unknown) =>
  useCallback(
    (node: T | null) => (node === null ? undefined : merge(ref, own, node)),
    [ref, own]
  );

export { useMergedRef };

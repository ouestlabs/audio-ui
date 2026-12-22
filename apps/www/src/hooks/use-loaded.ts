import { startTransition, useEffect, useState } from "react";

/**
 * A module's default export once `load` has it, `null` until then. It is
 * awaited in state, not with `lazy`: React holds what a Suspense boundary
 * reveals until 300 ms after the last fallback it showed, even when the module
 * is already there. A failure is thrown, for the error boundary.
 */
export function useLoaded<T>(load: () => Promise<{ default: T }>): T | null {
  const [loaded, setLoaded] = useState<{ value: T } | null>(null);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  useEffect(() => {
    let mounted = true;
    load().then(
      (module) => {
        if (mounted) {
          // In a render React can pause: a large demo is not one long task.
          startTransition(() => setLoaded({ value: module.default }));
        }
      },
      (error: unknown) => {
        if (mounted) {
          setFailure({ error });
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, [load]);
  if (failure) {
    throw failure.error;
  }
  return loaded ? loaded.value : null;
}

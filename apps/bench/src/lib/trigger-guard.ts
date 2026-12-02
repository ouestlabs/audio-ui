import type { Ref } from "react";
import { createContext, use, useCallback, useMemo } from "react";
import { useMergedRef } from "@/lib/use-merged-ref";

interface OpenDetails {
  cancel: () => void;
  source: string;
}

const isOff = (trigger: HTMLElement) =>
  trigger.matches(':disabled, [aria-disabled="true"], [data-disabled]');

const track = (triggers: Set<HTMLElement> | null, trigger: HTMLElement) => {
  triggers?.add(trigger);
  return () => {
    triggers?.delete(trigger);
  };
};

// Left alone, an agent's `setOpen` opens a popup whose triggers are all disabled: vercel-labs/ui#1656.
const useGuard = () => {
  const triggers = useMemo(() => new Set<HTMLElement>(), []);
  const guard =
    <Details extends OpenDetails>(
      onOpenChange?: (open: boolean, details: Details) => void
    ) =>
    (open: boolean, details: Details) => {
      const locked = triggers.size > 0 && [...triggers].every(isOff);
      if (details.source === "agent" && open && locked) {
        details.cancel();
        return;
      }
      onOpenChange?.(open, details);
    };
  return { triggers, guard };
};

const createTriggerGuard = () => {
  const Triggers = createContext<Set<HTMLElement> | null>(null);

  const useTrigger = <T extends HTMLElement>(
    ref: Ref<T> | undefined,
    outside: boolean
  ) => {
    const triggers = use(Triggers);
    const register = useCallback(
      (trigger: T) => (outside ? undefined : track(triggers, trigger)),
      [triggers, outside]
    );
    return useMergedRef(ref, register);
  };

  return { Triggers, useTrigger, useGuard };
};

export { createTriggerGuard };

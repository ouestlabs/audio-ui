import {
  Children,
  isValidElement,
  useCallback,
  useMemo,
  useState,
} from "react";
import { Tabs } from "@/components/ui/tabs";
import { useFramework } from "@/hooks/use-framework";
import { type FrameworkId, isFramework } from "@/lib/docs/content/frameworks";
import { cn } from "@/lib/utils";

/**
 * Tabs with one tab per framework, valued by its id (`react`, `vue`, `svelte`,
 * `web`). The reader's framework's content alone shows, the tabs themselves
 * hidden: the site shows a reader what is theirs. Tabs with none for the
 * reader's framework, as a section for the other frameworks on a page only
 * React has, show their tabs from `defaultValue`, a tab picked here alone.
 */
export function FrameworkTabs({
  children,
  className,
  defaultValue,
  ...props
}: Omit<
  React.ComponentProps<typeof Tabs>,
  "defaultValue" | "onValueChange" | "value"
> & {
  defaultValue: FrameworkId;
}) {
  const [framework] = useFramework();
  // The frameworks it has a panel for: none known of children drawn from the tabs' state.
  const held = useMemo(
    () =>
      typeof children === "function"
        ? []
        : Children.toArray(children).flatMap((child) =>
            isValidElement<{ value?: unknown }>(child) &&
            isFramework(child.props.value)
              ? [child.props.value]
              : []
          ),
    [children]
  );
  const own = held.includes(framework);
  const [picked, setPicked] = useState(defaultValue);
  const pick = useCallback((value: unknown) => {
    if (isFramework(value)) {
      setPicked(value);
    }
  }, []);
  return (
    <Tabs
      className={cn(
        "relative mt-6 w-full",
        // The framework's own content alone: its tabs are not shown, and the nested ones (package managers) are kept.
        own && "[&>[data-slot=tabs-list]]:hidden",
        className
      )}
      onValueChange={pick}
      value={own ? framework : picked}
      {...props}
    >
      {children}
    </Tabs>
  );
}

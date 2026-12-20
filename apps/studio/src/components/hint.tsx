import { formatShortcut } from "@ui-sdk/core";
import { type ReactElement, useSyncExternalStore } from "react";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const unchanging = () => () => undefined;

/**
 * The tooltip of an action button, with its keys when it has some. The
 * tooltip only shows the keys: bind them with `useShortcut`, or through the
 * `shortcut` of a part that binds its own, like a dialog's trigger.
 */
export function Hint({
  children,
  closeOnPress,
  label,
  shortcut,
}: {
  children: ReactElement;
  closeOnPress?: boolean;
  label: string;
  shortcut?: string;
}) {
  // The keys as this platform writes them: the server cannot know the platform, so its render writes none.
  const keys = useSyncExternalStore(
    unchanging,
    () => (shortcut ? formatShortcut(shortcut) : ""),
    () => ""
  );
  return (
    <Tooltip closeOnPress={closeOnPress} shortcut={shortcut || undefined}>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        {keys ? <Kbd>{keys}</Kbd> : null}
      </TooltipContent>
    </Tooltip>
  );
}

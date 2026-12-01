import { TooltipShortcut } from "@ui-sdk/react/tooltip";
import type { ReactElement } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
  return (
    <Tooltip closeOnPress={closeOnPress} shortcut={shortcut}>
      <TooltipTrigger render={children} />
      <TooltipContent>
        {label}
        {shortcut === undefined ? null : (
          <TooltipShortcut className="ms-2 text-background/70" />
        )}
      </TooltipContent>
    </Tooltip>
  );
}

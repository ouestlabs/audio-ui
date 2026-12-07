import { Label as LabelPrimitive } from "@ui-sdk/react/label";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Names any control, by `htmlFor` or by wrapping it: a radio group or a
 * slider of ui-sdk too, which a native label cannot reach, and a press on it
 * reaches the control.
 */
function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive>) {
  return (
    <LabelPrimitive
      className={cn(
        "gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed",
        className
      )}
      {...props}
    />
  );
}

export { Label };

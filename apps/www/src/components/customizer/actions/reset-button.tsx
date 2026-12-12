import { RotateCcwIcon } from "@audio-ui/icons/react";
import { useCallback, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useChoices, useSetChoices } from "@/hooks/use-design";
import {
  DEFAULT_PRESET_CODE,
  getPresetCode,
  readPresetCode,
} from "@/lib/design-system/preset-code";

/** Puts the default design back, once confirmed: nothing to press while it is the one on screen. */
export function ResetButton() {
  const isDefault = getPresetCode(useChoices()) === DEFAULT_PRESET_CODE;
  const setChoices = useSetChoices();
  const [open, setOpen] = useState(false);
  const reset = useCallback(() => {
    setChoices(readPresetCode(DEFAULT_PRESET_CODE) ?? {});
    setOpen(false);
  }, [setChoices]);

  return (
    <AlertDialog onOpenChange={setOpen} open={open}>
      <Tooltip>
        <TooltipTrigger
          render={
            <AlertDialogTrigger
              render={
                <Button
                  aria-label="Reset the design system"
                  disabled={isDefault}
                  size="icon-sm"
                  variant="ghost"
                />
              }
            />
          }
        >
          <RotateCcwIcon aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Reset to default</TooltipContent>
      </Tooltip>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Reset the design system?</AlertDialogTitle>
          <AlertDialogDescription>
            Every choice goes back to its default. Copy the preset first to keep
            this design.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={reset}>Reset</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

import { useShortcut } from "@ui-sdk/react/shortcuts";
import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSetChoices } from "@/hooks/use-design";
import {
  parsePresetInput,
  readPresetCode,
} from "@/lib/design-system/preset-code";
import { trackEvent } from "@/lib/events";
import { outsideTypeahead } from "@/lib/site/outside-typeahead";

const EXAMPLE = "b4iTmardw";

/** Asks for a code, bare or with its `--preset` flag, and puts that design on the page. Open with the O key. */
export function OpenPreset() {
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const setChoices = useSetChoices();

  const code = React.useMemo(() => parsePresetInput(input), [input]);
  const invalid = input.trim().length > 0 && code === null;

  const handleOpenChange = React.useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      setInput("");
    }
  }, []);

  const handleInputChange = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) =>
      setInput(event.target.value),
    []
  );

  const handleSubmit = React.useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const design = code ? readPresetCode(code) : null;
      if (!design) {
        return;
      }
      setChoices(design);
      trackEvent({ name: "open_preset", properties: { preset: code } });
      handleOpenChange(false);
    },
    [code, handleOpenChange, setChoices]
  );
  useShortcut("o", () => setOpen(true), {
    description: "Open a preset",
    when: outsideTypeahead,
  });

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={<Button aria-keyshortcuts="o" variant="outline" />}
            />
          }
        >
          Open Preset
        </TooltipTrigger>
        <TooltipContent className="flex items-center gap-2 pr-1">
          Load a saved design <Kbd>O</Kbd>
        </TooltipContent>
      </Tooltip>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Open Preset</DialogTitle>
            <DialogDescription>
              Paste a preset code to load a saved design.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              aria-invalid={invalid}
              aria-label="Preset code"
              autoCapitalize="none"
              autoCorrect="off"
              onChange={handleInputChange}
              placeholder={`${EXAMPLE} or --preset ${EXAMPLE}`}
              spellCheck={false}
              value={input}
            />
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button disabled={code === null} type="submit">
              Open
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

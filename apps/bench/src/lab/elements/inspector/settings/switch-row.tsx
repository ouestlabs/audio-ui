import { useCallback } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch, SwitchThumb } from "@/components/ui/switch";
import type { Control } from "@/lab/types";

/** A setting that is on or off: its name, what it does, and its switch. */
export function SwitchRow({
  checked,
  control,
  onCheckedChange,
}: {
  checked: boolean;
  control: Control;
  onCheckedChange: (key: string, checked: boolean) => void;
}) {
  const change = useCallback(
    (next: boolean) => {
      onCheckedChange(control.key, next);
    },
    [control.key, onCheckedChange]
  );
  return (
    <Field className="relative flex-row items-center justify-between gap-3 px-3 py-1.5 hover:bg-muted/60">
      <div className="flex min-w-0 flex-col gap-0.5">
        <FieldLabel className="font-mono font-normal text-xs leading-4 after:absolute after:inset-0 after:cursor-pointer">
          {control.label}
        </FieldLabel>
        <FieldDescription className="text-xs">
          {control.description}
        </FieldDescription>
      </div>
      <Switch checked={checked} className="relative" onCheckedChange={change}>
        <SwitchThumb />
      </Switch>
    </Field>
  );
}

import { useCallback } from "react";
import { Switch, SwitchThumb } from "@/components/ui/switch";
import { Row } from "@/lab/elements/inspector/settings/row";
import type { Control } from "@/lab/types";

/** A setting that is on or off: its name, and its switch at the row's end. */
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
    <Row
      description={control.description}
      label={control.label}
      labelClassName="after:absolute after:inset-0 after:cursor-pointer"
    >
      <Switch
        checked={checked}
        className="relative cursor-pointer"
        onCheckedChange={change}
      >
        <SwitchThumb />
      </Switch>
    </Row>
  );
}

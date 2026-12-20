import { ActionField } from "@/registry/bases/audio-ui/elements/action-field";
import { SwitchField } from "@/registry/bases/audio-ui/elements/switch-field";

const SAMPLE = [
  { label: "Load", value: "load" },
  { label: "Clear", value: "clear" },
] as const;

export default function ActionFieldDemo() {
  return (
    <div className="grid w-full max-w-xs gap-1.5">
      <SwitchField defaultChecked label="Monitor input" />
      <ActionField actions={SAMPLE} label="Sample" />
      <ActionField label="Reset to defaults" />
    </div>
  );
}

import { Field, FieldLabel } from "@ui-sdk/react/field";
import { cn } from "cn";
import { Input } from "@/components/ui/input";

/** What the app holds after a change, in a field an agent can read by its name. */
export function Result({
  className,
  label,
  value,
}: {
  className?: string;
  label: string;
  value: string;
}) {
  return (
    <Field
      className={cn("flex w-fit flex-col items-center gap-0.5", className)}
    >
      <FieldLabel className="flex select-none items-center text-muted-foreground text-sm leading-none">
        {label}
      </FieldLabel>
      <Input
        className="field-sizing-content h-6 w-auto min-w-0 bg-transparent px-1.5 text-center font-medium text-sm"
        readOnly
        value={value}
      />
    </Field>
  );
}

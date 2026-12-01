import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cx } from "@/lib/cx";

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
    <Field className={cx("w-fit items-center gap-0.5", className)}>
      <FieldLabel className="font-normal text-muted-foreground">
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

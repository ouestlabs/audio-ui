import { Button } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { useCallback, useId } from "react";
import { cn } from "@/registry/lib/utils";

const actionFieldVariants = cva("cn-setting-field cn-action-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** One of an action field's buttons: what it says, and what `onAction` hears. */
export interface ActionFieldAction<Value extends string = string> {
  disabled?: boolean;
  label: string;
  value: Value;
}

interface ActionFieldBase extends VariantProps<typeof actionFieldVariants> {
  className?: string;
  disabled?: boolean;
  /** Its name, at the start of the field: alone, what the field's one button says. */
  label: string;
}

/** What an action field takes: its name and, for a row of buttons, the actions it offers, then each press, and its size. */
export type ActionFieldProps<Value extends string = string> = ActionFieldBase &
  (
    | {
        actions?: undefined;
        /** A press on the field, by the pointer, Enter or Space. */
        onAction?: () => void;
      }
    | {
        /** Its buttons, at the end of the field, in this order. */
        actions: readonly ActionFieldAction<Value>[];
        /** A press on one of its buttons, by the pointer, Enter or Space. */
        onAction?: (value: Value) => void;
      }
  );

/** A button of an action field's row, which hands `onAction` its value. */
function ActionFieldButton<Value extends string>({
  action,
  disabled,
  onAction,
}: {
  action: ActionFieldAction<Value>;
  disabled?: boolean;
  onAction?: (value: Value) => void;
}) {
  const { value } = action;
  const press = useCallback(() => onAction?.(value), [onAction, value]);
  return (
    <Button
      className="cn-action-field-action"
      disabled={disabled || action.disabled}
      onClick={press}
    >
      {action.label}
    </Button>
  );
}

/**
 * A setting that is something to do, as a field: alone, the field is the
 * button, its name at the start, a press anywhere running it. With
 * `actions`, its name at the start and its buttons at the end, a group the
 * name names, each press handing `onAction` the button's value. Shaped as
 * the style's input, as a slider field is, so that a panel of both is one
 * column of fields.
 */
export function ActionField<Value extends string = string>(
  props: ActionFieldProps<Value>
) {
  const { className, disabled, label, size } = props;
  const id = useId();
  // Alone, the field's press runs its one action with nothing to tell apart.
  const run = useCallback(
    () => (props.actions ? undefined : props.onAction?.()),
    [props.actions, props.onAction]
  );
  if (!props.actions) {
    return (
      <Button
        className={cn(
          actionFieldVariants({ size }),
          "cn-action-field-whole",
          className
        )}
        data-part="action-field"
        disabled={disabled}
        onClick={run}
      >
        <span className="cn-setting-field-label">{label}</span>
      </Button>
    );
  }
  return (
    <div
      className={cn(actionFieldVariants({ size }), className)}
      data-disabled={disabled ? "" : undefined}
      data-part="action-field"
      data-size={size ?? "default"}
    >
      <span className="cn-setting-field-label" id={id}>
        {label}
      </span>
      <div
        aria-labelledby={id}
        className="cn-action-field-actions"
        role="group"
      >
        {props.actions.map((action) => (
          <ActionFieldButton
            action={action}
            disabled={disabled}
            key={action.value}
            onAction={props.onAction}
          />
        ))}
      </div>
    </div>
  );
}

export { actionFieldVariants };

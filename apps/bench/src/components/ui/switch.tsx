import { CircleNotchIcon } from "@phosphor-icons/react";
import { createSwitchController } from "@ui-sdk/core/switch";
import { withSource } from "@ui-sdk/react/observe";
import {
  Switch as SwitchPrimitive,
  SwitchThumb as SwitchThumbPrimitive,
} from "@ui-sdk/react/switch";
import type { ComponentProps } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";

type Source = Parameters<typeof withSource>[0];

type Phase =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "showing" }
  | { status: "saved"; checked: boolean; source: Source };

const idle: Phase = { status: "idle" };

const Switch = ({
  className,
  onSave,
  onSaveError,
  onCheckedChange,
  controller,
  ...props
}: ComponentProps<typeof SwitchPrimitive> & {
  onSave?: (checked: boolean, details: { source: Source }) => Promise<unknown>;
  onSaveError?: (error: unknown) => void;
}) => {
  const own = useMemo(() => createSwitchController(), []);
  const [saving, setSaving] = useState(false);
  const phase = useRef<Phase>(idle);
  const target = controller ?? own;

  const show = useCallback(
    (checked: boolean, source: Source) => {
      phase.current = { status: "showing" };
      withSource(source, () => target.setChecked(checked));
      if (phase.current.status === "showing") {
        const shown = target.getChecked();
        phase.current =
          shown === undefined || shown === checked
            ? idle
            : { status: "saved", checked, source };
      }
    },
    [target]
  );

  const save = useCallback(
    async (checked: boolean, source: Source) => {
      if (!onSave) {
        return;
      }
      phase.current = { status: "saving" };
      setSaving(true);
      try {
        await onSave(checked, { source });
      } catch (error) {
        phase.current = idle;
        setSaving(false);
        onSaveError?.(error);
        return;
      }
      setSaving(false);
      show(checked, source);
    },
    [onSave, onSaveError, show]
  );

  const handleCheckedChange = useCallback<
    NonNullable<ComponentProps<typeof SwitchPrimitive>["onCheckedChange"]>
  >(
    (checked, details) => {
      if (phase.current.status === "showing") {
        phase.current = idle;
        onCheckedChange?.(checked, details);
        return;
      }
      if (!onSave || details.reason === "reset") {
        onCheckedChange?.(checked, details);
        return;
      }
      details.cancel();
      if (phase.current.status !== "saving") {
        save(checked, details.source).catch(() => undefined);
      }
    },
    [onCheckedChange, onSave, save]
  );

  useEffect(() => {
    if (phase.current.status === "saved") {
      show(phase.current.checked, phase.current.source);
    }
  });

  return (
    <SwitchPrimitive
      aria-busy={onSave ? saving : undefined}
      className={cx(
        "peer group/switch relative inline-flex h-[18.4px] w-8 shrink-0 items-center rounded-full border border-transparent transition-[background-color,box-shadow] duration-150 ease-out motion-reduce:transition-none data-checked:bg-primary data-unchecked:bg-foreground/45 outline-none bg-clip-padding inset-ring inset-ring-transparent aria-busy:cursor-progress focus-visible:inset-ring-background focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
      controller={target}
      onCheckedChange={handleCheckedChange}
    />
  );
};

const SwitchThumb = ({
  className,
  children,
  ...props
}: ComponentProps<typeof SwitchThumbPrimitive>) => (
  <SwitchThumbPrimitive
    className={cx(
      "pointer-events-none mx-0.5 flex size-3 items-center justify-center rounded-full bg-background transition-transform duration-150 ease-out motion-reduce:transition-none data-checked:translate-x-3.5 data-unchecked:translate-x-0 rtl:data-checked:-translate-x-3.5 dark:data-checked:bg-primary-foreground dark:data-unchecked:bg-foreground",
      className
    )}
    {...props}
  >
    {children ?? (
      <CircleNotchIcon
        aria-hidden="true"
        className="hidden size-2.5 animate-spin text-foreground group-aria-busy/switch:block motion-reduce:animate-pulse dark:in-data-checked:text-primary dark:in-data-unchecked:text-background"
      />
    )}
  </SwitchThumbPrimitive>
);

export { Switch, SwitchThumb };

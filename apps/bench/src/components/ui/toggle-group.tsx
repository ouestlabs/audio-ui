import type { VariantProps } from "class-variance-authority";
import { type ComponentProps, createContext, type ReactNode, use } from "react";
import {
  Toggle,
  ToggleGroup as ToggleGroupBase,
  type toggleVariants,
} from "@/components/ui/toggle";

type Look = VariantProps<typeof toggleVariants>;

/** The look of the group's toggles, which each item takes unless it names its own. */
const LookContext = createContext<Look>({});

/** A group of toggles, as the registry's items ask for one: its size and look go to its items. */
function ToggleGroup({
  children,
  size,
  spacing: _spacing,
  variant,
  ...props
}: ComponentProps<typeof ToggleGroupBase> &
  Look & { spacing?: number; children?: ReactNode }) {
  return (
    <ToggleGroupBase {...props}>
      <LookContext value={{ size, variant }}>{children}</LookContext>
    </ToggleGroupBase>
  );
}

/** One toggle of a group, in the group's size and look. */
function ToggleGroupItem(props: ComponentProps<typeof Toggle>) {
  const look = use(LookContext);
  return <Toggle {...look} {...props} />;
}

export { ToggleGroup, ToggleGroupItem };

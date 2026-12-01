import { type ComponentProps, useId } from "react";
import { MenuCheckboxItem, MenuItem } from "@/components/ui/menu";

/** A menu item with the variant the registry's items give: "destructive" for a removal. */
export function NamedItem({
  variant,
  ...props
}: ComponentProps<typeof MenuItem> & {
  variant?: "default" | "destructive";
}) {
  return <MenuItem destructive={variant === "destructive"} {...props} />;
}

/** A menu checkbox with a value of its own: the registry's items only say whether it is on. */
export function NamedCheckboxItem(
  props: Omit<ComponentProps<typeof MenuCheckboxItem>, "value">
) {
  const value = useId();
  return <MenuCheckboxItem value={value} {...props} />;
}

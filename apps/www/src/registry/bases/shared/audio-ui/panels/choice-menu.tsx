import { IconPlaceholder } from "@/components/icon-placeholder";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Parameter } from "@/models/parameter";
import { useChoice } from "@/models/react";

/** The caret after a name that opens a menu, pointing down to it. */
export function MenuCaret() {
  return (
    <IconPlaceholder
      aria-hidden="true"
      className="size-3 text-muted-foreground"
      data-icon="inline-end"
      hugeicons="ArrowDown01Icon"
      lucide="ChevronDownIcon"
      phosphor="CaretDownIcon"
      remixicon="RiArrowDownSLine"
      tabler="IconChevronDown"
    />
  );
}

/**
 * A choice as a menu of its options, the one chosen named on the button that
 * opens it, as tall as the buttons beside it: the instrument a keyboard
 * plays, a drum machine's kit or beat. One chosen is a step of the choice's
 * history; the button and the menu stay out of the page agent's sight, which
 * reaches the choice itself.
 */
export function ChoiceMenu({
  className,
  parameter,
  size = "default",
}: {
  className?: string;
  parameter: Parameter;
  /** The button's size, the one of the buttons beside it. @default "default" */
  size?: "default" | "sm";
}) {
  const { options, segmented } = useChoice(parameter);
  const chosen =
    options.find((option) => String(option.value) === segmented.value)?.label ??
    segmented.value;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${parameter.label}: ${chosen}`}
        className={className}
        data-agent-hidden=""
        render={<Button size={size} variant="outline" />}
      >
        {chosen}
        <MenuCaret />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={parameter.label} data-agent-hidden="">
        <DropdownMenuRadioGroup
          onValueChange={segmented.onValueChange}
          value={segmented.value}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem
              closeOnSelect
              key={String(option.value)}
              value={String(option.value)}
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

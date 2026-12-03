import { CaretDownIcon } from "@phosphor-icons/react";
import {
  AccordionHeader as AccordionHeaderPrimitive,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel as AccordionPanelPrimitive,
  Accordion as AccordionPrimitive,
  AccordionTrigger as AccordionTriggerPrimitive,
} from "@ui-sdk/react/accordion";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const Accordion = ({
  className,
  ...props
}: ComponentProps<typeof AccordionPrimitive>) => (
  <AccordionPrimitive
    className={cx("flex w-full flex-col", className)}
    {...props}
  />
);

const AccordionItem = ({
  className,
  ...props
}: ComponentProps<typeof AccordionItemPrimitive>) => (
  <AccordionItemPrimitive
    className={cx("border-b last:border-b-0", className)}
    {...props}
  />
);

const AccordionHeader = ({
  className,
  ...props
}: ComponentProps<typeof AccordionHeaderPrimitive>) => (
  <AccordionHeaderPrimitive className={cx("flex", className)} {...props} />
);

const accordionTriggerVariants = cva(
  "group/accordion-trigger flex flex-1 items-center justify-between gap-4 text-start font-medium border border-transparent inset-ring inset-ring-transparent focus-visible:inset-ring-foreground/50 transition-[background-color,box-shadow] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
  {
    defaultVariants: { variant: "default" },
    variants: {
      variant: {
        default: "-mx-2 rounded-lg px-2 py-2.5 text-sm hover:underline",
        section: "h-8 px-3 text-xs hover:bg-muted focus-visible:ring-inset",
      },
    },
  }
);

const AccordionTrigger = ({
  className,
  children,
  variant,
  ...props
}: ComponentProps<typeof AccordionTriggerPrimitive> &
  VariantProps<typeof accordionTriggerVariants>) => (
  <AccordionTriggerPrimitive
    className={cx(accordionTriggerVariants({ variant }), className)}
    {...props}
  >
    {typeof children === "function" ? (
      children
    ) : (
      <>
        {children}
        <CaretDownIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none group-data-open/accordion-trigger:rotate-180"
        />
      </>
    )}
  </AccordionTriggerPrimitive>
);

const AccordionPanel = ({
  className,
  children,
  ...props
}: ComponentProps<typeof AccordionPanelPrimitive>) => (
  <AccordionPanelPrimitive
    className={cx(
      "-mx-1 h-(--accordion-panel-height) overflow-hidden text-sm transition-[height] duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none",
      className
    )}
    {...props}
  >
    {(state) => (
      <div className="px-1 pt-1 pb-2.5">
        {typeof children === "function" ? children(state) : (children ?? null)}
      </div>
    )}
  </AccordionPanelPrimitive>
);

export {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
};

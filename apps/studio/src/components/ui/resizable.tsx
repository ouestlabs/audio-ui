import { scrubTo } from "@ui-sdk/core/number";
import {
  createResizableController,
  ResizableHandle as ResizableHandlePrimitive,
  ResizablePanel as ResizablePanelPrimitive,
  Resizable as ResizablePrimitive,
} from "@ui-sdk/react/resizable";
import { cn } from "cn";
import type { ComponentProps, RefObject } from "react";
import { useCallback, useMemo, useRef } from "react";
import { cx } from "@/lib/cx";
import { useMergedRef } from "@/lib/use-merged-ref";

const snapDistance = 3;
const settleTime = 200;

const sizeBefore = (layout: readonly number[], count: number) =>
  layout.slice(0, count).reduce((total, size) => total + size, 0);

const partsOf = (group: HTMLElement | null, slot: string) =>
  [...(group?.children ?? [])].filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.dataset.slot === slot
  );

const movesDisabledHandle = (
  group: HTMLElement | null,
  next: readonly number[]
) => {
  const shown = partsOf(group, "resizable-panel").map((panel) =>
    Number(
      panel.style.getPropertyValue("--resizable-panel-size").replace("%", "")
    )
  );
  return partsOf(group, "resizable-handle").some(
    (handle, index) =>
      handle.dataset.disabled !== undefined &&
      Math.abs(sizeBefore(next, index + 1) - sizeBefore(shown, index + 1)) >
        0.001
  );
};

const snapTo = (element: HTMLElement, move: () => void) => {
  element.dataset.settling = "";
  const frame = requestAnimationFrame(move);
  const timer = setTimeout(() => {
    delete element.dataset.settling;
  }, settleTime * 2);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    delete element.dataset.settling;
  };
};

const stopSnap = (snap: RefObject<(() => void) | null>) => {
  snap.current?.();
  snap.current = null;
};

// Left alone, an agent moves a disabled handle: vercel-labs/ui#1657.
const Resizable = ({
  className,
  snapPoints,
  controller,
  onLayoutChange,
  onLayoutCommit,
  ref,
  ...props
}: ComponentProps<typeof ResizablePrimitive> & {
  snapPoints?: number[];
}) => {
  const own = useMemo(() => createResizableController(), []);
  const group = useRef<HTMLDivElement>(null);
  const snap = useRef<(() => void) | null>(null);
  const resize = controller ?? own;
  const keep = useCallback((node: HTMLDivElement) => {
    group.current = node;
    return () => {
      stopSnap(snap);
    };
  }, []);
  const attach = useMergedRef(ref, keep);

  const settle = useCallback(
    (layout: number[]) => {
      if (!snapPoints || layout.length !== 2) {
        return;
      }
      const { point } = scrubTo(layout[0], {
        min: 0,
        max: 100,
        step: 0.1,
        snap: { points: snapPoints, threshold: snapDistance },
      });
      const element = group.current;
      if (point === undefined || point === layout[0] || !element) {
        return;
      }
      stopSnap(snap);
      snap.current = snapTo(element, () => {
        resize.setLayout([point, 100 - point]);
      });
    },
    [resize, snapPoints]
  );

  const handleLayoutChange = useCallback<
    NonNullable<ComponentProps<typeof ResizablePrimitive>["onLayoutChange"]>
  >(
    (layout, details) => {
      if (
        details.source === "agent" &&
        movesDisabledHandle(group.current, layout)
      ) {
        details.cancel();
        return;
      }
      if (details.reason === "drag" || details.reason === "step-key") {
        stopSnap(snap);
      }
      onLayoutChange?.(layout, details);
    },
    [onLayoutChange]
  );

  const handleLayoutCommit = useCallback<
    NonNullable<ComponentProps<typeof ResizablePrimitive>["onLayoutCommit"]>
  >(
    (layout, details) => {
      onLayoutCommit?.(layout, details);
      if (details.reason === "drag") {
        settle(layout);
      }
    },
    [onLayoutCommit, settle]
  );

  return (
    <ResizablePrimitive
      className={cx(
        "size-full rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border motion-safe:data-settling:*:transition-[flex-basis,flex-grow] motion-safe:data-settling:*:duration-200",
        className
      )}
      controller={resize}
      onLayoutChange={handleLayoutChange}
      onLayoutCommit={handleLayoutCommit}
      ref={attach}
      {...props}
    />
  );
};

const ResizablePanel = ({
  className,
  ...props
}: ComponentProps<typeof ResizablePanelPrimitive>) => (
  <ResizablePanelPrimitive
    className={cx("overflow-auto", className)}
    {...props}
  />
);

const ResizableHandle = ({
  className,
  grip = false,
  onReset,
  onDoubleClick,
  ...props
}: ComponentProps<typeof ResizableHandlePrimitive> & {
  grip?: boolean;
  onReset?: () => void;
}) => {
  const handleDoubleClick = useCallback<
    NonNullable<
      ComponentProps<typeof ResizableHandlePrimitive>["onDoubleClick"]
    >
  >(
    (event) => {
      onDoubleClick?.(event);
      if (
        onReset &&
        !event.defaultPrevented &&
        event.currentTarget.dataset.disabled === undefined
      ) {
        event.preventDefault();
        onReset();
      }
    },
    [onDoubleClick, onReset]
  );
  return (
    <ResizableHandlePrimitive
      className={cx(
        cn(
          "bg-border transition-colors data-dragging:bg-ring data-hovering:bg-ring data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50",
          grip &&
            "relative before:absolute before:top-1/2 before:left-1/2 before:-translate-1/2 before:bg-foreground/45 before:transition-colors data-disabled:before:hidden data-dragging:before:bg-foreground data-hovering:before:bg-foreground data-[orientation=horizontal]:before:h-6 data-[orientation=horizontal]:before:w-1 data-[orientation=vertical]:before:h-1 data-[orientation=vertical]:before:w-6"
        ),
        className
      )}
      onDoubleClick={handleDoubleClick}
      {...props}
    />
  );
};

export { createResizableController } from "@ui-sdk/react/resizable";
export { Resizable, ResizableHandle, ResizablePanel };

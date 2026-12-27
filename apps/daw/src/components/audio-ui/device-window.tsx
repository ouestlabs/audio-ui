import { bindDrag } from "@ui-sdk/core";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** Where a device's window is on the page: its corner, in px from the page's. */
export interface DeviceWindowPlace {
  x: number;
  y: number;
}

/** A device out of its chain, in its own window. */
export const DEVICE_WINDOW = '[data-slot="device-window"]';

/** What stays free around a window, in px. */
const MARGIN = 8;
/** How small a window's device is drawn to fit the page's width: a rack wider than that slides sideways. */
const LEAST_SCALE = 0.6;
/** How far an arrow key moves a window, in px. */
const STEP = 16;
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowDown: [0, STEP],
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
};

/** Every window is in one layer, under the menus: the last one pressed over the others. */
function windowLayer() {
  const found = document.querySelector('[data-slot="device-windows"]');
  if (found) {
    return found;
  }
  const layer = document.createElement("div");
  layer.dataset.slot = "device-windows";
  layer.className = "relative isolate z-40";
  document.body.appendChild(layer);
  return layer;
}
let lastRaised = 0;

const pageSize = () => ({
  height: window.innerHeight,
  width: window.innerWidth,
});

/** `at` moved so that `size` px from it stay on a page of `page` px. */
const within = (at: number, size: number, page: number) =>
  Math.max(MARGIN, Math.min(at, page - size - MARGIN));

interface DeviceWindowProps {
  /** The device's panel: its title bar moves the window. */
  children: ReactNode;
  /** The panel's width. */
  className?: string;
  /** The slot the device is in. */
  id: string;
  /** The window was moved. */
  onPlaceChange: (place: DeviceWindowPlace) => void;
  /** Delete or Backspace was pressed on the window, selected by a press on its title bar, or on its dock button. */
  onRemove: () => void;
  place: DeviceWindowPlace;
  title: string;
}

/**
 * A device in its own window over the page, moved by its title bar or by the
 * arrow keys on its dock button. A press on the title bar selects it, outlined,
 * for Delete to remove the device. It always shows the whole device: it stays
 * inside the page however it is resized, and a page smaller than the device
 * draws it smaller.
 */
export function DeviceWindow({
  children,
  className,
  id,
  onPlaceChange,
  onRemove,
  place,
  title,
}: DeviceWindowProps) {
  const face = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(pageSize);
  // As tall and as wide as the device is at its full size; nothing until its panel is loaded.
  const [size, setSize] = useState({ height: 0, width: 0 });
  const [moving, setMoving] = useState<DeviceWindowPlace | null>(null);
  const [order, setOrder] = useState(() => {
    lastRaised += 1;
    return lastRaised;
  });

  useLayoutEffect(() => {
    const element = face.current;
    if (!element) {
      return;
    }
    const measure = () =>
      setSize({ height: element.offsetHeight, width: element.offsetWidth });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const follow = () => setPage(pageSize());
    window.addEventListener("resize", follow);
    return () => window.removeEventListener("resize", follow);
  }, []);

  const room = page.width - 2 * MARGIN;
  const scale = size.height
    ? Math.min(
        1,
        (page.height - 2 * MARGIN) / size.height,
        Math.max(LEAST_SCALE, room / size.width)
      )
    : 1;
  const width = Math.min(room, size.width * scale);
  const height = size.height * scale;
  const { x, y } = moving ?? place;
  const left = within(x, width, page.width);
  const top = within(y, height, page.height);

  const raise = useCallback(
    () =>
      setOrder((now) => {
        if (now !== lastRaised) {
          lastRaised += 1;
        }
        return lastRaised;
      }),
    []
  );
  const startMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const target = event.target as Element;
      const header = target.closest('[data-slot="device-header"]');
      // The title bar of a device inside a rack is that device's.
      if (
        event.button !== 0 ||
        !header ||
        header.closest('[data-slot="device-chain-slot"]') ||
        target.closest('a, button, input, select, [role="slider"]')
      ) {
        return;
      }
      event.preventDefault();
      event.currentTarget.focus({ preventScroll: true });
      const { clientX, clientY } = event;
      let next: DeviceWindowPlace = { x: left, y: top };
      bindDrag(event.currentTarget, event.nativeEvent, {
        cancelOnEscape: true,
        onEnd: (_event, canceled) => {
          setMoving(null);
          if (!canceled) {
            onPlaceChange(next);
          }
        },
        onMove: (sample) => {
          next = {
            x: within(left + sample.x - clientX, width, page.width),
            y: within(top + sample.y - clientY, height, page.height),
          };
          setMoving(next);
        },
      });
    },
    [height, left, onPlaceChange, page, top, width]
  );
  const handleKey = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = ARROWS[event.key];
      const onDock = (event.target as Element).matches(
        '[data-part="device-chain-slot-dock"]'
      );
      if (step && onDock) {
        event.preventDefault();
        onPlaceChange({
          x: within(left + step[0], width, page.width),
          y: within(top + step[1], height, page.height),
        });
      } else if (
        (event.key === "Delete" || event.key === "Backspace") &&
        (onDock || event.target === event.currentTarget)
      ) {
        event.preventDefault();
        if (!event.repeat) {
          onRemove();
        }
      }
    },
    [height, left, onPlaceChange, onRemove, page, top, width]
  );

  return createPortal(
    <div
      aria-label={title}
      className={cn(
        "rounded-none [--device-radius:0px] fixed overflow-x-auto overflow-y-hidden bg-card shadow-2xl **:data-[slot=device-header]:touch-none",
        // Selected.
        "focus:outline-2 focus:outline-primary focus:outline-solid focus:-outline-offset-2",
        // Not `invisible`: it can be given the keys while its panel loads.
        !size.height && "opacity-0"
      )}
      data-device={id}
      data-slot="device-window"
      onFocus={raise}
      onKeyDown={handleKey}
      onPointerDown={startMove}
      onPointerDownCapture={raise}
      role="dialog"
      style={{ height, left, top, width, zIndex: order }}
      tabIndex={-1}
    >
      <div
        className={cn("flex w-max origin-top-left flex-col", className)}
        ref={face}
        style={{ transform: scale < 1 ? `scale(${scale})` : undefined }}
      >
        {children}
      </div>
    </div>,
    windowLayer()
  );
}
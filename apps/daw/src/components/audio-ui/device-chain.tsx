import type { Glyph } from "@audio-ui/icons";
import { chevronRight, maximize, minimize } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  type ComponentProps,
  createContext,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Toggle } from "@/components/ui/toggle";
import {
  DEVICE_WINDOW,
  DeviceWindow,
  type DeviceWindowPlace,
} from "@/components/audio-ui/device-window";
import { startSortableDrag } from "@/lib/sortable-drag";
import { cn } from "@/lib/utils";

/** The type a dragged device carries, with its id as the data: what a library sets and the chain takes. */
export const DEVICE_DRAG_TYPE = "application/x-audio-ui-device";

/** Where a press starts a drag of the whole device: its title bar, outside the controls in it. */
const HEADER = '[data-slot="device-header"], [data-slot="device-chain-strip"]';
const CONTROL =
  'a, button, input, select, textarea, [role="slider"], [role="switch"], [role="menu"], [role="listbox"]';

interface DeviceChainContextValue {
  /** The slot being dragged, if one is. */
  dragging: string | null;
  /** The gap a dragged device would land in: before the slot at this index, or the end of the chain. */
  dropIndex: number | null;
  flat: boolean;
  move: ((id: string, index: number, title: string) => void) | null;
  order: readonly string[];
  remove: ((id: string, title: string) => void) | null;
  /** The chain that scrolls: the outermost, around any chain inside a rack. */
  scroller: RefObject<HTMLDivElement | null>;
  startDrag: (event: PointerEvent<HTMLElement>, id: string) => void;
  /** Puts a slot's device in its own window at a place, or back in the chain: none where devices stay in it, as in a rack, which goes out whole. */
  toWindow: ((id: string, place: DeviceWindowPlace | null) => void) | null;
  windows: Readonly<Record<string, DeviceWindowPlace>>;
}

const NO_WINDOWS: Readonly<Record<string, DeviceWindowPlace>> = {};

/** How a slot shows its device: its panel; its strip, folded or because the chain is too short for the panel; or its strip, the panel in a window. */
type SlotFace = "folded" | "open" | "short" | "window";

const DeviceChainContext = createContext<DeviceChainContextValue | null>(null);

function useDeviceChain() {
  const context = use(DeviceChainContext);
  if (!context) {
    throw new Error("DeviceChain parts must be used within <DeviceChain>.");
  }
  return context;
}

interface SlotContextValue {
  /** Puts the device in its own window, where it can go. */
  detach: (() => void) | null;
  face: SlotFace;
  index: number;
  title: string;
  /** Folds or unfolds the device; one in its window goes back in the chain, and one too tall for the chain goes in its window. */
  toggleFold: () => void;
  value: string;
}

const SlotContext = createContext<SlotContextValue | null>(null);

function useSlot() {
  const context = use(SlotContext);
  if (!context) {
    throw new Error(
      "DeviceChainSlotControls must be used within <DeviceChainSlot>."
    );
  }
  return context;
}

const CHAIN = '[data-slot="device-chain"]';
const SLOT = '[data-slot="device-chain-slot"]';
/** How far the label of a dragged device starts up and left of the pointer, in px: small enough to stay out of what it is over. */
const LABEL_LEAD = 14;

/** A chain's own slots, in the order they are drawn: a rack's chain inside a slot has slots of its own. */
function slotsOf(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-slot="device-chain-slot"]')
  ).filter((slot) => slot.closest(CHAIN) === root);
}

/** The middle of each slot across the view, in the order they are drawn. */
function slotMiddles(root: HTMLElement): number[] {
  return slotsOf(root).map((slot) => {
    const box = slot.getBoundingClientRect();
    return (box.left + box.right) / 2;
  });
}

/**
 * The chain a device under `element`, at `x`, goes to: the one it is in, and
 * anywhere on a slot that holds a chain of its own, such as a rack's title bar
 * or its list of chains, that one: over a rack is into the rack. The first
 * 24 px of such a slot are the chain around it, so a device can go before a
 * rack that nothing precedes. In a window, it is the chain of the rack there.
 */
function chainUnder(element: Element | null, x: number) {
  const over =
    element?.closest(CHAIN) ??
    element?.closest(DEVICE_WINDOW)?.querySelector(CHAIN) ??
    null;
  const slot = element?.closest('[data-slot="device-chain-slot"]');
  const inside = slot?.querySelector(CHAIN);
  if (!(slot && inside && over?.contains(inside))) {
    return over;
  }
  const before = over !== inside && x < slot.getBoundingClientRect().left + 24;
  return before ? over : inside;
}

/** Whatever the chains around `element` mark goes: the innermost has the drop. */
function clearAround(element: Element) {
  for (
    let around = element.parentElement?.closest(CHAIN);
    around;
    around = around.parentElement?.closest(CHAIN)
  ) {
    chainTargets.get(around)?.mark(null);
  }
}

/** What a chain tells a drag from another chain beside or inside it. */
interface ChainTarget {
  accepts: (id: string) => boolean;
  add: (device: string, index: number) => void;
  adds: () => boolean;
  gapAt: (x: number) => number;
  mark: (index: number | null) => void;
  receive: (id: string, index: number) => void;
  scroller: HTMLElement | null;
}

const chainTargets = new WeakMap<Element, ChainTarget>();

/** The chain under the pointer that a device of `view` can go to, if it is another. */
function targetAt(
  x: number,
  y: number,
  view: HTMLElement,
  id: string,
  scroller: HTMLElement
) {
  const over = chainUnder(document.elementFromPoint(x, y), x);
  const target = over && over !== view ? chainTargets.get(over) : undefined;
  return target?.scroller === scroller && target.accepts(id) ? target : null;
}

/** The gap a pointer at `x` points at: before the first slot whose middle is past it, or the end. */
function gapAt(middles: number[], x: number): number {
  const index = middles.findIndex((middle) => x < middle);
  return index === -1 ? middles.length : index;
}

function takesDevice(event: DragEvent<HTMLElement>) {
  return Array.from(event.dataTransfer.types).includes(DEVICE_DRAG_TYPE);
}

/** Whether a device is selected: its title bar was pressed, so its slot or its window has the keys, not a control in it. */
const deviceSelected = () =>
  document.activeElement?.matches(`${SLOT}, ${DEVICE_WINDOW}`) ?? false;

/** Where the focus goes after a move or a removal: a slot's fold button, its stop for the keyboard, or the slot itself, to select it. */
function keyOf(
  root: HTMLElement | null,
  id: string | undefined,
  select: boolean
) {
  if (!(root && id)) {
    return null;
  }
  const button = root.querySelector<HTMLElement>(
    `[data-device-key="${CSS.escape(id)}"]`
  );
  // A device in its window has its button on its strip, in its slot.
  return select ? (button?.closest<HTMLElement>(SLOT) ?? null) : button;
}

interface DeviceChainProps extends ComponentProps<"div"> {
  /** Whether a device of another chain can come here, by its slot's id. @default every one */
  canReceive?: (id: string) => boolean;
  /** Lays the devices flat on the surface around them, a hairline between each and the next, instead of as cards: as a workstation's device view docks them. Each fills the chain's height. */
  flat?: boolean;
  /** A device was dropped on the chain from a library: its id, and the index it goes in. Leave it out and nothing can be dropped. */
  onAdd?: (device: string, index: number) => void;
  /** A slot was moved to `index`, counted once it has left its place. Leave it out and the slots stay where they are. */
  onMove?: (id: string, index: number) => void;
  /** A device was dragged here from another chain around or inside this one, such as a rack's: its slot's id, and the index it goes in. Leave it out and none can come. */
  onReceive?: (id: string, index: number) => void;
  /** A slot was removed. Leave it out and no slot can be. */
  onRemove?: (id: string) => void;
  /** A device goes in its own window, at a place, or back in the chain with `null`. With it, a device can leave a flat chain, and one the chain is too short for shows as its strip, which opens it in its window: none is ever cut off. */
  onWindowChange?: (id: string, place: DeviceWindowPlace | null) => void;
  /** The ids of the slots, in the order the sound goes through them. */
  order: readonly string[];
  /** The devices in their own window, by their slot's id, with where each window is. */
  windows?: Readonly<Record<string, DeviceWindowPlace>>;
}

/**
 * The devices of a track in a row, in the order the sound goes through them.
 * Controlled: it holds the ids of its slots, and a move, a removal or a device
 * dropped on it goes out through a callback for the host to apply. It makes no
 * sound and knows no engine. Each slot is a `DeviceChainSlot` with the
 * device's panel in it, and `DeviceChainAdd` ends the row. A chain inside a
 * slot, as a rack holds, has no scroll of its own: the rack is as wide as its
 * devices, and the outermost chain scrolls them all.
 */
function DeviceChain({
  canReceive,
  children,
  className,
  flat = false,
  onAdd,
  onMove,
  onReceive,
  onRemove,
  onWindowChange,
  order,
  windows = NO_WINDOWS,
  ...props
}: DeviceChainProps) {
  const root = useRef<HTMLDivElement>(null);
  const around = use(DeviceChainContext);
  const scroller = around?.scroller ?? root;
  const [dragging, setDragging] = useState<string | null>(null);
  const [lifted, setLifted] = useState<{
    left: number;
    title: string;
    top: number;
  } | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const live = useRef({
    canReceive,
    onAdd,
    onMove,
    onReceive,
    onRemove,
    order,
  });
  live.current = { canReceive, onAdd, onMove, onReceive, onRemove, order };

  const move = useCallback((id: string, index: number, title: string) => {
    const { onMove: apply, order: ids } = live.current;
    const from = ids.indexOf(id);
    if (
      !apply ||
      from === -1 ||
      index === from ||
      index < 0 ||
      index >= ids.length
    ) {
      return;
    }
    const select = deviceSelected();
    apply(id, index);
    setMessage(`${title} moved to ${index + 1} of ${ids.length}.`);
    // The slot is drawn again in its new place: what the key was pressed on keeps the focus.
    requestAnimationFrame(() => keyOf(root.current, id, select)?.focus());
  }, []);

  const remove = useCallback((id: string, title: string) => {
    const { onRemove: apply, order: ids } = live.current;
    if (!apply) {
      return;
    }
    const index = ids.indexOf(id);
    const neighbor = ids[index + 1] ?? ids[index - 1];
    const select = deviceSelected();
    apply(id);
    setMessage(`${title} removed.`);
    // The focus goes to the slot that takes its place, or to the end of the chain.
    requestAnimationFrame(() =>
      (
        keyOf(root.current, neighbor, select) ??
        root.current?.querySelector<HTMLElement>(
          '[data-part="device-chain-add"]'
        )
      )?.focus()
    );
  }, []);

  const startDrag = useCallback(
    (event: PointerEvent<HTMLElement>, id: string) => {
      const view = root.current;
      const scrolling = scroller.current;
      const slot = event.currentTarget.closest<HTMLElement>(
        '[data-slot="device-chain-slot"]'
      );
      const from = live.current.order.indexOf(id);
      if (
        event.button !== 0 ||
        !(view && scrolling && slot && live.current.onMove) ||
        from === -1
      ) {
        return;
      }
      event.preventDefault();
      const { clientX: pressX, clientY: pressY } = event;
      let target: ChainTarget | null = null;
      let targetGap = 0;
      startSortableDrag({
        axis: "x",
        // Over another chain, the gap there takes the device, and the row here closes up behind it.
        elsewhere: (x, y) => {
          const next = targetAt(x, y, view, id, scrolling);
          if (target !== next) {
            target?.mark(null);
          }
          target = next;
          if (next) {
            targetGap = next.gapAt(x);
            next.mark(targetGap);
          }
          return next !== null;
        },
        event: event.nativeEvent,
        from,
        free: true,
        ghost: () => ghostRef.current,
        items: slotsOf(view),
        // In the frame the copy goes, the new order is there: one without either would jump.
        onEnd: (landed, released) =>
          flushSync(() => {
            setLifted(null);
            setDragging(null);
            target?.mark(null);
            if (released && target) {
              target.receive(id, targetGap);
            } else if (landed !== null) {
              live.current.onMove?.(id, landed);
            }
          }),
        onLift: () => {
          setLifted({
            left: pressX - LABEL_LEAD,
            title: slot.getAttribute("aria-label") ?? "",
            top: pressY - LABEL_LEAD,
          });
          setDragging(id);
        },
        // In a window, the row that scrolls is the window's own.
        scroller: view.closest<HTMLElement>(DEVICE_WINDOW) ?? scrolling,
      });
    },
    [scroller]
  );

  // Another chain's drag finds this one through its element.
  useEffect(() => {
    const element = root.current;
    if (!element) {
      return;
    }
    chainTargets.set(element, {
      accepts: (id) =>
        live.current.onReceive !== undefined &&
        (live.current.canReceive?.(id) ?? true),
      add: (device, index) => live.current.onAdd?.(device, index),
      adds: () => live.current.onAdd !== undefined,
      gapAt: (x) => gapAt(slotMiddles(element), x),
      mark: setDropIndex,
      receive: (id, index) => live.current.onReceive?.(id, index),
      scroller: scroller.current,
    });
    return () => {
      chainTargets.delete(element);
    };
  }, [scroller]);

  // Over a rack but outside its chain, the rack's chain has the drop: the chain it is marked on, for as long as it lasts.
  const lent = useRef<ChainTarget | null>(null);
  const lendTo = useCallback((next: ChainTarget | null) => {
    if (lent.current !== next) {
      lent.current?.mark(null);
    }
    lent.current = next;
  }, []);
  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!(live.current.onAdd && takesDevice(event))) {
        return;
      }
      const own = event.currentTarget;
      const target = event.target as Element;
      const under = chainUnder(target, event.clientX);
      // Over the window of a device that holds no chain: nothing takes it there.
      if (!(under || own.contains(target))) {
        return;
      }
      // The innermost chain takes it: one inside a slot has the drop, not the chain around it.
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "copy";
      clearAround(own);
      const inner = under && under !== own ? chainTargets.get(under) : null;
      if (inner?.adds()) {
        setDropIndex(null);
        lendTo(inner);
        inner.mark(inner.gapAt(event.clientX));
        return;
      }
      lendTo(null);
      setDropIndex(gapAt(slotMiddles(own), event.clientX));
    },
    [lendTo]
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        lendTo(null);
        setDropIndex(null);
      }
    },
    [lendTo]
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      const add = live.current.onAdd;
      if (!(add && takesDevice(event))) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setDropIndex(null);
      const inner = lent.current;
      lendTo(null);
      const device = event.dataTransfer.getData(DEVICE_DRAG_TYPE);
      if (device && inner) {
        inner.add(device, inner.gapAt(event.clientX));
      } else if (device) {
        add(device, gapAt(slotMiddles(event.currentTarget), event.clientX));
      }
    },
    [lendTo]
  );

  const context = useMemo<DeviceChainContextValue>(
    () => ({
      dragging,
      dropIndex,
      flat,
      move: onMove ? move : null,
      order,
      remove: onRemove ? remove : null,
      scroller,
      startDrag,
      toWindow: (!around && flat && onWindowChange) || null,
      windows,
    }),
    [
      around,
      dragging,
      dropIndex,
      flat,
      move,
      onMove,
      onRemove,
      onWindowChange,
      order,
      remove,
      scroller,
      startDrag,
      windows,
    ]
  );

  return (
    <DeviceChainContext value={context}>
      <div
        className={cn(
          "flex min-h-0 min-w-0 items-stretch",
          !around && "overflow-x-auto overscroll-x-contain",
          // Its bar always has its place, where the system draws one: coming and going, it would change the height the devices fit in.
          !around &&
            flat &&
            "overflow-x-scroll overflow-y-hidden [scrollbar-width:thin]",
          flat ? "gap-0" : "gap-2 p-2",
          // What a device let go now goes into.
          "data-over:bg-primary/10 data-over:shadow-[inset_0_0_0_2px_var(--primary)]",
          className
        )}
        data-flat={flat ? "" : undefined}
        data-over={dropIndex === null ? undefined : ""}
        data-slot="device-chain"
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        ref={root}
        role="group"
        {...props}
      >
        {children}
        <span aria-live="polite" className="sr-only">
          {message}
        </span>
      </div>
      {lifted
        ? createPortal(
            <div
              aria-hidden="true"
              className="rounded-none [--device-radius:0px] pointer-events-none fixed z-50 flex h-7 max-w-48 items-center border bg-card px-2.5 font-medium text-xs shadow-lg"
              data-slot="device-chain-ghost"
              ref={ghostRef}
              style={{ left: lifted.left, top: lifted.top }}
            >
              <span className="truncate">{lifted.title}</span>
            </div>,
            document.body
          )
        : null}
    </DeviceChainContext>
  );
}

/** What the button of a slot's strip does, said. */
const STRIP_SAYS: Record<SlotFace, (title: string) => string> = {
  folded: (title) => `Unfold ${title}`,
  open: (title) => `Fold ${title}`,
  short: (title) => `Open ${title} in a window`,
  window: (title) => `Put ${title} back in the chain`,
};
const STRIP_GLYPHS: Record<SlotFace, Glyph> = {
  folded: chevronRight,
  open: chevronRight,
  short: maximize,
  window: minimize,
};

/** The keys of a device, on its fold button and on its slot once selected: Left and Right move it, Delete and Backspace remove it. A key pressed on a control inside is the control's. */
function useSlotKeys(value: string, title: string) {
  const { move, order, remove } = useDeviceChain();
  const index = order.indexOf(value);
  const handleKey = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) {
        return;
      }
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (step && move) {
        event.preventDefault();
        move(value, index + step, title);
      } else if (
        (event.key === "Delete" || event.key === "Backspace") &&
        remove
      ) {
        event.preventDefault();
        // Held down, it removes one device, not the chain.
        if (!event.repeat) {
          remove(value, title);
        }
      }
    },
    [index, move, remove, title, value]
  );
  const keys = [move && "ArrowLeft ArrowRight", remove && "Delete"]
    .filter(Boolean)
    .join(" ");
  return { handleKey, keys: keys || undefined };
}

/**
 * The slot's fold button, and the device's stop for the keyboard: Left and
 * Right move it, Delete removes it. Dragging the title bar moves it too, a
 * press on it selects it for the same keys, and a right-click offers the same
 * commands.
 */
function SlotFold() {
  const { face, title, toggleFold, value } = useSlot();
  const { handleKey, keys } = useSlotKeys(value, title);
  // On the strip, the whole of it is what is pressed: this only says so, and is how the keyboard opens the device.
  if (face !== "open") {
    return (
      <button
        aria-expanded={false}
        aria-keyshortcuts={keys}
        aria-label={STRIP_SAYS[face](title)}
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-device-key={value}
        data-part="device-chain-slot-fold"
        onClick={toggleFold}
        onKeyDown={handleKey}
        type="button"
      >
        <GlyphIcon
          aria-hidden="true"
          className="size-3.5"
          glyph={STRIP_GLYPHS[face]}
        />
      </button>
    );
  }
  return (
    <Button
      aria-expanded
      aria-keyshortcuts={keys}
      aria-label={STRIP_SAYS.open(title)}
      data-device-key={value}
      data-part="device-chain-slot-fold"
      onClick={toggleFold}
      onKeyDown={handleKey}
      size="icon-xs"
      variant="ghost"
    >
      <GlyphIcon
        aria-hidden="true"
        className="rotate-180"
        glyph={chevronRight}
      />
    </Button>
  );
}

/** In the device's window, the button that puts it back in the chain; the arrow keys on it move the window. */
function SlotDock() {
  const { title, toggleFold } = useSlot();
  return (
    <Button
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
      aria-label={STRIP_SAYS.window(title)}
      data-part="device-chain-slot-dock"
      onClick={toggleFold}
      size="icon-xs"
      variant="ghost"
    >
      <GlyphIcon aria-hidden="true" glyph={minimize} />
    </Button>
  );
}

/**
 * The slot's fold button, which the keyboard also moves and removes the device
 * with, for the end of the device's own header: the `children` of a panel go
 * there. Where a device can go in its own window, the button that puts it
 * there is before it; in the window, the one that puts it back.
 */
function DeviceChainSlotControls({
  className,
  ...props
}: ComponentProps<"div">) {
  const { detach, face, title } = useSlot();
  return (
    <div
      className={cn("flex items-center", className)}
      data-slot="device-chain-slot-controls"
      {...props}
    >
      {detach && face === "open" ? (
        <Button
          aria-label={STRIP_SAYS.short(title)}
          data-part="device-chain-slot-detach"
          onClick={detach}
          size="icon-xs"
          variant="ghost"
        >
          <GlyphIcon aria-hidden="true" glyph={maximize} />
        </Button>
      ) : null}
      {face === "window" ? <SlotDock /> : <SlotFold />}
    </div>
  );
}

/** The commands of a slot on a right-click, beside the keys that do them on its fold button. */
function SlotMenu() {
  const { move, order, remove } = useDeviceChain();
  const { detach, face, index, title, toggleFold, value } = useSlot();
  const moveBack = useCallback(
    () => move?.(value, index - 1, title),
    [index, move, title, value]
  );
  const moveOn = useCallback(
    () => move?.(value, index + 1, title),
    [index, move, title, value]
  );
  const removeIt = useCallback(
    () => remove?.(value, title),
    [remove, title, value]
  );
  return (
    <ContextMenuContent className="w-auto min-w-40">
      {move ? (
        <>
          <ContextMenuItem disabled={index <= 0} onSelect={moveBack}>
            Move left
            <ContextMenuShortcut>←</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem
            disabled={index === order.length - 1}
            onSelect={moveOn}
          >
            Move right
            <ContextMenuShortcut>→</ContextMenuShortcut>
          </ContextMenuItem>
        </>
      ) : null}
      {detach ? (
        <ContextMenuItem onSelect={face === "window" ? toggleFold : detach}>
          {face === "window" ? "Put back in the chain" : "Open in a window"}
        </ContextMenuItem>
      ) : null}
      {(move || detach) && remove ? <ContextMenuSeparator /> : null}
      {remove ? (
        <ContextMenuItem
          data-agent-confirm={`Removes ${title} from the chain`}
          onSelect={removeIt}
          variant="destructive"
        >
          Remove
          <ContextMenuShortcut>Del</ContextMenuShortcut>
        </ContextMenuItem>
      ) : null}
    </ContextMenuContent>
  );
}

/** What a window opens above the chain by, in px: past the bar over it. */
const ABOVE = 48;

/** Gives the keys to a device's window, once it is drawn. */
function focusWindow(id: string) {
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(
        `${DEVICE_WINDOW}[data-device="${CSS.escape(id)}"] [data-part="device-chain-slot-dock"]`
      )
      ?.focus({ preventScroll: true })
  );
}

/** The commands of a slot on a right-click, around the slot, where it has any. */
function SlotCommands({ children, ...props }: ComponentProps<"div">) {
  const { move, remove } = useDeviceChain();
  const { detach } = useSlot();
  return move || remove || detach ? (
    <ContextMenu>
      <ContextMenuTrigger render={<div {...props} />}>
        {children}
      </ContextMenuTrigger>
      <SlotMenu />
    </ContextMenu>
  ) : (
    <div {...props}>{children}</div>
  );
}

/** A device in its window stays there; one too tall for the chain is its strip, folded or not. */
function faceOf(out: boolean, short: boolean, folded: boolean): SlotFace {
  if (out) {
    return "window";
  }
  if (short) {
    return "short";
  }
  return folded ? "folded" : "open";
}

/**
 * Tells `check` how tall a slot is and how tall the panel in it asks to be, as
 * either changes, before the page is painted: no device shows cut off. A slot
 * that is not drawn, on a view that is not the one shown, tells nothing.
 */
function useFit(
  root: RefObject<HTMLElement | null>,
  measured: boolean,
  check: (height: number, tall: number) => void
) {
  useLayoutEffect(() => {
    const slot = root.current;
    if (!(slot && measured)) {
      return;
    }
    const panel = () => slot.firstElementChild as HTMLElement | null;
    const measure = () => {
      if (slot.clientHeight > 0) {
        check(slot.clientHeight, panel()?.offsetHeight ?? 0);
      }
    };
    measure();
    const sizes = new ResizeObserver(() => flushSync(measure));
    const follow = () => {
      sizes.disconnect();
      for (const element of [slot, panel()]) {
        if (element) {
          sizes.observe(element);
        }
      }
    };
    follow();
    // Its panel comes once it is loaded.
    const panels = new MutationObserver(follow);
    panels.observe(slot, { childList: true });
    return () => {
      sizes.disconnect();
      panels.disconnect();
    };
  }, [check, measured, root]);
}

interface DeviceChainSlotProps extends Omit<ComponentProps<"div">, "title"> {
  /** Whether the device is folded to its strip when it first shows. Use `folded` to control it. @default false */
  defaultFolded?: boolean;
  /** Whether the device is on, for the square of the folded strip. Leave it out for a device that cannot be switched off. */
  enabled?: boolean;
  /** Whether the device is folded to its strip, controlled: to keep it past a reload, say. */
  folded?: boolean;
  /** The device's glyph, under the square of the folded strip, as its title bar has it before its name. */
  glyph?: Glyph;
  /** The square of the folded strip was pressed. */
  onEnabledChange?: (enabled: boolean) => void;
  /** The device was folded or unfolded. */
  onFoldedChange?: (folded: boolean) => void;
  /** The device's name, down the folded strip and in what the controls are called. */
  title: string;
  /** The slot's id, as it is in the chain's `order`. */
  value: string;
}

/**
 * One device of the chain, drawn by its own panel: put `DeviceChainSlotControls`
 * at the end of the panel's header. Drag the device by its title bar: a label
 * follows the pointer, and the device shows dimmed where it would land, the
 * others aside; or press Left or Right on its fold button; Delete removes it,
 * and a right-click gives the same commands. Folded, the slot is a narrow strip with
 * its on and off square at the top, its glyph, the device's name down it, and the same
 * controls at the bottom; a click anywhere else on the strip unfolds it. Open, a click on its title bar, outside its buttons, selects it, outlined, for the same keys, and a double-click folds it.
 * Where the chain has windows, a button of the title bar puts the device in its own, its strip keeping its place in the chain. A device the chain is too short for is
 * its strip too, and opens in its window; one that outgrows the chain as it is edited, a rack given a device, goes there at once.
 */
function DeviceChainSlot({
  children,
  className,
  defaultFolded = false,
  enabled,
  folded: foldedProp,
  glyph,
  onEnabledChange,
  onFoldedChange,
  title,
  value,
  ...props
}: DeviceChainSlotProps) {
  const {
    dragging,
    dropIndex,
    flat,
    order,
    remove,
    scroller,
    startDrag,
    toWindow,
    windows,
  } = useDeviceChain();
  const { handleKey } = useSlotKeys(value, title);
  const [ownFolded, setOwnFolded] = useState(defaultFolded);
  const folded = foldedProp ?? ownFolded;
  const root = useRef<HTMLDivElement>(null);
  // Whether the pointer went anywhere since it was pressed: a drag, or a press that came back to where it began, is not a click.
  const travelled = useRef<boolean>(false);
  const index = order.indexOf(value);

  const place = toWindow ? windows[value] : undefined;
  // How tall the device is, while the chain is too short for it.
  const [needs, setNeeds] = useState<number | null>(null);
  // The last height of the chain the device fit in, or that it was just asked open: too tall for that height, or once asked, it goes in its window.
  const fitted = useRef<number | "asked">(0);
  const face = faceOf(place !== undefined, needs !== null, folded);
  const strip = face !== "open";

  const setFolded = useCallback(
    (next: boolean) => {
      setOwnFolded(next);
      onFoldedChange?.(next);
    },
    [onFoldedChange]
  );
  /** Opens the window over the chain, above the slot; the window keeps itself on the page. */
  const openWindow = useCallback(
    (height: number) => {
      const slot = root.current;
      const row = scroller.current;
      if (slot && row) {
        toWindow?.(value, {
          x: slot.getBoundingClientRect().left,
          y: row.getBoundingClientRect().top - ABOVE - height,
        });
      }
    },
    [scroller, toWindow, value]
  );
  const detach = useCallback(() => {
    const panel = root.current?.firstElementChild as HTMLElement | null;
    openWindow(needs ?? panel?.offsetHeight ?? 0);
    focusWindow(value);
  }, [needs, openWindow, value]);
  const toggleFold = useCallback(() => {
    if (face === "short") {
      detach();
      return;
    }
    if (face === "window") {
      // Drawn in the chain again, it is measured there.
      setNeeds(null);
      toWindow?.(value, null);
    }
    fitted.current = face === "folded" ? "asked" : 0;
    setFolded(face === "open");
    // The button that was pressed is gone with the face it was on: the focus goes to the one that takes its place.
    // A press on the title bar or the strip selected the slot, which stays.
    requestAnimationFrame(() => {
      if (document.activeElement !== root.current) {
        root.current
          ?.querySelector<HTMLElement>('[data-part="device-chain-slot-fold"]')
          ?.focus();
      }
    });
  }, [detach, face, setFolded, toWindow, value]);

  // The device is in the chain whole or not at all: the chain too short for it, its strip is.
  const measured = toWindow !== null && (face === "open" || face === "short");
  const checkFit = useCallback(
    (height: number, tall: number) => {
      if (needs !== null) {
        if (height >= needs) {
          setNeeds(null);
        }
        return;
      }
      // Its panel is loading.
      if (tall === 0) {
        return;
      }
      const { current: last } = fitted;
      if (tall <= height + 1) {
        fitted.current = height;
        return;
      }
      fitted.current = 0;
      if (last !== "asked" && last !== height) {
        setNeeds(tall);
        return;
      }
      openWindow(tall);
      if (last === "asked") {
        focusWindow(value);
      }
    },
    [needs, openWindow, value]
  );
  useFit(root, measured, checkFit);

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const { clientX, clientY } = event;
      travelled.current = false;
      const watch = (pointer: globalThis.PointerEvent) => {
        if (
          Math.hypot(pointer.clientX - clientX, pointer.clientY - clientY) > 3
        ) {
          travelled.current = true;
        }
      };
      window.addEventListener("pointermove", watch, { capture: true });
      window.addEventListener(
        "pointerup",
        () => window.removeEventListener("pointermove", watch, true),
        { capture: true, once: true }
      );
      const target = event.target as Element;
      if (target.closest(HEADER) && !target.closest(CONTROL)) {
        // A device inside a rack moves along its own chain, not the rack along the track's.
        event.stopPropagation();
        startDrag(event, value);
      }
    },
    [startDrag, value]
  );
  /** Whether a click is on the title bar of this device, outside its buttons: not on that of one inside it, nor at the end of a drag. */
  const onBar = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      const target = event.target as Element;
      return (
        !(travelled.current || target.closest(CONTROL)) &&
        (strip ||
          (target.closest('[data-slot="device-header"]') !== null &&
            target.closest(SLOT) === root.current))
      );
    },
    [strip]
  );
  // A click on the strip unfolds the device; on its title bar, it selects it: the slot has the keys.
  const handleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!onBar(event)) {
        return;
      }
      root.current?.focus({ preventScroll: true });
      if (strip) {
        toggleFold();
      }
    },
    [onBar, strip, toggleFold]
  );
  const handleDoubleClick = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (!strip && onBar(event)) {
        toggleFold();
      }
    },
    [onBar, strip, toggleFold]
  );
  const removeIt = useCallback(
    () => remove?.(value, title),
    [remove, title, value]
  );
  const slot = useMemo<SlotContextValue>(
    () => ({
      detach: toWindow && detach,
      face,
      index,
      title,
      toggleFold,
      value,
    }),
    [detach, face, index, title, toWindow, toggleFold, value]
  );
  const placeWindow = useCallback(
    (next: DeviceWindowPlace) => toWindow?.(value, next),
    [toWindow, value]
  );

  const content = strip ? (
    <div
      className="rounded-none [--device-radius:0px] flex h-full w-8 cursor-pointer flex-col items-center gap-1 border bg-card p-1 data-out:text-muted-foreground [&_button:not([aria-pressed])]:rounded-[max(0px,calc(var(--device-radius,0.5rem)-0.375rem))]"
      data-frame=""
      data-out={face === "window" ? "" : undefined}
      data-slot="device-chain-strip"
    >
      {/* The on square is where the title bar has it, and as it has it: folding doesn't move it. */}
      {enabled === undefined ? null : (
        <span className="flex size-6 shrink-0 items-center justify-center">
          <Toggle
            aria-label={`${title} on`}
            className="size-4 min-h-0 min-w-0 rounded-[max(0px,calc(var(--device-radius,0.5rem)-0.5625rem))] p-0 aria-pressed:border-primary aria-pressed:bg-primary"
            onPressedChange={onEnabledChange}
            pressed={enabled}
            size="sm"
            variant="outline"
          />
        </span>
      )}
      {glyph ? (
        <GlyphIcon
          aria-hidden="true"
          className="size-4 shrink-0"
          glyph={glyph}
        />
      ) : null}
      <span
        className="min-h-0 flex-1 rotate-180 truncate py-1 font-medium text-xs [writing-mode:vertical-rl]"
        title={title}
      >
        {title}
      </span>
      <SlotFold />
    </div>
  ) : (
    children
  );

  const rootProps = {
    "aria-label": title,
    className: cn(
      "relative flex shrink-0 flex-col",
      // Selected.
      "focus:outline-2 focus:outline-primary focus:outline-solid focus:-outline-offset-2",
      // The line a device would land on, in the middle of the gap before this slot; or after the last, for the end of the chain.
      // Flat, the first slot starts at the chain's edge: its line stands inside, clear of the ring of a chain marked.
      "before:absolute before:inset-y-0 before:z-10 before:hidden before:w-1 before:rounded-full before:bg-primary data-drop:before:block",
      "after:absolute after:inset-y-0 after:z-10 after:hidden after:w-1 after:rounded-full after:bg-primary data-drop-end:after:block",
      // Flat, the device's card gives way to the surface, and a hairline ends it, however deep its frame sits (a panel
      // may wrap it, a rack holds more). It fills the chain's height, and keeps its own in a chain too short for it.
      flat
        ? "border-e before:inset-s-[-2px] first:before:inset-s-1 after:inset-e-[-2px] *:h-auto *:min-h-full *:shrink-0 **:data-frame:rounded-none **:data-frame:border-0 **:data-frame:bg-transparent **:data-[slot=rack-chain]:rounded-none"
        : "before:inset-s-[-6px] after:inset-e-[-6px]",
      className,
      // Folded, it is as wide as its strip, whatever width the host gives the panel.
      strip && "w-auto"
    ),
    "data-dragging": dragging === value ? "" : undefined,
    "data-drop": dropIndex === index ? "" : undefined,
    "data-drop-end":
      dropIndex === order.length && index === order.length - 1 ? "" : undefined,
    "data-folded": strip ? "" : undefined,
    "data-slot": "device-chain-slot",
    onClick: handleClick,
    onDoubleClick: handleDoubleClick,
    onKeyDown: handleKey,
    onPointerDown: handlePointerDown,
    ref: root,
    role: "group",
    tabIndex: -1,
    ...props,
  };

  return (
    <SlotContext value={slot}>
      <SlotCommands {...rootProps}>{content}</SlotCommands>
      {place ? (
        <DeviceWindow
          className={className}
          id={value}
          onPlaceChange={placeWindow}
          onRemove={removeIt}
          place={place}
          title={title}
        >
          {children}
        </DeviceWindow>
      ) : null}
    </SlotContext>
  );
}

/**
 * The end of the chain: where a device dragged from a library is dropped, and
 * a button that opens the library, such as `DeviceBrowser`, through `onClick`.
 * Its children replace the words.
 */
function DeviceChainAdd({
  children,
  className,
  ...props
}: ComponentProps<"button">) {
  const { dropIndex, order } = useDeviceChain();
  return (
    <button
      className={cn(
        "rounded-none [--device-radius:0px] flex w-36 shrink-0 flex-col items-center justify-center gap-1 border border-dashed px-3 text-center text-muted-foreground text-xs transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-over:border-primary data-over:bg-primary/10",
        className
      )}
      data-over={dropIndex === order.length ? "" : undefined}
      data-part="device-chain-add"
      type="button"
      {...props}
    >
      {children ?? (
        <>
          <span className="font-medium">Add a device</span>
          <span>Drop one here, or open the library</span>
        </>
      )}
    </button>
  );
}

export type { DeviceWindowPlace };
export {
  DeviceChain,
  DeviceChainAdd,
  DeviceChainSlot,
  DeviceChainSlotControls,
};
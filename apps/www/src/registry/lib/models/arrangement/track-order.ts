import {
  createReorder,
  definePrimitive,
  type ReorderDraft,
} from "@ui-sdk/core";
import { screenScale } from "@/registry/primitives/timeline/edge-scroll";
import { laned, type Tracks, tracksFoldedIn } from "../tracks";
import { withTheirs } from "../tracks/groups";
import { watchRows } from "./gestures";
import { make } from "./menu-parts";

/** How a row slides to its place, and a header lands in its own. */
const SLIDE: KeyframeAnimationOptions = {
  duration: 160,
  easing: "cubic-bezier(0.2, 0, 0, 1)",
};

/** What a drag holds until it ends: the header dragged, where it was, its copy under the pointer, and how to give the view back. */
interface Held {
  box: DOMRect;
  copy?: HTMLElement;
  header: HTMLElement;
  release: () => void;
}

/**
 * Where a drag of a header is: none; held, the rows drawn in the order a drop
 * there would give; or dropped, the rows still drawn in the order dropped until
 * a view has drawn it, then none again.
 */
type Drag =
  | { phase: "idle" }
  | { held: Held; phase: "held" }
  | { phase: "dropped" };

/**
 * The tracks put in another order by a drag of a header, over ui-sdk's
 * reorder: a copy of the header follows the pointer, the view scrolls near its
 * top and its bottom, and the rows show the order the drop would give, the ones
 * that go dim (`data-moving`) and the others sliding aside. The tracks selected
 * go together when the one pressed is among them. Escape puts them back; a drop
 * is one `move`, then `dropped` is told which was held. It goes straight in the
 * DOM: a view draws nothing until the drop. A group takes its tracks along, and
 * a track let go among a group's joins it. `press` starts one, from a header's
 * `pointerdown`.
 */
export function bindTrackOrder(
  root: HTMLElement,
  tracks: Tracks,
  dropped: (track: string) => void
) {
  /** The tracks drawn: those of a folded group are not, and go with it. */
  const idsNow = () => {
    const away = tracksFoldedIn(tracks.get());
    return laned(tracks.get())
      .filter((track) => !away.has(track.id))
      .map((track) => track.id);
  };
  const { api, destroy } = definePrimitive({
    api: (context) => ({
      ...createReorder(context, {
        draft: "moving",
        group: (id) => {
          const chosen = tracks.selected();
          const drawn = idsNow();
          // A group's tracks go with it.
          return withTheirs(
            tracks.get(),
            chosen.includes(id) ? chosen : [id]
          ).filter((each) => drawn.includes(each));
        },
        key: "value",
        label: (id) => tracks.trackOf(id)?.name,
        preview: true,
        set: (value, { event }) => {
          const { key, keys } = context.store.get().moving as ReorderDraft;
          // Before the track drawn next, the tracks no view draws counted too.
          const list = tracks.get();
          const moving = withTheirs(list, keys);
          const next =
            value[value.findLastIndex((id) => keys.includes(id)) + 1];
          const rest = list.filter((track) => !moving.includes(track.id));
          const place =
            next === undefined
              ? rest.length + 1
              : rest.findIndex((track) => track.id === next) + 1;
          const source = (event as PointerEvent | undefined)?.pointerType;
          const { ok } = tracks.move(keys, place, { reason: "drag", source });
          dropped(key);
          return ok;
        },
        slot: "header",
      }),
      store: context.store,
    }),
    name: "track-order",
    slots: (slot) => ({ header: slot({}) }),
    state: (): { moving: ReorderDraft | null; value: string[] } => ({
      moving: null,
      value: idsNow(),
    }),
  })({ id: "track-order" });
  const { store } = api;

  /** The tracks' rows: a take lane's row goes where its track's goes. */
  const rowsNow = () =>
    [...root.querySelectorAll<HTMLElement>("[data-track]")].flatMap((lane) => {
      const id = lane.getAttribute("data-track");
      const row = lane.parentElement;
      const header = row?.firstElementChild;
      return id &&
        row &&
        header instanceof HTMLElement &&
        !row.hasAttribute("data-take-of") &&
        !row.hasAttribute("data-automation-of")
        ? [{ header, id, row }]
        : [];
    });
  /** The take lanes' rows, each with its track's id. */
  const takeRowsNow = () =>
    [
      ...root.querySelectorAll<HTMLElement>(
        "[data-take-of], [data-automation-of]"
      ),
    ].map((row) => ({
      row,
      track:
        row.getAttribute("data-take-of") ??
        row.getAttribute("data-automation-of") ??
        "",
    }));

  /** The headers the drag goes through, each with how to let it go once its row is gone. */
  const joined = new Map<HTMLElement, () => void>();
  const join = () => {
    const rows = rowsNow();
    for (const [header, leave] of joined) {
      if (!rows.some((each) => each.header === header)) {
        leave();
        joined.delete(header);
      }
    }
    for (const { header, id } of rows) {
      if (!joined.has(header)) {
        joined.set(header, api.bind(header, { key: id, props: {} }));
      }
    }
  };

  let drag: Drag = { phase: "idle" };
  let slides: Animation[] = [];
  const still = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Puts the rows in the order there is, over the page's own. Says whether they are drawn in another order than the page's. */
  const arrange = () => {
    const { moving } = store.get();
    const ids = api.order(store.get());
    const rows = rowsNow();
    const arranged = rows.some(({ id }, index) => ids[index] !== id);
    // A take lane's row has its track's place: the same order keeps it under its track, as the page has it.
    for (const { id, row } of [
      ...rows,
      ...takeRowsNow().map((take) => ({ id: take.track, row: take.row })),
    ]) {
      row.style.order = arranged ? String(ids.indexOf(id) + 1) : "";
      row.toggleAttribute("data-moving", moving?.keys.includes(id) === true);
    }
    // What is under the tracks, and their take lanes, stays under them.
    let under = [...root.querySelectorAll("[data-track]")].at(-1)?.parentElement
      ?.nextElementSibling;
    while (under instanceof HTMLElement) {
      under.style.order = arranged ? String(ids.length + 1) : "";
      under = under.nextElementSibling;
    }
    return arranged;
  };

  /** The same, each row going to its place from where it is seen. */
  const slide = () => {
    const rows = [
      ...rowsNow().map(({ row }) => row),
      ...takeRowsNow().map(({ row }) => row),
    ];
    const before = rows.map((row) => row.getBoundingClientRect().top);
    for (const each of slides) {
      each.finish();
    }
    const arranged = arrange();
    const scale = screenScale(root);
    slides = rows.flatMap((row, index) => {
      const by =
        ((before[index] as number) - row.getBoundingClientRect().top) / scale;
      return Math.abs(by) < 1 || still()
        ? []
        : [row.animate({ translate: [`0 ${by}px`, "0 0"] }, SLIDE)];
    });
    return arranged;
  };

  const lift = (id: string) => {
    const pressed = rowsNow().find((each) => each.id === id);
    const view = pressed?.row.parentElement;
    if (!(pressed && view)) {
      return;
    }
    const { overflowAnchor, overflowX } = view.style;
    // A header is at the side of the view, which would scroll the time; and the view keeps its place as the rows move.
    Object.assign(view.style, { overflowAnchor: "none", overflowX: "hidden" });
    document.documentElement.style.cursor = "grabbing";
    const own: Held = {
      box: pressed.header.getBoundingClientRect(),
      header: pressed.header,
      release: () => {
        Object.assign(view.style, { overflowAnchor, overflowX });
        document.documentElement.style.cursor = "";
      },
    };
    drag = { held: own, phase: "held" };
    // The copy is made a moment after the drag has begun, at the end of the page: in the arrangement, it is laid out as the header is, by its width.
    queueMicrotask(() => {
      const copy = document.querySelector<HTMLElement>("[data-drag-preview]");
      if (!copy) {
        return;
      }
      own.copy = copy;
      root.appendChild(copy);
      copy.showPopover?.();
      const count = copy.getAttribute("data-drag-count");
      if (count) {
        copy.appendChild(
          make(
            "span",
            "absolute -end-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-primary-foreground text-xs tabular-nums",
            [count]
          )
        );
      }
    });
  };

  /** The copy let go is the header itself, which goes from there to its place. */
  const land = ({ box, copy, header, release }: Held) => {
    release();
    if (!copy || still()) {
      return;
    }
    const [x = 0, y = 0] = copy.style.translate
      .split(" ")
      .map((by) => Number.parseFloat(by) || 0);
    const to = header.getBoundingClientRect();
    const scale = screenScale(root);
    const from = `${(box.left + x - to.left) / scale}px ${(box.top + y - to.top) / scale}px`;
    header.animate({ translate: [from, "0 0"] }, SLIDE);
    // Over the other rows, and dim no more, its lane alone coming back.
    header.parentElement?.animate({ opacity: [1, 1], zIndex: [30, 30] }, SLIDE);
    header.nextElementSibling?.animate({ opacity: [0.3, 1] }, SLIDE);
  };

  const stops = [
    store.subscribe(() => {
      const { moving } = store.get();
      if (moving && drag.phase !== "held") {
        lift(moving.key);
      }
      if (drag.phase !== "held") {
        return;
      }
      const arranged = slide();
      if (!moving) {
        land(drag.held);
        drag = arranged ? { phase: "dropped" } : { phase: "idle" };
      }
    }),
    tracks.subscribe(() => {
      const ids = idsNow();
      if (ids.join() !== store.get().value.join()) {
        store.set({ value: ids });
      }
    }),
    // A view has drawn the tracks in their new order, or a new one while a drag goes on.
    watchRows(root, () => {
      if (drag.phase === "held") {
        join();
      }
      if (drag.phase !== "idle") {
        const arranged = arrange();
        if (drag.phase === "dropped" && !arranged) {
          drag = { phase: "idle" };
        }
      }
    }),
  ];

  return {
    press: (event: PointerEvent, id: string) => {
      join();
      api.pointerdown(event, id);
    },
    stop: () => {
      api.cancel();
      for (const stop of [...stops, ...joined.values()]) {
        stop();
      }
      destroy();
    },
  };
}

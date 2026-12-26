---
title: Measure at the press, then only write
impact: MEDIUM
impactDescription: no layout forced in the middle of a drag
tags: drag, pointer, layout, getBoundingClientRect
---

## Measure at the press, then only write

A control of your own beside the Audio UI ones (a splitter, a crossfader, a custom handle) follows the pointer on every frame. A box read after a style was written makes the browser lay the page out on the spot, in every move, and the drag falls behind the hand. Read the box once at the press, before anything is written, and let the moves only write. When a primitive does the job (`knob`, `fader`, `xypad`, a `plot` handle), use it: it already does this.

**Incorrect (each move writes, then reads):**

```tsx
const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
  handle.current.style.transform = `translateX(${x}px)`;
  const box = track.current.getBoundingClientRect(); // the page is laid out here, every move
  setX(event.clientX - box.left);
};
```

**Correct (the press reads, a move writes once a frame):**

```tsx
const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
  const { left, width } = track.current.getBoundingClientRect();
  event.currentTarget.setPointerCapture(event.pointerId);
  drag.current = { frame: 0, left, width };
};

const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
  const held = drag.current;
  if (!held) {
    return;
  }
  const x = Math.min(held.width, Math.max(0, event.clientX - held.left));
  cancelAnimationFrame(held.frame);
  held.frame = requestAnimationFrame(() => {
    handle.current.style.transform = `translateX(${x}px)`;
    mix.set(x / held.width); // a source, read by what draws it
  });
};
```

Commit to state once, when the pointer lifts.

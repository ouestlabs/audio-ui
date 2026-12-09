---
title: Sound on change, persistence on commit
impact: HIGH
impactDescription: one write per gesture instead of hundreds
tags: events, onValueCommit, persistence
---

## Sound on change, persistence on commit

`onValueChange` fires on every step of a drag, wheel tick and key press. `onValueCommit` fires once when the gesture ends. Writing to storage, undo history or the network on change turns one drag into hundreds of writes.

**Incorrect:**

```tsx
<Knob
  onValueChange={(v) => {
    setCutoff(v);
    history.push({ cutoff: v });      // hundreds of undo steps per drag
    fetch("/api/preset", { method: "PATCH", body: JSON.stringify({ cutoff: v }) });
  }}
  value={cutoff}
/>
```

**Correct:**

```tsx
<Knob
  onValueChange={(v) => {
    setCutoff(v);
    filter.frequency.setTargetAtTime(v, ctx.currentTime, 0.01);
  }}
  onValueCommit={(v) => {
    history.push({ cutoff: v });
    savePreset({ cutoff: v });
  }}
  value={cutoff}
/>
```

A drag commits once, on release. A key held commits once, as it is let go, and a run of wheel steps once, 300 ms after the last (`eventDetails.reason` is `"keyboard"`, `"wheel"`); a reset and a typed value are each a whole interaction. When the write is expensive (a network request), also coalesce the commits of gestures that follow each other:

```tsx
const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

<Knob
  onValueCommit={(v) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => savePreset({ cutoff: v }), 300); // once, after a burst of gestures
  }}
/>
```

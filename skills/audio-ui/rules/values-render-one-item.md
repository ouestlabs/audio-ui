---
title: A drag renders the item it moves
impact: HIGH
impactDescription: a drag stays smooth however many clips, notes or tracks there are
tags: list, memo, re-render, drag, selection
---

## A drag renders the item it moves

A drag reports a change on every frame. When the list is written in one component, each of these changes renders every clip and every channel of it, and the drag stutters once a project has a few dozen. Give each item a memoized component, pass it only what is its own, and keep the items that did not change the same objects.

**Incorrect (every clip is a new object, and renders, for each move of one):**

```tsx
function Lane({ clips, selection, setClips }: LaneProps) {
  return clips.map((clip) => (
    <TimelineClip
      key={clip.id}
      onValueChange={(value) =>
        setClips(
          clips.map((one) => ({
            ...one,
            value: one.id === clip.id ? value : one.value,
          }))
        )
      }
      selected={selection.includes(clip.id)}
      value={clip.value}
    >
      <TimelineClipHeader>{clip.name}</TimelineClipHeader>
    </TimelineClip>
  ));
}
```

**Correct (the clip that moves is the only one that changed):**

```tsx
import { memo, useCallback } from "react";
import { TimelineClip, TimelineClipHeader } from "@/components/audio-ui/timeline";

const LaneClip = memo(function LaneClip({ clip, onMove, selected }: LaneClipProps) {
  return (
    <TimelineClip
      onValueChange={(value) => onMove(clip.id, value)}
      selected={selected}
      value={clip.value}
    >
      <TimelineClipHeader>{clip.name}</TimelineClipHeader>
    </TimelineClip>
  );
});

function Lane({ clips, selection, setClips }: LaneProps) {
  const move = useCallback(
    (id: string, value: Clip["value"]) =>
      setClips((all) => all.map((one) => (one.id === id ? { ...one, value } : one))),
    [setClips]
  );
  return clips.map((clip) => (
    <LaneClip clip={clip} key={clip.id} onMove={move} selected={selection.includes(clip.id)} />
  ));
}
```

Pass `selected`, not `selection`: a list given to every item renders them all when one is selected. The registry's `arrangement` and the models of `lib/models` already work this way.

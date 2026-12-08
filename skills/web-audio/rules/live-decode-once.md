---
title: "Waveform samples: decode once"
impact: HIGH
impactDescription: no audio decoding on render
tags: waveform, channels, decode
---

## Waveform samples: decode once

Decoding an audio file is expensive. Do it once per file and pass the channels as a plain prop: the waveform reads its samples once, and a zoom or a scroll only moves what its painter shows.

**Incorrect:**

```tsx
function Track({ file }: { file: ArrayBuffer }) {
  const channels = decode(file); // on every render
  return <Waveform.Root channels={channels} paint={paint} />;
}
```

**Correct:**

```ts
// npx shadcn@latest add @audio-ui/engine-files, then: import { decodeAudioChannels } from "@/lib/engine/files"
const channels = await decodeAudioChannels(ctx, await file.arrayBuffer()); // once, at load
```

Keep the same array until the sound changes: a new array is new samples, sent to the GPU again.

The primitive takes the result as `channels` on `Waveform.Root`, and its `paint` draws it on `Waveform.Wave`: `createWaveformPaint()` from `@/lib/webgl/editor`, with the engine's `createSpectralStretches` and `weighedLeaves` to colour and weigh it. The wave takes the part's CSS `color`. Markup and CSS: the design skill's `directions.md`.

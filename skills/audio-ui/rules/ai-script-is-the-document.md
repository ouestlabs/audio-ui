---
title: An audio editor's edits are steps of its script
impact: MEDIUM
impactDescription: one undo, one save, and an agent that edits what a person reads
tags: ai, audio-editor, script, undo, agent
---

## An audio editor's edits are steps of its script

In an audio editor made of `audio-editor-sound`, the script of audio.js is all there is of the sound's edits: the waveform, the list of edits, the code and an agent each write it, and the sound is what it makes. A list of edits kept beside it, the model's own record of what it did, drifts from it: undo takes back one and not the other, Save writes what the script says, and what the agent changed is not what a person reads in the code.

**Incorrect (the model's edits kept apart from the script):**

```ts
const [done, setDone] = useState<{ op: string; args: unknown[] }[]>([]);

const applyTool = (call: { op: string; args: unknown[] }) => {
  setDone((edits) => [...edits, call]); // a second history, out of the script's
  render(done); // a sound the script, the code and undo never heard of
};
```

**Correct (the model acts on the script, one step of undo each):**

```ts
import { createSound } from "@/lib/audio-editor-sound";
import { pageAgent } from "@/lib/models/agent";
import { webAudio } from "@/lib/web-audio";

const sound = createSound({
  context: () => webAudio.getContext(),
  script: "audio('take.wav')",
  sources: () => ({ "take.wav": take }),
});
const agent = pageAgent();
agent.register(sound.document); // "Script": its text and each sound's steps, read as a person reads the code

await agent.act({ steps: [{ action: "add", args: ["highpass(80)"], ref: "Script" }] });
await agent.act({ steps: [{ action: "set", args: [0, 0, 120], ref: "Script" }] }); // .highpass(120), in place
sound.document.history.undoSource("agent"); // what the agent did, taken back alone
```

`agent.snapshot()` gives the model the script as it stands: its text, the sound edited, each step's call, whether it is on and its group. Its other actions are `write`, `remove`, `turnOff` and `turnOn` (a step commented out where it stands, still in the chain), `move`, `group`, `ungroup`, `rename` and `edit` (another sound, a `const` each); `show` hears the sound up to a step (-1 for the sound alone, `null` for all of it), read back as `shown`, no step of undo, and what is added then goes after it. The page makes the sound again from the first step that changed, so an agent's change is heard as soon as a typed one.

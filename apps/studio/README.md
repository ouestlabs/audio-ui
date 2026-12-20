# audio/ui studio

Each audio/ui component on a bench, for a person and for an AI agent: its settings, what an agent sees of it (`snapshot()`), what it can do (`act()`, `query()`), the journal of every change, and the code to copy. The shell started from [ui-lab](https://github.com/lucien-loua/ui-lab) and is built on shadcn's components; the experiments are audio/ui's. A TanStack Start app on ui-sdk `0.1.0-beta.23`.

```sh
bun run dev        # http://localhost:3100
bun test           # the shell's tests and every experiment's
bun run typecheck
bun run registry:local knob fader   # installs items from this checkout's registry
bun run ui:sync    # writes components/ui from shadcn's ui-sdk base
```

## Folders

| Folder                       | Holds                                                                                          |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/lab/elements/`          | The shell, which assembles the zones, the header, and the not-found and error pages            |
| `src/lab/elements/bench/`    | The component under test, and the agent's question over it                                     |
| `src/lab/elements/console/`  | The bottom panel: `act()` and `query()` with their history, and the journal                    |
| `src/lab/elements/explorer/` | The left sidebar: the experiments                                                              |
| `src/lab/elements/inspector/`| The right sidebar: settings, snapshot and code                                                 |
| `src/lab/agent/`             | The bridge (`createAgent`), its permissions and what it reports                                |
| `src/lab/lib/`               | `wait`, the settings every experiment has, the width's limits, what stays usable under a modal |
| `src/lab/experiments/`       | One folder per component                                                                       |
| `src/components/ui/`         | shadcn's components for the ui-sdk base, in the Nova style, as `bun run ui:sync` writes them   |
| `src/components/audio-ui/`   | What the registry installs: the components on the bench                                        |
| `src/models/`                | The models, proven here before the registry ([ADR 0002](../../docs/adr/0002-models-spaces-gestures.md)): Parameter, Trigger, Transport, Sequence, Signal (a folder each, with its test), the history, one agent for models and page, the React and custom element bindings |

`components/ui` holds only shadcn's components, the ones the studio imports, never edited: `bun run ui:sync` writes them again and drops those nothing imports. A ui-sdk part shadcn does not publish is imported from `@ui-sdk/react/<name>` itself, and the studio's own look over one, such as the segmented control and the number input of its Vue and web views, lives in `src/lab/look/`. `registry:local` puts the studio's ui-sdk versions back after an install, and drops the ui components nothing imports.

`src/lab/context.tsx` holds the lab's state. `LabProvider` is the only place that knows where it comes from (the link, the bridge); every part reads `state`, `actions` and `meta` with `useLab()`.

## Where state lives

| State                                                        | Place                           | Why                              |
| ------------------------------------------------------------ | ------------------------------- | -------------------------------- |
| What someone else should see: settings, width, tabs, policy  | The link (`lab/lib/search.ts`)  | Survives a reload, can be shared |
| What a person prefers: theme, panel sizes                    | Storage or a cookie             | Theirs, on every page            |
| What a person did: past runs                                 | `localStorage`, per experiment  | Too long for a link              |
| What is happening now: a run, a question, the journal        | Memory, in one explicit machine | Means nothing after a reload     |

| In the link | Values                                | On the way to another component |
| ----------- | ------------------------------------- | ------------------------------- |
| `on`        | Control keys, separated by commas     | Dropped                         |
| `width`     | 120 to 960                            | Dropped                         |
| `tab`       | `settings` (default), `agent`, `code` | Kept                            |
| `panel`     | `console` (default), `journal`        | Kept                            |
| `mode`      | `act` (default), `query`              | Kept                            |
| `policy`    | `allow` (default), `ask`, `refuse`    | Kept                            |

A default is left out of the link, and an unknown value reads as the default.

## Add an experiment

1. Install the component: `bun run registry:local <name>` (run `bun run registry:build` in `apps/www` first).
2. Create `src/lab/experiments/<id>/` with:
   - `<id>.bench.tsx`: the component in the middle of the page, as an app would use it. Call `onChange(details)` from its change callback, and put `confirm` on the one control the agent changes (`data-agent-confirm`).
   - `<id>.code.ts`: a function of the settings that returns the component as an app would write it.
   - `index.tsx`: the `Experiment` (`lab/types`): its `controls`, which arrive as `settings` and each take an `icon` (a glyph of `@audio-ui/icons`) and a one-line `description`; its `examples` for the console, with `steps` for `act()` or `query` for `query()`, and the `settings` each needs; its `notes`, what its tests verify; its `browserNotes`, what was checked by hand in a browser.
   - `<id>.test.tsx`: what an agent sees and does, what a person does, and the code. `experiments/parameter/parameter.test.tsx` is the model.
3. Add it to `src/lab/experiments/index.ts`, and the words people use for it to `lib/site/keywords.ts`. `test/bench-settings.test.tsx` fails on a folder that isn't listed.

Probe what the agent does first, with a test you delete afterwards: unknown values, a wrong type, disabled, a change the app cancels. Write in the notes only what a test verifies.

The agent sees only the bench. Mark anything else on the page with `data-agent-hidden`.

The lab's agent (`lab/agent/bridge.ts`) is `createModelAgent` over ui-sdk's bridge: a bench registers its models with `getAgent().register(model)`, and a step that names one runs on it, shown or not; every other step goes to the page.

## Frame rate

The header shows the page's frame rate, read every half second off its animation frames (`lab/lib/frame-rate.ts`): green while every frame is drawn, amber as frames drop, red under half of them. Its popover gives the slowest frame, the frames dropped and the screen's rate, and the agent reads the same under Studio (`frameRate`). It counts only while the header follows it, and writes its figures straight into the page, so it renders nothing. The header shows its badges while it has room: the frame rate first, then WebMCP.

## Shortcuts

`mod` is ⌘ on Apple platforms and Ctrl elsewhere. A key without `mod` does nothing while someone types in a field, or in an open list or menu.

| Keys        | Does                      |
| ----------- | ------------------------- |
| `mod+k`     | Opens the component list  |
| `mod+b`     | Toggles the left sidebar  |
| `o`         | Toggles the right sidebar |
| `mod+j`     | Toggles the bottom panel  |
| `mod+enter` | Runs the console input    |
| `d`         | Toggles the theme         |
| `shift+r`   | Turns every setting off   |

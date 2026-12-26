# Setup

## Registry (shadcn)

`@audio-ui` is in shadcn's registry directory: there is no namespace to add to `components.json`. Run `npx shadcn@latest add @audio-ui/knob`. Requires React 19 and Tailwind CSS v4.

The registry is built on the ui-sdk base: the `style` of `components.json` is `ui-sdk-<look>`, such as `ui-sdk-nova` (eight looks). The ui components an item uses (button, select, menus, dialog) come from shadcn over that base. A project on another base installs none of the items: a new project is `npx shadcn@latest init --base ui-sdk`. `@import "@ui-sdk/core/layer.css"` goes at the top of the global stylesheet, after `@layer ui-sdk;` and before Tailwind's import.

## The engine

The audio logic (devices, musical time, analysis, pitch, MIDI, files, playback) is the engine, one registry item per module, installed to `lib/engine/<module>/` and imported from there: `npx shadcn@latest add @audio-ui/engine-time`, then `import { syncedSeconds } from "@/lib/engine/time"`. A component that needs a module installs it with itself. In a Next.js project, `engine-sound`, which the audio editor installs, takes a line of `next.config.ts`: [Next.js](https://www.audio-ui.dev/docs/engine/sound#nextjs).

## Headless primitives only

The same registry installs the primitive of your framework alone, with no styles, one item per primitive and framework:

```bash
npx shadcn@latest add @audio-ui/knob-react
```

The suffix is the framework: `-react`, `-vue`, `-svelte` or `-web` (in Vue, Svelte and the web, `npx @audio-ui/cli add knob --headless` writes them; by hand, copy each entry of `files` from the item's URL, `https://www.audio-ui.dev/r/styles/ui-sdk-nova/knob-vue.json`, under `components/audio-ui/`). The primitives are unstyled: `Knob`, `Fader`, `XYPad`, `Envelope`, `Meter`, `Plot`, `Waveform`, `Timeline`, `Sequencer`, `Piano`, `PianoRoll`, `Pad` and `Transport`. Each is one file written on the UI SDK kernel (`knob/core.ts`), with the files it reads beside it, copied into your project with its adapter: nothing of ours comes from npm, and the only packages are the kernel's.

## Another framework

Vue, Svelte and the web have the same primitives, as items of the registry (`knob-vue`, `knob-svelte`, `knob-web`), copied by hand as above. A framework with no adapter (Solid, Angular, Lit) uses the web adapter: its custom elements (`audio-ui-knob`…) work in any page, registered once the file is imported.

## MCP server

Audio UI runs a remote MCP server (Streamable HTTP, no auth): `https://www.audio-ui.dev/mcp`. Tools: `search_docs`, `list_components`, `get_component_docs`, `search_catalog`.

- Claude Code: `claude mcp add --transport http audio-ui https://www.audio-ui.dev/mcp`
- Cursor, VS Code and others: add a server of type `http` with that URL.

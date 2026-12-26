# @audio-ui/cli

## 0.4.1

### Patch Changes

- 754623d: The CLI writes the library's name as Audio UI in its help, its README and the style sheet it creates.

## 0.4.0

### Minor Changes

- 570f757: In a plain web project, `add` writes the styled custom element (`<name>/element.ts`) over the headless one, for every primitive that has one: an element written with no parts gets the React element's anatomy, and every part its classes. `--headless` still writes the headless custom elements alone.
  
  `add` also writes `lib/utils.ts` (`cn`) in Vue, Svelte and plain web projects that have none, as it does in React: their styled elements wear the React element's classes.

## 0.3.0

### Minor Changes

- 3b60a9c: Adding the plot or the waveform outside React writes its sheet with its adapter: their parts are drawn by plain CSS, with no component of their own. `--headless` still leaves the sheet out.

## 0.2.0

### Minor Changes

- a25260c: `add skin-hardware` and `add skin-neu` write the skin's plain sheet, `css/skin-<name>.css`, in every framework, React included, and import it last in `css/index.css`. A sheet added later still goes before the skins, so a skin always draws over the elements.

## 0.1.0

### Minor Changes

- 01cde07: The CLI, `npx @audio-ui/cli add <name>` (the command `audio-ui` once installed): copies a component into a React, Vue, Svelte or plain web project, with its primitive, its adapter for the project's framework and, outside React, the sheet it is drawn by. It finds the framework, the import alias and the package manager, keeps them in `audio-ui.json`, installs the packages the files import, and never replaces a file the project changed without `--overwrite`.

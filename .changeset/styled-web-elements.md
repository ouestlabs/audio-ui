---
"@audio-ui/cli": minor
---

In a plain web project, `add` writes the styled custom element (`<name>/element.ts`) over the headless one, for every primitive that has one: an element written with no parts gets the React element's anatomy, and every part its classes. `--headless` still writes the headless custom elements alone.

`add` also writes `lib/utils.ts` (`cn`) in Vue, Svelte and plain web projects that have none, as it does in React: their styled elements wear the React element's classes.

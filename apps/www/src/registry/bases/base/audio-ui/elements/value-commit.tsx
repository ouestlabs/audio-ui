/**
 * What a control of a value, such as a slider, takes to run `run` once a
 * change ends, as the pointer is released or a key lets go: this base's
 * controls call `onValueCommitted`. Spread it on the control:
 * `<Slider {...commitProps(save)}>`.
 */
export function commitProps(
  run: ((value: number | readonly number[]) => unknown) | undefined
) {
  return { onValueCommitted: run };
}

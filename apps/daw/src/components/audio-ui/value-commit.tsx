export function commitProps(
  run: ((value: number | readonly number[]) => unknown) | undefined
) {
  return { onValueCommit: run };
}
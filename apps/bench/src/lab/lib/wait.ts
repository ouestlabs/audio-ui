/** Resolves after `ms` milliseconds. */
export async function wait(ms: number) {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  setTimeout(resolve, ms);
  await promise;
}

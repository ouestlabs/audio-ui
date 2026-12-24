/** A live value held outside a primitive: what it holds now, and a way to hear it change. */
interface Source<Value> {
  getSnapshot: () => Value;
  subscribe: (listener: () => void) => () => void;
}

/** What a watch needs of a primitive's context. */
interface Watched {
  onDestroy: (stop: () => void) => void;
  onOptions: (listener: () => void) => void;
}

/**
 * Follows the sources a primitive's options give it while its root is in the
 * page, and only then: an instance never shown, as one a render made and threw
 * away, keeps no listener on them.
 */
export function createSourceWatch(context: Watched) {
  let watchers = 0;
  const looks: (() => void)[] = [];
  return {
    /** Follows the source an option gives: `take` hears each change of it, and what it says when it is first followed. */
    follow: <Value>(
      sourceOf: () => Source<Value> | undefined,
      take: (value: Value | undefined) => void
    ) => {
      let followed: Source<Value> | undefined;
      let unfollow: (() => void) | undefined;
      const look = () => {
        const source = watchers > 0 ? sourceOf() : undefined;
        if (source === followed) {
          return;
        }
        unfollow?.();
        followed = source;
        const hear = () => take(source?.getSnapshot());
        unfollow = source?.subscribe(hear);
        if (watchers > 0) {
          hear();
        }
      };
      looks.push(look);
      context.onOptions(look);
      context.onDestroy(() => unfollow?.());
    },
    /** Called by the root as it comes in the page: follows the sources until the stop it returns. */
    watch: () => {
      const count = (by: number) => {
        watchers += by;
        for (const look of looks) {
          look();
        }
      };
      count(1);
      let stopped = false;
      return () => {
        if (!stopped) {
          stopped = true;
          count(-1);
        }
      };
    },
  };
}

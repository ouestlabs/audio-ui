function distance(from: string, to: string): number {
  let previous = Array.from({ length: to.length + 1 }, (_, index) => index);
  for (let row = 0; row < from.length; row += 1) {
    const current = [row + 1];
    for (let column = 0; column < to.length; column += 1) {
      current.push(
        Math.min(
          current[column] + 1,
          previous[column + 1] + 1,
          previous[column] + (from[row] === to[column] ? 0 : 1)
        )
      );
    }
    previous = current;
  }
  return previous[to.length];
}

const furthest = (from: string, to: string) =>
  Math.floor(Math.max(from.length, to.length) / 3);

/** The ids nearest to what was typed, by id or by another word for it, nearest first. */
export function closest(
  typed: string,
  choices: { id: string; words?: string[] }[],
  limit = 3
): string[] {
  const needle = typed.toLowerCase();
  return choices
    .flatMap(({ id, words = [] }) => {
      const near = [id, ...words]
        .map((word) => ({
          away: distance(needle, word),
          most: furthest(needle, word),
        }))
        .filter(({ away, most }) => away <= most)
        .map(({ away }) => away);
      if (needle.length > 2 && id.includes(needle)) {
        near.push(0);
      }
      return near.length > 0 ? [{ away: Math.min(...near), id }] : [];
    })
    .toSorted((a, b) => a.away - b.away)
    .slice(0, limit)
    .map(({ id }) => id);
}

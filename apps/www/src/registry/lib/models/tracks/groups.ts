import type { Track } from "./index";

/**
 * Groups of tracks. A group is a track of its own that others name as their
 * `group`, at any depth: it comes right before its tracks, which play into it,
 * and goes everywhere with them. Every function here is pure: it reads a list
 * and gives another, in which each group is followed by its tracks.
 */

/** The track with this id, when it is a group. */
const groupOf = (tracks: readonly Track[], id: string | undefined) =>
  id === undefined
    ? undefined
    : tracks.find((track) => track.id === id && track.kind === "group");

/** The groups a track is in, the nearest first. */
export function groupsAround(tracks: readonly Track[], id: string): string[] {
  const around: string[] = [];
  let group = groupOf(tracks, tracks.find((track) => track.id === id)?.group);
  while (group && group.id !== id && !around.includes(group.id)) {
    around.push(group.id);
    group = groupOf(tracks, group.group);
  }
  return around;
}

/** The tracks in a group, at any depth, in their order: none for a track that is no group. */
export const tracksIn = (tracks: readonly Track[], group: string): string[] =>
  tracks
    .filter((track) => groupsAround(tracks, track.id).includes(group))
    .map((track) => track.id);

/** The tracks no view shows: those in a folded group. */
export const tracksFoldedIn = (tracks: readonly Track[]): ReadonlySet<string> =>
  new Set(
    tracks
      .filter((track) =>
        groupsAround(tracks, track.id).some(
          (id) => groupOf(tracks, id)?.folded === true
        )
      )
      .map((track) => track.id)
  );

/** The tracks of `ids` that none of their groups carries along already. */
export const outermost = (tracks: readonly Track[], ids: readonly string[]) =>
  ids.filter(
    (id) => !groupsAround(tracks, id).some((group) => ids.includes(group))
  );

/** Those tracks and the tracks in them, in the list's order: what moves, is copied or is deleted with them. */
export const withTheirs = (
  tracks: readonly Track[],
  ids: readonly string[]
): string[] =>
  tracks
    .filter(
      (track) =>
        ids.includes(track.id) ||
        groupsAround(tracks, track.id).some((group) => ids.includes(group))
    )
    .map((track) => track.id);

/** A track put in a group, or in none. */
export const putIn = (track: Track, group: string | undefined): Track => {
  if (track.group === group) {
    return track;
  }
  const { group: _, ...rest } = track;
  return group === undefined ? rest : { ...rest, group };
};

/**
 * Each group followed by its tracks, whatever order they came in: a list read
 * from a file, or one an app makes. A track that names no group there is, or a
 * group in itself, is in none; a return is in none either. The same list when
 * there is nothing to put right.
 */
export function nested(tracks: readonly Track[]): readonly Track[] {
  if (!tracks.some((track) => track.group !== undefined)) {
    return tracks;
  }
  const inItself = (track: Track) => {
    const seen = new Set([track.id]);
    let group = groupOf(tracks, track.group);
    while (group) {
      if (seen.has(group.id)) {
        return true;
      }
      seen.add(group.id);
      group = groupOf(tracks, group.group);
    }
    return false;
  };
  const right = tracks.map((track) =>
    track.group !== undefined &&
    (track.kind === "return" ||
      !groupOf(tracks, track.group) ||
      inItself(track))
      ? putIn(track, undefined)
      : track
  );
  const branch = (group: string | undefined): Track[] =>
    right
      .filter((track) => track.group === group)
      .flatMap((track) =>
        track.kind === "group" ? [track, ...branch(track.id)] : [track]
      );
  const next = branch(undefined);
  return next.every((track, index) => track === tracks[index]) ? tracks : next;
}

/**
 * The tracks moved together to a place from 1 among the others, each with the
 * tracks in it: they join the group of the track they come before, or stay in
 * the one whose tracks they come right after.
 */
export function movedToPlace(
  tracks: readonly Track[],
  ids: readonly string[],
  place: number
): readonly Track[] {
  const roots = outermost(tracks, ids);
  const moving = withTheirs(tracks, roots);
  const rest = tracks.filter((track) => !moving.includes(track.id));
  const index = Math.min(Math.max(0, place - 1), rest.length);
  const before = rest[index - 1];
  const around = before ? [before.id, ...groupsAround(tracks, before.id)] : [];
  const joined = rest[index]?.group;
  return rest.toSpliced(
    index,
    0,
    ...tracks
      .filter((track) => moving.includes(track.id))
      .map((track) => {
        if (!roots.includes(track.id) || track.kind === "return") {
          return track;
        }
        const stays = track.group !== undefined && around.includes(track.group);
        return putIn(track, stays ? track.group : joined);
      })
  );
}

/** Where a step takes a track: a new place and group for it, or none when it can go no further. */
const stepOf = (
  tracks: readonly Track[],
  track: Track,
  by: -1 | 1
): { after?: string; before?: string; group?: string } | undefined => {
  const beside = tracks.filter(
    (each) =>
      each.group === track.group &&
      (each.kind === "return") === (track.kind === "return")
  );
  const next = beside[beside.indexOf(track) + by];
  if (next) {
    const inside = next.kind === "group" && !next.folded;
    if (inside && track.kind !== "return") {
      // An open group is gone into: at its end from below, at its start from above.
      return by < 0
        ? { after: withTheirs(tracks, [next.id]).at(-1), group: next.id }
        : { after: next.id, group: next.id };
    }
    return by < 0
      ? { before: next.id, group: track.group }
      : { after: withTheirs(tracks, [next.id]).at(-1), group: track.group };
  }
  // The first or the last of its group comes out of it, right beside it.
  const out = groupOf(tracks, track.group);
  if (!out) {
    return;
  }
  return by < 0
    ? { before: out.id, group: out.group }
    : { after: withTheirs(tracks, [out.id]).at(-1), group: out.group };
};

/**
 * The tracks each moved up or down by one, with the tracks in it: past the
 * track or the folded group beside it, into an open group and out of its own.
 * None goes past another of them; the same list when one can go no further.
 */
export function movedByStep(
  tracks: readonly Track[],
  ids: readonly string[],
  by: -1 | 1
): readonly Track[] {
  const roots = outermost(tracks, ids);
  let next = tracks;
  // The one in front first, so the next takes the place it leaves.
  for (const id of by < 0 ? roots : [...roots].reverse()) {
    const track = next.find((each) => each.id === id) as Track;
    const step = stepOf(next, track, by);
    if (!step) {
      return tracks;
    }
    const moving = withTheirs(next, [id]);
    const rest = next.filter((each) => !moving.includes(each.id));
    // Going out of its group from its end, the track stays where it is: what it comes after may be itself.
    const after = moving.includes(step.after ?? "")
      ? rest.findLast((each) => next.indexOf(each) < next.indexOf(track))?.id
      : step.after;
    const index =
      step.before === undefined
        ? rest.findIndex((each) => each.id === after) + 1
        : rest.findIndex((each) => each.id === step.before);
    next = rest.toSpliced(
      index,
      0,
      ...next
        .filter((each) => moving.includes(each.id))
        .map((each) => (each.id === id ? putIn(each, step.group) : each))
    );
  }
  return next;
}

/** The tracks put in `group`, a new one, which takes the place of the first of them, in the group it was in. */
export function grouped(
  tracks: readonly Track[],
  ids: readonly string[],
  group: Track
): readonly Track[] {
  const roots = outermost(tracks, ids);
  const first = tracks.find((track) => roots.includes(track.id));
  return nested(
    tracks.flatMap((track) => {
      const put = roots.includes(track.id) ? putIn(track, group.id) : track;
      return track === first ? [putIn(group, first?.group), put] : [put];
    })
  );
}

/** The groups taken away, their tracks going up into the group each was in. */
export const ungrouped = (
  tracks: readonly Track[],
  groups: readonly string[]
): readonly Track[] =>
  tracks
    .filter((track) => !groups.includes(track.id))
    .map((track) =>
      putIn(
        track,
        track.group !== undefined && groups.includes(track.group)
          ? groupsAround(tracks, track.id).find((id) => !groups.includes(id))
          : track.group
      )
    );

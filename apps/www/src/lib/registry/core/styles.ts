/** The styles the registry is built in, each at `/r/styles/<style>/`. */
export const BUILT_STYLES = [
  "vega",
  "nova",
  "maia",
  "lyra",
  "mira",
  "luma",
  "rhea",
  "sera",
].map((name) => `ui-sdk-${name}`);

/** What a project that names a style we do not build installs. */
export const DEFAULT_STYLE = "ui-sdk-nova";

/** The styles of the `base` base, which the registry no longer builds: a project made on it gets none of our files, rather than ui-sdk's in their place, and starts again with `shadcn init --base ui-sdk`. */
export const REMOVED_STYLE = /^base-[a-z]+$/;

import type { RegistryItem } from "shadcn/schema";
import { audioUi as baseAudio } from "../../base/audio-ui/_registry";

const SDK = ["@ui-sdk/core", "@ui-sdk/react"];

const sameAs = (name: string) => {
  const item = baseAudio.find((each) => each.name === name);
  if (!item) {
    throw new Error(`${name} is not an item of the base`);
  }
  return item;
};

/** The items whose files name a behavior library, or follow its conventions: the base's, over ui-sdk. */
export const audioUi: RegistryItem[] = [
  ...["rocker-switch", "parameter-field"].map((name) => {
    const item = sameAs(name);
    return {
      ...item,
      dependencies: [
        ...SDK,
        ...(item.dependencies ?? []).filter(
          (dependency) =>
            dependency !== "@base-ui/react" &&
            !dependency.startsWith("@ui-sdk/")
        ),
      ],
    };
  }),
  // Files of no library's: only their own words differ.
  sameAs("menu-select"),
  sameAs("value-commit"),
];

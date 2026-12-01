import { Preferences as PreferencesPrimitive } from "@ui-sdk/react/preferences";
import type { ComponentProps } from "react";

const Preferences = (props: ComponentProps<typeof PreferencesPrimitive>) => (
  <PreferencesPrimitive {...props} />
);

export { Preferences };

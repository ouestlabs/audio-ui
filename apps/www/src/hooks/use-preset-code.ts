import { useDesign } from "@/hooks/use-design";
import { getPresetCode } from "@/lib/design-system/preset-code";

/** The code of the design on screen. */
export const usePresetCode = () => getPresetCode(useDesign());

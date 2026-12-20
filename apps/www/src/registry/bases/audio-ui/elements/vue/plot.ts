import { plotDress } from "@/registry/bases/audio-ui/elements/plot-parts";
import { dressed } from "@/registry/bases/audio-ui/elements/vue/dressed";
import { Plot as PlotPrimitive } from "@/registry/primitives/plot/vue";

/**
 * The styled plot in Vue: the headless parts, composed by their author, in a
 * root that gives each the React plot's classes.
 */
export const Plot = {
  ...PlotPrimitive,
  Root: dressed(PlotPrimitive.Root, plotDress, "Plot"),
};

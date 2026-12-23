import PlotRoot from "@/registry/bases/audio-ui/elements/svelte/PlotRoot.svelte";
import { Plot as PlotPrimitive } from "@/registry/primitives/plot/svelte/index";

/**
 * The styled plot in Svelte: the headless parts, composed by their author, in
 * a root that gives each the React plot's classes.
 */
export const Plot = { ...PlotPrimitive, Root: PlotRoot };

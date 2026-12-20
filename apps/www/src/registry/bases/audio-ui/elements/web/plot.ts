import { dress, wear } from "@/registry/bases/audio-ui/elements/dress";
import { plotDress } from "@/registry/bases/audio-ui/elements/plot-parts";
import { parts } from "@/registry/primitives/plot/web";

/**
 * The styled plot as custom elements: an `audio-ui-plot` and every part its
 * author writes in it wear the React plot's classes.
 */
wear(parts.Root, (el) => dress(el, plotDress));

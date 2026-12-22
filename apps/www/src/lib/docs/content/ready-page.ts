import { docsLoader } from "@/components/docs/page/page";
import { preloadRegistryComponent } from "@/lib/registry/core/registry";

/** The names a page's HTML gives to what it loads: its MDX, and the demo of each preview. */
const DOC = "[data-doc]";
const PREVIEW = "[data-preview]";

/**
 * Loads what the page's HTML already shows, before it hydrates: its MDX, which
 * hydration waits for, and its first demo, which goes on loading meanwhile.
 * Without it each is asked for once the one before has rendered, and React
 * holds what a boundary reveals for 300 ms more each time.
 */
export async function readyPage() {
  const preview = document.querySelector<HTMLElement>(PREVIEW)?.dataset.preview;
  if (preview) {
    preloadRegistryComponent(preview);
  }
  const path = document.querySelector<HTMLElement>(DOC)?.dataset.doc;
  if (path) {
    // A failure is left to the render, which asks again.
    await docsLoader.preload(path).catch(() => undefined);
  }
}

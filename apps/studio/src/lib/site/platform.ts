/**
 * Runs in the head, before the first paint: marks the page `data-apple` on
 * Apple platforms, so a shortcut shows ⌘ rather than Ctrl, and `data-webmcp`
 * when the browser can hand the page's tools to an agent.
 */
export const PLATFORM_SCRIPT = `if(/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent))document.documentElement.dataset.apple="";if("modelContext" in document)document.documentElement.dataset.webmcp=""`;

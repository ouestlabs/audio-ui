import { lazy, Suspense, useSyncExternalStore } from "react";

const PublishedTools = lazy(
  () => import("@/components/site/page-tools-published")
);

const unchanged = () => undefined;
const subscribeNothing = () => unchanged;
const hasModelContext = () => "modelContext" in document;
const unknownOnServer = () => false;

/** Gives the page's tools to the agent of the reader's browser (WebMCP). A browser without it loads nothing more. */
export function PageTools() {
  const published = useSyncExternalStore(
    subscribeNothing,
    hasModelContext,
    unknownOnServer
  );
  return published ? (
    <Suspense>
      <PublishedTools />
    </Suspense>
  ) : null;
}

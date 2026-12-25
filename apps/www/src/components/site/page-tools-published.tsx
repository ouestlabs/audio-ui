import { useRouterState } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { publishDemoTools, publishDocsTools } from "@/lib/agents/page-tools";

const DEMO = '[data-slot="component-preview"], [data-demo]';

/** Whether the page shows a demo, read again on each page. */
function useDemo() {
  const [demo, setDemo] = useState(false);
  const shown = useRouterState({
    select: ({ resolvedLocation }) => resolvedLocation?.pathname,
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page has other demos
  useEffect(() => {
    setDemo(document.querySelector(DEMO) !== null);
  }, [shown]);
  return demo;
}

/**
 * The tools of the page, and the question asked before an agent changes a
 * demo: once a visit, the answer kept until the page is loaded again.
 */
export default function PublishedTools() {
  const answer = useRef<Promise<boolean>>(undefined);
  const [settle, setSettle] = useState<((allowed: boolean) => void) | null>(
    null
  );
  const demo = useDemo();

  useEffect(() => {
    const controller = new AbortController();
    // Without the server, the page has its demo's tools alone.
    publishDocsTools(controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!demo) {
      return;
    }
    return publishDemoTools(() => {
      answer.current ??= new Promise((resolve) => setSettle(() => resolve));
      return answer.current;
    });
  }, [demo]);

  const allow = useCallback(() => {
    settle?.(true);
    setSettle(null);
  }, [settle]);
  // Closed any other way than Allow, the answer is no.
  const close = useCallback(
    (open: boolean) => {
      if (!open) {
        settle?.(false);
        setSettle(null);
      }
    },
    [settle]
  );

  return (
    <AlertDialog onOpenChange={close} open={settle !== null}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>
            Let your browser's agent use the demos?
          </AlertDialogTitle>
          <AlertDialogDescription>
            It can change their controls and play sound. Your answer holds until
            you reload the page.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Don't allow</AlertDialogCancel>
          <AlertDialogAction onClick={allow}>Allow</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

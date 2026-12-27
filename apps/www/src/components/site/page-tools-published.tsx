import { useRouter, useRouterState } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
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
import { useDesign, useSetChoices } from "@/hooks/use-design";
import { useFramework } from "@/hooks/use-framework";
import { useSkin } from "@/hooks/use-skin";
import { publishDemoTools, publishDocsTools } from "@/lib/agents/page-tools";
import { publishSiteTools, toolForChoice } from "@/lib/agents/site-tools";
import { pageOfAddress } from "@/lib/docs/content/addresses";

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

/** Publishes the tools that open a page, read it, and choose the framework and the design. */
function useSiteTools() {
  const router = useRouter();
  const [framework, chooseFramework] = useFramework();
  const design = useDesign();
  const setDesign = useSetChoices();
  const [skin, setSkin] = useSkin();
  // A tool is called long after it was published: it reads the page as it is by then.
  const now = useEffectEvent(() => ({
    chooseFramework,
    design,
    framework,
    setDesign,
    setSkin,
    skin,
  }));
  useEffect(() => {
    const controller = new AbortController();
    publishSiteTools(
      {
        address: () =>
          new URL(router.state.location.publicHref, location.origin).href,
        chooseFramework: (next) => now().chooseFramework(next),
        design: () => now().design,
        framework: () => now().framework,
        open: async (address) => {
          const { hash, pathname, searchParams } = pageOfAddress(address);
          const page = {
            hash: hash.slice(1),
            search: Object.fromEntries(searchParams),
            to: pathname,
          } as never;
          const found = (await router.preloadRoute(page))?.at(-1);
          const route = found?.routeId as keyof typeof router.routesById;
          // The addresses of the APIs are routes too, and draw nothing.
          const exists =
            found?.status === "success" &&
            router.routesById[route].options.component !== undefined;
          if (exists) {
            await router.navigate(page);
          }
          return exists;
        },
        page: () => router.state.location.pathname,
        scrollTo: (hash) =>
          router.navigate({ hash, replace: true, search: true, to: "." }),
        setDesign: (choices) => now().setDesign(choices),
        setSkin: (next) => now().setSkin(next),
        skin: () => now().skin,
      },
      controller.signal
      // Taken back before the browser had them, as React's strict mode does.
    ).catch(() => undefined);
    return () => controller.abort();
  }, [router]);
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
  useSiteTools();
  const [framework] = useFramework();
  const readFor = useEffectEvent(() => framework);

  useEffect(() => {
    const controller = new AbortController();
    // Without the server, the page has its demo's tools alone.
    publishDocsTools(() => readFor(), controller.signal).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!demo) {
      return;
    }
    return publishDemoTools(() => {
      answer.current ??= new Promise((resolve) => setSettle(() => resolve));
      return answer.current;
    }, toolForChoice);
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

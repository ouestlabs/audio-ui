import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { type ComponentProps, useCallback, useEffect } from "react";
import { Brand } from "@/components/brand";
import { ComponentPalette } from "@/components/component-palette";
import { Message } from "@/components/message";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { focusTitle } from "@/lib/site/focus-title";
import { usePageTitle } from "@/lib/site/use-page-title";

/** A page outside the lab with nothing to show: the brand and the palette on top, and a message. */
function SiteFallback(props: ComponentProps<typeof Message>) {
  const navigate = useNavigate();
  const pick = useCallback(
    async (component: string) => {
      await navigate({ params: { component }, to: "/lab/$component" });
    },
    [navigate]
  );
  return (
    <div className="flex h-dvh flex-col">
      <header
        className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-2"
        data-agent-hidden
      >
        <Brand />
        <div className="flex items-center gap-2">
          <ComponentPalette experiment={null} onPick={pick} />
          <ThemeToggle />
        </div>
      </header>
      <Message {...props} />
    </div>
  );
}

export function SiteNotFound() {
  return (
    <SiteFallback
      description="Check the address, choose a component, or go back to the home page."
      kind="not-found"
      title="Page not found"
    >
      <Button nativeButton={false} render={<Link to="/" />} variant="outline">
        Back to home
      </Button>
    </SiteFallback>
  );
}

export function SiteError() {
  const router = useRouter();
  useEffect(focusTitle, []);
  usePageTitle("Unable to show this page");
  const retry = useCallback(async () => {
    await router.invalidate();
    focusTitle();
  }, [router]);
  return (
    <SiteFallback
      description="Try again, or choose a component."
      kind="error"
      title="Unable to show this page"
    >
      <Button onClick={retry} variant="outline">
        Try again
      </Button>
    </SiteFallback>
  );
}

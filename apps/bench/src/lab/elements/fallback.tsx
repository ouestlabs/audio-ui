import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { type ComponentProps, useCallback, useEffect } from "react";
import { ComponentPalette } from "@/components/component-palette";
import { Message } from "@/components/message";
import {
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Explorer } from "@/lab/elements/explorer";
import { experiments } from "@/lab/experiments";
import { closest } from "@/lib/site/closest";
import { focusTitle } from "@/lib/site/focus-title";
import { keywords } from "@/lib/site/keywords";
import { usePageTitle } from "@/lib/site/use-page-title";

const LEFT_SIDE: ["left"] = ["left"];

/** The longest name the not-found page repeats in its title. */
const LONGEST = 40;

/** A page of the lab that shows no bench: the experiments on the left, and a message. */
function LabFallback({
  id,
  ...message
}: ComponentProps<typeof Message> & { id: string }) {
  const navigate = useNavigate();
  const pick = useCallback(
    async (component: string) => {
      await navigate({ params: { component }, to: "/lab/$component" });
    },
    [navigate]
  );
  return (
    <SidebarProvider sides={LEFT_SIDE}>
      <Explorer current={id} />
      <SidebarInset>
        <SidebarHeader className="justify-between" data-agent-hidden>
          <div className="flex min-w-0 items-center gap-2">
            <SidebarTrigger label="Toggle experiments" />
            <ComponentPalette
              experiment={experiments.find((item) => item.id === id) ?? null}
              onPick={pick}
            />
          </div>
          <ThemeToggle />
        </SidebarHeader>
        <Message {...message} />
      </SidebarInset>
    </SidebarProvider>
  );
}

/** The page of an experiment that doesn't exist, with the ones whose names are close to it. */
export function LabNotFound({ id }: { id: string }) {
  usePageTitle("Component not found");
  const near = closest(
    id,
    experiments.map((item) => ({ id: item.id, words: keywords[item.id] }))
  );
  return (
    <LabFallback
      description={
        near.length > 0
          ? "Open a close match, or choose another component."
          : "Choose another component, or go back to the home page."
      }
      id={id}
      kind="not-found"
      title={
        id.trim() === "" || id.length > LONGEST ? (
          "Component not found"
        ) : (
          <>
            No component called “<bdi>{id}</bdi>”
          </>
        )
      }
    >
      {experiments
        .filter((item) => near.includes(item.id))
        .toSorted((a, b) => near.indexOf(a.id) - near.indexOf(b.id))
        .map((item) => (
          <Button
            key={item.id}
            nativeButton={false}
            render={
              <Link params={{ component: item.id }} to="/lab/$component" />
            }
            variant={near.length === 1 ? "default" : "outline"}
          >
            Open {item.name}
          </Button>
        ))}
      <Button
        nativeButton={false}
        render={<Link to="/" />}
        variant={near.length > 0 ? "ghost" : "outline"}
      >
        Back to home
      </Button>
    </LabFallback>
  );
}

/** The page of an experiment that failed to render, which offers to reset the settings when the link has some. */
export function LabError({ changed, id }: { changed: boolean; id: string }) {
  const router = useRouter();
  const navigate = useNavigate();
  useEffect(focusTitle, []);
  const name = experiments.find((item) => item.id === id)?.name ?? id;
  usePageTitle(`Unable to show ${name}`);
  const retry = useCallback(async () => {
    await router.invalidate();
    focusTitle();
  }, [router]);
  const reset = useCallback(async () => {
    await navigate({
      params: { component: id },
      search: {},
      to: "/lab/$component",
    });
    focusTitle();
  }, [navigate, id]);
  return (
    <LabFallback
      description={
        changed
          ? "Try again, or reset its settings if one of them causes the error."
          : "Try again, or choose another component."
      }
      id={id}
      kind="error"
      title={`Unable to show ${name}`}
    >
      <Button onClick={retry} variant="outline">
        Try again
      </Button>
      {changed ? (
        <Button onClick={reset} variant="outline">
          Reset settings
        </Button>
      ) : null}
    </LabFallback>
  );
}

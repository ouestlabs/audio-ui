import {
  createFileRoute,
  notFound,
  retainSearchParams,
  stripSearchParams,
} from "@tanstack/react-router";
import { useCallback } from "react";
import { LabProvider } from "@/lab/context";
import { LabError, LabNotFound } from "@/lab/elements/fallback";
import { LabShell } from "@/lab/elements/shell";
import { experiments } from "@/lab/experiments";
import { defaultView, type LabSearch, readSearch } from "@/lab/lib/search";
import { SITE_NAME } from "@/lib/site/site-name";

export const Route = createFileRoute("/lab/$component")({
  component: ExperimentPage,
  errorComponent: Failed,
  head: ({ params }) => {
    const experiment = experiments.find((item) => item.id === params.component);
    return {
      meta: [
        {
          title: `${experiment?.name ?? "Component not found"} · ${SITE_NAME}`,
        },
      ],
    };
  },
  loader: ({ params }) => {
    if (!experiments.some((item) => item.id === params.component)) {
      throw notFound();
    }
  },
  notFoundComponent: NotFound,
  search: {
    middlewares: [
      stripSearchParams(defaultView),
      retainSearchParams(["tab", "panel", "mode", "policy", "framework"]),
    ],
  },
  validateSearch: readSearch,
});

function ExperimentPage() {
  const { component } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const experiment = experiments.find((item) => item.id === component);
  const onSearchChange = useCallback(
    (change: (current: LabSearch) => LabSearch) => {
      navigate({ replace: true, resetScroll: false, search: change });
    },
    [navigate]
  );
  if (experiment === undefined) {
    return null;
  }
  return (
    <LabProvider
      experiment={experiment}
      key={experiment.id}
      onSearchChange={onSearchChange}
      search={search}
    >
      <LabShell />
    </LabProvider>
  );
}

function NotFound() {
  const { component } = Route.useParams();
  return <LabNotFound id={component} />;
}

function Failed() {
  const { component } = Route.useParams();
  const { on, width } = Route.useSearch();
  return (
    <LabError
      changed={on !== undefined || width !== undefined}
      id={component}
    />
  );
}

import { afterEach, expect, test } from "bun:test";
import { CatchBoundary } from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { useLoaded } from "@/hooks/use-loaded";

afterEach(cleanup);

function Shown({ load }: { load: () => Promise<{ default: ComponentType }> }) {
  const Demo = useLoaded(load);
  return Demo ? <Demo /> : <p>loading</p>;
}

const Failed = ({ error }: { error: unknown }) => (
  <p>{(error as Error).message}</p>
);
const resetKey = () => "test";

test("a module shows once it is loaded, the fallback until then", async () => {
  const { promise, resolve } = Promise.withResolvers<{
    default: ComponentType;
  }>();
  const load = () => promise;
  render(<Shown load={load} />);
  expect(screen.getByText("loading")).toBeTruthy();
  await act(async () => {
    resolve({ default: () => <p>demo</p> });
    await promise;
  });
  expect(screen.getByText("demo")).toBeTruthy();
  expect(screen.queryByText("loading")).toBeNull();
});

test("a module that fails to load reaches the error boundary", async () => {
  const load = () => Promise.reject(new Error("no chunk"));
  render(
    <CatchBoundary errorComponent={Failed} getResetKey={resetKey}>
      <Shown load={load} />
    </CatchBoundary>
  );
  expect(await screen.findByText("no chunk")).toBeTruthy();
});

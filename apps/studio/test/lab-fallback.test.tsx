import { describe, expect, it } from "bun:test";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { LabError, LabNotFound } from "@/lab/elements/fallback";

async function show(id: string, page: ReactElement) {
  const root = createRootRoute();
  const lab = createRoute({
    component: () => page,
    getParentRoute: () => root,
    path: "/lab/$component",
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [`/lab/${id}`] }),
    routeTree: root.addChildren([lab]),
  });
  render(<RouterProvider router={router} />);
  return await screen.findByRole("heading", { level: 1 });
}

describe("the lab's fallback pages", () => {
  it("shows the not-found page beside the experiments, with none of them current", async () => {
    const title = await show("nope", <LabNotFound id="nope" />);
    expect(title.textContent).toBe("No component called “nope”");
    expect(
      screen.getByRole("navigation", { name: "Experiments" })
    ).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Back to home" }).getAttribute("href")
    ).toBe("/");
    expect(screen.queryByRole("link", { current: "page" })).toBeNull();
  });

  it("suggests the experiments closest to what was typed", async () => {
    await show("instrumnet", <LabNotFound id="instrumnet" />);
    expect(
      screen.getByRole("link", { name: "Open Instrument" }).getAttribute("href")
    ).toBe("/lab/instrument");
  });

  it("suggests a component by another name people give it", async () => {
    await show("dial", <LabNotFound id="dial" />);
    expect(
      screen.getByRole("link", { name: "Open Instrument" }).getAttribute("href")
    ).toBe("/lab/instrument");
  });

  it.each(["  ", "a".repeat(41)])("keeps %p out of the title", async (id) => {
    const title = await show("nope", <LabNotFound id={id} />);
    expect(title.textContent).toBe("Component not found");
  });

  it("shows the error page focused on its title, with no reset while the link has no settings", async () => {
    const title = await show("nope", <LabError changed={false} id="nope" />);
    expect(title.textContent).toBe("Unable to show nope");
    expect(document.activeElement).toBe(title);
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Reset settings" })).toBeNull();
  });

  it("marks the experiment that failed as the current page", async () => {
    await show("instrument", <LabError changed={false} id="instrument" />);
    expect(screen.getByRole("link", { current: "page" }).textContent).toBe(
      "Instrument"
    );
  });

  it("offers to reset the settings when the link has some", async () => {
    await show("nope", <LabError changed id="nope" />);
    expect(
      screen.getByRole("button", { name: "Reset settings" })
    ).toBeDefined();
  });
});

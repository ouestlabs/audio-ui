import { expect, test } from "bun:test";
import { Route } from "@/routes/__root";

const GROUND = /--th-background: ([^;]+);/g;

test("highlighted code paints no ground over its panel's, in light and in dark", async () => {
  const head = await Route.options.head?.({} as never);
  const css = head?.styles?.map((style) => style?.children).join("\n") ?? "";
  const grounds = [...css.matchAll(GROUND)].map(([, ground]) => ground);
  expect(grounds).toEqual(["transparent", "transparent"]);
});

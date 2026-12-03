import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

/** The request's cookies while the server renders, so a saved layout is drawn on the first paint. Nothing in the browser, which reads its own. */
export const requestCookie = createIsomorphicFn()
  .server((): string | null | undefined => getRequestHeader("cookie") ?? null)
  .client((): string | null | undefined => undefined);

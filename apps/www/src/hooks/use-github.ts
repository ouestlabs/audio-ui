import { useQuery } from "@tanstack/react-query";
import { createLocalStorage } from "@ui-sdk/core";

/** GitHub answers an address 60 times an hour: a browser asks once an hour, and keeps what it was told. */
const FRESH = 60 * 60 * 1000;

interface KnownStars {
  at: number;
  count: number;
}

/** The count last told, from the browser's storage: none on a first visit, or where there is no storage. */
function knownStars(text: string | null): KnownStars | undefined {
  try {
    const known = JSON.parse(text ?? "null") as KnownStars | null;
    return typeof known?.count === "number" ? known : undefined;
  } catch {
    // Not what this site wrote: asked again.
  }
}

async function starsOf(owner: string, repo: string): Promise<number> {
  const storage = createLocalStorage(`github-stars:${owner}/${repo}`);
  const known = knownStars(storage.get());
  if (known && Date.now() - known.at < FRESH) {
    return known.count;
  }
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`);
  if (response.ok) {
    const { stargazers_count: count } = (await response.json()) as {
      stargazers_count: number;
    };
    storage.set(JSON.stringify({ at: Date.now(), count }));
    return count;
  }
  if (known) {
    return known.count;
  }
  throw new Error(`GitHub did not say how many stars (${response.status})`);
}

/** How many stars a repository has: `undefined` when GitHub does not say. */
export function useGithubStars(owner: string, repo: string) {
  const { data, isLoading } = useQuery({
    queryFn: () => starsOf(owner, repo),
    queryKey: ["githubStars", owner, repo],
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: FRESH,
  });
  return { isLoading, stars: data };
}

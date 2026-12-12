import { Icons } from "@/components/site/icons";
import { Button } from "@/components/ui/button";
import { ButtonGroup, ButtonGroupText } from "@/components/ui/button-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useGithubStars } from "@/hooks/use-github";
import { siteConfig } from "@/lib/config";

const shorten = (stars: number) =>
  stars >= 1000 ? `${(stars / 1000).toFixed(1)}k` : String(stars);

/** The repository, with its stars when GitHub says how many. */
export function GitHubLink() {
  const { isLoading, stars } = useGithubStars("ouestlabs", "audio-ui");
  return (
    <ButtonGroup>
      <Button
        aria-label="GitHub"
        className="shadow-none"
        render={
          <a href={siteConfig.links.github} rel="noreferrer" target="_blank" />
        }
        variant="outline"
      >
        <Icons.gitHub />
      </Button>
      {isLoading || stars !== undefined ? (
        <ButtonGroupText className="p-1">
          {stars === undefined ? (
            <Skeleton className="h-5 w-6 rounded-sm border" />
          ) : (
            <span className="w-6 text-center text-site-muted-foreground text-xs tabular-nums">
              {shorten(stars)}
            </span>
          )}
        </ButtonGroupText>
      ) : null}
    </ButtonGroup>
  );
}

/** The build's files, each with a hash in its name: scripts, styles and fonts, whose maps are not kept. */
const ASSET = /^\/(assets\/[^/]+\.(js|css|woff2))$/;

const CONTENT_TYPES: Record<string, string> = {
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  woff2: "font/woff2",
};

/** What is read of the bucket, so a test can stand in for it. */
interface AssetBucket {
  get: (key: string) => Promise<{ body: ReadableStream } | null>;
}

/**
 * A file of another deploy's build, from the bucket that keeps them
 * (`scripts/keep-assets.ts`). Each version of the Worker holds its own files
 * alone, and a deploy takes a while to reach every Cloudflare location: a new
 * page can ask for its scripts where the old version still answers, and a page
 * left open asks the new one for the old scripts. Nothing means the bucket has
 * no such file either.
 */
export async function keptAsset(
  bucket: AssetBucket | undefined,
  pathname: string
): Promise<Response | undefined> {
  const [, key, extension] = ASSET.exec(pathname) ?? [];
  if (!(bucket && key && extension)) {
    return;
  }
  const file = await bucket.get(key);
  if (!file) {
    return;
  }
  return new Response(file.body, {
    headers: {
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

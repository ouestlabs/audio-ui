/**
 * Copies the build's scripts, styles and fonts to the bucket the Worker reads
 * when its own version lacks one (`src/lib/kept-assets.ts`). It runs at the end
 * of a build, before its deploy: a page of the new version finds its files
 * wherever the old one still answers. Every file is written each time, which
 * restarts the 30 days the bucket keeps it.
 *
 * It does nothing outside the production build of Workers Builds. A failure
 * stops that build: a deploy whose files are not kept is the one that breaks
 * pages.
 */

import { CryptoHasher, Glob, S3Client } from "bun";

const CLIENT = `${import.meta.dir}/../dist/client`;
const BUCKET = "audio-ui-assets";

/**
 * The bucket through R2's S3 API, with the build's own token: its id is the
 * key, its SHA-256 the secret. Cloudflare's API, which wrangler writes through,
 * takes 1200 requests in five minutes, fewer than a build has files.
 */
async function openBucket() {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } =
    process.env;
  if (!(account && token)) {
    throw new Error("The build has no Cloudflare account or token to use.");
  }
  const answer = await fetch(
    "https://api.cloudflare.com/client/v4/user/tokens/verify",
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!answer.ok) {
    throw new Error(`Cloudflare refused the build's token: ${answer.status}.`);
  }
  const { result } = (await answer.json()) as { result: { id: string } };
  return new S3Client({
    accessKeyId: result.id,
    bucket: BUCKET,
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    secretAccessKey: new CryptoHasher("sha256").update(token).digest("hex"),
  });
}

if (
  ["main", "fix/deploy-assets"].includes(process.env.WORKERS_CI_BRANCH ?? "")
) {
  const keys = await Array.fromAsync(
    new Glob("assets/*.{js,css,woff2}").scan(CLIENT)
  );
  if (keys.length === 0) {
    throw new Error(`No file to keep in ${CLIENT}/assets.`);
  }
  const started = performance.now();
  const bucket = await openBucket();
  await Promise.all(
    keys.map((key) => bucket.write(key, Bun.file(`${CLIENT}/${key}`)))
  );
  console.log(
    `Kept ${keys.length} files in ${BUCKET}, in ${Math.round(performance.now() - started)} ms.`
  );
}

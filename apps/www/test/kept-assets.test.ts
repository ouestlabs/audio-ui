import { describe, expect, test } from "bun:test";
import { keptAsset } from "@/lib/kept-assets";

/** A bucket that holds `files`, and the keys it was asked for. */
function bucketOf(files: Record<string, string>) {
  const asked: string[] = [];
  return {
    asked,
    get: (key: string) => {
      asked.push(key);
      const body = files[key] && new Response(files[key]).body;
      return Promise.resolve(body ? { body } : null);
    },
  };
}

describe("the files of another deploy", () => {
  test.each([
    ["/assets/page-CFqQ4yjo.js", "text/javascript"],
    // The layout's chunk is named after its route.
    ["/assets/(root)-DTwRUH0p.js", "text/javascript"],
    ["/assets/site-B-2.css", "text/css"],
    ["/assets/inter-a_1.woff2", "font/woff2"],
  ])(
    "%s comes from the bucket, typed and cached for good",
    async (pathname, type) => {
      const bucket = bucketOf({ [pathname.slice(1)]: "the file" });
      const response = await keptAsset(bucket, pathname);
      expect(response?.status).toBe(200);
      expect(response?.headers.get("content-type")).toStartWith(type);
      expect(response?.headers.get("cache-control")).toContain("immutable");
      expect(await response?.text()).toBe("the file");
    }
  );

  test("a file the bucket lacks is left to the router", async () => {
    expect(await keptAsset(bucketOf({}), "/assets/gone-1.js")).toBeUndefined();
  });

  test.each([
    "/docs/components/base/knob",
    "/assets/",
    "/assets/page-1.js.map",
    "/assets/deep/page-1.js",
    "/r/styles/ui-sdk-nova/knob.json",
  ])("the bucket is not asked for %s", async (pathname) => {
    const bucket = bucketOf({});
    expect(await keptAsset(bucket, pathname)).toBeUndefined();
    expect(bucket.asked).toEqual([]);
  });

  test("with no bucket, the router answers", async () => {
    expect(await keptAsset(undefined, "/assets/page-1.js")).toBeUndefined();
  });
});

test("the Worker, its previews and the script name the same bucket", async () => {
  const root = `${import.meta.dir}/..`;
  const config = Bun.JSONC.parse(
    await Bun.file(`${root}/wrangler.jsonc`).text()
  ) as {
    previews: { r2_buckets: { bucket_name: string }[] };
    r2_buckets: { bucket_name: string }[];
  };
  const [{ bucket_name: bucket }] = config.r2_buckets as [
    { bucket_name: string },
  ];
  expect(config.previews.r2_buckets).toEqual(config.r2_buckets as never);
  expect(await Bun.file(`${root}/scripts/keep-assets.ts`).text()).toContain(
    `BUCKET = "${bucket}"`
  );
});

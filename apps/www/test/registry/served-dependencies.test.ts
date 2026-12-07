import { expect, test } from "bun:test";

/**
 * What `shadcn add` follows: every `@audio-ui/<name>` an item asks for is an
 * item of its own style. A ui component a base leaves to shadcn is asked for
 * as `@shadcn/<name>`, never as ours. One style of each base is enough: a
 * base's styles differ in their classes, not in what they ask for.
 */

const STYLES = `${import.meta.dir}/../../public/r/styles`;
const OWN = /^@audio-ui\/([a-z0-9-]+)$/;

interface Served {
  name?: string;
  registryDependencies?: string[];
}

for (const style of ["base-nova", "ui-sdk-nova"]) {
  test(`every @audio-ui dependency of ${style} is an item of ${style}`, async () => {
    const files = await Array.fromAsync(
      new Bun.Glob("*.json").scan({ cwd: `${STYLES}/${style}` })
    );
    const served = new Set(files.map((file) => file.replace(".json", "")));
    const items: Served[] = await Promise.all(
      files.map((file) => Bun.file(`${STYLES}/${style}/${file}`).json())
    );
    const dangling = items.flatMap((item) =>
      (item.registryDependencies ?? [])
        .map((dependency) => OWN.exec(dependency)?.[1])
        .filter((name) => name !== undefined && !served.has(name))
        .map((name) => `${item.name}: @audio-ui/${name}`)
    );
    expect(dangling).toEqual([]);
  });
}

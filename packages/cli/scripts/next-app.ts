import { $ } from "bun";
import { chromium } from "playwright-core";
import { serveRegistry } from "../../../scripts/registry-server";

/**
 * The registry in a project of Next.js, as create-next-app and the shadcn CLI
 * write it: every item a React project installs, each example drawn by a page
 * of the server. The project is checked and built with the option the docs
 * give, then opened in Chrome: the audio editor makes its sound, and an edit
 * that reads a whole sound is made in a Worker, and a browser of another
 * language than the server's takes the examples over as they were written.
 */

const STYLE = "ui-sdk-nova";
const WWW = `${import.meta.dir}/../../../apps/www`;
/** The shadcn CLI, at the version this repo holds. */
const SHADCN = `${WWW}/node_modules/shadcn/dist/index.js`;
/** An item of another framework, by its name or by a file it installs. */
const OTHER_NAME = /-(?:vue|svelte|web)$/;
const OTHER_FILE = /\.(?:vue|svelte|js)$|^~\//;
/** The component of an example. */
const COMPONENT = /^export function (\w+)/m;
/** The option of Turbopack the sound module's page gives. */
const OPTION = /^ +ignoreIssue: .+\n/m;
/** Where create-next-app's configuration holds Turbopack's options. */
const TURBOPACK = "  turbopack: {\n";
/** The language the pages are written in, which a visitor's is not. */
const ENGLISH_SERVER = { ...process.env, LC_ALL: "en_US.UTF-8" };
/** The editor's loudness, once its sound is made. */
const LOUDNESS = /\d\s?LUFS/;

const EDITOR_PAGE = `import { BlockAudioEditor } from "@/components/examples/block-audio-editor";

export default function Page() {
  return <BlockAudioEditor />;
}
`;

// An octave up reads the whole sound before it gives any of it.
const SOUND_PAGE = `"use client";

import { useState } from "react";
import { renderScript } from "@/lib/engine/sound";

export default function Page() {
  const [made, setMade] = useState("");
  const make = async () => {
    const { levels } = await renderScript(
      "audio(2).osc({ freq: 440 }).pitchShift(12)"
    );
    setMade(\`\${levels?.loudness} LUFS\`);
  };
  return (
    <>
      <button onClick={make} type="button">Make a sound</button>
      <output>{made}</output>
    </>
  );
}
`;

/** Notes on the page that React has taken it over, once it reported what the browser writes otherwise. */
const TAKEN_OVER = `"use client";

import { useEffect } from "react";

export function TakenOver() {
  useEffect(() => {
    document.documentElement.dataset.takenOver = "";
  }, []);
  return null;
}
`;

/** Notes on the page the edits sent to a Worker, which is sent some only once the engine it loads serves the page. */
const NOTE_EDITS = `
const { postMessage } = Worker.prototype;
Worker.prototype.postMessage = function (message, options) {
  if (message?.edits) {
    document.documentElement.dataset.sent = message.edits.map(([type]) => type);
  }
  return postMessage.call(this, message, options);
};
`;

/** The names of the items a React project installs. */
async function reactItems() {
  const { items }: { items: { files?: { target: string }[]; name: string }[] } =
    await Bun.file(`${WWW}/public/r/styles/${STYLE}/registry.json`).json();
  return items
    .filter(
      ({ files = [], name }) =>
        !(
          OTHER_NAME.test(name) ||
          files.some(({ target }) => OTHER_FILE.test(target))
        )
    )
    .map(({ name }) => `@audio-ui/${name}`);
}

/** A page that draws every example the project holds. */
async function examplesPage(cwd: string) {
  const paths = await Array.fromAsync(
    new Bun.Glob("components/examples/*.tsx").scan({ cwd })
  );
  const texts = await Promise.all(
    paths.map((path) => Bun.file(`${cwd}/${path}`).text())
  );
  const names = texts.map((text) => COMPONENT.exec(text)?.[1]);
  const imports = paths.map(
    (path, index) =>
      `import { ${names[index]} } from "@/${path.replace(".tsx", "")}";`
  );
  return `${imports.join("\n")}
import { TakenOver } from "./taken-over";

export default function Page() {
  return <>${names.map((name) => `<${name} />`).join("")}<TakenOver /></>;
}
`;
}

/** A port nothing listens to. */
async function freePort() {
  const server = Bun.serve({ fetch: () => new Response(), port: 0 });
  const { port } = server;
  await server.stop(true);
  return port;
}

/** Waits for `site` to answer, ten seconds at most. */
async function answers(site: string, tries = 100): Promise<void> {
  const up = await fetch(site).then(
    ({ ok }) => ok,
    () => false
  );
  if (!up) {
    if (tries === 0) {
      throw new Error("The built project does not answer.");
    }
    await Bun.sleep(100);
    await answers(site, tries - 1);
  }
}

/** Opens the built project in Chrome, and fails where it makes no sound or where a page has an error. */
async function listen(cwd: string) {
  const port = await freePort();
  const site = `http://localhost:${port}`;
  await using _server = Bun.spawn(
    ["node", "node_modules/next/dist/bin/next", "start", "-p", `${port}`],
    {
      cwd,
      env: ENGLISH_SERVER,
      stderr: "ignore",
      stdout: "ignore",
    }
  );
  await using browser = await chromium.launch({ channel: "chrome" });
  await answers(site);
  const page = await browser.newPage();
  const wrong: string[] = [];
  page.on("pageerror", ({ message }) => wrong.push(message));

  await page.goto(site);
  await page.locator("button", { hasText: LOUDNESS }).waitFor();

  await page.addInitScript(NOTE_EDITS);
  await page.goto(`${site}/sound`);
  await page.getByRole("button").click();
  await page.locator("output", { hasText: LOUDNESS }).waitFor();
  const sent = await page.locator("html").getAttribute("data-sent");
  if (sent !== "pitch-shift") {
    wrong.push(`The page made the edit itself, no Worker did: ${sent} sent.`);
  }

  // React reports, as it takes a page over, a text the browser does not write as the server did.
  const french = await browser.newPage({ locale: "fr-FR" });
  french.on("pageerror", ({ message }) =>
    wrong.push(`In a French browser: ${message}`)
  );
  await french.goto(`${site}/examples`);
  await french.locator("html[data-taken-over]").waitFor();
  if (wrong.length > 0) {
    throw new Error(wrong.join("\n"));
  }
}

/** Writes the project in `folder`, as `createNextApp` and the shadcn CLI do, then checks it. Each step needs the one before. */
export async function checkNextApp(folder: string, createNextApp: string) {
  const cwd = `${folder}/next`;
  await $`node ${createNextApp} next --app --disable-git --import-alias "@/*" --no-linter --no-react-compiler --no-src-dir --tailwind --ts --use-bun --yes`
    .cwd(folder)
    .quiet();
  await $`node ${SHADCN} init --base ui-sdk --preset nova --yes`
    .cwd(cwd)
    .quiet();

  const registry = serveRegistry({ rsc: true });
  try {
    const components = Bun.file(`${cwd}/components.json`);
    await Bun.write(
      components,
      JSON.stringify({
        ...(await components.json()),
        registries: {
          "@audio-ui": `${registry.url.origin}/r/styles/{style}/{name}.json`,
        },
      })
    );
    await $`node ${SHADCN} add ${await reactItems()} --overwrite --yes`
      .cwd(cwd)
      .quiet();
  } finally {
    await registry.stop(true);
  }

  const config = Bun.file(`${cwd}/next.config.ts`);
  const [option] =
    OPTION.exec(
      await Bun.file(`${WWW}/src/content/docs/engine/sound.mdx`).text()
    ) ?? [];
  await Promise.all([
    Bun.write(
      config,
      (await config.text()).replace(TURBOPACK, `${TURBOPACK}${option}`)
    ),
    Bun.write(`${cwd}/app/page.tsx`, EDITOR_PAGE),
    Bun.write(`${cwd}/app/sound/page.tsx`, SOUND_PAGE),
    Bun.write(`${cwd}/app/examples/page.tsx`, await examplesPage(cwd)),
    Bun.write(`${cwd}/app/examples/taken-over.tsx`, TAKEN_OVER),
  ]);
  await $`bun run build`.cwd(cwd).env(ENGLISH_SERVER).quiet();
  await listen(cwd);
}

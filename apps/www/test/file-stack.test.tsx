import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { act, render, screen, waitFor } from "@testing-library/react";
import { strFromU8, unzipSync } from "fflate";
import { FileStack } from "@/components/code/source/file-stack";
import { moduleInstall } from "@/lib/docs/content/entries";

/**
 * The stack of an item's files saves them all as a zip on a press, whichever
 * the reader has scrolled to: happy-dom lays nothing out, so here no panel
 * ever nears the screen and none has read its file.
 */

const PUBLIC = `${import.meta.dir}/../public`;
const BUILT = "/r/styles/ui-sdk-nova";
const DID_NOT_LOAD = "Some files did not load. Try again.";

/** The items asked for, in order. */
let asked: string[];
/** Whether the network answers. */
let online: boolean;
let saved: { blob?: Blob; name?: string };
let restore: () => void;

beforeEach(() => {
  asked = [];
  online = true;
  saved = {};
  const fetched = spyOn(globalThis, "fetch").mockImplementation((async (
    input: string
  ) => {
    const { pathname } = new URL(input, "https://www.audio-ui.dev");
    asked.push(pathname.replace(`${BUILT}/`, ""));
    if (!online) {
      throw new TypeError("Failed to fetch");
    }
    return Response.json(await Bun.file(`${PUBLIC}${pathname}`).json());
  }) as unknown as typeof fetch);
  const made = spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    saved.blob = blob as Blob;
    return "blob:zip";
  });
  const clicked = spyOn(
    HTMLAnchorElement.prototype,
    "click"
  ).mockImplementation(function click(this: HTMLAnchorElement) {
    saved.name = this.download;
  });
  restore = () => {
    fetched.mockRestore();
    made.mockRestore();
    clicked.mockRestore();
  };
});

afterEach(() => restore());

/** Shows a module's files as its page does, outside React. */
function show(from: string) {
  const { files, items, name } = moduleInstall(from);
  render(<FileStack items={items} name={name} paths={files} />);
  return files;
}

const button = () => screen.getByRole("button", { name: "Download .zip" });

/** Presses the button and waits for the zip, or for the message that says there is none. */
async function press() {
  await act(() => button().click());
  await waitFor(
    () => {
      expect(saved.blob ?? screen.queryByText(DID_NOT_LOAD)).toBeTruthy();
      expect(button().ariaBusy).not.toBe("true");
    },
    { timeout: 4000 }
  );
}

/** The files of the zip saved, by path. */
async function unzipped() {
  const bytes = new Uint8Array((await saved.blob?.arrayBuffer()) ?? []);
  return Object.fromEntries(
    Object.entries(unzipSync(bytes)).map(([path, file]) => [
      path,
      strFromU8(file),
    ])
  );
}

/** The files of an item by where they install, each ending its last line, which the registry leaves open. */
async function builtFiles(item: string) {
  const { files } = await Bun.file(`${PUBLIC}${BUILT}/${item}.json`).json();
  return Object.fromEntries(
    files.map(({ content, target }: { content: string; target: string }) => [
      target,
      `${content}\n`,
    ])
  );
}

test("the zip holds every file of an item, read in one request", async () => {
  const files = show("@/lib/engine/time");
  expect(files.length).toBeGreaterThan(2);
  expect(asked).toEqual([]);

  await press();
  expect(saved.name).toBe("engine-time.zip");
  expect(await unzipped()).toEqual(await builtFiles("engine-time"));
  expect(asked).toEqual(["engine-time.json"]);
});

test("the zip of a module in pieces takes each file from its own item", async () => {
  const files = show("@/lib/engine/dsp");
  await press();
  const zip = await unzipped();
  expect(Object.keys(zip)).toEqual(files);
  expect(zip).toMatchObject(await builtFiles("engine-dsp-limiter"));
  expect(asked.length).toBe(files.length);
});

test("a file that does not load says so, and the next press saves the zip", async () => {
  const files = show("@/lib/engine/midi");
  online = false;
  await press();
  expect(saved.blob).toBeUndefined();
  screen.getByText(DID_NOT_LOAD);

  online = true;
  await press();
  expect(Object.keys(await unzipped())).toEqual(files);
  screen.getByText(`${files.length} files`);
});

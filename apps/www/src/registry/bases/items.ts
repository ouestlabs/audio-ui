import type { RegistryItem } from "shadcn/schema";
import { MODULE_SETS } from "./modules.ts";
import { primitiveFiles, SHARED_ITEMS } from "./primitives.ts";

/**
 * The factories of registry items: every `_registry.ts` declares its items
 * through them, so a name, a file's path, where it installs and the type that
 * goes with it are written once, here, and never by hand.
 */

/** What an item says beyond its files: why it is there, and what it brings. */
export interface ItemSpec {
  /** Free-form search tags and the categories it is listed under. */
  categories?: string[];
  /** The npm packages its files import. */
  dependencies?: string[];
  description: string;
  /** Other items of the registry it needs, as `@audio-ui/<name>` or `@shadcn/<name>`. */
  registryDependencies?: string[];
}

/** The file types the factories make: a lib, a hook, or a component. */
type FileType =
  | "registry:component"
  | "registry:hook"
  | "registry:lib"
  | "registry:ui";

const fileOf = (path: string, type: FileType, target?: string) =>
  target ? { path, target, type } : { path, type };

/** An item of one file, or of several when `files` names more: a lib in `lib/`, a hook in `hooks/`. */
function flat(
  type: "registry:hook" | "registry:lib",
  folder: string,
  extension: string,
  name: string,
  { files, ...spec }: ItemSpec & { files?: string[] }
): RegistryItem {
  return {
    categories: spec.categories,
    dependencies: spec.dependencies ?? [],
    description: spec.description,
    files: (files ?? [`${folder}/${name}.${extension}`]).map((path) =>
      fileOf(path, type)
    ),
    name,
    registryDependencies: spec.registryDependencies ?? [],
    type,
  };
}

/** The folders of `registry/lib/` that group its files by use, with the libs each holds. A lib installs to `lib/<name>.ts` whichever folder it is written in; those left out sit at the root of `lib/`. */
export const LIB_GROUPS = {
  arrangement: ["clip-player", "arrangement-player", "arrangement-session"],
  demo: ["demo-sound", "demo-samples", "demo-arrangement"],
  devices: [
    "device-library",
    "device-signal",
    "master-bus",
    "rack",
    "instrument-rack",
    "voice-pool",
    "polyphony",
    "keys-instrument",
    "instrument-controls",
    "instrument-sound",
    "manifest-worklet",
    "oversampling",
    "synced-rate",
    "simulated-levels",
  ],
  drums: [
    "drum-kit",
    "drum-rack",
    "drum-synthesis",
    "step-player",
    "drum-machine",
    "drum-machine-sound",
  ],
  editing: [
    "audio-editor",
    "audio-editor-sound",
    "script-document",
    "script-editor",
    "clip-editor",
    "audio-export",
    "undo-history",
  ],
  input: ["recording", "note-input", "record-input"],
  notes: ["note-edits"],
} as const satisfies Record<string, readonly string[]>;

/** The folders of `bases/hooks/`, by use, with the hooks each holds. A hook installs to `hooks/<name>.ts` whichever folder it is written in. */
export const HOOK_GROUPS = {
  analysis: ["use-audio-levels", "use-pitch", "use-spectrum"],
  devices: [
    "use-device-controls",
    "use-device-engines",
    "use-device-loop",
    "use-device-signal",
    "use-polyphony",
    "use-play-switch",
    "use-noise-through-eq",
    "use-master-bus",
  ],
  input: ["use-microphone", "use-midi-input", "use-audio-session"],
} as const satisfies Record<string, readonly string[]>;

const groupOf = (groups: Record<string, readonly string[]>, name: string) =>
  Object.entries(groups).find(([, names]) => names.includes(name))?.[0];

/** A lib: framework-free logic in `lib/<name>.ts` (or `lib/<group>/<name>.ts`), installed to `lib/`. */
export const libItem = (
  name: string,
  spec: ItemSpec & { files?: string[] }
): RegistryItem => {
  const group = groupOf(LIB_GROUPS, name);
  return flat("registry:lib", group ? `lib/${group}` : "lib", "ts", name, spec);
};

/** A hook: React integration in `hooks/<name>.ts` (or `hooks/<group>/<name>.ts`), installed to `hooks/`. */
export const hookItem = (
  name: string,
  spec: ItemSpec & { files?: string[] }
): RegistryItem => {
  const group = groupOf(HOOK_GROUPS, name);
  return flat(
    "registry:hook",
    group ? `hooks/${group}` : "hooks",
    "ts",
    name,
    spec
  );
};

/** A part of a device: what its file needs beyond the device's own state. */
export interface DevicePartSpec {
  /** The npm packages its file imports. */
  dependencies?: string[];
  description: string;
  /** Other items it needs besides the device's state, which every part but the state gets anyway. */
  registryDependencies?: string[];
}

/** Where a device's file sits and installs: `devices/<name>/<file>` to `components/audio-ui/devices/<name>/`. */
const deviceFile = (name: string, file: string, type: FileType) =>
  fileOf(
    `devices/${name}/${file}`,
    type,
    `components/audio-ui/devices/${name}/${file}`
  );

/**
 * A device as the registry ships it: four items from one description.
 *
 * - `<name>-device`: its state, `devices/<name>/device.ts` (and the source of
 *   its worklet, over `@/engine/kernels`, when it runs one), no panel
 *   and no audio
 * - `<name>-engine`: its Web Audio engine, `engine.ts`, over the state and
 *   `@/engine/device` (the contract it returns)
 * - `<name>-panel`: its face, `panel.tsx`, over `device-panel` and the state
 * - `<name>`: all three in one install
 *
 * `tags` are search tags the state and the engine carry besides `lib`,
 * `audio` and `device`, such as `synth`.
 */
export function deviceItems(
  name: string,
  {
    device,
    engine,
    panel,
    tags = [],
  }: {
    device: DevicePartSpec;
    engine: DevicePartSpec;
    panel: DevicePartSpec & { categories: string[] };
    tags?: string[];
  }
): RegistryItem[] {
  const categories = ["lib", "audio", "device", ...tags];
  const state = `@audio-ui/${name}-device`;
  return [
    {
      categories,
      dependencies: ["@audio-ui/icons", ...(device.dependencies ?? [])],
      description: device.description,
      files: [deviceFile(name, "device.ts", "registry:lib")],
      name: `${name}-device`,
      registryDependencies: device.registryDependencies ?? [],
      type: "registry:lib",
    },
    {
      categories,
      dependencies: engine.dependencies ?? [],
      description: engine.description,
      files: [deviceFile(name, "engine.ts", "registry:lib")],
      name: `${name}-engine`,
      registryDependencies: [...(engine.registryDependencies ?? []), state],
      type: "registry:lib",
    },
    {
      categories: panel.categories,
      dependencies: panel.dependencies ?? [],
      description: panel.description,
      files: [deviceFile(name, "panel.tsx", "registry:ui")],
      name: `${name}-panel`,
      registryDependencies: [
        "@audio-ui/device-panel",
        ...(panel.registryDependencies ?? []),
        state,
      ],
      type: "registry:ui",
    },
    {
      categories: ["device"],
      description: `The ${name.replaceAll("-", " ")} device in one install: its state, its Web Audio engine and its panel, to components/audio-ui/devices/${name}/.`,
      files: [],
      name,
      registryDependencies: [
        state,
        `@audio-ui/${name}-engine`,
        `@audio-ui/${name}-panel`,
      ],
      type: "registry:ui",
    },
  ];
}

/**
 * A lib that moved into the engine: its old install name still answers, with
 * the engine's module in place of the file, so a project that adds it gets
 * the code it was after.
 */
export function movedItem(name: string, module: string): RegistryItem {
  return {
    dependencies: [],
    description: `Moved: ${name} is part of the engine now, imported from @/lib/engine/${module}.`,
    files: [],
    name,
    registryDependencies: [`@audio-ui/engine-${module}`],
    type: "registry:lib",
  };
}

/** The engine and the GPU drawing, one item per module, installed to `lib/<set>/<module>/`; a module in pieces, one item per file besides. */
export function libModuleItems(): RegistryItem[] {
  return Object.entries(MODULE_SETS).flatMap(([set, modules]) =>
    Object.entries(modules).flatMap(([module, spec]) => {
      const name = `${set}-${module}`;
      const fileItem = (file: string) =>
        fileOf(
          `lib/${set}/${module}/${file}`,
          "registry:lib",
          `lib/${set}/${module}/${file}`
        );
      const pieces = spec.pieces
        ? spec.files.filter((file) => file !== "index.ts")
        : [];
      const pieceName = (file: string) => `${name}-${file.replace(".ts", "")}`;
      // The kernel at the version the site is built with, as a primitive asks for it.
      const packages = (names: readonly string[] = []) =>
        names.map((dependency) =>
          dependency.startsWith("@ui-sdk/")
            ? `${dependency}@${UI_SDK}`
            : dependency
        );
      const others = (names: readonly string[] = []) =>
        names.map((other) => `@audio-ui/${set}-${other}`);
      return [
        {
          // A module in pieces is its index: each piece brings what it imports.
          dependencies: spec.pieces ? [] : packages(spec.dependencies),
          description: spec.description,
          docs: spec.docs,
          files: spec.files
            .filter((file) => !pieces.includes(file))
            .map(fileItem),
          name,
          registryDependencies: spec.pieces
            ? pieces.map((file) => `@audio-ui/${pieceName(file)}`)
            : others(spec.modules),
          type: "registry:lib" as const,
        },
        ...pieces.map((file) => ({
          dependencies: packages(
            spec.pieces?.[file.replace(".ts", "")]?.dependencies
          ),
          description: `One file of ${name}: ${file}, installed alone by what imports it.`,
          files: [fileItem(file)],
          name: pieceName(file),
          registryDependencies: others(
            spec.pieces?.[file.replace(".ts", "")]?.modules
          ),
          type: "registry:lib" as const,
        })),
      ];
    })
  );
}

/**
 * The kernel's version, in every item that imports it: the one the site is
 * built and tested with. A bare name would install whatever npm's `latest` is
 * that day. `test/ui-sdk-version.test.ts` keeps it with the site's.
 */
export const UI_SDK = "0.1.0-beta.26";

/** The frameworks a primitive is rendered in, with the files each one installs. */
export interface PrimitiveFramework {
  /** The npm packages its files import, besides the primitive's. */
  dependencies: string[];
  /** Its files, relative to the primitive's folder in `primitives/<name>/`. */
  files: string[];
  name: "react" | "svelte" | "vue" | "web";
}

/**
 * A primitive as the registry ships it: one item per framework,
 * `<name>-<framework>`, from the adapter files in `primitives/<name>/`. Each
 * installs to `components/audio-ui/<name>/`. A primitive written in the
 * registry ships in each of its items, beside the adapter, so the user owns
 * both.
 */
const ADAPTER_INDEX = /^(react|vue|web)\/index(\.\w+)$/;

export function primitiveItems(
  name: string,
  frameworks: PrimitiveFramework[],
  description: string
): RegistryItem[] {
  // A primitive ships in each item, with no package of ours.
  return frameworks.map((framework) => {
    // shadcn-svelte puts a `registry:ui` file under its own `ui` folder, and
    // a `registry:component` one in `components`, which is where it belongs.
    const svelte = framework.name === "svelte";
    const type = svelte ? "registry:component" : "registry:ui";
    // Both CLIs write a `~/` target from the project's root: `src/lib/components`, where shadcn-svelte keeps its own.
    const root = svelte ? "~/src/lib/components/" : "components/";
    return {
      categories: ["primitive", framework.name],
      dependencies: [
        `@ui-sdk/core@${UI_SDK}`,
        ...framework.dependencies
          .filter((dependency) => !dependency.startsWith("@audio-ui/"))
          .map((dependency) =>
            dependency.startsWith("@ui-sdk/")
              ? `${dependency}@${UI_SDK}`
              : dependency
          ),
      ],
      description: `${description} Its ${framework.name} adapter, with the primitive it renders.`,
      files: [
        ...primitiveFiles(name).map((file) =>
          fileOf(`primitives/${file}`, type, `${root}audio-ui/${file}`)
        ),
        ...framework.files.map((file) =>
          fileOf(
            `primitives/${name}/${file}`,
            type,
            // Installed as `audio-ui/<name>/react.tsx`: the folder of an adapter in the registry is its source's alone.
            `${root}audio-ui/${name}/${file.replace(ADAPTER_INDEX, "$1$2")}`
          )
        ),
      ],
      name: `${name}-${framework.name}`,
      registryDependencies: [],
      type,
    };
  });
}

/**
 * A styled element in Vue, in Svelte and as a custom element,
 * `<name>-element-vue`, `<name>-element-svelte` and `<name>-element-web`:
 * the framework's component over the primitive's adapter, installed beside
 * it, or its components for an element of several (`Pad` and `PadItem`), and
 * for the web a module that dresses the adapter's custom elements
 * (`<name>/element.ts`). Each one wears the React element's classes, from
 * `<name>-parts.ts`, which it installs too; a page without Tailwind takes the
 * element's sheet instead, plain CSS on its parts (`/css/<style>/<name>.css`).
 */
export function styledItems(
  name: string,
  components: string | readonly string[],
  description: string
): RegistryItem[] {
  const parts = (root: string, type: FileType) =>
    fileOf(
      `audio-ui/elements/${name}-parts.ts`,
      type,
      `${root}audio-ui/${name}-parts.ts`
    );
  const sfc = (["vue", "svelte"] as const).map((framework): RegistryItem => {
    const svelte = framework === "svelte";
    const type = svelte ? "registry:component" : "registry:ui";
    const root = svelte ? "~/src/lib/components/" : "components/";
    const files = (typeof components === "string" ? [components] : components)
      .map((component) => `${component}.${framework}`)
      .map((file) =>
        fileOf(
          `audio-ui/elements/${framework}/${file}`,
          type,
          `${root}audio-ui/${name}/${file}`
        )
      );
    return {
      categories: [name, framework],
      dependencies: [],
      description: `${description} Its ${framework} ${files.length > 1 ? "components" : "component"}, in the React element's classes.`,
      files: [...files, parts(root, type)],
      name: `${name}-element-${framework}`,
      registryDependencies: [`@audio-ui/${name}-${framework}`],
      type,
    };
  });
  return [
    ...sfc,
    {
      categories: [name, "web"],
      dependencies: [],
      description: `${description} Its custom element, in the React element's anatomy and classes.`,
      files: [
        fileOf(
          `audio-ui/elements/web/${name}.ts`,
          "registry:ui",
          `components/audio-ui/${name}/element.ts`
        ),
        fileOf(
          "audio-ui/elements/dress.ts",
          "registry:ui",
          "components/audio-ui/dress.ts"
        ),
        parts("components/", "registry:ui"),
      ],
      name: `${name}-element-web`,
      registryDependencies: [`@audio-ui/${name}-web`],
      type: "registry:ui",
    },
  ];
}

/** How a styled editor installs in a framework: the type of its files, and where they go. */
const EDITOR_FRAMEWORKS = {
  svelte: {
    drawn: "Svelte component",
    root: "~/src/lib/components/audio-ui/",
    type: "registry:component",
  },
  vue: {
    drawn: "Vue component",
    root: "components/audio-ui/",
    type: "registry:ui",
  },
  web: {
    drawn: "custom element",
    root: "components/audio-ui/",
    type: "registry:ui",
  },
} as const;

/**
 * A styled editor's items, `<name>-element-vue`, `<name>-element-svelte` and
 * `<name>-element-web`, over its headless adapter: the Vue module installs as
 * `<name>/<Name>.ts` (`piano-roll/PianoRoll.ts`), the Svelte one as
 * `<name>/<Name>.svelte`, the web one as `<name>/element.ts`, each with the
 * parts file the React element reads and the `shared` files of
 * `audio-ui/elements/`, and `dress.ts` where it dresses the parts. `dressed`
 * gives the Vue and Svelte ones a root that dresses the parts their author
 * composes, the Svelte kit a module (`timeline/Timeline.ts`) beside that root
 * (`TimelineRoot.svelte`); `pieces` names the other components the Svelte one
 * is made of; `uses` the adapters each draws besides its own.
 */
export function editorItems(
  name: string,
  description: string,
  {
    dependencies = [],
    dressed = false,
    pieces = [],
    shared = [],
    uses = [],
  }: {
    dependencies?: string[];
    dressed?: boolean;
    pieces?: string[];
    shared?: string[];
    uses?: string[];
  } = {}
): RegistryItem[] {
  const pascal = name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return (["vue", "svelte", "web"] as const).map((framework): RegistryItem => {
    const { drawn, root, type } = EDITOR_FRAMEWORKS[framework];
    const file = (source: string, target: string) =>
      fileOf(`audio-ui/elements/${source}`, type, `${root}${target}`);
    const own = {
      svelte: [
        ...(dressed ? [file(`svelte/${name}.ts`, `${name}/${pascal}.ts`)] : []),
        ...[dressed ? `${pascal}Root` : pascal, ...pieces].map((piece) =>
          file(`svelte/${piece}.svelte`, `${name}/${piece}.svelte`)
        ),
      ],
      vue: [
        file(`vue/${name}.ts`, `${name}/${pascal}.ts`),
        ...(dressed ? [file("vue/dressed.ts", "dressed.ts")] : []),
      ],
      web: [file(`web/${name}.ts`, `${name}/element.ts`)],
    }[framework];
    return {
      categories: [name, framework],
      dependencies,
      description: `${description} Its ${drawn}, in the React element's anatomy and classes.`,
      files: [
        ...own,
        ...[
          ...(framework === "web" || dressed ? ["dress.ts"] : []),
          `${name}-parts.ts`,
          ...shared,
        ].map((source) => file(source, source)),
      ],
      name: `${name}-element-${framework}`,
      registryDependencies: [name, ...uses].map(
        (item) => `@audio-ui/${item}-${framework}`
      ),
      type,
    };
  });
}

/**
 * The files the rest of the registry reads of the primitives, one item each:
 * installed to `components/audio-ui/`, where the adapters write the same
 * files, which the CLI skips as identical.
 */
export function sharedItems(): RegistryItem[] {
  return Object.entries(SHARED_ITEMS).map(([name, item]) => ({
    categories: ["primitive"],
    dependencies: item.uiSdk ? [`@ui-sdk/core@${UI_SDK}`] : [],
    description: item.description,
    files: item.files.map((file) =>
      fileOf(`primitives/${file}`, "registry:ui", `components/audio-ui/${file}`)
    ),
    name,
    type: "registry:ui",
  }));
}

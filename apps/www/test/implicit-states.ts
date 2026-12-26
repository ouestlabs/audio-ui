/**
 * Finds the implicit state machines of a source: two or more flags kept by one
 * function, component or class. A flag is a boolean that lasts: a `let` that
 * closures both set and read, a `useState` or a `useRef` of a boolean, or a
 * class's own field. One set and read in the same run of a function is a plain
 * variable, and one flag alone already is one value.
 *
 * It reads the shape of the code, not what it does: flags spread over several
 * functions, or kept as properties of one object, pass unseen.
 */

// Its package ships no types: named in a variable, TypeScript does not look for them.
const BABEL: string = "@babel/core";
const { parseSync, traverse } = await import(BABEL);

// What is read of Babel's nodes and paths.
interface Node {
  type: string;
  [key: string]: any;
}
interface Path {
  findParent: (is: (path: Path) => boolean) => Path | null;
  getFunctionParent: () => Path | null;
  isClass: () => boolean;
  node: Node;
  parent: Node;
  parentPath: Path | null;
  scope: {
    getBinding: (
      name: string
    ) => { constantViolations: Path[]; referencePaths: Path[] } | undefined;
  };
}

const COMPARISONS = new Set(["==", "===", "!=", "!==", "<", "<=", ">", ">="]);
const HOOKS = new Set(["useState", "useRef"]);

/** Whether an expression can only be a boolean, as it is written. */
function isBoolean(node?: Node | null): boolean {
  switch (node?.type) {
    case "BooleanLiteral":
      return true;
    case "UnaryExpression":
      return node.operator === "!";
    case "BinaryExpression":
      return COMPARISONS.has(node.operator);
    case "LogicalExpression":
      return isBoolean(node.right);
    case "ArrowFunctionExpression":
      return isBoolean(node.body);
    default:
      return false;
  }
}

const isBooleanType = (node?: Node | null) => node?.type === "TSBooleanKeyword";

/** The name a function or a class is known by: its own, the variable or property it is given to, or the call it is passed to, inside the function around it. */
function nameOf(path: Path | null): string {
  if (!path) {
    return "module";
  }
  const { node, parent, parentPath } = path;
  const named = node.id?.name ?? node.key?.name ?? node.key?.id?.name;
  if (named) {
    return named;
  }
  if (parent.type === "VariableDeclarator" && parent.id.name) {
    return parent.id.name;
  }
  if (parent.type === "ObjectProperty" && parent.key.name) {
    return parent.key.name;
  }
  if (parent.type !== "CallExpression") {
    return `${nameOf(path.getFunctionParent())} > function`;
  }
  const call = parent.callee.name ?? parent.callee.property?.name ?? "call";
  const assigned = parentPath?.parent;
  return assigned?.type === "VariableDeclarator" && assigned.id.name
    ? assigned.id.name
    : `${nameOf(path.getFunctionParent())} > ${call}`;
}

/** Whether closures both set and read the variable, so it outlives the run that declares it. */
function isKept(path: Path): boolean {
  const owner = path.getFunctionParent()?.node;
  const binding = path.scope.getBinding(path.node.id.name);
  const inClosure = (at: Path) => at.getFunctionParent()?.node !== owner;
  return Boolean(
    binding?.constantViolations.some(inClosure) &&
      binding.referencePaths.some(inClosure)
  );
}

/** The flag a declaration keeps, or null. */
function flagOf(path: Path): string | null {
  const { id, init } = path.node;
  if (init?.type === "CallExpression") {
    const hook = init.callee.name ?? init.callee.property?.name;
    const [type] = init.typeParameters?.params ?? [];
    if (
      HOOKS.has(hook) &&
      (isBooleanType(type) || isBoolean(init.arguments[0]))
    ) {
      return (id.type === "ArrayPattern" ? id.elements[0] : id)?.name ?? null;
    }
  }
  const isFlag =
    path.parent.kind === "let" &&
    id.type === "Identifier" &&
    (isBoolean(init) || isBooleanType(id.typeAnnotation?.typeAnnotation)) &&
    isKept(path);
  return isFlag ? id.name : null;
}

/** The implicit machines of a source, each as `owner: flag, flag`. */
export function implicitStates(source: string, filename: string): string[] {
  const plugins = filename.endsWith("x")
    ? ["typescript", "jsx"]
    : ["typescript"];
  const owners = new Map<Node | undefined, { flags: string[]; name: string }>();
  const keep = (owner: Path | null, flag: string) => {
    const known = owners.get(owner?.node);
    if (known) {
      known.flags.push(flag);
    } else {
      owners.set(owner?.node, { flags: [flag], name: nameOf(owner) });
    }
  };
  const field = (path: Path) => {
    const {
      key,
      readonly,
      static: isStatic,
      typeAnnotation,
      value,
    } = path.node;
    if (
      !(isStatic || readonly) &&
      (isBoolean(value) || isBooleanType(typeAnnotation?.typeAnnotation)) &&
      value?.type !== "ArrowFunctionExpression"
    ) {
      keep(
        path.findParent((parent) => parent.isClass()),
        key.name ?? key.id?.name
      );
    }
  };
  traverse(
    parseSync(source, {
      babelrc: false,
      configFile: false,
      filename,
      parserOpts: { plugins },
    }),
    {
      ClassPrivateProperty: field,
      ClassProperty: field,
      VariableDeclarator: (path: Path) => {
        const flag = flagOf(path);
        if (flag) {
          keep(path.getFunctionParent(), flag);
        }
      },
    }
  );
  return [...owners.values()]
    .filter(({ flags }) => flags.length > 1)
    .map(({ flags, name }) => `${name}: ${flags.sort().join(", ")}`)
    .sort();
}

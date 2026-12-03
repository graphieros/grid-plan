// Guarantees that `grid-plan` works without the optional `three` peer.
// Bundlers resolve every import reachable from an entry, including lazy
// `import()` calls, so `three` must not be reachable from dist/grid-plan.js at
// all. Only the `grid-plan/3d` entry may reach it.
import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseAst } from "vite";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const isThree = (specifier) => /^three(\/|$)/.test(specifier);

function sourceOf(node) {
  if (node.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
}

function importsOf(file) {
  const specifiers = [];
  const visit = (node) => {
    if (!node || typeof node.type !== "string") return;
    if (
      node.source &&
      [
        "ImportDeclaration",
        "ExportNamedDeclaration",
        "ExportAllDeclaration",
        "ImportExpression",
      ].includes(node.type)
    ) {
      const specifier = sourceOf(node.source);
      if (specifier === null) {
        throw new Error(`Non-static import in ${relative(dist, file)}.`);
      }
      specifiers.push(specifier);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  };
  visit(parseAst(readFileSync(file, "utf8")));
  return specifiers;
}

// Returns the chain of files leading to a `three` import, or null.
function findThree(entry) {
  const seen = new Set();
  const walk = (file, chain) => {
    if (seen.has(file)) return null;
    seen.add(file);
    for (const specifier of importsOf(file)) {
      if (isThree(specifier)) return [...chain, specifier];
      if (specifier.startsWith(".")) {
        const next = join(dirname(file), specifier);
        const found = walk(next, [...chain, relative(dist, next)]);
        if (found) return found;
      }
    }
    return null;
  };
  return walk(join(dist, entry), [entry]);
}

const leak = findThree("grid-plan.js");
if (leak) {
  console.error(`three is reachable from grid-plan: ${leak.join(" -> ")}`);
  process.exit(1);
}
// Sanity check that the walker sees three when it is actually imported.
if (!findThree("3d.js")) {
  console.error("Expected grid-plan/3d to reach three; the check is broken.");
  process.exit(1);
}
console.log("grid-plan never reaches three; only grid-plan/3d does.");

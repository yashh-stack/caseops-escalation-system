import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const outputPath = resolve(projectRoot, "artifacts/frontend.cdx.json");
const [root] = JSON.parse(
  execFileSync("pnpm", ["ls", "--json", "--depth", "Infinity"], {
    cwd: projectRoot,
    encoding: "utf8",
  })
);
const components = new Map();

function toPurl(name, version) {
  const encodedName = name.startsWith("@") ? name.replace("/", "%2F") : name;
  return `pkg:npm/${encodedName}@${version}`;
}

function visit(dependencies = {}) {
  for (const [fallbackName, dependency] of Object.entries(dependencies)) {
    if (!dependency || typeof dependency !== "object" || !dependency.version)
      continue;
    const name = dependency.from ?? fallbackName;
    const purl = toPurl(name, dependency.version);
    components.set(purl, {
      type: "library",
      name,
      version: dependency.version,
      purl,
    });
    visit(dependency.dependencies);
  }
}

visit(root.dependencies);
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(
  outputPath,
  `${JSON.stringify({ bomFormat: "CycloneDX", specVersion: "1.6", version: 1, metadata: { component: { type: "application", name: root.name, version: root.version } }, components: [...components.values()].sort((a, b) => a.purl.localeCompare(b.purl)) }, null, 2)}\n`
);

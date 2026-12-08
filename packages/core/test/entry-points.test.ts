import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = resolve(__dirname, "../src");
const manifest = JSON.parse(
  readFileSync(resolve(__dirname, "../package.json"), "utf8"),
);
const optionalSdks = Object.keys(manifest.peerDependenciesMeta);

/** Every bare package a source file reaches through its relative imports. */
function packagesReachedFrom(entry: string): Set<string> {
  const packages = new Set<string>();
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(
      /(?:from|import)\s*\(?\s*["']([^"']+)["']/g,
    )) {
      const specifier = match[1];
      if (!specifier.startsWith(".")) {
        const parts = specifier.split("/");
        packages.add(
          specifier.startsWith("@") ? `${parts[0]}/${parts[1]}` : parts[0],
        );
        continue;
      }
      const base = join(dirname(file), specifier);
      const target = [`${base}.ts`, join(base, "index.ts")].find(existsSync);
      if (!target) throw new Error(`cannot resolve ${specifier} from ${file}`);
      visit(target);
    }
  };
  visit(join(src, entry));
  return packages;
}

describe("entry points", () => {
  it("the root entry reaches none of the optional SDKs", () => {
    const reached = packagesReachedFrom("index.ts");
    expect(optionalSdks.sort()).toEqual([
      "@anthropic-ai/claude-agent-sdk",
      "@langchain/core",
      "@open-wallet-standard/core",
      "@openai/agents",
    ]);
    for (const sdk of optionalSdks) expect(reached.has(sdk)).toBe(false);
    // Everything the root does reach is a declared dependency.
    for (const name of reached) {
      if (name.startsWith("node:")) continue;
      expect(Object.keys(manifest.dependencies)).toContain(name);
    }
  });

  it.each([
    ["langchain/index.ts", "@langchain/core"],
    ["openai/index.ts", "@openai/agents"],
    ["claude/index.ts", "@anthropic-ai/claude-agent-sdk"],
    ["utils/owsWallet.ts", "@open-wallet-standard/core"],
  ])("%s reaches only its own optional SDK", (entry, sdk) => {
    const reached = packagesReachedFrom(entry);
    expect(reached.has(sdk)).toBe(true);
    for (const other of optionalSdks.filter((name) => name !== sdk)) {
      expect(reached.has(other)).toBe(false);
    }
  });

  it("every optional SDK is a peer dependency and none is a dependency", () => {
    for (const sdk of optionalSdks) {
      expect(manifest.peerDependencies[sdk]).toBeTruthy();
      expect(manifest.peerDependenciesMeta[sdk].optional).toBe(true);
      expect(manifest.dependencies[sdk]).toBeUndefined();
    }
  });
});

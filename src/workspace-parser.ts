import * as path from "path";
import * as fs from "fs";
import type { WorkspaceManifestType, PackageEntry, WorkspaceConfig } from "./types.js";

type PackageJsonWorkspaces = string[] | { packages?: string[] };

/**
 * Detect which workspace manifest format is present in the root directory.
 * Checks for pnpm-workspace.yaml first, then package.json workspaces, then turbo.json.
 * @param rootDir - Absolute path to the monorepo root directory
 * @returns The detected manifest type ('pnpm', 'yarn', 'npm', 'turbo') or null if none found
 * @example
 * const type = detectManifestType("/home/user/monorepo");
 * if (type === "pnpm") { /* handle pnpm *\/ }
 */
export function detectManifestType(rootDir: string): WorkspaceManifestType | null {
  if (fs.existsSync(path.join(rootDir, "pnpm-workspace.yaml"))) {
    return "pnpm";
  }

  const pkgJsonPath = path.join(rootDir, "package.json");
  if (fs.existsSync(pkgJsonPath)) {
    try {
      const content = fs.readFileSync(pkgJsonPath, "utf-8");
      const pkg = JSON.parse(content) as { workspaces?: PackageJsonWorkspaces };
      if (pkg.workspaces) {
        return Array.isArray(pkg.workspaces) ? "yarn" : "npm";
      }
    } catch {
      // Continue to check turbo if package.json is unreadable
    }
  }

  if (fs.existsSync(path.join(rootDir, "turbo.json"))) {
    return "turbo";
  }

  return null;
}

/**
 * Parse a minimal YAML subset to extract the packages array from pnpm-workspace.yaml.
 * Handles the format: packages:\n  - 'packages/*'
 */
function parsePnpmYaml(content: string): readonly string[] {
  const patterns: string[] = [];
  const lines = content.split(/\r?\n/);
  let inPackages = false;
  let baseIndent = -1;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("packages:")) {
      inPackages = true;
      baseIndent = line.indexOf("packages:");
      continue;
    }

    if (inPackages) {
      if (trimmed.length === 0 || trimmed.startsWith("#")) continue;

      const currentIndent = line.length - line.trimStart().length;
      if (currentIndent <= baseIndent && trimmed.length > 0) {
        inPackages = false;
        continue;
      }

      const match = trimmed.match(/^- ["']?(.+?)["']?$/);
      if (match?.[1]) {
        patterns.push(match[1]);
      }
    }
  }

  return patterns;
}

/**
 * Expand simple glob patterns (e.g., "packages/*") into concrete directory paths.
 * Only supports single wildcards at the final path segment.
 */
function expandGlobs(rootDir: string, patterns: readonly string[]): readonly string[] {
  const results: string[] = [];

  for (const pattern of patterns) {
    if (!pattern.includes("*")) {
      results.push(pattern);
      continue;
    }

    const starIndex = pattern.indexOf("*");
    const lastSlash = pattern.lastIndexOf("/", starIndex);

    if (lastSlash === -1 || pattern.includes("*", starIndex + 1)) {
      results.push(pattern);
      continue;
    }

    const baseDir = pattern.slice(0, lastSlash);
    const fullBasePath = path.join(rootDir, baseDir);

    try {
      const entries = fs.readdirSync(fullBasePath, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          results.push(path.join(baseDir, entry.name));
        }
      }
    } catch {
      // Directory doesn't exist or is inaccessible; skip this pattern
    }
  }

  return results;
}

/**
 * Resolve glob patterns into concrete PackageEntry objects by locating package.json files.
 * Skips directories without a valid package.json or without a name field.
 * @param rootDir - Absolute path to the monorepo root
 * @param patterns - Glob patterns such as ["packages/*", "apps/*"]
 * @returns Array of package entries with resolved metadata
 * @example
 * const entries = resolvePackageEntries("/repo", ["packages/*"]);
 * // Returns: [{ name: "@scope/pkg", rootPath: "/repo/packages/pkg", globPatterns: [...] }]
 */
export function resolvePackageEntries(
  rootDir: string,
  patterns: readonly string[]
): readonly PackageEntry[] {
  const entries: PackageEntry[] = [];
  const dirs = expandGlobs(rootDir, patterns);

  for (const dir of dirs) {
    const absolutePath = path.isAbsolute(dir) ? dir : path.join(rootDir, dir);
    const pkgJsonPath = path.join(absolutePath, "package.json");

    let pkgContent: string;
    try {
      pkgContent = fs.readFileSync(pkgJsonPath, "utf-8");
    } catch {
      continue;
    }

    let pkg: { name?: string };
    try {
      pkg = JSON.parse(pkgContent) as { name?: string };
    } catch {
      continue;
    }

    if (!pkg.name) continue;

    entries.push({
      name: pkg.name,
      rootPath: absolutePath,
      globPatterns: ["src/**/*", "lib/**/*", "dist/**/*", "index.*"],
    });
  }

  return entries;
}

/**
 * Parse a workspace manifest and return a normalized WorkspaceConfig.
 * Dispatches to the appropriate parser based on manifest type.
 * @param rootDir - Absolute path to the monorepo root directory
 * @param manifestType - The type of manifest to parse (from detectManifestType)
 * @returns Normalized workspace configuration with all discovered packages
 * @throws {Error} If the manifest file is missing, malformed, or contains no valid packages
 * @example
 * const config = parseWorkspaceManifest("/repo", "pnpm");
 * console.log(config.packages.map(p => p.name));
 */
export function parseWorkspaceManifest(
  rootDir: string,
  manifestType: WorkspaceManifestType
): WorkspaceConfig {
  switch (manifestType) {
    case "pnpm": {
      const yamlPath = path.join(rootDir, "pnpm-workspace.yaml");
      let content: string;
      try {
        content = fs.readFileSync(yamlPath, "utf-8");
      } catch {
        throw new Error(`Failed to read pnpm-workspace.yaml at ${yamlPath}`);
      }

      const patterns = parsePnpmYaml(content);
      if (patterns.length === 0) {
        throw new Error(`No packages array found in pnpm-workspace.yaml`);
      }

      const packages = resolvePackageEntries(rootDir, patterns);
      if (packages.length === 0) {
        throw new Error(`No valid packages found for patterns in pnpm-workspace.yaml`);
      }

      return { rootDir, packages };
    }

    case "yarn":
    case "npm": {
      const pkgPath = path.join(rootDir, "package.json");
      let content: string;
      try {
        content = fs.readFileSync(pkgPath, "utf-8");
      } catch {
        throw new Error(`Failed to read package.json at ${pkgPath}`);
      }

      let pkg: { workspaces?: PackageJsonWorkspaces };
      try {
        pkg = JSON.parse(content) as { workspaces?: PackageJsonWorkspaces };
      } catch (err) {
        throw new Error(
          `Invalid JSON in package.json: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      const patterns = Array.isArray(pkg.workspaces)
        ? pkg.workspaces
        : pkg.workspaces?.packages ?? [];

      if (patterns.length === 0) {
        throw new Error(`No workspace patterns defined in package.json`);
      }

      const packages = resolvePackageEntries(rootDir, patterns);
      if (packages.length === 0) {
        throw new Error(`No valid packages found matching workspace patterns in package.json`);
      }

      return { rootDir, packages };
    }

    case "turbo": {
      const turboPath = path.join(rootDir, "turbo.json");
      if (!fs.existsSync(turboPath)) {
        throw new Error(`turbo.json not found at ${turboPath}`);
      }

      const pkgPath = path.join(rootDir, "package.json");
      let content: string;
      try {
        content = fs.readFileSync(pkgPath, "utf-8");
      } catch {
        throw new Error(
          `turbo.json requires package.json with workspaces, but package.json not found at ${pkgPath}`
        );
      }

      let pkg: { workspaces?: PackageJsonWorkspaces };
      try {
        pkg = JSON.parse(content) as { workspaces?: PackageJsonWorkspaces };
      } catch (err) {
        throw new Error(
          `Invalid JSON in package.json: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      const patterns = Array.isArray(pkg.workspaces)
        ? pkg.workspaces
        : pkg.workspaces?.packages ?? [];

      if (patterns.length === 0) {
        throw new Error(`turbo.json detected but no workspaces defined in package.json`);
      }

      const packages = resolvePackageEntries(rootDir, patterns);
      if (packages.length === 0) {
        throw new Error(`No valid packages found in turbo monorepo`);
      }

      return { rootDir, packages };
    }

    default:
      throw new Error(`Unsupported manifest type: ${manifestType satisfies never}`);
  }
}
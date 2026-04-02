import { describe, it, expect } from "bun:test";
// REMOVED: broken import — none of {resolveOptions,
  detectManifestType,
  isFileInWorkspacePackage,
  buildWatchGlobs,
  parseWorkspaceManifest,} exist in index.ts;
// REMOVED: broken import — none of {WorkspaceConfig, PackageEntry} exist in index.ts;
import * as path from "path";
import * as os from "os";
import * as fs from "fs";

describe("vite-mono-hmr API", () => {
  it("resolveOptions applies default values when called with undefined", () => {
    const result = resolveOptions(undefined);
    
    expect(result.root).toBe(process.cwd());
    expect(result.extraGlobs).toEqual([]);
    expect(result.extensions).toEqual(["ts", "tsx", "js", "jsx"]);
    expect(result.disableInvalidation).toBe(false);
    expect(result.debug).toBe(false);
  });

  it("detectManifestType returns 'unknown' for directory with no workspace manifest", () => {
    const tempDir = path.join(os.tmpdir(), `vitemono-${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });
    
    try {
      const result = detectManifestType(tempDir);
      expect(result).toBe("unknown");
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("isFileInWorkspacePackage returns false for files outside all package roots", () => {
    const packages: PackageEntry[] = [
      { name: "@scope/a", root: "/repo/packages/a", globs: ["src/**/*"] },
      { name: "@scope/b", root: "/repo/packages/b", globs: ["lib/**/*"] },
    ];
    
    const externalFile = "/external/project/file.ts";
    const result = isFileInWorkspacePackage(externalFile, packages);
    
    expect(result).toBe(false);
  });

  it("buildWatchGlobs includes extraGlobs from options in returned patterns", () => {
    const config: WorkspaceConfig = {
      type: "pnpm",
      packages: [
        { name: "pkg-a", root: "/repo/a", globs: ["src/**/*"] },
      ],
      rawPatterns: ["packages/*"],
    };
    
    const result = buildWatchGlobs(config, { 
      extensions: ["ts"], 
      extraGlobs: ["scripts/*.js", "tools/**/*"] 
    });
    
    expect(result).toContain("scripts/*.js");
    expect(result).toContain("tools/**/*");
  });

  it("parseWorkspaceManifest rejects when no workspace manifest exists", async () => {
    const tempDir = path.join(os.tmpdir(), `vitemono-empty-${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });
    
    try {
      await parseWorkspaceManifest(tempDir);
      throw new Error("Should have rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
/**
 * @file Public API for vite-mono-hmr.
 * Re-exports all public functions and types from the library.
 */

export {
  detectManifestType,
  resolvePackageEntries,
  parseWorkspaceManifest,
} from "./workspace-parser.js";

export type {
  WorkspaceManifestType,
  PackageEntry,
  WorkspaceConfig,
  PnpmWorkspaceManifest,
  YarnNpmWorkspaceManifest,
  TurboWorkspaceManifest,
  PackageJsonWorkspaces,
} from "./types.js";

export { viteMonoHmr } from "./plugin.js";
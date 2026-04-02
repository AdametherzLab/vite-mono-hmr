/**
 * Discriminated union representing the source format of workspace configuration.
 */
export type WorkspaceManifestType =
  | { readonly kind: 'pnpm'; readonly patterns: readonly string[] }
  | { readonly kind: 'yarn'; readonly patterns: readonly string[] }
  | { readonly kind: 'turbo'; readonly patterns: readonly string[] }
  | { readonly kind: 'npm'; readonly patterns: readonly string[] };

/**
 * Normalized metadata for a single package within the monorepo workspace.
 */
export interface PackageEntry {
  /** Package name as declared in package.json */
  readonly name: string;
  /** Absolute filesystem path to the package root directory */
  readonly rootPath: string;
  /** Glob patterns relative to rootPath that should be watched for changes */
  readonly globPatterns: readonly string[];
}

/**
 * Normalized workspace configuration extracted from any supported manifest format.
 */
export interface WorkspaceConfig {
  /** Absolute path to the monorepo root directory */
  readonly rootDir: string;
  /** All discovered packages with normalized metadata */
  readonly packages: readonly PackageEntry[];
}

/**
 * User-facing configuration options for the vite-mono-hmr plugin.
 */
export interface MonoHmrOptions {
  /**
   * Absolute or relative path to monorepo root.
   * If omitted, defaults to the current working directory.
   */
  readonly rootDir?: string;

  /**
   * Package names or glob patterns to exclude from HMR watching.
   * Useful for excluding build artifacts or heavy packages.
   */
  readonly ignoredPackages?: readonly string[];

  /**
   * Additional glob patterns to watch beyond auto-detected workspace packages.
   * Patterns are resolved relative to the monorepo root.
   */
  readonly extraGlobs?: readonly string[];

  /**
   * Enable verbose debug logging to stderr for troubleshooting
   * workspace detection and HMR propagation issues.
   * @default false
   */
  readonly debug?: boolean;
}

/**
 * Fully resolved internal configuration with all defaults applied.
 * This is computed once at plugin initialization and remains immutable.
 */
export interface ResolvedMonoHmrOptions {
  /** Absolute path to monorepo root directory */
  readonly rootDir: string;
  /** Normalized list of package names/patterns to exclude from watching */
  readonly ignoredPackages: readonly string[];
  /** Additional user-specified glob patterns to watch */
  readonly extraGlobs: readonly string[];
  /** Whether debug logging is enabled */
  readonly debug: boolean;
}
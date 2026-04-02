# vite-mono-hmr 🔥

[![CI](https://github.com/AdametherzLab/vite-mono-hmr/actions/workflows/ci.yml/badge.svg)](https://github.com/AdametherzLab/vite-mono-hmr/actions) [![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Zero-config Vite plugin that auto-detects your monorepo workspace structure and fixes cross-package HMR. No more manual glob patterns or mysterious hot-reload failures when editing sibling packages.

**The Problem:** Vite's HMR server watches your Vite root, but ignores file changes in symlinked workspace packages (pnpm/Yarn/npm workspaces). You either hardcode brittle glob patterns or suffer full-page reloads. This plugin reads your workspace manifest once, generates the correct `server.watch` configuration, and force-invalidates the module graph when upstream packages change.

## Features

- ✅ Auto-detects pnpm-workspace.yaml, Yarn workspaces, npm workspaces, and turbo.json
- ✅ Generates correct `server.watch` globs without manual configuration
- ✅ Force-invalidates Vite's module graph when upstream packages change
- ✅ Eliminates full-page reloads on sibling package edits
- ✅ 100% TypeScript strict mode, zero runtime dependencies

## Installation

```bash
npm install @adametherzlab/vite-mono-hmr
# or
bun add @adametherzlab/vite-mono-hmr
# or
pnpm add @adametherzlab/vite-mono-hmr
# or
yarn add @adametherzlab/vite-mono-hmr
```

Requires Vite 4.0.0+ and Node.js 18+ (Bun 1.0+ supported).

## Quick Start

```typescript
// REMOVED external import: import { defineConfig } from 'vite';
// REMOVED external import: import { viteMonoHmr } from '@adametherzlab/vite-mono-hmr';

export default defineConfig({
  plugins: [viteMonoHmr()]
});
```

## Supported Workspace Formats

| Format | Manifest File | Detection Priority |
|--------|--------------|-------------------|
| pnpm | `pnpm-workspace.yaml` | 1st |
| Yarn | `package.json` workspaces | 2nd |
| npm | `package.json` workspaces | 3rd |
| Turbo | `turbo.json` | 4th |

## API Reference

### `viteMonoHmr(options?)`

**Parameters:**
- `options` — `MonoHmrOptions` (optional)
  - `root?: string` — Absolute path to monorepo root. Default: `process.cwd()`
  - `manifestType?: 'auto' | WorkspaceManifestType` — Force specific format. Default: `'auto'`
  - `logLevel?: 'silent' | 'info' | 'debug'` — Console output verbosity. Default: `'info'`
  - `include?: readonly string[]` — Additional glob patterns to watch. Default: `[]`
  - `exclude?: readonly string[]` — Patterns to ignore. Default: `['**/node_modules/**', '**/dist/**']`

**Returns:** `Plugin` — Standard Vite plugin object.

**Example:**
```typescript
import * as path from 'path';
viteMonoHmr({ root: path.join(__dirname, '..'), logLevel: 'debug' })
```

### `detectManifestType(rootDir)`

**Signature:** `(rootDir: string) => WorkspaceManifestType | null`

**Example:**
```typescript
const type: WorkspaceManifestType | null = detectManifestType(process.cwd());
if (type === null) throw new Error('No workspace manifest found');
```

### `parseWorkspaceManifest(rootDir, manifestType)`

**Signature:** `(rootDir: string, manifestType: WorkspaceManifestType) => WorkspaceConfig`

**Throws:** `Error` if manifest is missing, malformed, or contains no valid packages.

**Example:**
```typescript
const config: WorkspaceConfig = parseWorkspaceManifest('/repo', 'pnpm');
console.log(config.packages.map((p: PackageEntry) => p.name));
```

### `resolvePackageEntries(rootDir, patterns)`

**Signature:** `(rootDir: string, patterns: readonly string[]) => PackageEntry[]`

**Example:**
```typescript
const entries: PackageEntry[] = resolvePackageEntries('/repo', ['packages/*']);
// Returns: [{ name: '@scope/lib', rootPath: '/repo/packages/lib', ... }]
```

### Types

```typescript
type WorkspaceManifestType = 'pnpm' | 'yarn' | 'npm' | 'turbo';

interface PackageEntry {
  readonly name: string;
  readonly rootPath: string;
  readonly packageJsonPath: string;
  readonly globPatterns: readonly string[];
}

interface WorkspaceConfig {
  readonly rootDir: string;
  readonly manifestType: WorkspaceManifestType;
  readonly packages: readonly PackageEntry[];
}

interface MonoHmrOptions {
  readonly root?: string;
  readonly manifestType?: 'auto' | WorkspaceManifestType;
  readonly logLevel?: 'silent' | 'info' | 'debug';
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
}
```

## Troubleshooting

### "No workspace manifest found"
Ensure your `vite.config.ts` is inside the monorepo root (or specify the `root` option). The plugin looks for `pnpm-workspace.yaml`, then `package.json` workspaces, then `turbo.json`. Run with `logLevel: 'debug'` to see which paths were checked.

### File changes not detected (extensions not watched)
### Full page reload instead of hot update
## Compatibility Matrix

| Vite Version | Plugin Version | Node.js | Status |
|-------------|----------------|---------|--------|
| ^5.0.0 | 2.x | ≥18 | ✅ Fully supported |
| ^4.0.0 | 1.x | ≥18 | ✅ Supported (maintenance) |
| <4.0.0 | — | — | ❌ Not supported |

## Advanced Usage

```typescript
import * as path from 'path';
// REMOVED external import: import { defineConfig } from 'vite';
// REMOVED external import: import { viteMonoHmr, detectManifestType, parseWorkspaceManifest } from '@adametherzlab/vite-mono-hmr';

const root: string = path.join(__dirname, '..');
const type: WorkspaceManifestType | null = detectManifestType(root);
if (!type) throw new Error('No workspace manifest found in ' + root);

const config: WorkspaceConfig = parseWorkspaceManifest(root, type);
console.log(`Found ${config.packages.length} packages to watch`);

export default defineConfig({
  plugins: [
    viteMonoHmr({ 
      root, 
      manifestType: type,
      exclude: ['**/node_modules/**', '**/*.test.ts'] 
    })
  ]
});
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## License

MIT (c) [AdametherzLab](https://github.com/AdametherzLab)
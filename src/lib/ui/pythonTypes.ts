/* SPDX-License-Identifier: AGPL-3.0-only */
/**
 * Pyodide REPL Types
 * Message protocol for main thread and worker communication
 */

// ============================================================================
// Request Messages (Main Thread to Worker)
// ============================================================================

/** Package versions to install (pip name to version without 'v' prefix) */
export type PackageVersions = Record<string, string>;

/** Package to install in Pyodide (pip name, import name, pre-release flag) */
export interface PyodidePackageInfo {
	pip: string;
	import: string;
	pre: boolean;
}

export interface PythonEnvironment {
	packages: PyodidePackageInfo[];
	versions?: PackageVersions;
	assetOrigin?: string;
}

export type WorkerRequest =
	| { type: 'init'; environment: PythonEnvironment }
	| { type: 'exec'; code: string }
	| { type: 'reset' };

// ============================================================================
// Response Messages (Worker to Main Thread)
// ============================================================================

export type WorkerResponse =
	| { type: 'ready' }
	| { type: 'progress'; message: string }
	| { type: 'stdout'; text: string }
	| { type: 'stderr'; text: string }
	| { type: 'plot'; data: string } // base64 SVG
	| { type: 'result' }
	| { type: 'error'; error: string; fatal: boolean };

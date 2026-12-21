/**
 * Dynamic index loading utilities for versioned search and crossref.
 *
 * Indexes are loaded per-version from:
 * - /{package}/{tag}/search-index.json
 * - /{package}/{tag}/crossref-index.json
 */

import { writable } from 'svelte/store';
import { base } from '$app/paths';
import type { SearchResult } from './search';
import type { CrossRefTarget } from './crossref';
import type { PackageId } from '$lib/config/packages';
import { decodeEmbeddings } from '$lib/semantic/similarity';

/**
 * Embeddings index structure as stored in embeddings-index.json
 */
export interface EmbeddingsIndex {
	model: string;
	dim: number;
	count: number;
	embeddings: string; // Base64 encoded Float32Array
}

/**
 * Decoded embeddings ready for similarity computation
 */
export interface DecodedEmbeddings {
	model: string;
	dim: number;
	count: number;
	embeddings: Float32Array;
}

/**
 * Create a cached index loader for a specific index type.
 * Reduces duplication between search and crossref loaders.
 */
function createCachedLoader<T>(
	indexName: string,
	emptyValue: T
): {
	load: (
		packageId: string,
		tag: string,
		customFetch: typeof globalThis.fetch
	) => Promise<T>;
	cache: Map<string, T>;
} {
	const cache = new Map<string, T>();

	async function load(
		packageId: string,
		tag: string,
		customFetch: typeof globalThis.fetch = fetch
	): Promise<T> {
		const cacheKey = `${packageId}/${tag}`;

		// Return cached if available
		if (cache.has(cacheKey)) {
			return cache.get(cacheKey)!;
		}

		try {
			const url = `${base}/${packageId}/${tag}/${indexName}.json`;
			const response = await customFetch(url);

			if (!response.ok) {
				console.warn(`Failed to load ${indexName} for ${packageId} ${tag}: ${response.status}`);
				return emptyValue;
			}

			const data = (await response.json()) as T;
			cache.set(cacheKey, data);
			return data;
		} catch (e) {
			console.warn(`Error loading ${indexName} for ${packageId} ${tag}:`, e);
			return emptyValue;
		}
	}

	return { load, cache };
}

// Create cached loaders for each index type
const searchLoader = createCachedLoader<SearchResult[]>('search-index', []);
const crossrefLoader = createCachedLoader<Record<string, CrossRefTarget>>('crossref-index', {});

// Embeddings loader with decoding
const embeddingsCache = new Map<string, DecodedEmbeddings | null>();

async function loadEmbeddingsForVersion(
	packageId: string,
	tag: string,
	customFetch: typeof globalThis.fetch = fetch
): Promise<DecodedEmbeddings | null> {
	const cacheKey = `${packageId}/${tag}`;

	if (embeddingsCache.has(cacheKey)) {
		return embeddingsCache.get(cacheKey)!;
	}

	try {
		const url = `${base}/${packageId}/${tag}/embeddings-index.json`;
		const response = await customFetch(url);

		if (!response.ok) {
			embeddingsCache.set(cacheKey, null);
			return null;
		}

		const data = (await response.json()) as EmbeddingsIndex;

		// Decode base64 to Float32Array
		const decoded: DecodedEmbeddings = {
			model: data.model,
			dim: data.dim,
			count: data.count,
			embeddings: decodeEmbeddings(data.embeddings)
		};

		embeddingsCache.set(cacheKey, decoded);
		return decoded;
	} catch (e) {
		console.warn(`Error loading embeddings for ${packageId} ${tag}:`, e);
		embeddingsCache.set(cacheKey, null);
		return null;
	}
}

/**
 * Load search index for a specific package version
 */
export async function loadSearchIndex(
	packageId: string,
	tag: string,
	customFetch: typeof globalThis.fetch = fetch
): Promise<SearchResult[]> {
	return searchLoader.load(packageId, tag, customFetch);
}

/**
 * Load crossref index for a specific package version
 */
export async function loadCrossrefIndex(
	packageId: string,
	tag: string,
	customFetch: typeof globalThis.fetch = fetch
): Promise<Record<string, CrossRefTarget>> {
	return crossrefLoader.load(packageId, tag, customFetch);
}

export interface PackageVersion {
	packageId: PackageId;
	tag: string;
}

// A slow request for a previous selection must never replace the active index.
export function createVersionedIndex<T>(
	load: (packages: PackageVersion[], customFetch: typeof globalThis.fetch) => Promise<T>,
	empty: T
) {
	const store = writable(empty);
	let current: { key: string; request: Promise<void> } | undefined;

	function initialize(packages: PackageVersion[], customFetch = fetch) {
		const key = packages.map(p => `${p.packageId}:${p.tag}`).join(',');
		if (current?.key === key) return current.request;

		const request = load(packages, customFetch).then(index => {
			if (current?.request === request) store.set(index);
		});
		current = { key, request };
		store.set(empty);
		return request;
	}

	function reset() {
		current = undefined;
		store.set(empty);
	}

	return { subscribe: store.subscribe, initialize, reset };
}

export async function loadMergedCrossrefIndex(
	packages: PackageVersion[],
	customFetch: typeof globalThis.fetch = fetch
) {
	return new Map(await Promise.all(
		packages.map(async ({ packageId, tag }) => {
			const entries = await loadCrossrefIndex(packageId, tag, customFetch);
			const targets = new Map(Object.entries(entries));
			// The generated index only contains Class.method for methods.
			for (const [name, target] of Object.entries(entries)) {
				if (target.type === 'method') {
					targets.set(`${packageId}.${name}`, target);
					targets.set(`${target.moduleName}.${name}`, target);
				}
			}
			return [packageId, targets] as const;
		})
	));
}

export interface MergedEmbeddings {
	dim: number;
	embeddings: Float32Array;
	/** Each vector has the same index as its originating search row. */
	rows: SearchResult[];
}

export async function loadMergedSearchIndex(
	packages: PackageVersion[],
	customFetch: typeof globalThis.fetch = fetch
) {
	const indexes = await Promise.all(
		packages.map(async ({ packageId, tag }) => ({
			packageId, tag, rows: await loadSearchIndex(packageId, tag, customFetch)
		}))
	);

	// Keep lazy embedding loads tied to this exact set of versioned indexes.
	let pending: Promise<MergedEmbeddings | null> | undefined;
	return {
		rows: indexes.flatMap(index => index.rows),
		loadEmbeddings: () => pending ??= loadMergedEmbeddings(indexes, customFetch)
	};
}

async function loadMergedEmbeddings(
	indexes: Array<PackageVersion & { rows: SearchResult[] }>,
	customFetch: typeof globalThis.fetch
): Promise<MergedEmbeddings | null> {
	const batches = await Promise.all(indexes.map(async ({ packageId, tag, rows }) => {
		const data = await loadEmbeddingsForVersion(packageId, tag, customFetch);
		if (!data || !rows.length || data.count !== rows.length ||
			data.dim <= 0 || data.embeddings.length !== rows.length * data.dim) return null;
		return { rows, data };
	}));
	const valid = batches.filter(batch => batch !== null);
	if (!valid.length) return null;

	const { dim, model } = valid[0].data;
	const compatible = valid.filter(batch => batch.data.dim === dim && batch.data.model === model);
	const rows = compatible.flatMap(batch => batch.rows);
	const embeddings = new Float32Array(rows.length * dim);
	let offset = 0;
	for (const { data } of compatible) {
		embeddings.set(data.embeddings, offset);
		offset += data.embeddings.length;
	}
	return { dim, embeddings, rows };
}

/**
 * Clear all cached indexes
 */
export function clearIndexCache(): void {
	searchLoader.cache.clear();
	crossrefLoader.cache.clear();
	embeddingsCache.clear();
}

/**
 * Clear cached indexes for a specific package
 */
export function clearPackageIndexCache(packageId: string): void {
	for (const key of searchLoader.cache.keys()) {
		if (key.startsWith(`${packageId}/`)) {
			searchLoader.cache.delete(key);
		}
	}
	for (const key of crossrefLoader.cache.keys()) {
		if (key.startsWith(`${packageId}/`)) {
			crossrefLoader.cache.delete(key);
		}
	}
	for (const key of embeddingsCache.keys()) {
		if (key.startsWith(`${packageId}/`)) {
			embeddingsCache.delete(key);
		}
	}
}

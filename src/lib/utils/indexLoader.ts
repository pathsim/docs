/**
 * Dynamic index loading utilities for versioned search and crossref.
 *
 * Indexes are loaded per-version from:
 * - /{package}/{tag}/search-index.json
 * - /{package}/{tag}/crossref-index.json
 */

import { get, writable } from 'svelte/store';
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

// Cache the promise so overlapping selections share unchanged package files.
// A failed request can be retried on the next demand.
function createCachedLoader<T>(indexName: string, parse: (data: unknown) => T = data => data as T) {
	const cache = new Map<string, Promise<T | null>>();

	function load({ packageId, tag }: PackageVersion, customFetch: typeof fetch) {
		const key = `${packageId}/${tag}`;
		const cached = cache.get(key);
		if (cached) return cached;

		async function read() {
			const response = await customFetch(`${base}/${key}/${indexName}.json`);
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			return parse(await response.json());
		}

		const request = read().catch(error => {
			if (cache.get(key) === request) cache.delete(key);
			if (indexName !== 'embeddings-index') console.warn(`Could not load ${indexName} for ${key}`, error);
			return null;
		});
		cache.set(key, request);
		return request;
	}

	return { load, cache };
}

const searchLoader = createCachedLoader<SearchResult[]>('search-index');
const crossrefLoader = createCachedLoader<Record<string, CrossRefTarget>>('crossref-index');
const embeddingsLoader = createCachedLoader('embeddings-index', json => {
	const data = json as EmbeddingsIndex;
	return { ...data, embeddings: decodeEmbeddings(data.embeddings) };
});

export interface PackageVersion {
	packageId: PackageId;
	tag: string;
}

interface Selection {
	resolve: () => Promise<PackageVersion[]>;
	customFetch: typeof fetch;
}

export const indexVersions = writable<Selection | null>(null);

export function setIndexVersions(resolve: Selection['resolve'], customFetch = fetch) {
	indexVersions.set({ resolve, customFetch });
}

// Renderers subscribe while mounted. Search requests the index explicitly so
// that mounting a search input never triggers a download.
export function createVersionedIndex<T>(
	load: (packages: PackageVersion[], customFetch: typeof fetch) => Promise<{ data: T; complete: boolean }>,
	empty: T
) {
	let pending: Promise<T> | undefined;
	let active = false;
	const store = writable(empty, () => {
		active = true;
		void ensure();
		return () => { active = false; };
	});

	indexVersions.subscribe(() => {
		pending = undefined;
		store.set(empty);
		if (active) void ensure();
	});

	function ensure(): Promise<T> {
		const selection = get(indexVersions);
		if (!selection) return Promise.resolve(empty);
		if (pending) return pending;

		const request = selection.resolve().then(async packages => {
			if (get(indexVersions) !== selection) return empty;
			const { data, complete } = await load(packages, selection.customFetch);
			if (get(indexVersions) !== selection) return empty;
			if (!complete || !packages.length) pending = undefined;
			store.set(data);
			return data;
		}).catch(error => {
			if (pending === request) pending = undefined;
			console.warn('Could not load documentation index', error);
			return empty;
		});
		pending = request;
		return request;
	}

	return { subscribe: store.subscribe, ensure };
}

export async function loadMergedCrossrefIndex(packages: PackageVersion[], customFetch: typeof fetch) {
	const data = new Map<PackageId, Map<string, CrossRefTarget>>();
	const entries = await Promise.all(packages.map(pkg => crossrefLoader.load(pkg, customFetch)));
	packages.forEach(({ packageId }, i) => {
		const refs = entries[i];
		if (!refs) return;
		const targets = new Map(Object.entries(refs));
		// The generated index only contains Class.method for methods.
		for (const [name, target] of Object.entries(refs)) {
			if (target.type === 'method') {
				targets.set(`${packageId}.${name}`, target);
				targets.set(`${target.moduleName}.${name}`, target);
			}
		}
		data.set(packageId, targets);
	});
	return { data, complete: data.size === packages.length };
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
		packages.map(async pkg => ({ ...pkg, rows: await searchLoader.load(pkg, customFetch) }))
	);

	// Keep lazy embedding loads tied to this exact set of versioned indexes.
	const available = indexes.flatMap(({ rows, ...pkg }) => rows?.length ? [{ ...pkg, rows }] : []);
	let pending: Promise<MergedEmbeddings | null> | undefined;
	return {
		complete: indexes.every(index => index.rows !== null),
		data: {
			rows: available.flatMap(index => index.rows),
			loadEmbeddings: () => pending ??= loadMergedEmbeddings(available, customFetch)
		}
	};
}

async function loadMergedEmbeddings(
	indexes: Array<PackageVersion & { rows: SearchResult[] }>,
	customFetch: typeof globalThis.fetch
): Promise<MergedEmbeddings | null> {
	const batches = await Promise.all(indexes.map(async ({ packageId, tag, rows }) => {
		const data = await embeddingsLoader.load({ packageId, tag }, customFetch);
		if (!data || data.count !== rows.length || data.dim <= 0) return null;
		if (data.embeddings.length !== rows.length * data.dim) return null;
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

export function clearIndexCache(): void {
	indexVersions.set(null);
	searchLoader.cache.clear();
	crossrefLoader.cache.clear();
	embeddingsLoader.cache.clear();
}

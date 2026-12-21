/**
 * Shared debounced search hook for PathSim Documentation
 * Consolidates duplicate search logic from Sidebar and home page
 */

import { hybridSearch, type SearchResult } from '$lib/utils/search';
import { fromStore } from 'svelte/store';
import { indexVersions } from '$lib/utils/indexLoader';
import { goToResult } from '$lib/api/goToResult';
import { SEARCH_DEBOUNCE_MS } from '$lib/config/timing';

export interface SearchOptions {
	/** Maximum number of results to return */
	limit?: number;
	/** Debounce delay in milliseconds */
	delay?: number;
}

export interface SearchState {
	query: string;
	results: SearchResult[];
	isSearching: boolean;
}

/**
 * Creates a debounced search state with hybrid search
 * Returns reactive state that can be used in Svelte components
 */
export function createDebouncedSearch(options: SearchOptions = {}) {
	const { limit = 15, delay = SEARCH_DEBOUNCE_MS } = options;

	let searchQuery = $state('');
	let searchResults = $state<SearchResult[]>([]);
	let isSearching = $state(false);
	const versions = fromStore(indexVersions);

	$effect(() => {
		const query = searchQuery.trim();
		searchResults = [];
		if (!query || !versions.current) {
			isSearching = false;
			return;
		}

		isSearching = true;
		const controller = new AbortController();
		const { signal } = controller;
		const timeout = setTimeout(async () => {
			try {
				const result = await hybridSearch(query, limit, signal);
				if (!signal.aborted) searchResults = result.results;
			} finally {
				if (!signal.aborted) isSearching = false;
			}
		}, delay);

		return () => {
			clearTimeout(timeout);
			controller.abort();
		};
	});

	return {
		get query() { return searchQuery; },
		set query(value: string) { searchQuery = value; },
		get results() { return searchResults; },
		get isSearching() { return isSearching; },
		get showResults() { return !!searchQuery.trim() && !isSearching; },
		select(result: SearchResult) {
			searchQuery = '';
			goToResult(result);
		}
	};
}

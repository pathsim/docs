import { browser } from '$app/environment';
import { page } from '$app/stores';
import { derived, readable, writable } from 'svelte/store';
import { resolveApiTarget, type ApiTarget } from '$lib/api/navigation';

// Clicking the current fragment does not change the URL or add a history entry.
// Re-evaluate the URL so a manually collapsed tile opens again.
const activation = writable(0);

export function activateCurrentFragment() {
	activation.update(value => value + 1);
}

export const apiTarget = browser
	? derived([page, activation], ([{ url, data }]) => data.apiData
		? resolveApiTarget(url.hash, data.apiData, data.packageId, data.resolvedTag)
		: null)
	: readable<ApiTarget | null>(null);

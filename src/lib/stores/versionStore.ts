import { page } from '$app/stores';
import { preferredTag } from '$lib/api/versions';
import { derived, get, writable } from 'svelte/store';
import type { PackageId } from '$lib/config/packages';

const STORAGE_KEY = 'pathsim-docs-versions';
type VersionMap = Partial<Record<PackageId, string>>;

const preferences = writable<VersionMap>({});

export const versionStore = {
	subscribe: preferences.subscribe,

	initialize() {
		try {
			const stored = localStorage.getItem(STORAGE_KEY);
			const values = stored && JSON.parse(stored);
			if (values && typeof values === 'object' && !Array.isArray(values)) preferences.set(values);
		} catch {
			// Invalid JSON or unavailable storage leaves the defaults in effect.
		}
	},

	setVersion(packageId: PackageId, tag: string) {
		const versions = get(preferences);
		if (versions[packageId] === tag) return;
		const updated = { ...versions, [packageId]: tag };
		preferences.set(updated);
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
		} catch {
			// Keep the in-memory preference when storage is disabled.
		}
	}
};

// Versioned routes take precedence over the stored overview preference.
export const selectedTag = derived([page, preferences], ([$page, versions]) => {
	const { manifest, packageId, resolvedTag } = $page.data;
	if (resolvedTag) return resolvedTag;
	if (!manifest || !packageId) return undefined;
	return preferredTag(manifest, versions[packageId as PackageId]);
});

import { error } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { resolveTag } from '$lib/api/versions';

export const load: LayoutLoad = async ({ params, parent }) => {
	const { packageId, manifest } = await parent();
	if (!manifest) error(404, 'Package manifest unavailable');
	const { version } = params;
	try {
		return { packageId, version, resolvedTag: resolveTag(version, manifest), manifest };
	} catch (e) {
		error(404, e instanceof Error ? e.message : 'Failed to load version');
	}
};

import { error } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { packages, type PackageId } from '$lib/config/packages';
import { getPackageManifest } from '$lib/api/versions';

const validPackageIds = new Set<string>(Object.keys(packages));

export const load: LayoutLoad = async ({ params, fetch }) => {
	const packageId = params.package;

	if (!validPackageIds.has(packageId)) {
		throw error(404, `Package '${packageId}' not found`);
	}

	try {
		const manifest = await getPackageManifest(packageId, fetch);

		return {
			packageId: packageId as PackageId,
			manifest
		};
	} catch {
		// Manifest fetch failed — render overview without version selector.
		return {
			packageId: packageId as PackageId,
			manifest: undefined
		};
	}
};

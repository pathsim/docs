import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** @param {string} path */
function readManifest(path) {
	return JSON.parse(readFileSync(path, 'utf8'));
}

export function* releases() {
	for (const pkg of readdirSync('static', { withFileTypes: true })) {
		if (!pkg.isDirectory()) continue;
		const root = join('static', pkg.name);
		const path = join(root, 'manifest.json');
		if (!existsSync(path)) continue;
		/** @type {import('../api/versions').PackageManifest} */
		const manifest = readManifest(path);
		for (const { tag, hasExamples, hasApi } of manifest.versions) {
			yield {
				package: pkg.name, version: tag, latest: tag === manifest.latestTag,
				hasApi: hasApi ?? existsSync(join(root, tag, 'api.json')),
				hasExamples, hasRoadmap: manifest.hasRoadmap
			};
		}
	}
}

// Follow the published manifests. Crawling every historical API sidebar
// would also prerender the entire archive of executable notebooks.
export function* documentationPages() {
	for (const release of releases()) {
		const root = '/' + release.package;
		const version = root + '/' + release.version;
		if (release.hasApi) yield version + '/api';
		if (!release.latest) continue;
		yield root;
		if (release.hasRoadmap) yield root + '/roadmap';
		if (release.hasApi) {
			yield root + '/api';
			yield root + '/latest/api';
		}
		if (release.hasExamples) {
			yield root + '/examples';
			yield version + '/examples';
			const manifest = readManifest(join('static', release.package, release.version, 'manifest.json'));
			for (const { slug } of manifest.notebooks) yield version + '/examples/' + slug;
		}
	}
}

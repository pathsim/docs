import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { error, json } from '@sveltejs/kit';
import { splitApi } from '$lib/api/payload';
import type { EntryGenerator, RequestHandler } from './$types';

export const prerender = true;

// Prerender visits each release's files together. Keep only the last snapshot in memory.
let last: { path: string; mtime: number; files: ReturnType<typeof splitApi> } | undefined;

function releaseFiles(packageId: string, version: string) {
	if (!/^[\w-]+$/.test(packageId) || !/^v[\w.+-]+$/.test(version)) return;
	const path = join('static', packageId, version, 'api.json');
	const stat = statSync(path, { throwIfNoEntry: false });
	if (!stat?.isFile()) return;

	if (last?.path !== path || last.mtime !== stat.mtimeMs) {
		const files = splitApi(JSON.parse(readFileSync(path, 'utf8')), packageId, version);
		last = { path, mtime: stat.mtimeMs, files };
	}
	return last.files;
}

export const entries: EntryGenerator = () => {
	const entries = [];
	for (const pkg of readdirSync('static', { withFileTypes: true })) {
		if (!pkg.isDirectory()) continue;
		for (const version of readdirSync(join('static', pkg.name))) {
			const files = releaseFiles(pkg.name, version);
			if (!files) continue;
			for (const file of files.keys()) entries.push({ package: pkg.name, version, file });
		}
	}
	return entries;
};

export const GET: RequestHandler = ({ params }) => {
	const payload = releaseFiles(params.package, params.version)?.get(params.file);
	if (!payload) error(404, 'API data unavailable');
	return json(payload);
};

import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { error, json } from '@sveltejs/kit';
import { splitApi } from '$lib/api/payload';
import { releases } from '$lib/server/releases';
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
	for (const { package: pkg, version, hasApi } of releases()) {
		if (!hasApi) continue;
		const files = releaseFiles(pkg, version);
		if (!files) error(404, `Missing API snapshot for ${pkg} ${version}`);
		for (const file of files.keys()) entries.push({ package: pkg, version, file });
	}
	return entries;
};

export const GET: RequestHandler = ({ params }) => {
	const payload = releaseFiles(params.package, params.version)?.get(params.file);
	if (!payload) error(404, 'API data unavailable');
	return json(payload);
};

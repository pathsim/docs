import { base } from '$app/paths';
import type { SourceReference } from './generated';

const modules = new Map<string, Promise<string[]>>();

async function fetchModule(url: string): Promise<string[]> {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`The source request failed (HTTP ${response.status}).`);
	const data = await response.json();
	if (!Array.isArray(data) || !data.every(value => typeof value === 'string')) {
		throw new Error('The module source file is invalid.');
	}
	return data;
}

export async function loadSource({ path, index }: SourceReference): Promise<string> {
	const url = base + path;
	let request = modules.get(url);
	if (!request) {
		request = fetchModule(url);
		modules.set(url, request);
	}
	try {
		const code = (await request)[index];
		if (code === undefined) throw new Error('The requested source is missing from this module.');
		return code;
	} catch (error) {
		if (modules.get(url) === request) modules.delete(url);
		throw error;
	}
}

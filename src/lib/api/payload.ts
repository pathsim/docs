import type { APIModule, APIPackage, SourceReference } from './generated';

export function apiPath(packageId: string, version: string, file: string): string {
	return `/${packageId}/${version}/api-data/${file}.json`;
}

// The static snapshots remain the input for other consumers, including llms.txt.
export function splitApi(snapshot: APIPackage<string>, packageId: string, version: string) {
	const files = new Map<string, APIPackage | string[]>();
	const modules: Record<string, APIModule> = {};

	for (const [name, mod] of Object.entries(snapshot.modules)) {
		const file = `source-${name}`;
		const path = apiPath(packageId, version, file);
		const sources: string[] = [];

		// Different classes in the same module can have methods with the same name.
		function reference(source: string | null): SourceReference | null {
			if (!source) return null;
			const index = sources.length;
			sources.push(source);
			return { path, index };
		}

		modules[name] = {
			...mod,
			classes: mod.classes.map(cls => ({
				...cls,
				source: reference(cls.source),
				methods: cls.methods.map(method => ({ ...method, source: reference(method.source) }))
			})),
			functions: mod.functions.map(fn => ({ ...fn, source: reference(fn.source) }))
		};
		if (sources.length) files.set(file, sources);
	}
	files.set('index', { ...snapshot, modules });
	return files;
}

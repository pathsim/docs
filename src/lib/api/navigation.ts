import type { APIPackage } from './generated';
import type { PackageId } from '$lib/config/packages';
import type { SearchResult } from '$lib/utils/search';

export interface ApiTarget {
	packageId: PackageId;
	tag: string;
	moduleName: string;
	type: 'module' | 'class' | 'function' | 'method';
	name: string;
	parentClass?: string;
}

export function apiId(moduleName: string, name?: string, parentClass?: string): string {
	return [moduleName, parentClass, name].filter(Boolean).join('.');
}

type SymbolInfo = Pick<SearchResult, 'type' | 'moduleName' | 'parentClass' | 'name'>;

export function targetId(target: SymbolInfo): string {
	return apiId(target.moduleName, target.type === 'module' ? undefined : target.name, target.parentClass);
}

// Older indexes use short fragments, even when two modules export the same name.
export function targetPath(result: SymbolInfo & { path: string }): string {
	if (result.type === 'example' || result.type === 'page') return result.path;
	return result.path.split('#')[0] + '#' + encodeURIComponent(targetId(result));
}

export function resolveApiTarget(
	hash: string, apiData: APIPackage, packageId: PackageId, tag: string
): ApiTarget | null {
	if (!hash) return null;
	let id: string;
	try {
		id = decodeURIComponent(hash.slice(1));
	} catch {
		return null;
	}

	// Qualified names take priority. Legacy links can use a dashed module path,
	// a bare symbol or Class.method. A bare method is the last fallback.
	const name = id.split('.').at(-1)!;
	let symbol: ApiTarget | undefined;
	let method: ApiTarget | undefined;
	for (const mod of Object.values(apiData.modules)) {
		const scope = { packageId, tag, moduleName: mod.name };
		if (id === mod.name || id === mod.name.replaceAll('.', '-')) {
			return { ...scope, type: 'module', name: mod.name };
		}

		const qualified = id === apiId(mod.name, name);
		if (qualified || id === name) {
			if (mod.classes.some(cls => cls.name === name)) {
				symbol ??= { ...scope, type: 'class', name };
			} else if (mod.functions.some(fn => fn.name === name)) {
				symbol ??= { ...scope, type: 'function', name };
			}
			if (qualified && symbol) return symbol;
		}

		for (const cls of mod.classes) {
			const full = id === apiId(mod.name, name, cls.name);
			const bareMethod = id === name && name !== '__init__';
			if (!full && !bareMethod && id !== apiId(cls.name, name)) continue;
			if (!cls.methods.some(member => member.name === name)) continue;

			// ClassDoc shows constructor parameters on the class itself.
			const match: ApiTarget = name === '__init__'
				? { ...scope, type: 'class', name: cls.name }
				: { ...scope, type: 'method', name, parentClass: cls.name };
			if (full) return match;
			method ??= match;
		}
	}
	return symbol ?? method ?? null;
}

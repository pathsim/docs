/**
 * Cross-reference system for linking class/function names in docstrings.
 *
 * Indexes are loaded per-version from static/{package}/{tag}/crossref-index.json
 */

import { targetPath } from '$lib/api/navigation';
import { get } from 'svelte/store';
import { packageOrder, type PackageId } from '$lib/config/packages';
import { createVersionedIndex, loadMergedCrossrefIndex } from './indexLoader';

export interface CrossRefTarget {
	name: string;
	type: 'class' | 'function' | 'method' | 'module';
	packageId: string;
	moduleName: string;
	parentClass?: string;
	path: string;
}

export const crossrefIndexStore = createVersionedIndex(
	loadMergedCrossrefIndex,
	new Map<PackageId, Map<string, CrossRefTarget>>()
);

/**
 * Look up a reference and return the target if found
 */
export function lookupRef(
	name: string,
	currentPackageId?: PackageId,
	index = get(crossrefIndexStore)
): CrossRefTarget | undefined {
	const local = currentPackageId && index.get(currentPackageId)?.get(name);
	if (local) return local;

	// Use the configured order for shared names outside the current package.
	for (const id of packageOrder) {
		const target = index.get(id)?.get(name);
		if (target) return target;
	}
}

export function lookupType(token: string, packageId?: PackageId, index = get(crossrefIndexStore)) {
	if (!/^(?:[a-z][a-z0-9_]*\.)*[A-Z][a-zA-Z0-9_]*$/.test(token)) return;
	return lookupRef(token, packageId, index);
}

export function typeParts(type: string, packageId: PackageId, index = get(crossrefIndexStore)) {
	return type.split(/(\[|\]|,\s*|\s*\|\s*)/).filter(Boolean).map(text => {
		const target = lookupType(text, packageId, index);
		return { text, href: target && targetPath(target) };
	});
}

/**
 * Process HTML docstring to add cross-reference links
 *
 * Handles:
 * - RST role syntax: :class:`ClassName`, :func:`function_name`, :meth:`method_name`
 * - Docutils literal code: ``ClassName`` (<tt class="docutils literal">)
 * - Plain backtick code: `ClassName`, `function_name`
 * - Title tag references from docutils: <cite>ClassName</cite>
 * - Single-quoted class names in text: 'ClassName'
 */
export function processCrossRefs(
	html: string,
	basePath: string = '',
	currentPackageId?: PackageId
): string {
	const index = get(crossrefIndexStore);
	const resolve = (name: string) => lookupRef(name, currentPackageId, index);

	// Helper to build full URL: basePath (deployment prefix) + / + path
	// Handles edge cases with trailing/leading slashes
	const fullPath = (target: CrossRefTarget) => {
		const base = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
		return `${base}/${targetPath(target)}`;
	};

	// 1. Handle RST role syntax: :class:`Name`, :func:`Name`, :meth:`Name`, :mod:`Name`
	// These often get converted to various forms by docutils
	html = html.replace(/<code class="xref[^"]*">([^<]+)<\/code>/g, (match, name) => {
		const target = resolve(name.trim());
		if (target) {
			return `<a href="${fullPath(target)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// 2. Handle <cite> elements (docutils converts backticks to cite)
	html = html.replace(/<cite>([^<]+)<\/cite>/g, (match, name) => {
		const trimmed = name.trim();
		const target = resolve(trimmed);
		if (target) {
			return `<a href="${fullPath(target)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// 3. Handle docutils literal inline code: <tt class="docutils literal">Name</tt>
	html = html.replace(/<tt class="docutils literal">([a-zA-Z0-9_.]+)<\/tt>/g, (match, name) => {
		const target = lookupType(name, currentPackageId, index);
		if (target && target.type === 'class') {
			return `<a href="${fullPath(target)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// RST method and function roles include parentheses in their display text.
	html = html.replace(/<code>([a-zA-Z0-9_.]+)(\(\))?<\/code>/g, (match, name, call) => {
		const target = resolve(name);
		if (target && (target.type === 'method' || (target.type === 'function' && call) ||
			(target.type === 'class' && !call))) {
			return `<a href="${fullPath(target)}" class="crossref crossref-${target.type}">${match}</a>`;
		}
		return match;
	});

	// 5. Handle title attribute references (docutils)
	html = html.replace(
		/<span class="[^"]*" title="([^"]+)">([^<]+)<\/span>/g,
		(match, title, text) => {
			const target = resolve(title) ?? (title.includes('.') ? undefined : resolve(text));
			if (target) {
				return `<a href="${fullPath(target)}" class="crossref crossref-${target.type}">${text}</a>`;
			}
			return match;
		}
	);

	// 6. Handle single-quoted class names in plain text: 'ClassName'
	// Only match PascalCase names (likely class names)
	html = html.replace(/'([a-zA-Z0-9_.]+)'/g, (match, name) => {
		const target = lookupType(name, currentPackageId, index);
		if (target && target.type === 'class') {
			return `<a href="${fullPath(target)}" class="crossref crossref-class">'${name}'</a>`;
		}
		return match;
	});

	return html;
}

/**
 * Cross-reference system for linking class/function names in docstrings.
 *
 * Indexes are loaded per-version from static/{package}/{tag}/crossref-index.json
 */

import { goto } from '$app/navigation';
import { searchTarget } from '$lib/stores/searchNavigation';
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
export const initializeCrossref = crossrefIndexStore.initialize;
export const resetCrossref = crossrefIndexStore.reset;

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
	const fullPath = (path: string) => {
		const base = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath;
		return `${base}/${path}`;
	};

	// 1. Handle RST role syntax: :class:`Name`, :func:`Name`, :meth:`Name`, :mod:`Name`
	// These often get converted to various forms by docutils
	html = html.replace(/<code class="xref[^"]*">([^<]+)<\/code>/g, (match, name) => {
		const target = resolve(name.trim());
		if (target) {
			return `<a href="${fullPath(target.path)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// 2. Handle <cite> elements (docutils converts backticks to cite)
	html = html.replace(/<cite>([^<]+)<\/cite>/g, (match, name) => {
		const trimmed = name.trim();
		const target = resolve(trimmed);
		if (target) {
			return `<a href="${fullPath(target.path)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// 3. Handle docutils literal inline code: <tt class="docutils literal">Name</tt>
	html = html.replace(/<tt class="docutils literal">([a-zA-Z0-9_.]+)<\/tt>/g, (match, name) => {
		const target = lookupType(name, currentPackageId, index);
		if (target && target.type === 'class') {
			return `<a href="${fullPath(target.path)}" class="crossref crossref-${target.type}">${name}</a>`;
		}
		return match;
	});

	// RST method and function roles include parentheses in their display text.
	html = html.replace(/<code>([a-zA-Z0-9_.]+)(\(\))?<\/code>/g, (match, name, call) => {
		const target = resolve(name);
		if (target && (target.type === 'method' || (target.type === 'function' && call) ||
			(target.type === 'class' && !call))) {
			return `<a href="${fullPath(target.path)}" class="crossref crossref-${target.type}">${match}</a>`;
		}
		return match;
	});

	// 5. Handle title attribute references (docutils)
	html = html.replace(
		/<span class="[^"]*" title="([^"]+)">([^<]+)<\/span>/g,
		(match, title, text) => {
			const target = resolve(title) ?? (title.includes('.') ? undefined : resolve(text));
			if (target) {
				return `<a href="${fullPath(target.path)}" class="crossref crossref-${target.type}">${text}</a>`;
			}
			return match;
		}
	);

	// 6. Handle single-quoted class names in plain text: 'ClassName'
	// Only match PascalCase names (likely class names)
	html = html.replace(/'([a-zA-Z0-9_.]+)'/g, (match, name) => {
		const target = lookupType(name, currentPackageId, index);
		if (target && target.type === 'class') {
			return `<a href="${fullPath(target.path)}" class="crossref crossref-class">'${name}'</a>`;
		}
		return match;
	});

	return html;
}

// Delegate clicks from the HTML produced by the documentation renderers.
export function handleCrossRefClick(event: MouseEvent) {
	if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
	const link = event.target instanceof Element ? event.target.closest('a.crossref') : null;
	const href = link?.getAttribute('href');
	if (!link || !href) return;

	event.preventDefault();
	const hash = href.indexOf('#');
	if (hash >= 0) {
		const type = link.classList.contains('crossref-class') ? 'class'
			: link.classList.contains('crossref-function') ? 'function'
			: link.classList.contains('crossref-method') ? 'method'
			: 'module';
		searchTarget.set({ name: href.slice(hash + 1), type, source: 'crossref' });
	}
	goto(href);
}

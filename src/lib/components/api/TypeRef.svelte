<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { lookupType, crossrefIndexStore, type CrossRefTarget } from '$lib/utils/crossref';
	import { searchTarget } from '$lib/stores/searchNavigation';

	interface Props {
		type: string;
	}

	let { type }: Props = $props();

	// Parse the type string and identify linkable parts
	// Handles: ClassName, list[ClassName], Optional[ClassName], etc.
	interface TypePart {
		text: string;
		isLink: boolean;
		target?: CrossRefTarget;
	}

	let parts = $derived.by(() => {
		$crossrefIndexStore;
		const result: TypePart[] = [];

		// Tokenize type string by brackets, commas, and union operators
		// Example: "list[ClassName]" → ["list", "[", "ClassName", "]"]
		// Example: "Optional[int | str]" → ["Optional", "[", "int", " | ", "str", "]"]
		const tokens = type.split(/(\[|\]|,\s*|\s*\|\s*)/);

		for (const token of tokens) {
			if (!token) continue;

			const target = lookupType(token, page.data.packageId);
			const text = target ? target.name : token;
			result.push({ text, isLink: !!target, target });
		}

		return result;
	});

	function handleClick(e: MouseEvent, target: CrossRefTarget | undefined) {
		if (!target) return;
		e.preventDefault();

		searchTarget.set({
			name: target.name,
			type: target.type as 'class' | 'function' | 'method' | 'module',
			source: 'crossref'
		});

		// target.path is relative like pathsim/api#ClassName, prepend base/ for absolute URL
		goto(`${base}/${target.path}`);
	}
</script>

<span class="type-ref">{#each parts as part}{#if part.isLink && part.target}<a
		href="{base}/{part.target.path}"
		class="type-link"
		onclick={(e) => handleClick(e, part.target)}
	>{part.text}</a>{:else}{part.text}{/if}{/each}</span>

<style>
	.type-ref {
		font-family: var(--font-mono);
	}

	.type-link {
		color: var(--accent);
		font-weight: 500;
		text-decoration: none;
		transition: color var(--transition-fast);
	}

	.type-link:hover {
		text-decoration: underline;
	}
</style>

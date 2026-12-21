<script lang="ts">
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { typeParts, crossrefIndexStore } from '$lib/utils/crossref';

	let { type }: { type: string } = $props();
	let parts = $derived(typeParts(type, page.data.packageId, $crossrefIndexStore));
</script>

<span class="type-ref">{#each parts as part}{#if part.href}<a
		href="{base}/{part.href}" class="type-link"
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

<script lang="ts">
	import type { SourceReference } from '$lib/api/generated';
	import { loadSource } from '$lib/api/source';
	import CodeBlock from '$lib/ui/CodeBlock.svelte';

	let { source }: { source: SourceReference } = $props();
	let attempt = $state(0);
</script>

{#key attempt}
	{#await loadSource(source)}
		<p role="status">Loading source...</p>
	{:then code}
		<CodeBlock {code} title="Source" />
	{:catch error}
		<p role="alert">Could not load the source. {error instanceof Error ? error.message : ''}</p>
		<button type="button" onclick={() => attempt++}>Retry</button>
	{/await}
{/key}

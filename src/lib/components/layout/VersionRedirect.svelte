<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import { selectedTag } from '$lib/stores/versionStore';

	let { section }: { section: 'api' | 'examples' } = $props();
	const root = $derived(`${base}/${page.data.packageId}`);
	const href = $derived($selectedTag ? `${root}/${$selectedTag}/${section}` : root);

	// A prerendered HTTP redirect cannot see the fragment or the saved release.
	onMount(async () => {
		await tick(); // The root layout restores version preferences on mount.
		await goto(href + location.search + location.hash, { replaceState: true });
	});
</script>

<a href={href}>Open {section === 'api' ? 'API reference' : 'examples'}</a>

<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { base } from '$app/paths';
	import { packages, type PackageId } from '$lib/config/packages';
	import type { APIPackage, APIModule } from '$lib/api/generated';
	import { ModuleDoc } from '$lib/components/api';
	import { apiModulesStore } from '$lib/stores/apiContext';
	import { apiTarget, activateCurrentFragment } from '$lib/stores/searchNavigation';
	import { targetId } from '$lib/api/navigation';
	import type { PackageManifest } from '$lib/api/versions';

	interface Props {
		packageId: PackageId;
		tag: string;
		manifest: PackageManifest;
		apiData: APIPackage;
	}

	let { packageId, tag, manifest, apiData }: Props = $props();

	let pkg = $derived(packages[packageId]);

	// Extract modules from API data, sorted alphabetically to match TOC order
	let modules = $derived(
		apiData
			? (Object.values(apiData.modules) as APIModule[]).sort((a, b) => a.name.localeCompare(b.name))
			: []
	);

	$effect(() => {
		apiModulesStore.set(modules);
		return () => apiModulesStore.set([]);
	});

	onMount(() => {
		function repeatLink(event: MouseEvent) {
			if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			const link = event.target instanceof Element ? event.target.closest('a') : null;
			if (link?.hash && link.href === location.href && !link.target && !link.hasAttribute('download')) {
				activateCurrentFragment();
			}
		}

		// SvelteKit prevents the default action for an identical hash.
		document.addEventListener('click', repeatLink, true);
		return () => document.removeEventListener('click', repeatLink, true);
	});

	$effect(() => {
		const target = $apiTarget;
		if (!target) return;

		// A method only exists in the DOM after its class has expanded.
		tick().then(() => {
			if (target === $apiTarget) {
				document.getElementById(targetId(target))?.scrollIntoView({ block: 'start' });
			}
		});
	});
</script>

<svelte:head>
	<title>{pkg.name} API Reference{tag ? ` ${tag}` : ''} — PathSim Docs</title>
	<meta name="description" content="{pkg.name} API reference documentation — classes, methods, and parameters." />
	<link rel="canonical" href="https://docs.pathsim.org/{packageId}/latest/api" />
</svelte:head>

<div class="api-page">
	<div class="hero">
		<img src="{base}/{pkg.logo}" alt={pkg.name} class="hero-logo" />
		<p class="description">Click any class or function to expand its documentation. Use the sidebar to navigate between modules.</p>
	</div>

	<div class="separator"></div>

	{#if modules.length === 0}
		<div class="tile placeholder-tile">
			<div class="panel-body tile-body">
				No API documentation available yet. Run <code>npm run extract</code> to generate.
			</div>
		</div>
	{:else}
		<div class="api-content">
			{#key apiData}
				{#each modules as module}
					<ModuleDoc {module} target={$apiTarget?.moduleName === module.name ? $apiTarget : null} />
				{/each}
			{/key}
		</div>
	{/if}
</div>

<style>
	.api-page {
		position: relative;
	}

	.api-content {
		margin-top: var(--space-xl);
		padding-bottom: var(--space-2xl);
	}
</style>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import { base } from '$app/paths';
	import { Notebook } from '$lib/components/notebook';
	import NotebookControls from '$lib/components/notebook/NotebookControls.svelte';
	import { exampleGroupsStore } from '$lib/stores/examplesContext';
	import { groupByCategory } from '$lib/notebook/manifest';
	import { packages, pythonEnvironment } from '$lib/config/packages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const environment = $derived(data.meta.executable === false
		? undefined
		: pythonEnvironment(packages[data.packageId], data.tag));

	// Base path for the version content
	let versionBasePath = $derived(`${base}/${data.packageId}/${data.tag}`);

	// Base path for figures: /{package}/{tag}/figures/
	let figuresBasePath = $derived(`${versionBasePath}/figures`);

	// Populate examples store for sidebar TOC
	$effect(() => {
		if (data.versionManifest) {
			const grouped = groupByCategory(
				data.versionManifest.notebooks,
				data.versionManifest.categories
			);
			const groups = [...grouped.entries()].map(([category, notebooks]) => ({
				category,
				notebooks
			}));
			exampleGroupsStore.set(groups);
		}
	});

	onDestroy(() => {
		exampleGroupsStore.set([]);
	});
</script>

<svelte:head>
	<title>{data.meta.title} — {data.packageId} Example | PathSim Docs</title>
	<meta name="description" content={data.meta.description} />
	<link rel="canonical" href="https://docs.pathsim.org/{data.packageId}/latest/examples/{data.meta.slug}" />
</svelte:head>

<div class="notebook-page">
	<NotebookControls
		viewOnly={!environment}
		downloadUrl={`${versionBasePath}/notebooks/${data.meta.file}`}
	/>

	{#key versionBasePath + '/' + data.meta.slug}
		<Notebook
			notebook={data.notebook}
			basePath={versionBasePath}
			precomputedOutputs={data.outputs}
			{figuresBasePath}
			showStaticOutputs={true}
			{environment}
		/>
	{/key}
</div>

<style>
	.notebook-page {
		max-width: var(--content-max-width);
		min-width: 0;
		padding-bottom: var(--space-4xl);
	}
</style>

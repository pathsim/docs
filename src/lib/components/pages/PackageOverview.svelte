<script lang="ts">
	import { onDestroy } from 'svelte';
	import { base } from '$app/paths';
	import ActionLinks from '$lib/ui/ActionLinks.svelte';
	import InstallCard from '$lib/ui/InstallCard.svelte';
	import NotebookCell from '$lib/components/common/NotebookCell.svelte';
	import { packages, type PackageId } from '$lib/config/packages';
	import { type PackageManifest, versionHasExamples, versionHasApi, packageHasRoadmap } from '$lib/api/versions';
	import { packageVersionsStore } from '$lib/stores/packageVersionsStore';

	/**
	 * Compare semantic version strings (without 'v' prefix).
	 * Returns true if version >= minVersion.
	 */
	function versionSatisfiesMin(version: string, minVersion: string): boolean {
		const v = version.split('.').map(Number);
		const m = minVersion.split('.').map(Number);
		for (let i = 0; i < Math.max(v.length, m.length); i++) {
			const vPart = v[i] ?? 0;
			const mPart = m[i] ?? 0;
			if (vPart > mPart) return true;
			if (vPart < mPart) return false;
		}
		return true; // Equal versions
	}

	interface Props {
		packageId: PackageId;
		manifest?: PackageManifest | null;
		selectedTag?: string | null;
	}

	let { packageId, manifest = null, selectedTag = null }: Props = $props();

	let pkg = $derived(packages[packageId]);
	let versionNumber = $derived(selectedTag?.replace(/^v/, ''));
	let featureCols = $derived(pkg.features.length > 4 ? 'cols-3' : 'cols-2');

	// Set package config for Pyodide so quickstart cells can execute
	$effect(() => {
		if (pkg.quickstart && pkg.pyodidePackages.length > 0) {
			const pipName = pkg.installation.find((i) => i.name.toLowerCase() === 'pip')?.command.split(' ').pop() || packageId;
			const versions: Record<string, string> = versionNumber ? { [pipName]: versionNumber } : {};

			packageVersionsStore.set({
				packages: pkg.pyodidePackages,
				versions
			});
		}

		return () => {
			packageVersionsStore.clear();
		};
	});

	onDestroy(() => {
		packageVersionsStore.clear();
	});

	// Build versioned installation commands
	let versionedInstallation = $derived(
		pkg.installation
			// Filter out options that don't meet minVersion requirement
			.filter((option) => {
				if (!option.minVersion || !versionNumber) return true;
				return versionSatisfiesMin(versionNumber, option.minVersion);
			})
			// Add version specifier to commands
			.map((option) => {
				if (!versionNumber) return option;

				let command = option.command;
				// Add version specifier based on package manager
				if (option.name.toLowerCase() === 'pip') {
					// pip uses == for version
					command = command.replace(/(\s)$/, '') + `==${versionNumber}`;
				} else if (option.name.toLowerCase() === 'conda') {
					// conda uses = for version
					command = command.replace(/(\s)$/, '') + `=${versionNumber}`;
				}
				return { ...option, command };
			})
	);

	let links = $derived.by(() => {
		const items = [];
		if (manifest && selectedTag) {
			const root = `${base}/${packageId}/${selectedTag}`;
			if (versionHasApi(selectedTag, manifest)) {
				items.push({ href: `${root}/api`, label: 'API', icon: 'braces' });
			}
			if (versionHasExamples(selectedTag, manifest)) {
				items.push({ href: `${root}/examples`, label: 'Examples', icon: 'play' });
			}
		}
		if (manifest && packageHasRoadmap(manifest)) {
			items.push({ href: `${base}/${packageId}/roadmap`, label: 'Roadmap', icon: 'roadmap' });
		}
		items.push({ href: pkg.github, label: 'GitHub', icon: 'github' });
		if (pkg.pypi) items.push({ href: pkg.pypi, label: 'PyPI', icon: 'package' });
		if (pkg.conda && versionedInstallation.some((option) => option.name.toLowerCase() === 'conda')) {
			items.push({ href: pkg.conda, label: 'Conda', icon: 'package' });
		}
		return items;
	});
</script>

<svelte:head>
	<title>{pkg.name} — PathSim Docs</title>
	<meta name="description" content="{pkg.name} - {pkg.description}" />
	<link rel="canonical" href="https://docs.pathsim.org/{packageId}" />
</svelte:head>

<div class="hero">
	<img src="{base}/{pkg.logo}" alt={pkg.name} class="hero-logo" />
	<p class="description">{pkg.description}</p>
	<ActionLinks {links} />
</div>

{#if pkg.features.length > 0}
	<h2 id="key-features">Key Features</h2>

	<div class="tile-grid {featureCols}">
		{#each pkg.features as feature}
			<div class="tile elevated">
				<div class="panel-header">{feature.title}</div>
				<div class="panel-body tile-body">{feature.description}</div>
			</div>
		{/each}
	</div>
{/if}

{#if versionedInstallation.length > 0}
	<h2 id="installation">Installation</h2>

	<div class="install-grid">
		{#each versionedInstallation as option (option.command)}
			<InstallCard name={option.name} command={option.command} />
		{/each}
	</div>
{/if}

{#if pkg.quickstart}
	<h2 id="quick-start">Quick Start</h2>

	<p class="quickstart-description">{pkg.quickstart.description}</p>

	{#key packageId}
		<NotebookCell
			id="quickstart"
			code={pkg.quickstart.code}
			title={pkg.quickstart.title || 'Python'}
		/>
	{/key}
{/if}

<div class="page-bottom-spacer"></div>

<style>
	.quickstart-description {
		color: var(--text-muted);
	}

	.page-bottom-spacer {
		height: var(--space-2xl);
	}
</style>

<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import { afterNavigate } from '$app/navigation';
	import Header from '$lib/ui/Header.svelte';
	import Tooltip, { tooltip } from '$lib/ui/Tooltip.svelte';

	import { MobileDrawer } from '$lib/components/layout';
	import { packages, packageOrder, nav } from '$lib/config/packages';
	import { CDN } from '$lib/config/cdn';
	import { getPackageManifest, preferredTag } from '$lib/api/versions';
	import { initializeSearch } from '$lib/utils/search';
	import { initializeCrossref, handleCrossRefClick } from '$lib/utils/crossref';
	import { versionStore } from '$lib/stores/versionStore';

	let { children } = $props();

	let mobileMenuOpen = $state(false);
	let currentPackage = $derived($page.data.packageId ?? null);

	onMount(() => {
		versionStore.initialize();
		const manifests = Promise.all(packageOrder.map(async (packageId) => {
			try {
				return { packageId, manifest: await getPackageManifest(packageId, fetch) };
			} catch {
				return null;
			}
		}));

		// Serialize changes so an earlier load cannot overwrite a newer selection.
		let pending = Promise.resolve();
		return versionStore.subscribe((versions) => {
			pending = pending.then(async () => {
				const packages = (await manifests).flatMap((entry) => {
					if (!entry) return [];
					const { packageId, manifest } = entry;
					return [{ packageId, tag: preferredTag(manifest, versions[packageId]) }];
				});
				await Promise.all([initializeSearch(packages), initializeCrossref(packages)]);
			}).catch((error) => console.error('Could not load documentation indexes', error));
		});
	});

	$effect(() => {
		if (currentPackage && $page.data.resolvedTag) {
			versionStore.setVersion(currentPackage, $page.data.resolvedTag);
		}
	});

	function openMobileMenu() {
		mobileMenuOpen = true;
	}

	function closeMobileMenu() {
		mobileMenuOpen = false;
	}

	// Close mobile menu on navigation
	$effect(() => {
		$page.url.pathname;
		mobileMenuOpen = false;
	});

	// Scroll to top on navigation
	afterNavigate(() => {
		// Find scrollable content areas and reset their scroll position
		const scrollables = document.querySelectorAll('.doc-main, .page-wrapper');
		scrollables.forEach((el) => {
			if (el instanceof HTMLElement) {
				el.scrollTop = 0;
			}
		});
		// Also reset window scroll as fallback
		window.scrollTo(0, 0);
	});
</script>

<svelte:head>
	<link rel="stylesheet" href={CDN.katex.css} />
	{@html `<script type="application/ld+json">${JSON.stringify({
		"@context": "https://schema.org",
		"@type": "WebSite",
		"url": "https://docs.pathsim.org",
		"name": "PathSim Documentation",
		"description": "API reference, examples, and guides for PathSim — a Python framework for simulating dynamical systems using block diagrams."
	})}</script>`}
</svelte:head>

<svelte:document onclick={handleCrossRefClick} />

<Tooltip />

<a href="#main-content" class="skip-link">Skip to main content</a>

<div class="app">
	<Header
		brand={{ href: `${base}/`, label: 'Docs', icon: 'book' }}
		links={[
			{ href: nav.home, label: 'Home', icon: 'home' },
			{ href: nav.editor, label: 'Editor', icon: 'play' },
			{ href: nav.github, label: 'GitHub', icon: 'github' }
		]}
		onMenuClick={openMobileMenu}
		menuOpen={mobileMenuOpen}
	>
		<nav class="package-tabs" aria-label="Packages">
			{#each packageOrder as id}
				{@const pkg = packages[id]}
				<a
					href="{base}/{pkg.docs}"
					class="package-tab"
					class:active={currentPackage === id}
					aria-current={currentPackage === id ? 'location' : undefined}
					use:tooltip={pkg.name}
				>
					{pkg.shortName}
				</a>
			{/each}
		</nav>
	</Header>
	<div id="main-content" class="main-content">
		{@render children()}
	</div>
</div>

<MobileDrawer open={mobileMenuOpen} packageId={currentPackage} onClose={closeMobileMenu} />

<style>
	.app {
		height: 100dvh;
		min-width: var(--app-min-width);
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}

	.main-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		min-height: 0;
		min-width: 0;
	}

	.package-tabs {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
	}

	@media (max-width: 768px) {
		.package-tabs {
			display: none;
		}
	}

	/* Pill-style tabs matching pathview results panel */
	.package-tab {
		display: flex;
		align-items: center;
		height: var(--space-xl);
		padding: 0 var(--space-sm);
		font-size: var(--font-base);
		font-weight: 500;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		color: var(--text-muted);
		text-decoration: none;
		white-space: nowrap;
		transition: all var(--transition-fast);
	}

	.package-tab:hover {
		background: var(--surface-hover);
		border-color: var(--border-focus);
		color: var(--text);
		text-decoration: none;
	}

	.package-tab.active {
		background: var(--accent-bg);
		border-color: var(--accent);
		color: var(--accent);
	}
</style>

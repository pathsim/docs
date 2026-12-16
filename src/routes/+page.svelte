<script lang="ts">
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import Icon from '$lib/ui/Icon.svelte';
	import { tooltip } from '$lib/ui/Tooltip.svelte';
	import { packages, packageOrder, nav } from '$lib/config/packages';
	import { createDebouncedSearch } from '$lib/stores/searchHook.svelte';
	import { SearchInput, SearchResult as SearchResultComponent } from '$lib/components/search';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let packageFlags = $derived(data.packageFlags);

	function navigateWithTransition(path: string) {
		const doc = document as Document & {
			startViewTransition?: (cb: () => Promise<void>) => { finished: Promise<void> };
		};

		if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			goto(path);
			return;
		}

		doc.startViewTransition(() => goto(path).then(() => {}));
	}

	// Use shared search hook
	const searchState = createDebouncedSearch({ limit: 8 });
</script>

<svelte:head>
	<title>PathSim Documentation — API Reference, Examples & Guides</title>
	<meta name="description" content="Documentation for PathSim — a Python framework for simulating dynamical systems using block diagrams. API reference, interactive examples, and guides." />
	<link rel="canonical" href="https://docs.pathsim.org/" />
</svelte:head>

<div class="page-wrapper">
	<main>
		<header class="hero">
			<img src="{base}/pathsim_logo.png" alt="PathSim" class="hero-logo" />
			<p class="tagline">Documentation for the PathSim ecosystem</p>
			<p class="description">
				API reference, tutorials, and examples for PathSim and its domain-specific toolboxes.
			</p>
			<div class="hero-search">
				<div class="search-box elevated">
					<SearchInput
						placeholder="Search the API..."
						bind:value={searchState.query}
						isSearching={searchState.isSearching}
					/>
				</div>
			</div>
			<div class="hero-actions">
				<a href={nav.home} class="action-card">
					<Icon name="home" size={20} />
					<span class="action-label">Home</span>
				</a>
				<a href="{base}/{packages.pathsim.docs}" class="action-card">
					<Icon name="zap" size={20} />
					<span class="action-label">Intro</span>
				</a>
				<a href={nav.editor} class="action-card">
					<Icon name="play" size={20} />
					<span class="action-label">Editor</span>
				</a>
				<a href={nav.github} class="action-card">
					<Icon name="github" size={20} />
					<span class="action-label">GitHub</span>
				</a>
				<a href={nav.consulting} class="action-card">
					<Icon name="activity" size={20} />
					<span class="action-label">Support</span>
				</a>
			</div>
		</header>
	</main>

	<div class="separator"></div>

	{#if searchState.showResults}
		<main>
			<section class="search-results-section">
				<h2>Search Results</h2>
				{#if searchState.results.length > 0}
					<div class="results-grid">
						{#each searchState.results as result}
							<SearchResultComponent {result} variant="card" onclick={() => searchState.select(result)} />
						{/each}
					</div>
				{:else}
					<div class="no-results">No results found for "{searchState.query}"</div>
				{/if}
			</section>
		</main>
		<div class="separator"></div>
	{/if}

	<main>
		<section class="packages">
		<h2>Packages</h2>
		<div class="package-grid">
			{#each packageOrder as pkgId}
				{@const pkg = packages[pkgId]}
				<div class="package-card elevated">
					<div class="card-info">
						<div class="card-info-row">
							<span>{pkg.shortName}</span>
							<div class="header-actions">
								{#if packageFlags[pkgId].hasApi}
									<a href="{base}/{pkg.api}" class="icon-btn" aria-label="{pkg.name} API" use:tooltip={'API'}>
										<Icon name="braces" size={14} />
									</a>
								{/if}
								<a href="{base}/{pkg.docs}" class="icon-btn" aria-label="{pkg.name} Docs" use:tooltip={'Docs'}>
									<Icon name="book" size={14} />
								</a>
								{#if pkg.pypi}
									<a href={pkg.pypi} class="icon-btn" aria-label="{pkg.name} PyPI" use:tooltip={'PyPI'}>
										<Icon name="package" size={14} />
									</a>
								{/if}
								{#if packageFlags[pkgId].hasExamples}
									<a href="{base}/{pkgId}/examples" class="icon-btn" aria-label="{pkg.name} Examples" use:tooltip={'Examples'}>
										<Icon name="play" size={14} />
									</a>
								{/if}
								{#if packageFlags[pkgId].hasRoadmap}
									<a href="{base}/{pkgId}/roadmap" class="icon-btn" aria-label="{pkg.name} Roadmap" use:tooltip={'Roadmap'}>
										<Icon name="roadmap" size={14} />
									</a>
								{/if}
								<a href={pkg.github} class="icon-btn" aria-label="{pkg.name} GitHub" use:tooltip={'GitHub'}>
									<Icon name="github" size={14} />
								</a>
							</div>
						</div>
						<div class="card-description">{pkg.description}</div>
					</div>
					<button class="package-body" onclick={() => navigateWithTransition(`${base}/${pkg.docs}`)}>
						<img src="{base}/{pkg.logo}" alt={pkg.name} />
					</button>
				</div>
			{/each}
		</div>
		</section>
	</main>
</div>

<style>
	.page-wrapper {
		flex: 1;
		overflow-x: hidden;
		overflow-y: auto;
	}

	main {
		max-width: 1200px;
		margin: 0 auto;
		padding: 0 var(--space-lg);
	}

	.hero {
		text-align: center;
		padding: var(--space-2xl) 0;
	}

	.hero-logo {
		height: 140px;
		width: auto;
		margin-bottom: var(--space-lg);
	}

	.tagline {
		font-size: var(--font-lg);
		font-weight: 600;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: var(--space-md);
	}

	.description {
		font-size: var(--font-base);
		color: var(--text-muted);
		margin-bottom: var(--space-2xl);
	}

	.hero-search {
		position: relative;
		max-width: 400px;
		margin: 0 auto var(--space-xl);
	}

	.search-box {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		padding: var(--space-sm) var(--space-md);
		background: var(--surface-raised);
		border: 1px solid var(--border);
		border-radius: 9999px;
		color: var(--text-muted);
	}

	.search-box:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
	}

	/* Search Results Section */
	.search-results-section {
		padding: var(--space-xl) 0;
	}

	.results-grid {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: var(--space-md);
	}

	@media (max-width: 1024px) {
		.results-grid {
			grid-template-columns: repeat(3, 1fr);
		}
	}

	@media (max-width: 768px) {
		.results-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 480px) {
		.results-grid {
			grid-template-columns: 1fr;
		}
	}

	.no-results {
		padding: var(--space-xl);
		text-align: center;
		color: var(--text-muted);
		font-size: var(--font-base);
		background: var(--surface-raised);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
	}

	.hero-actions {
		display: flex;
		justify-content: center;
		flex-wrap: wrap;
		gap: var(--space-xs);
	}

	section {
		padding: var(--space-xl) 0;
	}

	h2 {
		font-size: var(--font-base);
		font-weight: 600;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
		margin-bottom: var(--space-lg);
	}

	.package-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-lg);
	}

	@media (max-width: 900px) {
		.package-grid {
			grid-template-columns: repeat(2, 1fr);
		}
	}

	@media (max-width: 600px) {
		.package-grid {
			grid-template-columns: 1fr;
		}

		main {
			padding: 0 var(--space-md);
		}

		.hero {
			padding: var(--space-xl) 0;
		}

		.hero-logo {
			height: 100px;
		}
	}

	.package-card {
		position: relative;
		border-radius: var(--radius-lg);
		border: 1px solid var(--border);
		overflow: hidden;
		transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
	}

	.package-card:hover {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
	}

	.card-info {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 1;
		padding: var(--space-sm) var(--space-lg);
		background: var(--surface-raised);
		border-bottom: 1px solid var(--border);
		border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		font-size: var(--font-base);
		font-weight: 600;
		color: var(--text-muted);
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}

	.card-info-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.card-description {
		font-size: var(--font-base);
		font-weight: 400;
		color: var(--text-muted);
		text-transform: none;
		letter-spacing: normal;
		max-height: 0;
		overflow: hidden;
		opacity: 0;
		transition: max-height 0.15s ease, opacity 0.15s ease, margin 0.15s ease;
	}

	.package-card:hover .card-description {
		max-height: 100px;
		opacity: 1;
		margin-top: 4px;
	}

	.header-actions {
		display: flex;
		gap: var(--space-xs);
	}

	.package-body {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		padding: var(--space-xl);
		padding-top: calc(40px + var(--space-xl));
		background: var(--surface);
		border: none;
		cursor: pointer;
		text-decoration: none;
	}

	.package-body img {
		height: 100px;
		width: auto;
		object-fit: contain;
	}
</style>

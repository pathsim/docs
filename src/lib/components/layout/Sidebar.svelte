<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import Icon from '$lib/ui/Icon.svelte';
	import { selectedTag } from '$lib/stores/versionStore';
	import VersionSelector from './VersionSelector.svelte';
	import { getSidebarItems, type PackageId } from '$lib/config/packages';
	import { apiModulesStore } from '$lib/stores/apiContext';
	import { ApiToc } from '$lib/components/api';
	import ExamplesToc from '$lib/components/examples/ExamplesToc.svelte';
	import { createDebouncedSearch } from '$lib/stores/searchHook.svelte';
	import { exampleGroupsStore } from '$lib/stores/examplesContext';
	import { versionHasExamples, versionHasApi, packageHasRoadmap } from '$lib/api/versions';
	import { SearchInput, SearchResult as SearchResultComponent } from '$lib/components/search';

	interface Props {
		packageId: PackageId;
		onNavigate?: () => void;
	}

	let { packageId, onNavigate }: Props = $props();
	let manifest = $derived($page.data.manifest);
	let currentTag = $derived($selectedTag);

	// Check if current version has examples
	let hasExamples = $derived(
		manifest && currentTag ? versionHasExamples(currentTag, manifest) : false
	);

	// Check if current version has API (false for packages with no Python source)
	let hasApi = $derived(
		manifest && currentTag ? versionHasApi(currentTag, manifest) : !!manifest
	);

	// Check if package has roadmap items
	let hasRoadmap = $derived(manifest ? packageHasRoadmap(manifest) : false);

	// Filter sidebar items based on availability
	// - Hide API Reference if version has no extracted API
	// - Hide Examples if current version has no examples
	// - Hide Roadmap if package has no roadmap items
	let items = $derived(
		getSidebarItems(packageId, currentTag).filter(
			(item) =>
				(item.title !== 'API Reference' || hasApi) &&
				(item.title !== 'Examples' || hasExamples) &&
				(item.title !== 'Roadmap' || hasRoadmap)
		)
	);

	// Use shared search hook
	const searchState = createDebouncedSearch({ limit: 15 });

	// Check if we're on an API page or examples page
	let isApiPage = $derived($page.url.pathname.includes('/api'));
	let isExamplesPage = $derived($page.url.pathname.includes('/examples'));

	function isActive(path: string): boolean {
		return $page.url.pathname === `${base}/${path}`;
	}
</script>

<aside class="sidebar">
	<div class="sidebar-fixed">
		<div class="search-container">
			<SearchInput
				bind:value={searchState.query}
				isSearching={searchState.isSearching}
			/>
		</div>

		{#if searchState.showResults}
			<nav class="sidebar-nav search-results">
				{#if searchState.results.length > 0}
					{#each searchState.results as result}
						<SearchResultComponent {result} variant="list" onclick={() => { searchState.select(result); onNavigate?.(); }} />
					{/each}
				{:else}
					<div class="no-results">No results found</div>
				{/if}
			</nav>
		{:else}
			<!-- Version selector - show whenever manifest is available -->
			{#if manifest && currentTag}
				<VersionSelector {packageId} {manifest} {currentTag} />
			{/if}

			<nav class="sidebar-nav">
				{#each items as item}
					<a href="{base}/{item.path}" onclick={onNavigate} class="sidebar-item" class:active={isActive(item.path)}>
						{#if item.icon}
							<Icon name={item.icon} size={14} />
						{/if}
						<span>{item.title}</span>
					</a>
				{/each}
			</nav>
		{/if}

	</div>

	{#if !searchState.showResults && isApiPage && $apiModulesStore.length > 0}
		<div class="sidebar-scrollable with-separator">
			<ApiToc {onNavigate} modules={$apiModulesStore} />
		</div>
	{:else if !searchState.showResults && isExamplesPage && $exampleGroupsStore.length > 0}
		<div class="sidebar-scrollable with-separator">
			<ExamplesToc groups={$exampleGroupsStore} {packageId} currentTag={currentTag} />
		</div>
	{/if}
</aside>

<style>
	.sidebar {
		width: var(--sidebar-width);
		flex-shrink: 0;
		display: flex;
		flex-direction: column;
		background: var(--surface);
		border-right: 1px solid var(--border);
	}

	.sidebar-fixed {
		flex-shrink: 0;
	}

	.sidebar-scrollable {
		flex: 1;
		overflow-y: auto;
		min-height: 0;
	}

	.sidebar-scrollable.with-separator {
		border-top: 1px solid var(--border);
	}

	.search-container {
		flex-shrink: 0;
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		height: var(--header-height);
		padding: 0 var(--space-md);
		border-bottom: 1px solid var(--border);
		transition:
			border-color var(--transition-fast),
			box-shadow var(--transition-fast);
	}

	.search-container:focus-within {
		box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent);
	}

	.search-results {
		overflow-y: auto;
		max-height: calc(100vh - var(--header-height) - var(--header-height));
	}

	.no-results {
		padding: var(--space-lg);
		text-align: center;
		color: var(--text-muted);
		font-size: var(--font-base);
	}

	.sidebar-nav {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		padding: var(--space-md);
	}

	.sidebar-item {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		padding: var(--space-sm) var(--space-md);
		font-size: var(--font-base);
		font-weight: 500;
		color: var(--text-muted);
		text-transform: uppercase;
		text-decoration: none;
		border-radius: var(--radius-sm);
		transition: all var(--transition-fast);
	}

	.sidebar-item:hover {
		color: var(--text);
		background: var(--surface-hover);
		text-decoration: none;
	}

	.sidebar-item.active {
		color: var(--accent);
		background: var(--accent-bg);
	}

	.sidebar-item :global(svg) {
		flex-shrink: 0;
	}
</style>

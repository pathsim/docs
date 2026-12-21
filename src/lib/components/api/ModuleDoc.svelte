<script lang="ts">
	import { tick } from 'svelte';
	import type { APIModule } from '$lib/api/generated';
	import ClassDoc from './ClassDoc.svelte';
	import FunctionDoc from './FunctionDoc.svelte';
	import DocstringRenderer from './DocstringRenderer.svelte';
	import { searchTarget, clearSearchTarget } from '$lib/stores/searchNavigation';

	interface Props {
		module: APIModule;
		defaultExpanded?: boolean;
	}

	let { module, defaultExpanded = false }: Props = $props();
	let sectionElement: HTMLElement | undefined = $state();

	// Watch for search navigation target
	$effect(() => {
		const target = $searchTarget;
		if (!target) return;

		if (target.type === 'module' && target.name === module.name) {
			clearSearchTarget();
			tick().then(() => {
				sectionElement?.scrollIntoView({ block: 'start' });
			});
		}
	});
</script>

<section class="api-module" id={module.name.replace(/\./g, '-')} bind:this={sectionElement}>
	<header class="api-module-header">
		<h3 class="api-module-name">
			<code>{module.name}</code>
		</h3>
		{#if module.description}
			<p class="api-module-desc">{module.description}</p>
		{/if}
	</header>

	{#if module.docstring_html}
		<div class="api-module-docstring">
			<DocstringRenderer html={module.docstring_html} />
		</div>
	{/if}

	{#if module.classes && module.classes.length > 0}
		<div class="api-module-classes">
			{#each module.classes as cls}
				<ClassDoc {cls} expanded={defaultExpanded} />
			{/each}
		</div>
	{/if}

	{#if module.functions && module.functions.length > 0}
		<div class="api-module-functions">
			{#each module.functions as func}
				<FunctionDoc {func} />
			{/each}
		</div>
	{/if}
</section>

<style>
	.api-module {
		position: relative;
		margin-bottom: var(--space-3xl);
		padding-top: var(--space-xl);
	}

	.api-module:first-child {
		padding-top: 0;
	}

	.api-module-header {
		margin-bottom: var(--space-lg);
	}

	.api-module-name {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		margin: 0 0 var(--space-xs);
	}

	.api-module-name code {
		font-family: var(--font-mono);
		font-size: var(--font-md);
		font-weight: 600;
		color: var(--accent);
		background: none;
		border: none;
		padding: 0;
	}

	.api-module-desc {
		font-family: var(--font-ui);
		font-size: var(--font-base);
		color: var(--text-muted);
		margin: 0;
		line-height: 1.6;
	}

	.api-module-docstring {
		margin-top: var(--space-lg);
		margin-bottom: var(--space-xl);
	}

	.api-module-classes {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.api-module-functions {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		margin-top: var(--space-lg);
	}
</style>

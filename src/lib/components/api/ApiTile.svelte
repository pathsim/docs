<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ApiTarget } from '$lib/api/navigation';
	import type { SourceReference } from '$lib/api/generated';
	import Icon from '$lib/ui/Icon.svelte';
	import { tooltip } from '$lib/ui/Tooltip.svelte';
	import SourcePanel from './SourcePanel.svelte';

	let { id, name, source, target, isClass = false, heading, children }: {
		id: string;
		name: string;
		source: SourceReference | null;
		target: ApiTarget | null;
		isClass?: boolean;
		heading: Snippet;
		children: Snippet;
	} = $props();

	let expanded = $state(false);
	let showSource = $state(false);
	let action = $derived(showSource ? 'View docs' : 'View source');

	// A method link also needs its parent class open in documentation mode.
	$effect(() => {
		if (target) {
			expanded = true;
			showSource = false;
		}
	});
</script>

<div {id} class="tile elevated" class:class-tile={isClass} class:method-tile={!isClass}>
	<div class="panel-header" class:class-header={isClass} class:method-header={!isClass} class:expanded>
		{@render heading()}
		<div class="header-actions">
			{#if expanded && source}
				<button type="button" class="icon-btn view-toggle-btn" aria-label={action}
					use:tooltip={action} onclick={() => showSource = !showSource}>
					<Icon name={showSource ? 'book' : 'braces'} size={14} />
				</button>
			{/if}
			<button type="button" class="icon-btn toggle" aria-label={name}
				aria-expanded={expanded} onclick={() => expanded = !expanded}>
				<Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={14} />
			</button>
		</div>
	</div>
	{#if expanded}
		{#if showSource && source}
			<div class="source-panel" class:source-panel-lg={isClass} class:source-panel-md={!isClass}>
				<SourcePanel {source} />
			</div>
		{:else}
			{@render children()}
		{/if}
	{/if}
</div>

<style>
	.class-tile { margin-bottom: var(--space-lg); }

	.panel-header {
		position: relative;
		text-transform: none;
		letter-spacing: normal;
		font-weight: 500;
	}

	.panel-header:not(.expanded) { border-bottom: none; }
	.method-header { padding-inline: var(--space-md); }
	.header-actions { flex-shrink: 0; }

	/* Keep the whole heading clickable without nesting links or buttons. */
	.toggle::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.view-toggle-btn, .panel-header :global(.type-link) {
		position: relative;
		z-index: 1;
	}
</style>

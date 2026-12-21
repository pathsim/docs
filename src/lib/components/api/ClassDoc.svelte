<script lang="ts">
	import { apiId, type ApiTarget } from '$lib/api/navigation';
	import ApiTile from './ApiTile.svelte';
	import type { APIClass } from '$lib/api/generated';
	import FunctionDoc from './FunctionDoc.svelte';
	import DocstringRenderer from './DocstringRenderer.svelte';
	import TypeRef from './TypeRef.svelte';

	let { cls, moduleName, target }: {
		cls: APIClass;
		moduleName: string;
		target: ApiTarget | null;
	} = $props();

	// Constructor parameters are documented on the class.
	let methods = $derived(cls.methods.filter(method => method.name !== '__init__'));
</script>

<ApiTile id={apiId(moduleName, cls.name)} name={cls.name} source={cls.source} {target} isClass>
	{#snippet heading()}
		<div class="class-header-content">
			<div class="class-header-top">
				<code class="class-name">{cls.name}</code>
				{#if cls.bases && cls.bases.length > 0}
					<span class="class-bases">({#each cls.bases as base, i}{#if i > 0}, {/if}<TypeRef type={base} />{/each})</span>
				{/if}
			</div>
			{#if cls.description}
				<span class="class-desc">{cls.description}</span>
			{/if}
		</div>
	{/snippet}
	<div class="panel-body class-body">
		{#if cls.docstring_html}
			<DocstringRenderer html={cls.docstring_html} />
		{/if}

		{#if methods.length > 0}
			<div class="methods-section">
				<div class="label-uppercase methods-header">Methods</div>
				<div class="methods-list">
					{#each methods as method}
						<FunctionDoc func={method} {moduleName} parentClass={cls.name}
							target={target?.type === 'method' && target.name === method.name ? target : null} />
					{/each}
				</div>
			</div>
		{/if}
	</div>
</ApiTile>

<style>
	.class-header-content {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-xs);
		flex: 1;
		min-width: 0;
	}

	.class-header-top {
		display: flex;
		align-items: baseline;
		gap: var(--space-xs);
		flex-wrap: wrap;
	}

	.class-name {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		font-weight: 600;
		color: var(--accent);
		background: none;
		border: none;
		padding: 0;
	}

	.class-bases {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		color: var(--text-muted);
	}

	.class-desc {
		font-family: var(--font-ui);
		font-size: var(--font-base);
		color: var(--text-muted);
		line-height: 1.5;
	}

	.methods-section {
		position: relative;
		margin-top: var(--space-xl);
		padding-top: var(--space-lg);
	}

	/* Full width separator extending to card edges */
	.methods-section::before {
		content: '';
		position: absolute;
		top: 0;
		left: calc(-1 * var(--space-lg));
		right: calc(-1 * var(--space-lg));
		height: 1px;
		background: var(--border);
	}

	.methods-header {
		margin-bottom: var(--space-md);
	}

	.methods-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
</style>

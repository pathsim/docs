<script lang="ts">
	import { apiId, type ApiTarget } from '$lib/api/navigation';
	import ApiTile from './ApiTile.svelte';
	import type { APIFunction, APIMethod } from '$lib/api/generated';
	import DocstringRenderer from './DocstringRenderer.svelte';
	import TypeRef from './TypeRef.svelte';

	let { func, moduleName, parentClass, target }: {
		func: APIFunction | APIMethod;
		moduleName: string;
		parentClass?: string;
		target: ApiTarget | null;
	} = $props();

	let methodType = $derived('method_type' in func ? func.method_type : undefined);
	let showBadge = $derived(methodType && methodType !== 'method');
</script>

<ApiTile id={apiId(moduleName, func.name, parentClass)} name={func.name} source={func.source} {target}>
	{#snippet heading()}
		<div class="method-header-content">
			<code class="method-name">{func.name}</code>
			{#if func.signature}
				<code class="method-signature">{func.signature}</code>
			{/if}
			{#if showBadge}
				<span class="badge accent">{methodType}</span>
			{/if}
		</div>
	{/snippet}
	<div class="panel-body method-body">
		{#if func.docstring_html}
			<DocstringRenderer html={func.docstring_html} />
		{:else if func.description}
			<p class="method-desc">{func.description}</p>
		{/if}
		{#if func.returns}
			<div class="method-returns">
				<span class="label-uppercase">Returns</span>
				<TypeRef type={func.returns} />
			</div>
		{/if}
	</div>
</ApiTile>

<style>
	.method-header-content {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		flex-wrap: wrap;
		flex: 1;
		min-width: 0;
	}

	.method-name {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		font-weight: 600;
		color: var(--accent);
		background: none;
		border: none;
		padding: 0;
		flex-shrink: 0;
	}

	.method-signature {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		color: var(--text-muted);
		background: none;
		border: none;
		padding: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.method-body {
		padding: var(--space-md);
	}

	.method-desc {
		font-family: var(--font-ui);
		font-size: var(--font-base);
		color: var(--text-muted);
		margin: 0;
		line-height: 1.5;
	}

	.method-returns {
		display: flex;
		align-items: baseline;
		gap: var(--space-sm);
		margin-top: var(--space-md);
		padding-top: var(--space-md);
		border-top: 1px solid var(--border);
	}

	.method-returns :global(.type-ref) {
		font-size: var(--font-base);
		color: var(--text);
	}
</style>

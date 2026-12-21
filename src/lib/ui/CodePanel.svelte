<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import CopyButton from './CopyButton.svelte';

	let { title = 'Example', headerActions, read, children }: {
		title?: string;
		headerActions?: Snippet;
		read: () => string;
		children: Snippet;
	} = $props();
</script>

<div class="code-panel">
	<div class="panel-header">
		<span>{title}</span>
		<div class="header-actions">
			{@render headerActions?.()}
			<CopyButton {read} />
		</div>
	</div>
	<div class="panel-body">
		{@render children()}
	</div>
</div>

<style>
	.code-panel :global(.syntax-keyword) { color: var(--syntax-keyword); }
	.code-panel :global(.syntax-function) { color: var(--link); }
	.code-panel :global(.syntax-type) { color: var(--syntax-type); }
	.code-panel :global(.syntax-number) { color: var(--syntax-number); }
	.code-panel :global(.syntax-string) { color: var(--syntax-string); }
	.code-panel :global(.syntax-comment) { color: var(--text-muted); font-style: italic; }
	.code-panel :global(.syntax-invalid) { color: var(--syntax-invalid-text); background: var(--syntax-invalid); }
</style>

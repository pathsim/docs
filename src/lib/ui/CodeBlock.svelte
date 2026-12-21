<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import CodePanel from './CodePanel.svelte';
	import { highlightPython } from './python';

	let { code, title, headerActions }: {
		code: string;
		title?: string;
		headerActions?: Snippet;
	} = $props();

	const tokens = $derived(highlightPython(code));
</script>

<CodePanel {title} {headerActions} read={() => code}>
	<pre><span class="gutter" aria-hidden="true">{#each code.split('\n') as _}<span></span>{/each}</span><code>{#each tokens as token}<span class={token.classes}>{token.text}</span>{/each}</code></pre>
</CodePanel>

<style>
	pre {
		display: grid;
		grid-template-columns: auto 1fr;
		overflow: auto;
		white-space: pre;
		word-break: normal;
		tab-size: 4;
	}

	code, .gutter {
		padding: var(--space-sm) var(--space-xs);
	}

	.gutter {
		counter-reset: line;
		user-select: none;
		text-align: right;
		padding-inline: var(--space-md) var(--space-sm);
		color: var(--text-muted);
		border-inline-end: 1px solid var(--border);
	}

	.gutter span::before {
		display: block;
		counter-increment: line;
		content: counter(line);
	}
</style>

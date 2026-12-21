<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import CodePanel from './CodePanel.svelte';
	import { isDark } from './themeStore';
	import type { createEditor } from './codemirror';

	let { code, title, headerActions, onchange, onrun, onrunadvance }: {
		code: string;
		title?: string;
		headerActions?: Snippet;
		onchange?: (code: string) => void;
		onrun?: () => void;
		onrunadvance?: () => void;
	} = $props();

	let container: HTMLDivElement;
	let editor = $state.raw<ReturnType<typeof createEditor>>();
	let currentCode = untrack(() => code);

	export function getCurrentCode() {
		return currentCode;
	}

	export function setCode(value: string) {
		currentCode = value;
		editor?.setCode(value);
	}

	export function focus() {
		editor?.focus();
	}

	onMount(() => {
		let disposed = false;
		import('./codemirror').then(({ createEditor }) => {
			if (disposed) return;
			editor = createEditor(container, currentCode, {
				onrun,
				onrunadvance,
				onchange(value) {
					currentCode = value;
					onchange?.(value);
				}
			});
		});
		return () => {
			disposed = true;
			editor?.destroy();
		};
	});

	$effect(() => editor?.setDark($isDark));
</script>

<CodePanel {title} {headerActions} read={getCurrentCode}>
	{#if !editor}
		<div class="loading">Loading...</div>
	{/if}
	<div class="editor" bind:this={container}></div>
</CodePanel>

<style>
	.loading {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-lg);
		color: var(--text-muted);
		font-size: var(--font-base);
	}

	.editor :global(.cm-editor) {
		font-size: var(--font-base);
		background: var(--surface);
		border-radius: var(--radius-md);
	}

	.editor :global(.cm-scroller),
	.editor :global(.cm-content),
	.editor :global(.cm-line) {
		font-family: var(--font-mono) !important;
	}

	.editor :global(.cm-scroller) { font-weight: 500; }

	.editor :global(.cm-content) {
		padding: var(--space-sm) 0;
		color: var(--text);
		caret-color: var(--accent);
	}

	.editor :global(.cm-cursor) {
		border-left-color: var(--accent) !important;
		border-left-width: 2px !important;
	}

	.editor :global(.cm-gutters) {
		background: var(--surface) !important;
		border-right: 1px solid var(--border) !important;
		color: var(--text-muted) !important;
	}

	.editor :global(.cm-lineNumbers .cm-gutterElement) {
		padding: 0 var(--space-sm) 0 var(--space-md);
	}

	.editor :global(.cm-activeLineGutter) {
		background: transparent !important;
		color: var(--text-muted) !important;
	}

	.editor :global(.cm-activeLine) {
		background: var(--syntax-active-line) !important;
	}

	.editor :global(.cm-selectionBackground) {
		background: var(--accent-bg) !important;
	}
</style>

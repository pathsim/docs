<script lang="ts">
	import type { PythonEnvironment } from '$lib/ui/pythonTypes';
	/**
	 * CodeCell - Renders code cell with execution capability
	 * Shows static outputs initially, switches to live output after execution
	 */
	import { onMount } from 'svelte';
	import PythonCell from '$lib/ui/PythonCell.svelte';
	import CodeBlock from '$lib/ui/CodeBlock.svelte';
	import CellOutput from './CellOutput.svelte';
	import { notebookStore } from '$lib/stores/notebookStore';
	import { notebookSettingsStore } from '$lib/stores/notebookSettingsStore';
	import type { CodeCellData } from '$lib/notebook/types';
	import type { CellOutputData } from '$lib/notebook/loader';
	import { transformCodeForPyodide } from '$lib/notebook/parser';

	interface Props {
		cell: CodeCellData;
		/** IDs of previous code cells (for prerequisites) */
		prerequisites?: string[];
		/** Python configuration for executable cells */
		environment?: PythonEnvironment;
		/** Whether to show static outputs (before any execution) */
		showStaticOutputs?: boolean;
		/** Pre-computed output from build */
		precomputedOutput?: CellOutputData | null;
		/** Figure URLs from pre-computed output */
		figureUrls?: string[];
		/** Callback to advance to next cell after execution */
		onadvance?: () => void;
	}

	let {
		cell,
		prerequisites = [],
		environment,
		showStaticOutputs = true,
		precomputedOutput = null,
		figureUrls = [],
		onadvance = undefined
	}: Props = $props();

	let editor = $state<PythonCell>();
	let container: HTMLDivElement;
	let chainError = $state('');
	const code = $derived(transformCodeForPyodide(cell.source));
	const status = $derived($notebookStore.cells.get(cell.id)?.status);
	const precomputed = $derived(precomputedOutput?.stdout || precomputedOutput?.stderr || figureUrls.length);
	const hasOutput = $derived(showStaticOutputs && !!(precomputed || cell.outputs.length));

	export function focus() {
		container.scrollIntoView({ behavior: 'smooth', block: 'center' });
		void editor?.focus();
	}

	onMount(() => {
		if (!environment) return;
		const id = cell.id;
		notebookStore.registerCell(id, async () => {
			chainError = '';
			if (!await editor?.run()) throw new Error(`Cell "${id}" failed`);
		}, prerequisites);
		return () => notebookStore.unregisterCell(id);
	});

	async function runWithPrerequisites() {
		const result = await notebookStore.runWithPrerequisites(cell.id, $notebookSettingsStore.forcePrerequisites);
		if (result.error?.includes('Circular dependency')) chainError = result.error;
	}
</script>

{#snippet output()}
	<CellOutput
		outputs={precomputed ? [] : cell.outputs}
		precomputedStdout={precomputedOutput?.stdout}
		precomputedStderr={precomputedOutput?.stderr}
		{figureUrls}
	/>
{/snippet}

<div class="code-cell-wrapper" bind:this={container}>
	{#if environment}
		<PythonCell bind:this={editor} {code} {environment}
			onrun={runWithPrerequisites} {onadvance}
			pending={status === 'pending'} blocked={$notebookStore.executing}
			children={hasOutput ? output : undefined} />
		{#if chainError}<p role="alert">{chainError}</p>{/if}
	{:else}
		<CodeBlock {code} title="Python" />
		{#if hasOutput}{@render output()}{/if}
	{/if}
</div>

<style>
	.code-cell-wrapper {
		margin: var(--space-md) 0;
		min-width: 0;
	}
</style>

<script lang="ts">
	import type { PythonEnvironment } from '$lib/ui/pythonTypes';
	/**
	 * Notebook - Main container for rendering Jupyter notebooks
	 * Parses .ipynb and renders all cell types with execution support
	 */
	import { reset as resetPython } from '$lib/ui/pythonRuntime';
	import { onMount } from 'svelte';
	import MarkdownCell from './MarkdownCell.svelte';
	import CodeCell from './CodeCell.svelte';
	import RawCell from './RawCell.svelte';
	import type { NotebookData, CodeCellData } from '$lib/notebook/types';
	import type { NotebookOutputs } from '$lib/notebook/loader';
	import { isCellHidden } from '$lib/notebook/parser';

	interface Props {
		notebook: NotebookData;
		/** Base path for resolving relative paths (images, etc.) */
		basePath?: string;
		/** Pre-computed outputs from build (cell index -> outputs) */
		precomputedOutputs?: NotebookOutputs | null;
		/** Base path for figure URLs */
		figuresBasePath?: string;
		/** Show stored outputs from notebook file */
		showStaticOutputs?: boolean;
		/** Python configuration for executable cells */
		environment?: PythonEnvironment;
	}

	let {
		notebook,
		basePath = '',
		precomputedOutputs = null,
		figuresBasePath = '',
		showStaticOutputs = true,
		environment
	}: Props = $props();

	// Get list of code cells with their indices
	let codeCells = $derived(
		notebook.cells
			.map((cell, index) => ({ cell, index }))
			.filter((item): item is { cell: CodeCellData; index: number } =>
				item.cell.cell_type === 'code' && !isCellHidden(item.cell)
			)
	);

	// Track references to code cells for advancing focus
	let codeCellRefs: Record<string, { focus: () => void } | undefined> = {};

	function createAdvanceCallback(cellId: string) {
		return () => {
			// Find index of current cell in codeCells
			const currentIndex = codeCells.findIndex(item => item.cell.id === cellId);
			if (currentIndex >= 0 && currentIndex < codeCells.length - 1) {
				// Focus the next code cell
				const nextCellId = codeCells[currentIndex + 1].cell.id;
				const nextCellRef = codeCellRefs[nextCellId];
				nextCellRef?.focus();
			}
		};
	}

	// Reference to notebook container for checking focus
	let notebookRef = $state<HTMLElement | undefined>(undefined);

	// Check if any code cell editor is currently focused
	function isCodeCellFocused(): boolean {
		const activeElement = document.activeElement;
		if (!activeElement || !notebookRef) return false;
		// Check if active element is inside a CodeMirror editor within the notebook
		return notebookRef.contains(activeElement) &&
			activeElement.closest('.cm-editor') !== null;
	}

	// Global keyboard handler to focus first cell when none is selected
	function handleGlobalKeydown(event: KeyboardEvent) {
		// Only handle Ctrl+Enter or Ctrl+Shift+Enter
		if (!event.ctrlKey || event.key !== 'Enter') return;

		// If a code cell is already focused, let it handle the event
		if (isCodeCellFocused()) return;

		// Focus the first code cell
		if (codeCells.length > 0) {
			const firstCellId = codeCells[0].cell.id;
			const firstCellRef = codeCellRefs[firstCellId];
			firstCellRef?.focus();
			event.preventDefault();
		}
	}

	onMount(() => {
		if (!environment) return;
		resetPython();
		window.addEventListener('keydown', handleGlobalKeydown);
		return () => {
			resetPython();
			window.removeEventListener('keydown', handleGlobalKeydown);
		};
	});

	// Build prerequisites map: each code cell depends on all previous code cells
	let prerequisitesMap = $derived(
		new Map(
			codeCells.map((item, idx) => [
				item.cell.id,
				codeCells.slice(0, idx).map((prev) => prev.cell.id)
			])
		)
	);

	// Helper to get pre-computed output for a cell by index
	function getCellOutput(index: number) {
		if (!precomputedOutputs?.cells) return null;
		return precomputedOutputs.cells[String(index)] || null;
	}

	// Helper to get figure URLs for a cell
	function getCellFigureUrls(index: number): string[] {
		const cellOutput = getCellOutput(index);
		if (!cellOutput?.figures) return [];
		return cellOutput.figures.map((filename: string) =>
			figuresBasePath ? `${figuresBasePath}/${filename}` : filename
		);
	}
</script>

<article class="notebook" bind:this={notebookRef}>
	<div class="notebook-cells">
		{#each notebook.cells as cell, index (cell.id)}
			{#if !isCellHidden(cell)}
				{#if cell.cell_type === 'markdown'}
					<MarkdownCell {cell} {basePath} />
				{:else if cell.cell_type === 'code'}
					<CodeCell
						bind:this={codeCellRefs[cell.id]}
						{cell}
						prerequisites={prerequisitesMap.get(cell.id) || []}
						{environment}
						{showStaticOutputs}
						precomputedOutput={getCellOutput(index)}
						figureUrls={getCellFigureUrls(index)}
						onadvance={createAdvanceCallback(cell.id)}
					/>
				{:else if cell.cell_type === 'raw'}
					<RawCell {cell} {basePath} />
				{/if}
			{/if}
		{/each}
	</div>
</article>

<style>
	.notebook {
		max-width: var(--content-max-width);
		margin: 0 auto;
		min-width: 0;
	}

	.notebook-cells {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
</style>

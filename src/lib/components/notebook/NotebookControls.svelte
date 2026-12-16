<script lang="ts">
	/**
	 * NotebookControls - Control panel for interactive notebook execution
	 * Provides Run All button and execution settings
	 */
	import Icon from '$lib/ui/Icon.svelte';
	import { tooltip } from '$lib/ui/Tooltip.svelte';
	import { notebookStore } from '$lib/stores/notebookStore';
	import { notebookSettingsStore } from '$lib/stores/notebookSettingsStore';

	interface Props {
		/** Whether this is a view-only (non-executable) example */
		viewOnly?: boolean;
		/** URL to download the .ipynb file */
		downloadUrl?: string;
	}

	let { viewOnly = false, downloadUrl }: Props = $props();

	// Subscribe to settings
	let forcePrerequisites = $derived($notebookSettingsStore.forcePrerequisites);

	// Track if currently executing
	let isExecuting = $state(false);

	async function handleRunAll() {
		if (isExecuting) return;

		isExecuting = true;
		try {
			await notebookStore.runAll();
		} finally {
			isExecuting = false;
		}
	}

	function toggleForcePrerequisites() {
		notebookSettingsStore.toggleForcePrerequisites();
	}
</script>

<div class="notebook-controls">
	<div class="controls-content">
		<p class="controls-info">
			{#if viewOnly}
				This example requires external dependencies and cannot be run in the browser.
			{:else}
				This example is interactive. Click the play button on any cell to execute it, or run all cells in sequence.
			{/if}
		</p>

		<div class="controls-actions">
			<button
				class="icon-btn"
				class:running={isExecuting}
				onclick={handleRunAll}
				disabled={viewOnly || isExecuting}
				aria-label="Run all cells"
				use:tooltip={viewOnly ? 'Not available for this example' : isExecuting ? 'Running...' : 'Run all cells'}
			>
				{#if isExecuting}
					<span class="spinner"><Icon name="loader" size={18} /></span>
				{:else}
					<Icon name="play" size={18} />
				{/if}
			</button>

			<button
				class="icon-btn"
				aria-pressed={forcePrerequisites}
				class:active={forcePrerequisites}
				onclick={toggleForcePrerequisites}
				disabled={viewOnly}
				aria-label="Force execution order" use:tooltip={'Force execution order'}
			>
				<Icon name="layers" size={18} />
			</button>

			{#if downloadUrl}
				<a
					class="icon-btn"
					href={downloadUrl}
					download
					aria-label="Download notebook" use:tooltip={'Download notebook'}
				>
					<Icon name="download" size={18} />
				</a>
			{/if}
		</div>
	</div>
</div>

<div class="separator controls-separator"></div>

<style>
	.controls-separator {
		margin-bottom: var(--space-lg);
	}

	.notebook-controls {
		margin-bottom: var(--space-md);
	}

	.controls-content {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-md);
		flex-wrap: wrap;
	}

	.controls-info {
		margin: 0;
		font-size: var(--font-sm);
		color: var(--text-muted);
		line-height: 1.5;
		flex: 1;
		min-width: 200px;
	}

	.controls-actions {
		display: flex;
		gap: var(--space-xs);
		align-items: center;
	}

	/* Icon buttons */
	.icon-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--text-muted);
		cursor: pointer;
		transition: all var(--transition-fast);
	}

	a.icon-btn {
		text-decoration: none;
	}

	.icon-btn:hover:not(:disabled) {
		background: var(--surface-raised);
		color: var(--text);
		border-color: var(--border-focus);
	}

	.icon-btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.icon-btn.active {
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
		border-color: var(--accent);
		color: var(--accent);
	}

	.icon-btn.active:hover:not(:disabled) {
		background: color-mix(in srgb, var(--accent) 15%, var(--surface));
	}

	.icon-btn.running {
		background: var(--surface-raised);
		border-color: var(--accent);
		color: var(--accent);
	}

	/* Spinner */
	.spinner {
		display: flex;
		align-items: center;
	}

	.spinner :global(svg) {
		animation: spin 1s linear infinite;
	}

	@keyframes spin {
		from { transform: rotate(0deg); }
		to { transform: rotate(360deg); }
	}

</style>

<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	/**
	 * LiveOutput - Displays execution output from Pyodide (error, stdout, stderr, plots)
	 */
	import Icon from './Icon.svelte';
	import { tooltip } from './Tooltip.svelte';

	interface Props {
		/** Error from execution */
		error: { message: string } | null;
		/** Standard output text */
		stdout: string;
		/** Standard error text */
		stderr: string;
		/** Base64-encoded SVG plots */
		plots: string[];
		/** Execution duration in ms */
		duration: number | null;
		/** Callback to clear all output */
		onClear: () => void;
	}

	let { error, stdout, stderr, plots, duration, onClear }: Props = $props();

	/**
	 * Download a base64-encoded SVG as a file
	 */
	function downloadPlot(base64Data: string, index: number) {
		const svgContent = Uint8Array.from(atob(base64Data), ch => ch.charCodeAt(0));
		const blob = new Blob([svgContent], { type: 'image/svg+xml' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = plots.length > 1 ? `plot-${index + 1}.svg` : 'plot.svg';
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	}

	/**
	 * Download all plots
	 */
	function downloadAllPlots() {
		plots.forEach((plot, i) => downloadPlot(plot, i));
	}
</script>

{#if error}
	<div class="output-panel error">
		<div class="panel-header">
			<span>Error</span>
			<div class="header-actions">
				<button class="icon-btn" onclick={onClear} aria-label="Clear" use:tooltip={'Clear'}>
					<Icon name="x" size={14} />
				</button>
			</div>
		</div>
		<div class="panel-body">
			<pre class="output-text error-message" role="alert">{error.message}</pre>
		</div>
	</div>
{/if}

{#if stdout}
	<div class="output-panel">
		<div class="panel-header">
			<span>Output</span>
			<div class="header-actions">
				{#if duration !== null}
					<span class="duration">{duration}ms</span>
				{/if}
				<button class="icon-btn" onclick={onClear} aria-label="Clear" use:tooltip={'Clear'}>
					<Icon name="x" size={14} />
				</button>
			</div>
		</div>
		<div class="panel-body">
			<div class="output-text">{stdout}</div>
		</div>
	</div>
{/if}

{#if stderr && !error}
	<div class="output-panel warning">
		<div class="panel-header">
			<span>Stderr</span>
			<div class="header-actions">
				<button class="icon-btn" onclick={onClear} aria-label="Clear" use:tooltip={'Clear'}>
					<Icon name="x" size={14} />
				</button>
			</div>
		</div>
		<div class="panel-body">
			<div class="output-text stderr">{stderr}</div>
		</div>
	</div>
{/if}

{#if plots.length > 0}
	<div class="output-panel">
		<div class="panel-header">
			<span>Plot</span>
			<div class="header-actions">
				<button class="icon-btn" onclick={downloadAllPlots} aria-label="Download SVG" use:tooltip={'Download SVG'}>
					<Icon name="download" size={14} />
				</button>
				<button class="icon-btn" onclick={onClear} aria-label="Clear" use:tooltip={'Clear'}>
					<Icon name="x" size={14} />
				</button>
			</div>
		</div>
		<div class="panel-body plots-body">
			{#each plots as plot, i}
				<img src="data:image/svg+xml;base64,{plot}" alt="Plot {i + 1}" class="plot-image" />
			{/each}
		</div>
	</div>
{/if}

<style>
	/* Output panels use global panel-header/panel-body styles */
	.output-panel {
		border-top: 1px solid var(--border);
	}

	.output-panel:first-child {
		border-top: none;
	}

	.output-panel .panel-header {
		padding: var(--space-xs) var(--space-md);
	}

	.output-panel .panel-body:not(.plots-body) {
		padding: 0;
	}

	/* Duration in header */
	.output-panel .duration {
		font-family: var(--font-ui);
		font-size: var(--font-base);
		font-weight: 600;
		letter-spacing: var(--header-tracking);
		text-transform: none;
		color: var(--text-muted);
	}

	/* Error panel */
	.output-panel.error {
		background: var(--error-bg);
	}

	.output-panel.error .panel-header {
		background: transparent;
		color: var(--error);
	}

	.output-panel.error .error-message {
		color: var(--error);
	}

	/* Warning panel (stderr) */
	.output-panel.warning {
		background: var(--warning-bg);
	}

	.output-panel.warning .panel-header {
		background: transparent;
		color: var(--warning);
	}

	.output-panel.warning .output-text {
		color: var(--warning);
	}

	/* Plots */
	.plots-body {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		padding: var(--space-md);
	}

	.plot-image {
		max-width: 100%;
		height: auto;
		border-radius: var(--radius-sm);
		background: transparent;
	}

	/* Output text styling */
	.output-text {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		font-weight: 400;
		line-height: 1.5;
		margin: 0;
		padding: var(--space-md);
		color: var(--text-muted);
		white-space: pre-wrap;
		word-break: break-word;
	}

	.output-text.stderr {
		color: var(--warning);
	}
</style>
